import 'dart:async';
import 'dart:convert';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../privacy/recovery.dart';
import 'editing.dart';
import 'repository.dart';

final tripEditsProvider = Provider<TripEditRepository?>((ref) => null);

class EditSubmission {
  const EditSubmission(
    this.id,
    this.tripId,
    this.base,
    this.issuedAt,
    this.changes, {
    this.itemPosition,
  });
  EditSubmission.duplicate(
    TripOperation operation,
    TripSummary source,
    String title,
  ) : this(
        operation.id,
        source.id,
        source.revision,
        operation.issuedAt.millisecondsSinceEpoch,
        [
          {
            'type': 'duplicate-trip',
            'sourceId': source.id,
            'sourceRevision': source.revision,
            'targetId': operation.targetId,
            'title': title,
          },
        ],
      );
  final String id;
  final String tripId;
  final int base;
  final int issuedAt;
  final List<TripData> changes;
  final ({int day, int stop})? itemPosition;

  String? get duplicateTarget =>
      changes.length == 1 &&
          changes.single['type'] == 'duplicate-trip' &&
          changes.single['targetId'] is String
      ? changes.single['targetId'] as String?
      : null;

  String get digest => operationDigest(changes);
}

class EditOutcome {
  const EditOutcome(this.code, {this.revision});
  final String code;
  final int? revision;
}

abstract interface class TripEditRepository {
  EditSubmission begin(EditDraft draft);
  Future<EditOutcome> submit(EditSubmission intent);
}

class FirestoreTripEdits implements TripEditRepository {
  const FirestoreTripEdits(
    this.db,
    this.uid, {
    this.journal,
    this.processPending,
  });
  final FirebaseFirestore db;
  final String uid;
  final OperationJournal? journal;
  final Future<void> Function(String operationId)? processPending;

  CollectionReference<TripData> get intents =>
      db.collection('users/$uid/editIntents');

  @override
  EditSubmission begin(EditDraft draft) => EditSubmission(
    intents.doc().id,
    draft.base.trip.id,
    draft.base.trip.revision,
    DateTime.now().millisecondsSinceEpoch,
    asRows(jsonDecode(jsonEncode(draft.changes))),
  );

  EditOutcome? result(EditSubmission intent, TripData? data) {
    if (data == null) return null;
    if (data['digest'] != intent.digest ||
        data['tripId'] != intent.tripId ||
        data['base'] != intent.base ||
        data['issuedAt'] != intent.issuedAt) {
      return const EditOutcome('changed-intent');
    }
    if (data['status'] == 'confirmed') {
      if (intent.duplicateTarget case final target?) {
        if (data['targetId'] != target || data['revision'] != 1) {
          return const EditOutcome('changed-intent');
        }
      }
      return EditOutcome('confirmed', revision: data['revision'] as int);
    }
    if (data['status'] == 'rejected') {
      return EditOutcome(data['code'] as String);
    }
    return null;
  }

  @override
  Future<EditOutcome> submit(EditSubmission intent) async {
    final target = intents.doc(intent.id);
    final copyId = intent.duplicateTarget;
    try {
      final binding = await journal?.record(
        RecoveryIntent(
          intent.id,
          copyId == null ? 'EDIT' : 'DUPLICATE',
          copyId ?? intent.tripId,
          copyId == null ? intent.base : 0,
          DateTime.fromMillisecondsSinceEpoch(intent.issuedAt, isUtc: true),
          intent.digest,
        ),
      );
      if (binding != null) return EditOutcome(binding);
      final existing = await db
          .runTransaction(
            (transaction) async {
              final entry = (await transaction.get(target)).data();
              if (entry != null) return result(intent, entry);
              if (copyId != null) {
                final receipt = (await transaction.get(
                  db.doc('users/$uid/tripOperations/${intent.id}'),
                )).data();
                if (receipt != null) {
                  if (receipt['targetId'] != copyId ||
                      receipt['kind'] != 'DUPLICATE' ||
                      receipt['revision'] != 1 ||
                      receipt['digest'] != intent.digest ||
                      receipt['issuedAt'] != intent.issuedAt) {
                    return const EditOutcome('changed-intent');
                  }
                  final copied = (await transaction.get(
                    db.doc('tripMeta/$copyId'),
                  )).data();
                  return ['OPEN', 'CLOSED'].contains(copied?['state'])
                      ? const EditOutcome('confirmed', revision: 1)
                      : const EditOutcome('unavailable');
                }
              }
              if (DateTime.now().millisecondsSinceEpoch - intent.issuedAt >
                  86400000) {
                return const EditOutcome('expired');
              }
              transaction.set(target, {
                'status': 'pending',
                'tripId': intent.tripId,
                'base': intent.base,
                'issuedAt': intent.issuedAt,
                'digest': intent.digest,
                'changes': intent.changes,
              });
              return null;
            },
            timeout: const Duration(seconds: 7),
            maxAttempts: 2,
          )
          .timeout(const Duration(seconds: 9));
      if (existing != null) return existing;
      await processPending?.call(intent.id);
      final judged = await target
          .snapshots(includeMetadataChanges: true)
          .where(
            (snapshot) =>
                !snapshot.metadata.hasPendingWrites &&
                !snapshot.metadata.isFromCache,
          )
          .map((snapshot) => result(intent, snapshot.data()))
          .where((outcome) => outcome != null)
          .timeout(const Duration(seconds: 8))
          .first;
      return judged!;
    } on TimeoutException {
      return const EditOutcome('unknown');
    } catch (error) {
      try {
        final current = await target
            .get(const GetOptions(source: Source.server))
            .timeout(const Duration(seconds: 4));
        final terminal = result(intent, current.data());
        if (terminal != null) return terminal;
        if (current.exists) return const EditOutcome('unknown');
      } catch (_) {
        // Outcomes remain unknown until the authority is reachable again.
      }
      return EditOutcome(
        error is FirebaseException &&
                (error.code == 'permission-denied' ||
                    error.code == 'unauthenticated')
            ? 'unavailable'
            : 'unknown',
      );
    }
  }

}
