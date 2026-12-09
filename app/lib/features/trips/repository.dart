import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/pilot_diagnostics.dart';
import '../privacy/recovery.dart';
import 'sync.dart';

final tripsProvider = Provider<TripRepository?>((ref) => null);
typedef TripData = Map<String, dynamic>;

const zones = [
  'Etc/UTC',
  'Europe/Lisbon',
  'Asia/Ho_Chi_Minh',
  'America/New_York',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Europe/London',
  'America/Los_Angeles',
];
const earliestTripDay = 18262;
const latestTripStartDay = 47475;

int civilDay(DateTime value) =>
    DateTime.utc(value.year, value.month, value.day).millisecondsSinceEpoch ~/
    Duration.millisecondsPerDay;

DateTime civilDate(int day) => DateTime.utc(1970).add(Duration(days: day));

class DestinationChoice {
  const DestinationChoice(this.id, this.name);
  final String id;
  final String name;
}

class TripSource {
  const TripSource(this.data);
  final TripData data;
  String get key => data['key'] as String;
  String get title => data['title'] as String;
  String get version => data['version'] as String;
  String get kind => data['kind'] as String;
  String get release => data['releaseId'] as String;
  String get digest => data['digest'] as String;
  DestinationChoice get destination => DestinationChoice(
    data['destinationId'] as String,
    data['destinationName'] as String,
  );
  List<dynamic> get days => data['days'] as List;
  TripData get origin => {
    for (final field in [
      'releaseId',
      'key',
      'digest',
      'version',
      'kind',
      'sourceId',
      'rightsVersion',
      'policy',
      'title',
      'attribution',
    ])
      field: data[field],
  };
}

class TripSummary {
  const TripSummary(this.id, this.data);
  final String id;
  final TripData data;
  String get title => data['title'] as String;
  String get description => data['description'] as String? ?? '';
  String get state => data['state'] as String;
  String get destination => data['destinationName'] as String;
  String get zone => data['zone'] as String;
  int get revision => data['revision'] as int;
  int? get startDay => data['startDay'] as int?;
  TripData? get origin => (data['origin'] as Map?)?.cast<String, dynamic>();
  bool get closed => state == 'CLOSED';
}

class TripPlan {
  const TripPlan(this.trip, this.days, {this.unscheduled = const []});
  final TripSummary trip;
  final List<dynamic> days;
  final List<dynamic> unscheduled;
  DateTime? dateAt(int ordinal) =>
      trip.startDay == null ? null : civilDate(trip.startDay! + ordinal);
  String dayId(int ordinal) =>
      days[ordinal]['id'] as String? ?? '${trip.id}:d$ordinal';
  String itemId(int day, int ordinal) =>
      days[day]['stops'][ordinal]['id'] as String? ?? '${dayId(day)}:i$ordinal';
}

class TripSnapshotStale implements Exception {
  const TripSnapshotStale();
}

class TripDraft {
  const TripDraft(
    this.title,
    this.destination,
    this.zone,
    this.startDay, {
    this.source,
    this.dayCount = 1,
  });
  final String title;
  final DestinationChoice destination;
  final String zone;
  final int? startDay;
  final TripSource? source;

  /// Number of days in a new blank itinerary; copied sources retain their days.
  final int dayCount;

  bool matches(TripData trip) {
    final actual = (trip['origin'] as Map?)?.cast<String, dynamic>();
    final expected = source?.origin;
    return trip['title'] == title &&
        trip['destinationId'] == destination.id &&
        trip['destinationName'] == destination.name &&
        trip['zone'] == zone &&
        trip['startDay'] == startDay &&
        (source != null || (trip['initialDayCount'] ?? 1) == dayCount) &&
        (expected == null
            ? actual == null
            : actual != null &&
                  actual.length == expected.length &&
                  expected.entries.every(
                    (entry) => actual[entry.key] == entry.value,
                  ));
  }
}

class TripOperation {
  const TripOperation(
    this.id,
    this.targetId,
    this.kind,
    this.issuedAt, {
    this.baseRevision = 0,
  });
  final String id;
  final String targetId;
  final String kind;
  final DateTime issuedAt;
  final int baseRevision;
  int get revision => baseRevision + 1;

  bool matches(TripData receipt) =>
      receipt['targetId'] == targetId &&
      receipt['kind'] == kind &&
      receipt['revision'] == revision &&
      receipt['issuedAt'] == Timestamp.fromDate(issuedAt);
}

enum TripCommandStatus { confirmed, unavailable, conflict, expired, unknown }

class TripPage {
  const TripPage(this.trips, this.next);
  final List<TripSummary> trips;
  final Object? next;
}

abstract interface class TripRepository {
  Future<List<DestinationChoice>> destinations();
  Future<TripSource?> preview(String key);
  Future<TripPage> list({Object? after});
  Future<TripPlan?> read(String id);
  TripOperation newCreation();
  TripOperation newLifecycle(TripSummary trip, {required bool remove});
  Future<TripCommandStatus> create(TripOperation operation, TripDraft draft);
  Future<TripCommandStatus> changeLifecycle(TripOperation operation);
}

abstract interface class TripNoteRepository {
  Future<Map<String?, String>> readPrivateNotes(TripSummary trip);
}

abstract interface class TripListWatchRepository {
  Stream<void> watchTripListChanges();
  Stream<List<TripSummary>> watchTripListPage(Object after);
}

Map<String?, String> decodeTripNotes(Object? notes) => {
  for (final row in notes as List? ?? const [])
    row['itemId'] as String?: row['text'] as String,
};

class FirestoreTrips
    implements TripRepository, TripNoteRepository, TripListWatchRepository {
  const FirestoreTrips(this.db, this.uid, {this.journal, this.fixture = true});
  final FirebaseFirestore db;
  final String uid;
  final OperationJournal? journal;
  final bool fixture;
  static const server = GetOptions(source: Source.server);
  static const serverReadDeadline = Duration(seconds: 5);
  static const size = 20;

  DocumentReference<TripData> get pointer => db.doc('catalog/current');
  DocumentReference<TripData> meta(String id) => db.doc('tripMeta/$id');
  DocumentReference<TripData> plan(String id) => db.doc('tripPlans/$id');
  DocumentReference<TripData> receipt(String id) =>
      db.doc('users/$uid/tripOperations/$id');
  DocumentReference<TripData> sourceRef(String release, String key) =>
      db.doc('catalogReleases/$release/tripSources/$key');

  @override
  Stream<void> watchTripListChanges() => db
      .collection('tripMeta')
      .where('ownerId', isEqualTo: uid)
      .where('state', whereIn: ['OPEN', 'CLOSED'])
      .orderBy('createdAt', descending: true)
      .orderBy(FieldPath.documentId, descending: true)
      .limit(size)
      .snapshots(includeMetadataChanges: true)
      .where(
        (snapshot) =>
            !snapshot.metadata.isFromCache &&
            !snapshot.metadata.hasPendingWrites,
      )
      .map((_) {});

  @override
  Stream<List<TripSummary>> watchTripListPage(Object after) => db
      .collection('tripMeta')
      .where('ownerId', isEqualTo: uid)
      .where('state', whereIn: ['OPEN', 'CLOSED'])
      .orderBy('createdAt', descending: true)
      .orderBy(FieldPath.documentId, descending: true)
      .startAfterDocument(after as DocumentSnapshot<TripData>)
      .limit(size)
      .snapshots(includeMetadataChanges: true)
      .where(
        (snapshot) =>
            !snapshot.metadata.isFromCache &&
            !snapshot.metadata.hasPendingWrites,
      )
      .map(
        (snapshot) => [
          for (final doc in snapshot.docs) TripSummary(doc.id, doc.data()),
        ],
      );

  Stream<TripRevision> watchRevision(String id) =>
      meta(id).snapshots(includeMetadataChanges: true).map((snapshot) {
        final header = snapshot.data();
        pilotTrace(
          'tripRevision',
          'snapshot',
          metadata: snapshot.metadata,
          revision: header?['revision'],
        );
        return tripRevisionFromSnapshot(
          cached: snapshot.metadata.isFromCache,
          pending: snapshot.metadata.hasPendingWrites,
          revision: header?['ownerId'] == uid && visibleHeader(header)
              ? header!['revision'] as int?
              : null,
        );
      }).distinct();

  static bool visibleHeader(TripData? header) =>
      header?['state'] == 'OPEN' || header?['state'] == 'CLOSED';

  @override
  Future<Map<String?, String>> readPrivateNotes(TripSummary trip) async {
    final notes = await db
        .doc('tripPrivate/${trip.id}')
        .get(server)
        .timeout(serverReadDeadline);
    final header = await meta(trip.id).get(server).timeout(serverReadDeadline);
    final current = header.data();
    final data = notes.data();
    if (notes.metadata.isFromCache ||
        notes.metadata.hasPendingWrites ||
        header.metadata.isFromCache ||
        header.metadata.hasPendingWrites ||
        !visibleHeader(current) ||
        current?['ownerId'] != uid ||
        current?['revision'] != trip.revision ||
        (data != null &&
            (data['tripId'] != trip.id ||
                (data['revision'] as int) > trip.revision))) {
      throw const TripSnapshotStale();
    }
    return decodeTripNotes(data?['notes']);
  }

  @override
  Future<List<DestinationChoice>> destinations() async {
    final release = (await pointer.get(server)).data()?['releaseId'];
    if (release == null) return [];
    final result = await db
        .collection('catalogReleases/$release/destinations')
        .orderBy('name')
        .limit(size)
        .get(server);
    return [
      for (final row in result.docs)
        DestinationChoice(row.id, row.data()['name'] as String),
    ];
  }

  @override
  Future<TripSource?> preview(String key) async {
    try {
      final release =
          (await pointer.get(server)).data()?['releaseId'] as String?;
      if (release == null) return null;
      final data = (await sourceRef(release, key).get(server)).data();
      return data == null ? null : TripSource(data);
    } on FirebaseException catch (error) {
      if (error.code == 'permission-denied') return null;
      rethrow;
    }
  }

  @override
  Future<TripPage> list({Object? after}) async {
    Query<TripData> query = db
        .collection('tripMeta')
        .where('ownerId', isEqualTo: uid)
        .where('state', whereIn: ['OPEN', 'CLOSED'])
        .orderBy('createdAt', descending: true)
        .orderBy(FieldPath.documentId, descending: true);
    if (after != null) {
      query = query.startAfterDocument(after as DocumentSnapshot<TripData>);
    }
    final result = await pilotQuery(
      'tripList',
      query.limit(size).get(server).timeout(serverReadDeadline),
    );
    if (result.metadata.isFromCache || result.metadata.hasPendingWrites) {
      throw const TripSnapshotStale();
    }
    return TripPage([
      for (final row in result.docs) TripSummary(row.id, row.data()),
    ], result.docs.length == size ? result.docs.last : null);
  }

  @override
  Future<TripPlan?> read(String id) async {
    if (!RegExp(r'^[A-Za-z0-9]{20}$').hasMatch(id)) return null;
    try {
      for (var attempt = 0; attempt < 3; attempt++) {
        final metadata = await pilotDocument(
          'tripMeta',
          meta(id).get(server).timeout(serverReadDeadline),
        );
        if (metadata.metadata.isFromCache ||
            metadata.metadata.hasPendingWrites) {
          continue;
        }
        final header = metadata.data();
        if (!visibleHeader(header) || header?['ownerId'] != uid) return null;
        final itinerary = await pilotDocument(
          'tripPlan',
          plan(id).get(server).timeout(serverReadDeadline),
        );
        if (itinerary.metadata.isFromCache ||
            itinerary.metadata.hasPendingWrites) {
          continue;
        }
        final details = itinerary.data();
        if (details == null) return null;
        if (header!['planRevision'] == details['revision']) {
          final latest = await pilotDocument(
            'tripMetaRecheck',
            meta(id).get(server).timeout(serverReadDeadline),
          );
          if (latest.metadata.isFromCache || latest.metadata.hasPendingWrites) {
            continue;
          }
          final confirmed = latest.data();
          if (!visibleHeader(confirmed) || confirmed?['ownerId'] != uid) {
            return null;
          }
          if (confirmed!['revision'] != header['revision'] ||
              confirmed['planRevision'] != header['planRevision']) {
            continue;
          }
          pilotTrace('tripPlan', 'confirmed', revision: confirmed['revision']);
          return TripPlan(
            TripSummary(id, confirmed),
            details['days'] as List,
            unscheduled: details['unscheduled'] as List? ?? const [],
          );
        }
      }
      throw const TripSnapshotStale();
    } on FirebaseException catch (error) {
      if (error.code == 'permission-denied') return null;
      rethrow;
    }
  }

  TripOperation _operation(String id, String kind, int revision) =>
      TripOperation(
        db.collection('users/$uid/tripOperations').doc().id,
        id,
        kind,
        DateTime.fromMillisecondsSinceEpoch(
          DateTime.now().millisecondsSinceEpoch,
          isUtc: true,
        ),
        baseRevision: revision,
      );

  @override
  TripOperation newCreation() =>
      _operation(db.collection('tripMeta').doc().id, 'CREATE', 0);

  @override
  TripOperation newLifecycle(TripSummary trip, {required bool remove}) =>
      _operation(trip.id, remove ? 'DELETE' : 'CLOSE', trip.revision);

  TripData _receipt(TripOperation operation) => {
    'targetId': operation.targetId,
    'kind': operation.kind,
    'revision': operation.revision,
    'issuedAt': Timestamp.fromDate(operation.issuedAt),
    'committedAt': FieldValue.serverTimestamp(),
  };

  Future<TripCommandStatus> _run(
    TripOperation operation,
    Future<TripCommandStatus> Function(Transaction) command, {
    TripDraft? draft,
  }) async {
    final recovery = journal;
    if (draft != null && recovery != null) {
      final digest = creationDigest({
        'title': draft.title,
        'destinationId': draft.destination.id,
        'destinationName': draft.destination.name,
        'zone': draft.zone,
        'startDay': draft.startDay,
        if (draft.source == null && draft.dayCount != 1)
          'initialDayCount': draft.dayCount,
        'origin': draft.source?.origin,
      });
      try {
        final status = await recovery.record(
          RecoveryIntent(
            operation.id,
            'CREATE',
            operation.targetId,
            0,
            operation.issuedAt,
            digest,
          ),
        );
        if (status == 'changed-intent') return TripCommandStatus.conflict;
        if (status == 'expired') return TripCommandStatus.expired;
      } catch (_) {
        return TripCommandStatus.unknown;
      }
    }
    try {
      return await db.runTransaction(
        command,
        timeout: const Duration(seconds: 12),
        maxAttempts: 2,
      );
    } on FirebaseException catch (error) {
      // A competing transaction can install the same receipt before Rules
      // evaluate this commit. Read that result before reporting a rejection.
      try {
        const timeout = Duration(seconds: 5);
        final recorded = (await receipt(
          operation.id,
        ).get(server).timeout(timeout)).data();
        if (recorded != null) {
          if (!operation.matches(recorded)) return TripCommandStatus.conflict;
          final current = (await meta(
            operation.targetId,
          ).get(server).timeout(timeout)).data();
          return _committed(operation, current, draft);
        }
      } on FirebaseException {
        // The original failure determines the state if the receipt is unavailable.
      } on TimeoutException {
        return TripCommandStatus.unknown;
      }
      return switch (error.code) {
        'permission-denied' ||
        'unauthenticated' ||
        'not-found' => TripCommandStatus.unavailable,
        _ => TripCommandStatus.unknown,
      };
    }
  }

  bool _expired(TripOperation operation) =>
      DateTime.now().toUtc().difference(operation.issuedAt) >
      const Duration(hours: 24);

  TripCommandStatus _committed(
    TripOperation operation,
    TripData? current,
    TripDraft? draft,
  ) {
    if (current == null) return TripCommandStatus.unavailable;
    if (draft != null) {
      if (!['OPEN', 'CLOSED'].contains(current['state'])) {
        return TripCommandStatus.unavailable;
      }
      final original =
          (current['creationIntent'] as Map?)?.cast<String, dynamic>() ??
          current;
      return current['createOperationId'] == operation.id &&
              draft.matches(original)
          ? TripCommandStatus.confirmed
          : TripCommandStatus.conflict;
    }
    final states = operation.kind == 'DELETE'
        ? ['DELETION_PENDING', 'DELETED']
        : ['CLOSED'];
    return states.contains(current['state'])
        ? TripCommandStatus.confirmed
        : TripCommandStatus.unavailable;
  }

  @override
  Future<TripCommandStatus> create(TripOperation operation, TripDraft draft) {
    if (draft.source == null &&
        (draft.dayCount < 1 ||
            draft.dayCount > 7 ||
            (draft.dayCount > 1 && draft.startDay == null))) {
      return Future.value(TripCommandStatus.unavailable);
    }
    return _run(operation, (transaction) async {
      final id = operation.targetId;
      final op = receipt(operation.id);
      final recorded = (await transaction.get(op)).data();
      if (recorded != null) {
        if (!operation.matches(recorded)) return TripCommandStatus.conflict;
        return _committed(
          operation,
          (await transaction.get(meta(id))).data(),
          draft,
        );
      }
      if (_expired(operation)) return TripCommandStatus.expired;
      final source = draft.source;
      final custom = !fixture && source == null && draft.destination.id == 'custom';
      final release = custom ? null : (await transaction.get(pointer)).data()?['releaseId'];
      if (!custom && (release == null || (source != null && release != source.release))) {
        return TripCommandStatus.unavailable;
      }
      if (source != null) {
        final current = (await transaction.get(
          sourceRef(source.release, source.key),
        )).data();
        if (current?['digest'] != source.digest) {
          return TripCommandStatus.unavailable;
        }
      } else if (!custom) {
        final destination = db.doc(
          'catalogReleases/$release/destinations/${draft.destination.id}',
        );
        if ((await transaction.get(destination)).data()?['name'] !=
            draft.destination.name) {
          return TripCommandStatus.unavailable;
        }
      }
      final now = FieldValue.serverTimestamp();
      transaction.set(meta(id), {
        'schema': 1,
        'ownerId': uid,
        'title': draft.title,
        'state': 'OPEN',
        'revision': 1,
        'origin': source?.origin,
        'destinationId': draft.destination.id,
        'destinationName': draft.destination.name,
        'zone': draft.zone,
        'startDay': draft.startDay,
        if (source == null && draft.dayCount != 1)
          'initialDayCount': draft.dayCount,
        'lastOperationId': operation.id,
        'createOperationId': operation.id,
        'createdAt': now,
        'updatedAt': now,
      });
      transaction.set(plan(id), {
        'schema': 1,
        'tripId': id,
        'days':
            source?.days ??
            [
              for (var day = 0; day < draft.dayCount; day++)
                {
                  'label': day == 0 ? 'Start planning' : 'Day ${day + 1}',
                  'stops': [],
                },
            ],
      });
      transaction.set(op, _receipt(operation));
      return TripCommandStatus.confirmed;
    }, draft: draft);
  }

  @override
  Future<TripCommandStatus> changeLifecycle(TripOperation operation) async {
    return _run(operation, (transaction) async {
      final id = operation.targetId;
      final op = receipt(operation.id);
      final recorded = (await transaction.get(op)).data();
      final target = meta(id);
      final previous = (await transaction.get(target)).data();
      if (previous == null) return TripCommandStatus.unavailable;
      final remove = operation.kind == 'DELETE';
      final state = remove ? 'DELETION_PENDING' : 'CLOSED';
      if (recorded != null) {
        if (!operation.matches(recorded)) return TripCommandStatus.conflict;
        return _committed(operation, previous, null);
      }
      if (_expired(operation)) return TripCommandStatus.expired;
      if (!['OPEN', 'CLOSED'].contains(previous['state'])) {
        return TripCommandStatus.unavailable;
      }
      if (previous['revision'] != operation.baseRevision ||
          (!remove && previous['state'] != 'OPEN')) {
        return TripCommandStatus.conflict;
      }
      final next = {
        'state': state,
        'revision': operation.revision,
        'updatedAt': FieldValue.serverTimestamp(),
        'lastOperationId': operation.id,
      };
      if (remove) {
        transaction.set(target, {...next, 'schema': 1, 'ownerId': uid});
      } else {
        transaction.update(target, next);
      }
      transaction.set(op, _receipt(operation));
      return TripCommandStatus.confirmed;
    });
  }
}
