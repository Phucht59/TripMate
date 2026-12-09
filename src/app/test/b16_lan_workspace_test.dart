import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:tripmate/features/discovery/repository.dart';
import 'package:tripmate/features/offline/lan_catalog.dart';
import 'package:tripmate/features/offline/lan_pilot.dart';
import 'package:tripmate/features/offline/lan_workspace.dart';
import 'package:tripmate/features/trips/edit_repository.dart';
import 'package:tripmate/features/trips/editing.dart';
import 'package:tripmate/features/trips/repository.dart';

class _MemoryStore implements LanPilotStore {
  String? value;
  bool loseResponse = false;

  @override
  Future<String?> read() async => value;

  @override
  Future<void> change(String? Function(String?) update) async {
    value = update(value) ?? value;
    if (loseResponse) {
      loseResponse = false;
      throw StateError('Response lost after commit');
    }
  }
}

const _destination = DestinationChoice('singapore', 'Singapore');
const _place = ContentRef(ContentKind.place, 'gallery');
const _guide = ContentRef(ContentKind.guide, 'gallery', version: 'v1');
const _blank = TripDraft('My trip', _destination, 'Asia/Singapore', null);
final _now = DateTime.utc(2026, 12, 2, 8);

LanWorkspace _open(
  _MemoryStore store, {
  bool withdrawn = false,
}) => LanWorkspace(
  store,
  LanCatalog(
    () async => jsonEncode({
      'destinations': [
        {'id': _destination.id, 'name': _destination.name},
      ],
      'places': [
        if (!withdrawn)
          {
            'id': _place.id,
            'name': 'Gallery',
            'sourceId': 'stb-tourist-attractions',
          },
      ],
      'guides': [
        if (!withdrawn)
          {
            'id': _guide.id,
            'name': 'Gallery',
            'version': _guide.version,
            'sourceId': 'stb-tourist-attractions',
          },
      ],
      'sources': {
        'stb-tourist-attractions': {'attribution': 'Source'},
      },
      'policies': {},
      'tripSources': {
        if (!withdrawn)
          _guide.key: {
            'key': _guide.key,
            'kind': 'guide',
            'title': 'Gallery',
            'version': 'v1',
            'releaseId': 'b11',
            'digest': 'guide-digest',
            'destinationId': _destination.id,
            'destinationName': _destination.name,
            'days': [
              {
                'label': 'Gallery day',
                'stops': [
                  {'placeId': _place.id, 'title': 'Gallery'},
                ],
              },
            ],
          },
      },
    }),
  ),
  // This double isolates IndexedDB adapter semantics. The browser verification
  // exercises the shared B06 plan reducer with the real release and editor.
  () async => (_, input) {
    final plan = asRow(input['plan']);
    plan['days'][0]['stops'][0]['title'] = input['changes'][0]['title'];
    return {
      'plan': plan,
      'zone': input['meta']['zone'],
      'startDay': input['meta']['startDay'],
    };
  },
  now: () => _now,
);

void main() {
  test('browse and typed bookmarks never create or mutate a trip', () async {
    final store = _MemoryStore();
    final repo = _open(store);
    await repo.initialize();
    final before = store.value;
    expect((await repo.catalog()).places.single.ref.key, _place.key);
    expect(await repo.preview(_guide.key), isNotNull);
    expect(store.value, before);
    expect((await repo.list()).trips, isEmpty);
    await repo.setSaved(_place, true);
    await repo.setSaved(_place, true);
    await repo.setSaved(_guide, true);
    expect((await repo.bookmarks()).items.map((item) => item.ref.key), [
      _guide.key,
      _place.key,
    ]);
    expect(
      (await repo.bookmarks(kind: ContentKind.place)).items.single.ref.key,
      _place.key,
    );
    expect((await repo.list()).trips, isEmpty);
    final reopened = _open(store, withdrawn: true);
    expect(
      (await reopened.bookmarks()).items.first.target.status,
      TargetStatus.unavailable,
    );
    await reopened.setSaved(_place, false);
    expect(await reopened.isSaved(_place), isFalse);
  });

  test(
    'blank creation validates and reconciles a lost commit response',
    () async {
      final store = _MemoryStore();
      final repo = _open(store);
      final op = repo.newCreation();
      expect(
        await repo.create(
          op,
          const TripDraft(' ', _destination, 'Asia/Singapore', null),
        ),
        TripCommandStatus.unavailable,
      );
      expect(await repo.exists(), isFalse);
      store.loseResponse = true;
      expect(await repo.create(op, _blank), TripCommandStatus.unknown);
      final reopened = _open(store);
      expect(await reopened.create(op, _blank), TripCommandStatus.confirmed);
      expect(
        await reopened.create(
          op,
          const TripDraft('Different', _destination, 'Asia/Singapore', null),
        ),
        TripCommandStatus.conflict,
      );
      final plan = (await reopened.read(op.targetId))!;
      expect(plan.trip.startDay, isNull);
      expect(plan.days.single['stops'], isEmpty);
      expect((await reopened.list()).trips, hasLength(1));
    },
  );

  test(
    'exact copy, independent edits, conflict, replay and withdrawal',
    () async {
      final store = _MemoryStore();
      final repo = _open(store);
      final source = (await repo.preview(_guide.key))!;
      final draft = TripDraft(
        'Copy',
        _destination,
        'Asia/Singapore',
        null,
        source: source,
      );
      final a = repo.newCreation();
      final b = repo.newCreation();
      expect(await repo.create(a, draft), TripCommandStatus.confirmed);
      expect(await repo.create(b, draft), TripCommandStatus.confirmed);
      final base = (await repo.read(a.targetId))!;
      final edits = EditDraft(base)
        ..apply({
          'type': 'edit-item',
          'id': base.itemId(0, 0),
          'title': 'Revised',
          'timing': null,
        });
      final intent = repo.begin(edits);
      final stale = repo.begin(edits);
      store.loseResponse = true;
      expect((await repo.submit(intent)).code, 'unknown');
      expect((await repo.submit(stale)).code, 'conflict');
      final withdrawn = _open(store, withdrawn: true);
      expect((await withdrawn.submit(intent)).revision, 2);
      expect(
        (await withdrawn.submit(
          EditSubmission(
            intent.id,
            intent.tripId,
            intent.base,
            intent.issuedAt,
            [
              {...intent.changes.single, 'title': 'Changed'},
            ],
          ),
        )).code,
        'changed-intent',
      );
      expect(await withdrawn.create(a, draft), TripCommandStatus.confirmed);
      expect(
        await withdrawn.create(repo.newCreation(), draft),
        TripCommandStatus.unavailable,
      );
      expect(
        (await withdrawn.read(a.targetId))!.days[0]['stops'][0]['title'],
        'Revised',
      );
      expect(
        (await withdrawn.read(b.targetId))!.days[0]['stops'][0]['title'],
        'Gallery',
      );
      expect(source.days[0]['stops'][0]['title'], 'Gallery');
      final close = repo.newLifecycle(
        (await repo.read(b.targetId))!.trip,
        remove: false,
      );
      expect(await repo.changeLifecycle(close), TripCommandStatus.confirmed);
      expect(await repo.changeLifecycle(close), TripCommandStatus.confirmed);
      expect((await repo.read(b.targetId))!.trip.closed, isTrue);
    },
  );

  test(
    'B15 schema, revision and receipt survive upgrade and a new write',
    () async {
      final store = _MemoryStore();
      final pilot = LanPilotTrips(store);
      await pilot.prepare(now: _now);
      final base = (await pilot.read(LanPilotTrips.tripId))!;
      final draft = EditDraft(base)
        ..apply({
          'type': 'edit-item',
          'id': base.itemId(0, 0),
          'title': 'B15 name survives',
          'timing': null,
        });
      final original = pilot.begin(draft);
      expect((await pilot.submit(original)).revision, 2);
      final old = store.value;
      final repo = _open(store);
      expect((await repo.read(LanPilotTrips.tripId))!.trip.revision, 2);
      expect(store.value, old);
      await repo.setSaved(_place, true);
      expect((jsonDecode(store.value!) as Map)['schema'], 2);
      expect(
        (await repo.read(LanPilotTrips.tripId))!.days[0]['stops'][0]['title'],
        'B15 name survives',
      );
      expect((await repo.submit(original)).revision, 2);
    },
  );
}
