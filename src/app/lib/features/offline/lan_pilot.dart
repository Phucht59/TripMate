import 'dart:convert';
import 'dart:math';

import '../discovery/repository.dart';
import '../trips/edit_repository.dart';
import '../trips/editing.dart';
import '../trips/repository.dart';

abstract interface class LanPilotStore {
  Future<String?> read();
  Future<void> change(String? Function(String?) update);
}

class LanPilotTrips implements TripRepository, TripEditRepository {
  const LanPilotTrips(this.store);
  final LanPilotStore store;
  static const tripId = 'b14-demo-trip';
  static const destination = DestinationChoice('b14-harbor', 'Lumen Harbor');
  static const _titles = ['Walk the quay', 'Visit the lantern garden'];

  Future<void> prepare({DateTime? now}) => store.change(
    (previous) => previous == null
        ? jsonEncode({
            'schema': 1,
            'startDay': civilDay((now ?? DateTime.now()).toUtc()),
            'revision': 1,
            'titles': _titles,
            'receipts': <String, dynamic>{},
          })
        : null,
  );

  static TripData decodeLegacy(String previous) {
    final state = jsonDecode(previous);
    if (state is! Map<String, dynamic> ||
        state['schema'] != 1 ||
        state['startDay'] is! int ||
        state['revision'] is! int ||
        state['titles'] is! List ||
        state['receipts'] is! Map<String, dynamic> ||
        (state['titles'] as List).length != _titles.length ||
        (state['titles'] as List).any((title) => title is! String) ||
        state['revision'] != (state['receipts'] as Map).length + 1) {
      throw const FormatException('Invalid local pilot data');
    }
    return state;
  }

  static TripPlan legacyPlan(TripData state) => TripPlan(
    TripSummary(tripId, {
      'title': 'Lumen Harbor demo',
      'state': 'OPEN',
      'destinationId': destination.id,
      'destinationName': destination.name,
      'zone': 'Etc/UTC',
      'startDay': state['startDay'],
      'revision': state['revision'],
    }),
    [
      for (var i = 0; i < _titles.length; i++)
        {
          'id': '$tripId:d$i',
          'label': i == 0 ? 'Harbor day' : 'Garden day',
          'stops': [
            {
              'id': '$tripId:d$i:i0',
              'title': (state['titles'] as List)[i],
              'placeId': i == 0 ? LanPilotPlaces.placeId : null,
              'mode': 'FLEXIBLE_LOCAL',
              'minute': 600,
              'duration': 60,
              'displayMinute': 600,
              'checkStart': ((state['startDay'] as int) + i) * 1440 + 600,
            },
          ],
        },
    ],
  );

  @override
  Future<TripPlan?> read(String id) async {
    if (id != tripId) return null;
    final value = await store.read();
    return value == null ? null : legacyPlan(decodeLegacy(value));
  }

  @override
  Future<TripPage> list({Object? after}) async {
    final plan = after == null ? await read(tripId) : null;
    return TripPage([if (plan != null) plan.trip], null);
  }

  @override
  EditSubmission begin(EditDraft draft) {
    final random = Random.secure();
    final id = List.generate(
      16,
      (_) => random.nextInt(256).toRadixString(16).padLeft(2, '0'),
    ).join();
    return EditSubmission(
      id,
      draft.base.trip.id,
      draft.base.trip.revision,
      DateTime.now().millisecondsSinceEpoch,
      asRows(jsonDecode(jsonEncode(draft.changes))),
    );
  }

  @override
  Future<EditOutcome> submit(EditSubmission intent) async {
    if (intent.tripId != tripId || intent.changes.length != 1) {
      return const EditOutcome('invalid-edit');
    }
    final command = intent.changes.single;
    final item = command['id'];
    final name = command['title'];
    if (command['type'] != 'edit-item' ||
        command.length != 4 ||
        !command.containsKey('timing') ||
        command['timing'] != null ||
        item is! String ||
        name is! String ||
        name.trim().isEmpty ||
        name.length > 120) {
      return const EditOutcome('invalid-edit');
    }
    final digest = intent.digest;
    var result = const EditOutcome('unavailable');
    await store.change((value) {
      if (value == null) return null;
      final state = decodeLegacy(value);
      final receipts = state['receipts'] as Map<String, dynamic>;
      if (receipts[intent.id] case final Map existing) {
        result =
            existing['digest'] == digest &&
                existing['base'] == intent.base &&
                existing['issuedAt'] == intent.issuedAt
            ? EditOutcome('confirmed', revision: existing['revision'] as int)
            : const EditOutcome('changed-intent');
        return null;
      }
      if (state['revision'] != intent.base) {
        result = const EditOutcome('conflict');
        return null;
      }
      final draft = EditDraft(legacyPlan(state));
      if (!draft.apply(command)) {
        result = const EditOutcome('invalid-edit');
        return null;
      }
      if (receipts.length >= 256) return null;
      final titles = [
        for (final day in draft.days)
          ((day['stops'] as List).single as Map)['title'],
      ];
      // A repeated title under a new ID has no effect on this local trip.
      if (jsonEncode(titles) == jsonEncode(state['titles'])) {
        result = const EditOutcome('invalid-edit');
        return null;
      }
      final revision = intent.base + 1;
      receipts[intent.id] = {
        'base': intent.base,
        'issuedAt': intent.issuedAt,
        'digest': digest,
        'revision': revision,
      };
      result = EditOutcome('confirmed', revision: revision);
      return jsonEncode({...state, 'revision': revision, 'titles': titles});
    });
    // The browser's transaction must complete before the editor shows success.
    return result;
  }

  @override
  Future<List<DestinationChoice>> destinations() async => [destination];
  @override
  Future<TripSource?> preview(String key) async => null;
  @override
  TripOperation newCreation() => throw UnsupportedError('One demo trip');
  @override
  TripOperation newLifecycle(TripSummary trip, {required bool remove}) =>
      throw UnsupportedError('One demo trip');
  @override
  Future<TripCommandStatus> create(
    TripOperation operation,
    TripDraft draft,
  ) async => TripCommandStatus.unavailable;
  @override
  Future<TripCommandStatus> changeLifecycle(TripOperation operation) async =>
      TripCommandStatus.unavailable;
}

class LanPilotPlaces implements DiscoveryRepository {
  const LanPilotPlaces();
  static const placeId = 'b14-quay';
  static const place = ContentCard(ContentRef(ContentKind.place, placeId), {
    'name': 'Signal Quay',
    'address': '12 Fictional Signal Lane',
    'description': 'A fictional stop in the TripMate demo.',
  });

  @override
  String get profileId => 'b14-demo';
  @override
  Future<Catalog> catalog() async => const Catalog([], [place], []);
  @override
  Future<TargetResult> resolve(ContentRef ref) async =>
      ref.kind == ContentKind.place && ref.id == placeId
      ? const TargetResult(
          TargetStatus.available,
          card: place,
          source: {
            'attribution': 'TripMate synthetic demo',
            'placeTextCopy': ['name', 'address'],
          },
        )
      : const TargetResult(TargetStatus.unavailable);
  @override
  Future<ContentPage<ContentCard>> posts({
    String? author,
    Object? cursor,
  }) async => const ContentPage([]);
  @override
  Future<Data?> profile(String id) async => null;
  @override
  Future<ContentPage<SavedItem>> bookmarks({
    ContentKind? kind,
    Object? cursor,
  }) async => const ContentPage([]);
  @override
  Future<bool> isSaved(ContentRef ref) async => false;
  @override
  Future<void> setSaved(ContentRef ref, bool saved) async =>
      throw UnsupportedError('Saved library is unavailable in the local demo');
  @override
  Future<void> withdrawPost(String id) async =>
      throw UnsupportedError('No posts in the local demo');
}
