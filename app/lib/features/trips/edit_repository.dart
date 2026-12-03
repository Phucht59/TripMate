import 'dart:async';
import 'dart:convert';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:crypto/crypto.dart';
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

  String get digest {
    final position = itemPosition;
    if (position == null) return operationDigest(changes);
    String hash(String value) => sha256.convert(utf8.encode(value)).toString();
    final command = changes.single;
    return hash(
      'rename-item-v1|${position.day}|${position.stop}|'
      '${hash(command['id'] as String)}|${hash(command['title'] as String)}',
    );
  }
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
    this.fixture = true,
  });
  final FirebaseFirestore db;
  final String uid;
  final OperationJournal? journal;
  final bool fixture;

  CollectionReference<TripData> get intents =>
      db.collection('users/$uid/editIntents');

  @override
  EditSubmission begin(EditDraft draft) => EditSubmission(
    (fixture ? intents : db.collection('users/$uid/tripOperations')).doc().id,
    draft.base.trip.id,
    draft.base.trip.revision,
    DateTime.now().millisecondsSinceEpoch,
    asRows(jsonDecode(jsonEncode(draft.changes))),
    itemPosition: fixture ? null : _renamePosition(draft),
  );

  ({int day, int stop})? _renamePosition(EditDraft draft) {
    if (draft.changes.length != 1) return null;
    final id = draft.changes.single['id'];
    for (final (day, row) in draft.base.days.indexed) {
      for (final (stop, _) in (row['stops'] as List).indexed) {
        if (draft.base.itemId(day, stop) == id) return (day: day, stop: stop);
      }
    }
    return null;
  }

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
    if (!fixture) return _submitRename(intent);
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

  Future<EditOutcome> _submitRename(EditSubmission intent) async {
    final position = intent.itemPosition;
    final recovery = journal;
    if (position == null || recovery == null || intent.changes.length != 1) {
      return const EditOutcome('invalid-edit');
    }
    final command = intent.changes.single;
    final itemId = command['id'];
    final title = command['title'];
    if (command.length != 4 ||
        command['type'] != 'edit-item' ||
        !command.containsKey('timing') ||
        command['timing'] != null ||
        itemId is! String ||
        title is! String ||
        title.isEmpty ||
        title.length > 120 ||
        title.trim() != title) {
      return const EditOutcome('invalid-edit');
    }
    final trips = FirestoreTrips(db, uid);
    final receipt = trips.receipt(intent.id);
    final header = trips.meta(intent.tripId);
    final itinerary = trips.plan(intent.tripId);
    final revision = intent.base + 1;
    final digest = intent.digest;
    EditOutcome? outcome(TripData? entry) {
      if (entry == null) return null;
      return entry['targetId'] == intent.tripId &&
              entry['kind'] == 'EDIT' &&
              entry['revision'] == revision &&
              entry['issuedAt'] == intent.issuedAt &&
              entry['digest'] == digest
          ? EditOutcome('confirmed', revision: revision)
          : const EditOutcome('changed-intent');
    }

    var addressedView = false;
    Future<EditOutcome> commit({required bool lookupView}) {
      return db
          .runTransaction(
            (tx) async {
              final existing = outcome((await tx.get(receipt)).data());
              if (existing != null) return existing;
              final meta = (await tx.get(header)).data();
              if (meta?['state'] != 'OPEN' || meta?['ownerId'] != uid) {
                return const EditOutcome('unavailable');
              }
              if (meta!['revision'] != intent.base) {
                return const EditOutcome('conflict');
              }
              final plan = (await tx.get(itinerary)).data();
              if (plan == null || plan['revision'] != meta['planRevision']) {
                return const EditOutcome('unavailable');
              }
              final days = asRows(plan['days']);
              final day = days[position.day];
              final stops = asRows(day['stops']);
              final stop = stops[position.stop];
              final dayId = day['id'] ?? '${intent.tripId}:d${position.day}';
              if ((stop['id'] ?? '$dayId:i${position.stop}') != itemId ||
                  stop['title'] == title) {
                return const EditOutcome('invalid-edit');
              }
              if (lookupView) {
                final links = await db
                    .collection('tripShareBindings')
                    .where('trip', isEqualTo: intent.tripId)
                    .limit(1)
                    .get(FirestoreTrips.server)
                    .timeout(const Duration(seconds: 3));
                if (links.metadata.isFromCache ||
                    links.metadata.hasPendingWrites) {
                  return const EditOutcome('unknown');
                }
                addressedView = links.docs.isNotEmpty;
                if (addressedView) {
                  final view = db
                      .collection('tripShareViews')
                      .doc(links.docs.single.id);
                  tx.update(view, {'revision': FieldValue.increment(1)});
                }
              }
              stop['title'] = title;
              day['stops'] = stops;
              tx.update(itinerary, {'days': days, 'revision': revision});
              tx.update(header, {
                'revision': revision,
                'planRevision': revision,
                'lastOperationId': intent.id,
                'updatedAt': FieldValue.serverTimestamp(),
              });
              tx.set(receipt, {
                'targetId': intent.tripId,
                'kind': 'EDIT',
                'revision': revision,
                'issuedAt': intent.issuedAt,
                'committedAt': FieldValue.serverTimestamp(),
                'dayIndex': position.day,
                'stopIndex': position.stop,
                'digest': digest,
              });
              return EditOutcome('confirmed', revision: revision);
            },
            timeout: const Duration(seconds: 7),
            maxAttempts: 2,
          )
          .timeout(const Duration(seconds: 9));
    }

    try {
      final binding = await recovery.record(
        RecoveryIntent(
          intent.id,
          'EDIT',
          intent.tripId,
          intent.base,
          DateTime.fromMillisecondsSinceEpoch(intent.issuedAt, isUtc: true),
          digest,
        ),
      );
      if (binding != null) return EditOutcome(binding);
      try {
        return await commit(lookupView: true);
      } on FirebaseException catch (error) {
        if (!['permission-denied', 'not-found'].contains(error.code)) rethrow;
        // A grant may have appeared during lookup, or its projection was removed.
        // Rules require every existing projection to advance in the same commit.
        return await commit(lookupView: !addressedView);
      }
    } on TimeoutException {
      return const EditOutcome('unknown');
    } catch (error) {
      try {
        final current = await receipt
            .get(FirestoreTrips.server)
            .timeout(const Duration(seconds: 4));
        if (!current.metadata.hasPendingWrites &&
            !current.metadata.isFromCache) {
          final existing = outcome(current.data());
          if (existing != null) return existing;
        }
      } catch (_) {
        // The same operation can be checked again after reconnect.
      }
      return EditOutcome(
        error is FirebaseException &&
                ['permission-denied', 'unauthenticated'].contains(error.code)
            ? 'unavailable'
            : 'unknown',
      );
    }
  }
}
