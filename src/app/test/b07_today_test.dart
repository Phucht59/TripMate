import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tripmate/app/shell.dart';
import 'package:tripmate/app/runtime.dart';
import 'package:tripmate/features/discovery/repository.dart';
import 'package:tripmate/features/today/travel_day.dart';
import 'package:tripmate/features/today/screen.dart';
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

class DelayedTodayTrips extends TodayTrips {
  final page = Completer<TripPage>();
  @override
  Future<TripPage> list({Object? after}) => page.future;
}

class DelayedProgressEdits extends editor.FixtureEdits {
  final result = Completer<EditOutcome>();

  @override
  Future<EditOutcome> submit(EditSubmission intent) {
    attempts.add(intent);
    return result.future;
  }
}

class DeferredRefreshTodayTrips extends TodayTrips {
  final refreshPage = Completer<TripPage>();
  int calls = 0;

  @override
  Future<TripPage> list({Object? after}) {
    if (++calls == 1) return super.list(after: after);
    return refreshPage.future;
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
  testWidgets(
    'next-stop summary shows confirmed timing and opens its itinerary',
    (tester) async {
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final instant = epochMinute(initialNow) + 60;
      final plan = sample(
        'next',
        start: today,
        first: [
          {
            ...activity('Museum visit', minute: 540, instant: instant),
            'duration': 90,
          },
        ],
      );
      final next = nextTravelActivity(plan, initialNow)!;
      var opened = 0;
      for (final width in [320.0, 1440.0]) {
        tester.view.devicePixelRatio = 1;
        tester.view.physicalSize = Size(width, 900);
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: NextStopSummary(
                plan: plan,
                activity: next,
                currentDay: 0,
                onOpen: () => opened++,
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();
        expect(find.text('NEXT · TODAY'), findsOneWidget);
        expect(find.text('09:00'), findsOneWidget);
        expect(find.text('Museum visit'), findsOneWidget);
        expect(find.text('Trip next · 90 min'), findsOneWidget);
        await tester.tap(find.text('View itinerary'));
        expect(tester.takeException(), isNull);
      }
      expect(opened, 2);
    },
  );
  testWidgets('Today hides previous account data while the new account loads', (
    tester,
  ) async {
    final previous = TodayTrips()
      ..trips['old'] = sample(
        'old',
        start: today,
        first: [activity('Previous account stop')],
      );
    await open(tester, previous);
    expect(find.text('Previous account stop'), findsOneWidget);
    final next = DelayedTodayTrips()
      ..trips['new'] = sample(
        'new',
        start: today,
        first: [activity('New account stop')],
      );
    await open(tester, next);
    expect(find.text('Previous account stop'), findsNothing);
    expect(find.text('Checking your confirmed trips…'), findsOneWidget);
    next.page.complete(TripPage([next.trips['new']!.trip], null));
    await tester.pumpAndSettle();
    expect(find.text('New account stop'), findsOneWidget);
    expect(find.text('Previous account stop'), findsNothing);
  });
  testWidgets(
    'an old account progress reply cannot overwrite the new account',
    (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(1440, 1100);
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final previous = TodayTrips()
        ..trips['old'] = sample(
          'old',
          start: today,
          first: [activity('Old progress stop')],
        );
      final next = DelayedTodayTrips()
        ..trips['new'] = sample(
          'new',
          start: today,
          first: [activity('New account stop')],
        );
      final edits = DelayedProgressEdits();
      final session = TodaySession();
      Widget screen(TodayTrips trips) => ProviderScope(
        overrides: [
          tripEditsProvider.overrideWithValue(edits),
          localWorkspaceProvider.overrideWithValue(true),
          travelClockProvider.overrideWithValue(() => initialNow),
        ],
        child: MaterialApp(
          home: Scaffold(body: TodayScreen(trips, null, session)),
        ),
      );
      await tester.pumpWidget(screen(previous));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Old progress stop'));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.text('Mark complete'));
      await tester.tap(find.text('Mark complete'));
      await tester.pump();
      expect(edits.attempts, hasLength(1));
      await tester.pumpWidget(screen(next));
      await tester.pump();
      expect(find.text('Old progress stop'), findsNothing);
      edits.result.complete(const EditOutcome('confirmed'));
      await tester.pump();
      expect(find.text('Activity progress saved.'), findsNothing);
      next.page.complete(TripPage([next.trips['new']!.trip], null));
      await tester.pumpAndSettle();
      expect(find.text('New account stop'), findsOneWidget);
      expect(find.text('Old progress stop'), findsNothing);
    },
  );
  testWidgets(
    'confirmed progress keeps the current trip visible while rechecking',
    (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(1440, 1100);
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final trips = DeferredRefreshTodayTrips()
        ..trips['trip'] = sample(
          'trip',
          start: today,
          first: [activity('Progress stop')],
        );
      final edits = editor.FixtureEdits()..outcomes.add('confirmed');
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            tripEditsProvider.overrideWithValue(edits),
            localWorkspaceProvider.overrideWithValue(true),
            travelClockProvider.overrideWithValue(() => initialNow),
          ],
          child: MaterialApp(
            home: Scaffold(body: TodayScreen(trips, null, TodaySession())),
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Progress stop'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Mark complete'));
      await tester.pump();
      await tester.pump();
      expect(find.text('Progress stop'), findsOneWidget);
      expect(find.text('Checking your confirmed trips…'), findsNothing);
      expect(find.text('Mark complete'), findsNothing);
      trips.trips['trip'] = sample(
        'trip',
        start: today,
        first: [
          {...activity('Progress stop'), 'progress': 'COMPLETED'},
        ],
        revision: 2,
      );
      trips.refreshPage.complete(TripPage([trips.trips['trip']!.trip], null));
      await tester.pumpAndSettle();
      expect(find.textContaining('Completed'), findsOneWidget);
      expect(find.text('Progress stop'), findsOneWidget);
    },
  );
  testWidgets('scrolling while progress is pending is not undone', (
    tester,
  ) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(900, 600);
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final trips = TodayTrips()
      ..trips['trip'] = sample(
        'trip',
        start: today,
        first: [for (var i = 0; i < 18; i++) activity('Stop $i')],
      );
    final edits = DelayedProgressEdits();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          tripEditsProvider.overrideWithValue(edits),
          localWorkspaceProvider.overrideWithValue(true),
          travelClockProvider.overrideWithValue(() => initialNow),
        ],
        child: MaterialApp(
          home: Scaffold(body: TodayScreen(trips, null, TodaySession())),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Stop 3'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Stop 3'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Mark complete'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Mark complete'));
    await tester.pump();
    final list = find.byType(ListView).first;
    await tester.drag(list, const Offset(0, -250));
    await tester.pumpAndSettle();
    final controller = tester.widget<ListView>(list).controller!;
    final moved = controller.offset;
    edits.result.complete(const EditOutcome('confirmed'));
    await tester.pumpAndSettle();
    expect((controller.offset - moved).abs(), lessThan(80));
  });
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
    expect(find.text('Undated trip'), findsOneWidget);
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
