import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tripmate/app/shell.dart';
import 'package:tripmate/features/discovery/repository.dart';
import 'package:tripmate/features/today/travel_day.dart';
import 'package:tripmate/features/trips/edit_repository.dart';
import 'package:tripmate/features/trips/repository.dart';

import 'b04_discovery_test.dart' show FakeDiscovery;
import 'b05_trips_test.dart' show FixtureTrips;
import 'b06_editing_test.dart' as editor;

final initialNow = DateTime.utc(2026, 12, 3, 8);
final today = civilDay(initialNow);

TripPlan sample(
  String id, {
  int? start,
  bool closed = false,
  String zone = 'Etc/UTC',
  List<dynamic> first = const [],
  List<dynamic> second = const [],
  List<dynamic> unscheduled = const [],
  int revision = 1,
}) => TripPlan(
  TripSummary(id, {
    'title': 'Trip $id',
    'state': closed ? 'CLOSED' : 'OPEN',
    'zone': zone,
    'destinationName': 'Porto Vela',
    'startDay': start,
    'revision': revision,
  }),
  [
    {'id': '$id:d0', 'label': 'Quayside', 'stops': first},
    {'id': '$id:d1', 'label': 'Terraces', 'stops': second},
  ],
  unscheduled: unscheduled,
);

Map<String, dynamic> activity(
  String title, {
  String? place,
  int? minute,
  int? instant,
  String mode = 'FLEXIBLE_LOCAL',
}) => {
  'id': title,
  'title': title,
  'placeId': place,
  'mode': mode,
  'minute': minute,
  'checkStart': instant,
};

class TodayTrips extends FixtureTrips {
  Object? issue;
  int inquiries = 0;
  @override
  Future<TripPage> list({Object? after}) async {
    inquiries++;
    if (issue case final error?) throw error;
    return super.list(after: after);
  }
}

class TravelCatalog extends FakeDiscovery {
  bool blocked = false;
  bool allowClipboard = true;

  @override
  Future<TargetResult> resolve(ContentRef ref) async => blocked
      ? const TargetResult(TargetStatus.unavailable)
      : TargetResult(
          TargetStatus.available,
          card: ContentCard(ref, {
            'name': 'Eligible quay',
            'address': '15 Synthetic Quay',
            'facts': [
              {
                'label': 'Access note',
                'status': 'checked',
                'checkedOn': '2026-09-01',
                'validThrough': '2026-11-01',
              },
            ],
          }),
          source: {
            'attribution': 'Synthetic catalog',
            if (allowClipboard) 'placeTextCopy': ['name', 'address'],
          },
        );
}

Future<void> open(
  WidgetTester tester,
  TodayTrips trips, {
  double width = 1440,
  DateTime Function()? clock,
  editor.FixtureEdits? edits,
  TravelCatalog? places,
  bool accountTransition = false,
}) async {
  tester.view.devicePixelRatio = 1;
  tester.view.physicalSize = Size(width, 1100);
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  if (accountTransition) {
    await tester.pumpWidget(const SizedBox.shrink());
  }
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        tripsProvider.overrideWithValue(trips),
        travelClockProvider.overrideWithValue(clock ?? () => initialNow),
        if (edits != null) tripEditsProvider.overrideWithValue(edits),
        if (places != null) discoveryProvider.overrideWithValue(places),
      ],
      child: const TripMateShellApp(),
    ),
  );
  await tester.pumpAndSettle();
}

Future<void> go(WidgetTester tester, String name) async {
  final destination = find.descendant(
    of: find.byType(NavigationRail).evaluate().isEmpty
        ? find.byType(NavigationBar)
        : find.byType(NavigationRail),
    matching: find.text(name),
  );
  await tester.tap(destination.first);
  await tester.pumpAndSettle();
}

Future<void> chooseTrip(WidgetTester tester, String title) async {
  await tester.tap(find.byType(DropdownButton<String>));
  await tester.pumpAndSettle();
  await tester.tap(find.text(title).hitTestable().last);
  await tester.pumpAndSettle();
}

Future<void> refresh(WidgetTester tester) async {
  await tester.tap(find.byTooltip('Refresh Today'));
  await tester.pumpAndSettle();
}

void main() {
  test('B07-U01 travel midnight and DST use the trip zone', () {
    expect(
      travelLocalDay(DateTime.utc(2026, 12, 2, 17), 'Asia/Ho_Chi_Minh'),
      today,
    );
    expect(
      travelLocalDay(DateTime.utc(2026, 12, 2, 16, 59), 'Asia/Ho_Chi_Minh'),
      today - 1,
    );
    final july = civilDay(DateTime.utc(2026, 7, 3));
    expect(travelLocalDay(DateTime.utc(2026, 7, 2, 23), 'Europe/Lisbon'), july);
    expect(
      travelLocalDay(DateTime.utc(2026, 7, 3, 4), 'America/New_York'),
      july,
    );
    expect(
      travelLocalDay(DateTime.utc(2026, 12, 3, 4), 'America/New_York'),
      today - 1,
    );
    expect(travelLocalDay(initialNow, 'unsupported'), isNull);
    expect(travelLocalDay(DateTime.utc(2110), 'Etc/UTC'), isNull);
  });

  test('B07-U02 chronology and lifecycle are independent', () {
    final dated = sample('dates', start: today);
    expect(travelPhase(dated, today - 1), TravelPhase.upcoming);
    expect(travelPhase(dated, today), TravelPhase.active);
    expect(travelPhase(dated, today + 1), TravelPhase.active);
    expect(travelPhase(dated, today + 2), TravelPhase.past);
    expect(travelPhase(dated, null), TravelPhase.dateUnavailable);
    expect(travelPhase(sample('undated'), today), TravelPhase.undated);
    expect(
      travelPhase(sample('closed', closed: true), today),
      TravelPhase.closed,
    );
  });

  test(
    'B07-U03 next known time excludes unresolved and preserves ordinal ties',
    () {
      final instant = epochMinute(initialNow);
      final dated = sample(
        'dates',
        start: today,
        first: [
          activity('Later', minute: 520, instant: instant + 40),
          activity('First', minute: 480, instant: instant),
          activity('Same time', minute: 480, instant: instant),
          activity('Unresolved', minute: 470),
          activity('Unscheduled', mode: 'UNSCHEDULED'),
        ],
        unscheduled: [
          activity(
            'Retained anchor',
            minute: 480,
            instant: instant,
            mode: 'FIXED_LOCAL',
          ),
          {
            ...activity('Retained instant', mode: 'FIXED_INSTANT'),
            'instant': instant,
          },
        ],
      );
      expect(nextTravelActivity(dated, initialNow)?.title, 'First');
      expect(
        nextTravelActivity(
          dated,
          initialNow.add(const Duration(milliseconds: 1)),
        )?.title,
        'Later',
      );
      expect(
        travelActivities(dated, 0).elementAt(3).timeLabel(dated),
        'Timing unresolved',
      );
      expect(
        travelActivities(dated, null).map((item) => item.timeLabel(dated)),
        ['Timing unresolved', 'Timing unresolved'],
      );
      final undated = sample(
        'un',
        first: [activity('Suggestion', minute: 360)],
      );
      expect(nextTravelActivity(undated, initialNow), isNull);
      expect(
        travelActivities(undated, 0).single.timeLabel(undated),
        'Suggested 06:00',
      );
    },
  );

  test('B07-U04 explicit civil day survives edits while available', () {
    final selected = TravelSelection.fromDay(sample('trip', start: today), 1);
    expect(selected.resolve(sample('trip', start: today + 1)), 0);
    expect(selected.resolve(sample('trip', start: today + 2)), isNull);
    expect(selected.resolve(sample('trip')), 1);
  });

  testWidgets('B07-W01 empty, upcoming, undated, elapsed and closed', (
    tester,
  ) async {
    final trips = TodayTrips();
    await open(tester, trips, width: 390);
    expect(find.text('No active trip'), findsOneWidget);
    trips.trips.addAll({
      'future': sample('future', start: today + 3),
      'undated': sample('undated'),
      'past': sample('past', start: today - 10),
      'closed': sample('closed', start: today, closed: true),
    });
    await refresh(tester);
    expect(find.text('Starts in 3 days'), findsOneWidget);
    await chooseTrip(tester, 'Trip undated');
    expect(find.text('Undated draft'), findsOneWidget);
    expect(find.text('Relative day · Dates unassigned'), findsOneWidget);
    await chooseTrip(tester, 'Trip past');
    expect(find.text('Trip dates have passed · Still open'), findsOneWidget);
    await chooseTrip(tester, 'Trip closed');
    expect(find.text('Closed trip · Read-only'), findsOneWidget);
    expect(find.text('Open Trip Editor'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets(
    'B07-W02 multiple active trips and separate selected day through midnight',
    (tester) async {
      var instant = initialNow;
      final trips = TodayTrips()
        ..trips['a'] = sample(
          'a',
          start: today,
          first: [activity('Day one plans')],
        )
        ..trips['b'] = sample(
          'b',
          start: today,
          second: [activity('Day two plans')],
        );
      await open(tester, trips, width: 768, clock: () => instant);
      expect(
        find.text('2 active trips. Choose which itinerary to view.'),
        findsOneWidget,
      );
      expect(find.text('Choose an active trip'), findsOneWidget);
      await chooseTrip(tester, 'Trip b · Active');
      expect(find.text('Active trip · Day 1 of 2'), findsOneWidget);
      final calendar = find.byTooltip(RegExp(r'^Go to itinerary day 2'));
      await tester.ensureVisible(calendar);
      await tester.tap(calendar);
      await tester.pumpAndSettle();
      expect(find.text('Itinerary · Day 2'), findsOneWidget);
      expect(find.text('Day two plans'), findsOneWidget);
      instant = initialNow.add(const Duration(days: 1));
      await tester.pump(const Duration(seconds: 16));
      await tester.pumpAndSettle();
      expect(find.text('Active trip · Day 2 of 2'), findsOneWidget);
      expect(find.text('Today’s itinerary'), findsOneWidget);
      await go(tester, 'Explore');
      await go(tester, 'Today');
      expect(find.text('Day two plans'), findsOneWidget);
    },
  );

  testWidgets('B07-W03 editor drafts and uncertain submissions stay separate', (
    tester,
  ) async {
    final trips = TodayTrips()
      ..trips['a'] = sample(
        'a',
        start: today,
        first: [activity('Confirmed stop')],
      );
    final edits = editor.FixtureEdits()..outcomes.add('unknown');
    await open(tester, trips, edits: edits);
    await editor.tap(tester, 'Open Trip Editor');
    final beforeReturn = trips.inquiries;
    await editor.add(tester, 'Canceled draft');
    await editor.tap(tester, 'Cancel draft');
    await editor.add(tester, 'Uncertain draft');
    await editor.tap(tester, 'Save changes');
    await go(tester, 'Today');
    expect(trips.inquiries, greaterThan(beforeReturn));
    expect(find.text('Canceled draft'), findsNothing);
    expect(find.text('Uncertain draft'), findsNothing);
    expect(find.text('Confirmed stop'), findsOneWidget);
    expect(find.text('Confirmed revision 1'), findsOneWidget);
    await go(tester, 'Trips');
    trips.trips['a'] = sample(
      'a',
      start: today,
      first: [activity('Edited on server')],
      revision: 2,
    );
    await go(tester, 'Today');
    expect(find.text('Edited on server'), findsOneWidget);
    expect(find.text('Confirmed stop'), findsNothing);
    expect(find.text('Confirmed revision 2'), findsOneWidget);
  });

  testWidgets(
    'B07-W04 unavailable, stale, network, revoked and new account state',
    (tester) async {
      final trips = TodayTrips()..trips['a'] = sample('a', start: today);
      await open(tester, trips);
      await chooseTrip(tester, 'Trip a · Active');
      trips.trips.clear();
      await go(tester, 'Trips');
      await go(tester, 'Today');
      expect(find.text('Selected trip unavailable'), findsOneWidget);
      trips.issue = const TripSnapshotStale();
      await refresh(tester);
      expect(find.text('Trip revision needs a refresh'), findsOneWidget);
      trips.issue = FirebaseException(
        plugin: 'cloud_firestore',
        code: 'unavailable',
      );
      await editor.tap(tester, 'Retry Today');
      expect(find.text('Could not reach your confirmed trips'), findsOneWidget);
      trips.issue = FirebaseException(
        plugin: 'cloud_firestore',
        code: 'permission-denied',
      );
      await editor.tap(tester, 'Retry Today');
      expect(find.text('Trip access unavailable'), findsOneWidget);
      expect(find.text('Offline ready'), findsNothing);
      await open(tester, TodayTrips(), accountTransition: true);
      expect(find.text('No active trip'), findsOneWidget);
      expect(find.text('Selected trip unavailable'), findsNothing);
    },
  );

  testWidgets(
    'B07-W05 eligible address and stale facts survive the absent map',
    (tester) async {
      final trips = TodayTrips()
        ..trips['a'] = sample(
          'a',
          start: today,
          first: [activity('Quayside stop', place: 'quay')],
        );
      final places = TravelCatalog();
      final clipboard = <String>[];
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        (call) async {
          if (call.method == 'Clipboard.setData') {
            clipboard.add((call.arguments as Map)['text'] as String);
          }
          return null;
        },
      );
      addTearDown(
        () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
          SystemChannels.platform,
          null,
        ),
      );
      await open(tester, trips, places: places);
      await editor.tap(tester, 'Quayside stop');
      expect(find.text('15 Synthetic Quay'), findsOneWidget);
      expect(find.text('Access note · stale'), findsOneWidget);
      expect(find.text('Map and directions unavailable'), findsOneWidget);
      await editor.tap(tester, 'Copy place text');
      expect(clipboard, ['Eligible quay\n15 Synthetic Quay']);
      places.allowClipboard = false;
      await editor.tap(tester, 'Copy place text');
      expect(find.text('15 Synthetic Quay'), findsOneWidget);
      expect(find.text('Copy place text'), findsNothing);
      expect(clipboard, ['Eligible quay\n15 Synthetic Quay']);
      places.blocked = true;
      await refresh(tester);
      await editor.tap(tester, 'Quayside stop');
      expect(find.textContaining('Place details unavailable.'), findsOneWidget);
      expect(find.text('15 Synthetic Quay'), findsNothing);
      expect(find.text('Copy place text'), findsNothing);
    },
  );
}
