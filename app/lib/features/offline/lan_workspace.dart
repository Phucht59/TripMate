import 'dart:convert';
import 'dart:math';

import '../discovery/repository.dart';
import '../trips/edit_repository.dart';
import '../trips/editing.dart';
import '../trips/repository.dart';
import 'lan_catalog.dart';
import 'lan_pilot.dart';

typedef LocalPlanEdit = TripData Function(String tripId, TripData input);

class LanWorkspace
    implements
        TripRepository,
        TripNoteRepository,
        TripEditRepository,
        DiscoveryRepository {
  LanWorkspace(
    this.store,
    this.release,
    this.editor, {
    DateTime Function()? now,
  }) : now = now ?? DateTime.now;

  final LanPilotStore store;
  final LanCatalog release;
  final Future<LocalPlanEdit> Function() editor;
  final DateTime Function() now;
  static final _random = Random.secure();
  static const _alphabet =
      'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  static const _pageSize = 20;

  static String _id() => List.generate(
    20,
    (_) => _alphabet[_random.nextInt(_alphabet.length)],
  ).join();

  static TripData _empty() => {
    'schema': 2,
    'trips': <String, dynamic>{},
    'bookmarks': <String, dynamic>{},
    'receipts': <String, dynamic>{},
  };

  static TripData _decode(String? value) {
    if (value == null) return _empty();
    final data = asRow(jsonDecode(value));
    if (data['schema'] == 1) {
      final old = LanPilotTrips.decodeLegacy(value);
      final demo = LanPilotTrips.legacyPlan(old);
      const id = LanPilotTrips.tripId;
      final state = _empty();
      state['trips'][id] = {
        'meta': {...demo.trip.data, 'createdAt': 0},
        'plan': {
          'schema': 2,
          'tripId': id,
          'days': demo.days,
          'unscheduled': demo.unscheduled,
        },
      };
      for (final entry in asRow(old['receipts']).entries) {
        state['receipts'][entry.key] = {
          ...asRow(entry.value),
          'targetId': id,
          'kind': 'EDIT',
        };
      }
      return state;
    }
    if (data['schema'] != 2 ||
        [
          'trips',
          'bookmarks',
          'receipts',
        ].any((key) => data[key] is! TripData)) {
      throw const FormatException('Unsupported TripMate device workspace');
    }
    return data;
  }

  Future<bool> exists() async {
    final value = await store.read();
    if (value == null) return false;
    _decode(value);
    return true;
  }

  Future<void> initialize({bool demo = false}) => demo
      ? LanPilotTrips(store).prepare(now: now())
      : store.change((value) => value == null ? jsonEncode(_empty()) : null);

  Future<TripData> _state() async => _decode(await store.read());

  // All write outcomes are returned after IndexedDB completes the transaction.
  Future<T> _mutate<T>(T Function(TripData, void Function()) action) async {
    late T result;
    await store.change((value) {
      final state = _decode(value);
      var dirty = false;
      result = action(state, () => dirty = true);
      return dirty ? jsonEncode(state) : null;
    });
    return result;
  }

  @override
  Future<List<DestinationChoice>> destinations() async => [
    for (final row in (await release.browse()).destinations)
      DestinationChoice(row['id'] as String, row['name'] as String),
  ];

  @override
  Future<TripSource?> preview(String key) => release.preview(key);

  @override
  Future<TripPage> list({Object? after}) async {
    final records = asRow((await _state())['trips']);
    final summaries =
        [
          for (final entry in records.entries)
            TripSummary(entry.key, asRow(entry.value['meta'])),
        ]..sort((a, b) {
          final date = (b.data['createdAt'] as int).compareTo(
            a.data['createdAt'] as int,
          );
          return date == 0 ? b.id.compareTo(a.id) : date;
        });
    final start = after == null
        ? 0
        : summaries.indexWhere((trip) => trip.id == after) + 1;
    final items = summaries.skip(start).take(_pageSize).toList();
    return TripPage(
      items,
      start + items.length < summaries.length ? items.last.id : null,
    );
  }

  @override
  Future<TripPlan?> read(String id) async {
    final record = (await _state())['trips'][id];
    if (record == null) return null;
    final plan = asRow(record['plan']);
    return TripPlan(
      TripSummary(id, asRow(record['meta'])),
      plan['days'] as List,
      unscheduled: plan['unscheduled'] as List,
    );
  }

  @override
  Future<Map<String?, String>> readPrivateNotes(TripSummary trip) async {
    final record = (await _state())['trips'][trip.id];
    if (record == null || record['meta']['revision'] != trip.revision) {
      throw const TripSnapshotStale();
    }
    return decodeTripNotes(record['notes']);
  }

  @override
  TripOperation newCreation() =>
      TripOperation(_id(), _id(), 'CREATE', now().toUtc());

  @override
  TripOperation newLifecycle(TripSummary trip, {required bool remove}) =>
      TripOperation(
        _id(),
        trip.id,
        remove ? 'DELETE' : 'CLOSE',
        now().toUtc(),
        baseRevision: trip.revision,
      );

  bool _expired(int issuedAt) {
    final clock = now().millisecondsSinceEpoch;
    return issuedAt < clock - 86400000 || issuedAt > clock + 120000;
  }

  static TripData _receipt(
    String kind,
    String target,
    int base,
    int issuedAt,
    String digest,
  ) => {
    'kind': kind,
    'targetId': target,
    'base': base,
    'issuedAt': issuedAt,
    'digest': digest,
    'revision': base + 1,
  };

  bool _valid(TripDraft draft) =>
      draft.title.isNotEmpty &&
      draft.title.trim() == draft.title &&
      draft.title.length <= 120 &&
      zones.contains(draft.zone) &&
      (draft.startDay == null ||
          draft.startDay! >= earliestTripDay &&
              draft.startDay! <= latestTripStartDay);

  @override
  Future<TripCommandStatus> create(
    TripOperation operation,
    TripDraft draft,
  ) async {
    if (operation.kind != 'CREATE' ||
        operation.baseRevision != 0 ||
        !_valid(draft)) {
      return TripCommandStatus.unavailable;
    }
    final input = {
      'title': draft.title,
      'destinationId': draft.destination.id,
      'destinationName': draft.destination.name,
      'zone': draft.zone,
      'startDay': draft.startDay,
      'origin': draft.source?.origin,
    };
    final receipt = _receipt(
      operation.kind,
      operation.targetId,
      0,
      operation.issuedAt.millisecondsSinceEpoch,
      canonicalEdit(input),
    );
    try {
      // A loaded local release is fixed for this app build. Capture any failure
      // so a recorded operation can still be reconciled without the catalog.
      final source = draft.source;
      TripSource? current;
      var eligible = false;
      var catalogFailed = false;
      try {
        if (source == null) {
          eligible = (await destinations()).any(
            (choice) =>
                choice.id == draft.destination.id &&
                choice.name == draft.destination.name,
          );
        } else {
          current = await preview(source.key);
          eligible =
              current != null &&
              current.digest == source.digest &&
              current.release == source.release &&
              current.version == source.version &&
              canonicalEdit(current.origin) == canonicalEdit(source.origin) &&
              current.destination.id == draft.destination.id &&
              current.destination.name == draft.destination.name;
        }
      } catch (_) {
        catalogFailed = true;
      }
      return await _mutate((state, changed) {
        final trips = state['trips'] as TripData;
        final receipts = state['receipts'] as TripData;
        if (receipts[operation.id] case final Map existing) {
          return canonicalEdit(existing) != canonicalEdit(receipt)
              ? TripCommandStatus.conflict
              : trips.containsKey(operation.targetId)
              ? TripCommandStatus.confirmed
              : TripCommandStatus.unavailable;
        }
        if (_expired(receipt['issuedAt'] as int)) {
          return TripCommandStatus.expired;
        }
        if (catalogFailed) return TripCommandStatus.unknown;
        if (!eligible || trips.containsKey(operation.targetId)) {
          return TripCommandStatus.unavailable;
        }
        final seedDays =
            current?.days ??
            [
              {'label': 'Start planning', 'stops': []},
            ];
        final id = operation.targetId;
        trips[id] = {
          'meta': {
            ...input,
            'state': 'OPEN',
            'revision': 1,
            'createdAt': now().millisecondsSinceEpoch,
          },
          'plan': {
            'schema': 2,
            'tripId': id,
            'unscheduled': [],
            'days': [
              for (final (day, row) in seedDays.indexed)
                {
                  'id': '$id:d$day',
                  'label': row['label'],
                  'stops': [
                    for (final (stop, item) in (row['stops'] as List).indexed)
                      {
                        'id': '$id:d$day:i$stop',
                        ...asRow(item),
                        'mode': 'UNSCHEDULED',
                        'minute': null,
                        'duration': null,
                        'anchorDay': null,
                        'anchorZone': null,
                        'instant': null,
                      },
                  ],
                },
            ],
          },
        };
        receipts[operation.id] = receipt;
        changed();
        return TripCommandStatus.confirmed;
      });
    } catch (_) {
      return TripCommandStatus.unknown;
    }
  }

  @override
  Future<TripCommandStatus> changeLifecycle(TripOperation operation) async {
    if (operation.kind != 'CLOSE') return TripCommandStatus.unavailable;
    final receipt = _receipt(
      operation.kind,
      operation.targetId,
      operation.baseRevision,
      operation.issuedAt.millisecondsSinceEpoch,
      '',
    );
    try {
      return await _mutate((state, changed) {
        final meta = state['trips'][operation.targetId]?['meta'];
        if (meta == null) return TripCommandStatus.unavailable;
        final receipts = state['receipts'] as TripData;
        if (receipts[operation.id] case final Map existing) {
          return canonicalEdit(existing) == canonicalEdit(receipt)
              ? TripCommandStatus.confirmed
              : TripCommandStatus.conflict;
        }
        if (_expired(receipt['issuedAt'] as int)) {
          return TripCommandStatus.expired;
        }
        if (meta['revision'] != operation.baseRevision) {
          return TripCommandStatus.conflict;
        }
        if (meta['state'] != 'OPEN') return TripCommandStatus.unavailable;
        meta['state'] = 'CLOSED';
        meta['revision'] = operation.revision;
        receipts[operation.id] = receipt;
        changed();
        return TripCommandStatus.confirmed;
      });
    } catch (_) {
      return TripCommandStatus.unknown;
    }
  }

  @override
  EditSubmission begin(EditDraft draft) => EditSubmission(
    _id(),
    draft.base.trip.id,
    draft.base.trip.revision,
    now().millisecondsSinceEpoch,
    asRows(jsonDecode(jsonEncode(draft.changes))),
  );

  @override
  Future<EditOutcome> submit(EditSubmission intent) async {
    final changes = intent.changes;
    final copyId = intent.duplicateTarget;
    if (intent.itemPosition != null ||
        changes.isEmpty ||
        changes.length > 50 ||
        jsonEncode(changes).length > 24000) {
      return const EditOutcome('invalid-edit');
    }
    final receipt = _receipt(
      copyId == null ? 'EDIT' : 'DUPLICATE',
      copyId ?? intent.tripId,
      copyId == null ? intent.base : 0,
      intent.issuedAt,
      intent.digest,
    );
    try {
      LocalPlanEdit? apply;
      var catalogFailed = false;
      var originCurrent = false;
      final places = <List<dynamic>>[];
      try {
        apply = await editor();
      } catch (_) {
        // A previous receipt can still be reconciled without the reducer.
      }
      try {
        final Iterable<dynamic> candidates;
        if (copyId == null) {
          candidates = changes.where((row) => row['type'] == 'add-item');
        } else {
          final source = await read(intent.tripId);
          candidates = [
            if (source != null) ...[
              for (final day in source.days) ...day['stops'] as List,
              ...source.unscheduled,
            ],
          ];
          if (source?.trip.origin case final origin?) {
            final active = await preview(origin['key'] as String);
            originCurrent =
                active != null &&
                canonicalEdit(active.origin) == canonicalEdit(origin);
          }
        }
        final ids = candidates
            .map((row) => row['placeId'])
            .whereType<String>()
            .toSet();
        for (final id in ids) {
          final place = await release.placeForPlan(id);
          if (place != null) places.add([id, place]);
        }
      } catch (_) {
        catalogFailed = true;
      }
      return await _mutate((state, changed) {
        final trips = state['trips'] as TripData;
        final receipts = state['receipts'] as TripData;
        if (receipts[intent.id] case final Map existing) {
          if (canonicalEdit(existing) != canonicalEdit(receipt)) {
            return const EditOutcome('changed-intent');
          }
          return trips.containsKey(copyId ?? intent.tripId)
              ? EditOutcome('confirmed', revision: receipt['revision'] as int)
              : const EditOutcome('unavailable');
        }
        final record = trips[intent.tripId];
        if (record == null) return const EditOutcome('unavailable');
        final meta = record['meta'];
        if (meta['state'] != 'OPEN') return const EditOutcome('unavailable');
        if (meta['revision'] != intent.base) {
          return const EditOutcome('conflict');
        }
        if (_expired(intent.issuedAt)) return const EditOutcome('expired');
        if (apply == null) return const EditOutcome('planner-unavailable');
        if (catalogFailed) return const EditOutcome('catalog-unavailable');
        final edits = apply(intent.tripId, {
          'meta': meta,
          'plan': record['plan'],
          'changes': changes,
          'places': places,
          'notes': record['notes'],
          'originCurrent': originCurrent,
        });
        if (edits['error'] case final String code) return EditOutcome(code);
        if (copyId != null) {
          if (trips.containsKey(copyId)) {
            return const EditOutcome('changed-intent');
          }
          final copied = asRow(edits['duplicate']);
          trips[copyId] = {
            'meta': {
              ...asRow(copied['meta']),
              'createdAt': now().millisecondsSinceEpoch,
            },
            'plan': copied['plan'],
          };
          receipts[intent.id] = receipt;
          changed();
          return const EditOutcome('confirmed', revision: 1);
        }
        final revision = intent.base + 1;
        meta['revision'] = revision;
        meta['zone'] = edits['zone'];
        meta['startDay'] = edits['startDay'];
        if (edits['details'] case final Map details) {
          (meta as TripData).addAll(asRow(details));
        }
        record['plan'] = edits['plan'];
        if (edits['notes'] case final List notes) {
          if (notes.isEmpty) {
            record.remove('notes');
          } else {
            record['notes'] = notes;
          }
        }
        receipts[intent.id] = receipt;
        changed();
        return EditOutcome('confirmed', revision: revision);
      });
    } catch (_) {
      return const EditOutcome('unknown');
    }
  }

  @override
  String get profileId => 'device-local';

  @override
  Future<Catalog> catalog() => release.browse();

  @override
  Future<TargetResult> resolve(ContentRef ref) => release.resolve(ref);

  @override
  Future<bool> isSaved(ContentRef ref) async =>
      ((await _state())['bookmarks'] as TripData).containsKey(ref.key);

  @override
  Future<void> setSaved(ContentRef ref, bool saved) async {
    final eligible =
        !saved || (await resolve(ref)).status == TargetStatus.available;
    await _mutate((state, changed) {
      final savedItems = state['bookmarks'] as TripData;
      if (saved) {
        if (savedItems.containsKey(ref.key)) return;
        if (!eligible) throw StateError('Source unavailable');
        savedItems[ref.key] = ref.bookmarkFields;
        changed();
      } else if (savedItems.remove(ref.key) != null) {
        changed();
      }
    });
  }

  @override
  Future<ContentPage<SavedItem>> bookmarks({
    ContentKind? kind,
    Object? cursor,
  }) async {
    final bookmarks = (await _state())['bookmarks'] as TripData;
    final refs = bookmarks.values
        .map((row) => ContentRef.fromBookmark(asRow(row)))
        .where((ref) => kind == null || ref.kind == kind)
        .toList()
        .reversed
        .toList();
    final start = cursor == null
        ? 0
        : refs.indexWhere((ref) => ref.key == cursor) + 1;
    final page = refs.skip(start).take(_pageSize).toList();
    return ContentPage([
      for (final ref in page) SavedItem(ref, await resolve(ref)),
    ], cursor: start + page.length < refs.length ? page.last.key : null);
  }

  @override
  Future<ContentPage<ContentCard>> posts({
    String? author,
    Object? cursor,
  }) async => const ContentPage([]);

  @override
  Future<Data?> profile(String id) async => null;

  @override
  Future<void> withdrawPost(String id) async =>
      throw UnsupportedError('No posts in this workspace');
}
