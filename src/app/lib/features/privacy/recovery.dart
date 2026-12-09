import 'dart:async';
import 'dart:convert';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:crypto/crypto.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/runtime.dart';
import '../trips/editing.dart';

const operationHorizon = Duration(hours: 24);
const _server = GetOptions(source: Source.server);
const _deadline = Duration(seconds: 6);
final operationJournalProvider = Provider<OperationJournal?>((ref) => null);

String operationDigest(Object? data) =>
    sha256.convert(utf8.encode(canonicalEdit(data))).toString();

class RecoveryIntent {
  const RecoveryIntent(
    this.id,
    this.kind,
    this.target,
    this.base,
    this.issued,
    this.digest,
  );
  final String id;
  final String kind;
  final String target;
  final int base;
  final DateTime issued;
  final String digest;

  factory RecoveryIntent.fromRecord(String id, Map<String, dynamic> data) =>
      RecoveryIntent(
        id,
        data['kind'] as String,
        data['targetId'] as String,
        data['base'] as int,
        (data['issuedAt'] as Timestamp).toDate(),
        data['digest'] as String,
      );

  Map<String, dynamic> fields(String environment) => {
    'environment': environment,
    'kind': kind,
    'targetId': target,
    'base': base,
    'issuedAt': Timestamp.fromDate(issued),
    'digest': digest,
  };

  bool expired(DateTime now) => !now.isBefore(issued.add(operationHorizon));
}

typedef RecoveryResult = ({RecoveryIntent intent, String state, String? title});

class OperationJournal {
  OperationJournal(
    this.db,
    this.uid, {
    required RuntimeIdentity runtime,
    DateTime Function()? clock,
  }) : clock = clock ?? DateTime.now,
       environment = runtime.journalNamespace {
    if (db.app.options.projectId != runtime.project) {
      throw StateError('Recovery project mismatch');
    }
  }
  final FirebaseFirestore db;
  final String uid;
  final DateTime Function() clock;
  final String environment;
  Future<List<RecoveryResult>>? _signInReport;
  DateTime? _reportStarted;

  void reconcileAfterSignIn() {
    _reportStarted = clock();
    final report = recent();
    _signInReport = report;
    // The Privacy screen can surface any failure without an unhandled error at login.
    unawaited(report.then<void>((_) {}, onError: (Object _) {}));
  }

  Future<List<RecoveryResult>> recentAtSignIn() {
    final report = _signInReport;
    _signInReport = null;
    return report != null &&
            clock().difference(_reportStarted!) < const Duration(seconds: 30)
        ? report
        : recent();
  }

  CollectionReference<Map<String, dynamic>> get records =>
      db.collection('users/$uid/recoveryJournal');

  /// Records only the binding before submission. Unsaved draft fields do not
  /// cross this boundary. Transactions require a fresh online session.
  Future<String?> record(RecoveryIntent intent) {
    _signInReport = null;
    return db
        .runTransaction(
          (tx) async {
            final ref = records.doc(intent.id);
            final prior = (await tx.get(ref)).data();
            final fields = intent.fields(environment);
            if (prior != null) {
              return fields.entries.every(
                    (entry) => prior[entry.key] == entry.value,
                  )
                  ? null
                  : 'changed-intent';
            }
            if (intent.expired(clock())) return 'expired';
            tx.set(ref, fields);
            return null;
          },
          timeout: _deadline,
          maxAttempts: 2,
        )
        .timeout(_deadline);
  }

  Future<List<RecoveryResult>> recent() async {
    final page = await records
        .where('environment', isEqualTo: environment)
        .orderBy('issuedAt', descending: true)
        .limit(12)
        .get(_server)
        .timeout(_deadline);
    if (page.metadata.isFromCache || page.metadata.hasPendingWrites) {
      throw StateError('Recovery requires a current server response');
    }
    final entries = page.docs
        .where((doc) => doc.data()['environment'] == environment)
        .map((doc) => RecoveryIntent.fromRecord(doc.id, doc.data()))
        .toList();
    return Future.wait(
      entries.map((intent) async {
        String? title;
        final state = await check(
          intent,
          onConfirmedTitle: (value) => title = value,
        );
        return (intent: intent, state: state, title: title);
      }),
    );
  }

  Future<List<String>> deletions() async {
    final page = await db
        .collection('tripMeta')
        .where('ownerId', isEqualTo: uid)
        .where('state', whereIn: ['DELETION_PENDING', 'DELETED'])
        .orderBy('updatedAt', descending: true)
        .limit(12)
        .get(_server)
        .timeout(_deadline);
    return [for (final item in page.docs) item.data()['state'] as String];
  }

  Future<String> check(
    RecoveryIntent intent, {
    void Function(String)? onConfirmedTitle,
  }) async {
    try {
      final receipt = await _read('users/$uid/tripOperations/${intent.id}');
      if (receipt != null &&
          (receipt['targetId'] != intent.target ||
              receipt['kind'] != intent.kind ||
              receipt['revision'] != intent.base + 1)) {
        return 'changed-intent';
      }
      if (intent.kind == 'DUPLICATE') {
        if (receipt != null) {
          if (receipt['digest'] != intent.digest ||
              receipt['issuedAt'] != intent.issued.millisecondsSinceEpoch) {
            return 'changed-intent';
          }
          final trip = await _read('tripMeta/${intent.target}');
          return ['OPEN', 'CLOSED'].contains(trip?['state'])
              ? 'confirmed'
              : 'unavailable';
        }
        final request = await _read('users/$uid/editIntents/${intent.id}');
        if (request != null) {
          if (request['digest'] != intent.digest ||
              request['issuedAt'] != intent.issued.millisecondsSinceEpoch) {
            return 'changed-intent';
          }
          if (request['status'] == 'rejected') {
            return request['code'] == 'expired' ? 'expired' : 'rejected';
          }
        }
        return intent.expired(clock()) ? 'expired' : 'uncertain';
      }
      if (intent.kind == 'EDIT') {
        if (receipt != null) {
          return receipt['digest'] == intent.digest &&
                  receipt['issuedAt'] == intent.issued.millisecondsSinceEpoch
              ? 'confirmed'
              : 'changed-intent';
        }
        final request = await _read('users/$uid/editIntents/${intent.id}');
        if (request != null) {
          if (request['digest'] != intent.digest ||
              request['tripId'] != intent.target ||
              request['base'] != intent.base ||
              request['issuedAt'] != intent.issued.millisecondsSinceEpoch) {
            return 'changed-intent';
          }
          if (request['status'] == 'confirmed') return 'confirmed';
          if (request['status'] == 'rejected') {
            return request['code'] == 'expired' ? 'expired' : 'rejected';
          }
        }
      } else if (receipt != null) {
        if (receipt['issuedAt'] != Timestamp.fromDate(intent.issued)) {
          return 'changed-intent';
        }
        final trip = await _read('tripMeta/${intent.target}');
        if (trip == null ||
            ['DELETION_PENDING', 'DELETED'].contains(trip['state'])) {
          return 'unavailable';
        }
        final original = (trip['creationIntent'] as Map?) ?? trip;
        if (trip['createOperationId'] != intent.id ||
            creationDigest(original) != intent.digest) {
          return 'changed-intent';
        }
        if (trip['title'] case final String title) {
          onConfirmedTitle?.call(title);
        }
        return 'confirmed';
      }
      return intent.expired(clock()) ? 'expired' : 'uncertain';
    } on FirebaseException catch (error) {
      return ['permission-denied', 'unauthenticated'].contains(error.code)
          ? 'unavailable'
          : 'uncertain';
    } on TimeoutException {
      return 'uncertain';
    }
  }

  Future<Map<String, dynamic>?> _read(String path) async {
    final record = await db.doc(path).get(_server).timeout(_deadline);
    if (record.metadata.isFromCache || record.metadata.hasPendingWrites) {
      throw TimeoutException('Recovery authority unavailable');
    }
    return record.data();
  }
}

String creationDigest(Map original) {
  String hash(String value) => sha256.convert(utf8.encode(value)).toString();
  return hash(
    [
      'create-v1',
      original['destinationId'],
      original['zone'],
      original['startDay'] ?? '-',
      (original['origin'] as Map?)?['digest'] ?? '-',
      hash(original['title'] as String),
      hash(original['destinationName'] as String? ?? ''),
      if (original['initialDayCount'] != null) original['initialDayCount'],
    ].join('|'),
  );
}
