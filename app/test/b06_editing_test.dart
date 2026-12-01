import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tripmate/app/shell.dart';
import 'package:tripmate/features/trips/edit_repository.dart';
import 'package:tripmate/features/trips/editing.dart';
import 'package:tripmate/features/trips/repository.dart';

import 'b05_trips_test.dart' show FixtureTrips, makeTrip;

class FixtureEdits implements TripEditRepository {
  final attempts = <EditSubmission>[];
  final outcomes = <String>[];
  int sequence = 0;

  @override
  EditSubmission begin(EditDraft draft) => EditSubmission(
    'op${sequence++}',
    draft.base.trip.id,
    draft.base.trip.revision,
    0,
    List.of(draft.changes),
  );

  @override
  Future<EditOutcome> submit(EditSubmission intent) async {
    attempts.add(intent);
    return EditOutcome(outcomes.removeAt(0));
  }
}

Future<void> open(
  WidgetTester tester,
  FixtureTrips trips,
  FixtureEdits edits,
  double width,
) async {
  tester.view.devicePixelRatio = 1;
  tester.view.physicalSize = Size(width, 920);
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        tripsProvider.overrideWithValue(trips),
        tripEditsProvider.overrideWithValue(edits),
      ],
      child: const TripMateShellApp(),
    ),
  );
  await tester.pumpAndSettle();
  await tester.tap(find.text('Trips').first);
  await tester.pumpAndSettle();
  await tester.tap(find.text('City itinerary'));
  await tester.pumpAndSettle();
}

Future<void> tap(WidgetTester tester, String label) async {
  final target = find.text(label).last;
  await tester.ensureVisible(target);
  await tester.tap(target);
  await tester.pumpAndSettle();
}

Future<void> add(WidgetTester tester, String title) async {
  await tap(tester, 'Add activity');
  await tester.enterText(find.byType(TextField).first, title);
  await tap(tester, 'Apply to draft');
}

void main() {
  test(
    'B06-U02 half-open adjacency, overlaps, unknown duration and point markers',
    () {
      final check = reviewTiming([
        {'title': 'Long stop', 'checkStart': 1100, 'duration': 40},
        {'title': 'Next stop', 'checkStart': 1140, 'duration': 30},
        {'title': 'Clashing stop', 'checkStart': 1160, 'duration': 30},
        {'title': 'Unconfirmed', 'checkStart': 1110, 'duration': null},
        {'title': 'Point marker', 'checkStart': 1120, 'duration': 0},
      ]);
      expect(check.conflicts, ['Next stop overlaps Clashing stop']);
      expect(check.unknown, 1);
      expect(check.checked, 3);
    },
  );

  test('B06-U03 draft moves keep identity and confirmed rows unchanged', () {
    final original = makeTrip('local-trip', 'City itinerary', null);
    final draft = EditDraft(original);
    final id = original.itemId(0, 0);
    expect(
      draft.apply({
        'type': 'move-item',
        'id': id,
        'bucket': unscheduledBucket,
        'before': null,
        'resolution': 'reject',
      }),
      isTrue,
    );
    expect(draft.unscheduled.single['id'], id);
    expect((original.days.first['stops'] as List).length, 1);
    expect(
      draft.apply({
        'type': 'move-item',
        'id': id,
        'bucket': 'another-trip:d0',
        'before': null,
        'resolution': 'reject',
      }),
      isFalse,
    );
    expect(draft.unscheduled.single['id'], id);
  });

  test(
    'B06-U04 clock parser, UTC validation and canonical command identity',
    () {
      expect(parseClock('9:15'), 555);
      expect(parseClock('24:00'), isNull);
      expect(parseUtcMinute('2026-02-30T15:22Z'), isNull);
      expect(
        utcLabel(parseUtcMinute('2026-12-01T15:22Z')!),
        '2026-12-01T15:22Z',
      );
      expect(
        canonicalEdit([
          {'z': true, 'a': 1},
        ]),
        '[{"a":1,"z":true}]',
      );
    },
  );

  testWidgets('B06-W01 mobile item sheet and cancel keep confirmed itinerary', (
    tester,
  ) async {
    final trips = FixtureTrips()
      ..trips['r'] = makeTrip('r', 'City itinerary', null);
    final edits = FixtureEdits();
    await open(tester, trips, edits, 390);
    await add(tester, 'Visit the pier');
    expect(find.text('Visit the pier'), findsOneWidget);
    expect(find.text('Confirmed revision 1'), findsOneWidget);
    await tap(tester, 'Cancel draft');
    expect(find.text('Visit the pier'), findsNothing);
    expect(edits.attempts, isEmpty);
    expect(tester.takeException(), isNull);
  });

  testWidgets(
    'B06-W02 uncertainty retries the same operation and conflict reapply is selective',
    (tester) async {
      final base = makeTrip('r', 'City itinerary', null);
      final trips = FixtureTrips()..trips['r'] = base;
      final edits = FixtureEdits()..outcomes.addAll(['unknown', 'conflict']);
      await open(tester, trips, edits, 1440);
      await add(tester, 'First selected activity');
      await add(tester, 'Second staged activity');
      await tap(tester, 'Save changes');
      await tap(tester, 'Show confirmed itinerary');
      expect(find.text('First selected activity'), findsNothing);
      await tap(tester, 'Check and retry');
      expect(identical(edits.attempts.first, edits.attempts.last), isTrue);
      trips.trips['r'] = TripPlan(
        TripSummary('r', {...base.trip.data, 'revision': 2}),
        base.days,
      );
      await tap(tester, 'Review and reapply');
      await tap(tester, 'Add activity · First selected activity');
      await tap(tester, 'Reapply to draft');
      expect(find.text('Confirmed revision 2'), findsOneWidget);
      expect(find.text('First selected activity'), findsOneWidget);
      expect(find.text('Second staged activity'), findsNothing);
      expect(tester.takeException(), isNull);
    },
  );
}
