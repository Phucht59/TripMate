import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:tripmate/features/offline/lan_pilot.dart';
import 'package:tripmate/features/trips/edit_repository.dart';
import 'package:tripmate/features/trips/editing.dart';

class MemoryStore implements LanPilotStore {
  String? value;
  bool refuseWrite = false;

  @override
  Future<String?> read() async => value;

  @override
  Future<void> change(String? Function(String?) update) async {
    final next = update(value);
    if (next == null) return;
    if (refuseWrite) throw StateError('disk unavailable');
    value = next;
  }
}

void main() {
  const id = LanPilotTrips.tripId;

  test('B14 local plan is explicit and survives re-opening', () async {
    final store = MemoryStore();
    final trips = LanPilotTrips(store);
    expect((await trips.list()).trips, isEmpty);
    await trips.prepare(now: DateTime.utc(2026, 12, 2));
    await trips.prepare(now: DateTime.utc(2026, 12, 3));
    final plan = (await LanPilotTrips(store).read(id))!;
    expect(plan.dateAt(0), DateTime.utc(2026, 12, 2));
    expect(plan.days.length, 2);
    expect(plan.trip.revision, 1);
    expect(await trips.read('other'), isNull);
  });

  test(
    'B14 lost response replay and competing edits keep one revision',
    () async {
      final store = MemoryStore();
      final trips = LanPilotTrips(store);
      await trips.prepare();
      final base = (await trips.read(id))!;
      EditSubmission edit(String title) {
        final draft = EditDraft(base);
        expect(
          draft.apply({
            'type': 'edit-item',
            'id': base.itemId(0, 0),
            'title': title,
            'timing': null,
          }),
          isTrue,
        );
        return trips.begin(draft);
      }

      final intent = edit('Walk the quay slowly');
      final stale = edit('Different title');
      final results = await Future.wait([
        trips.submit(intent),
        LanPilotTrips(store).submit(stale),
      ]);
      expect(results.map((result) => result.code), ['confirmed', 'conflict']);
      final reopened = LanPilotTrips(store);
      expect((await reopened.submit(intent)).revision, 2);
      final changed = EditSubmission(
        intent.id,
        intent.tripId,
        intent.base,
        intent.issuedAt,
        stale.changes,
      );
      expect((await reopened.submit(changed)).code, 'changed-intent');
      final loaded = (await reopened.read(id))!;
      expect(loaded.trip.revision, 2);
      expect(loaded.days[0]['stops'][0]['title'], 'Walk the quay slowly');
      expect((jsonDecode(store.value!)['receipts'] as Map).length, 1);
    },
  );

  test('B14 storage failure leaves the last saved plan intact', () async {
    final store = MemoryStore();
    final trips = LanPilotTrips(store);
    await trips.prepare();
    final base = (await trips.read(id))!;
    final draft = EditDraft(base)
      ..apply({
        'type': 'edit-item',
        'id': base.itemId(0, 0),
        'title': 'Retried edit',
        'timing': null,
      });
    final edit = trips.begin(draft);
    store.refuseWrite = true;
    await expectLater(trips.submit(edit), throwsStateError);
    expect((await trips.read(id))!.trip.revision, 1);
    store.refuseWrite = false;
    expect((await trips.submit(edit)).revision, 2);
  });
}
