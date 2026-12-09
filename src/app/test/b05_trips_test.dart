import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tripmate/app/shell.dart';
import 'package:tripmate/features/trips/repository.dart';
import 'package:tripmate/features/trips/creation.dart';
import 'package:tripmate/features/trips/editor_panels.dart';
import 'package:tripmate/features/trips/workspace.dart';
import 'package:tripmate/features/trips/gallery.dart';
import 'package:tripmate/features/sharing/viewer.dart' show TripsVisibility;
import 'package:tripmate/features/privacy/recovery.dart';

const destination = DestinationChoice('porto-vela', 'Porto Vela');
const days = [
  {
    'label': 'Along the quay',
    'stops': [
      {'placeId': 'amber-quay', 'title': 'Amber Quay'},
    ],
  },
  {
    'label': 'Up to the terraces',
    'stops': [
      {'placeId': 'cedar-terrace', 'title': 'Cedar Terrace'},
    ],
  },
];

class FixtureTrips implements TripRepository {
  final trips = <String, TripPlan>{};
  final submitted = <TripOperation>[];
  final submittedDrafts = <TripDraft>[];
  List<TripCommandStatus> outcomes = [];

  @override
  Future<List<DestinationChoice>> destinations() async => [destination];
  @override
  Future<TripSource?> preview(String key) async => null;
  @override
  Future<TripPage> list({Object? after}) async =>
      TripPage(trips.values.map((plan) => plan.trip).toList(), null);
  @override
  Future<TripPlan?> read(String id) async => trips[id];
  @override
  TripOperation newCreation() => TripOperation(
    'fixture-operator-id',
    'fixture-trip-id',
    'CREATE',
    DateTime.utc(2026, 11, 30),
  );
  @override
  TripOperation newLifecycle(TripSummary trip, {required bool remove}) =>
      TripOperation(
        'fixture-change-id',
        trip.id,
        remove ? 'DELETE' : 'CLOSE',
        DateTime.utc(2026),
        baseRevision: trip.revision,
      );
  @override
  Future<TripCommandStatus> create(
    TripOperation operation,
    TripDraft draft,
  ) async {
    submitted.add(operation);
    submittedDrafts.add(draft);
    final result = outcomes.isEmpty
        ? TripCommandStatus.confirmed
        : outcomes.removeAt(0);
    if (result == TripCommandStatus.confirmed) {
      trips[operation.targetId] = makeTrip(
        operation.targetId,
        draft.title,
        draft.startDay,
        days:
            draft.source?.days ??
            [
              for (var day = 0; day < draft.dayCount; day++)
                {
                  'label': day == 0 ? 'Start planning' : 'Day ${day + 1}',
                  'stops': [],
                },
            ],
      );
    }
    return result;
  }

  @override
  Future<TripCommandStatus> changeLifecycle(TripOperation operation) async =>
      TripCommandStatus.unavailable;
}

class WatchingTrips extends FixtureTrips implements TripListWatchRepository {
  final changes = StreamController<void>.broadcast();
  int reads = 0;
  @override
  Stream<void> watchTripListChanges() => changes.stream;
  @override
  Stream<List<TripSummary>> watchTripListPage(Object after) =>
      const Stream.empty();
  @override
  Future<TripPage> list({Object? after}) {
    reads++;
    return super.list(after: after);
  }
}

class PagedWatchingTrips extends WatchingTrips {
  final olderChanges = StreamController<List<TripSummary>>.broadcast();
  final first = makeTrip('first', 'First trip', null).trip;
  final older = makeTrip('older', 'Older trip', null).trip;
  @override
  Future<TripPage> list({Object? after}) async {
    reads++;
    return after == null
        ? TripPage([first], 'older-cursor')
        : TripPage([older], null);
  }

  @override
  Stream<List<TripSummary>> watchTripListPage(Object after) =>
      olderChanges.stream;
}

class DelayedCreationTrips extends FixtureTrips {
  final pending = Completer<TripCommandStatus>();

  @override
  Future<TripCommandStatus> create(TripOperation operation, TripDraft draft) {
    if (submitted.isEmpty) {
      submitted.add(operation);
      submittedDrafts.add(draft);
      return pending.future;
    }
    return super.create(operation, draft);
  }
}

class EmptyFirstPageTrips extends FixtureTrips {
  final cursors = <Object?>[];
  @override
  Future<TripPage> list({Object? after}) async {
    cursors.add(after);
    return after == null
        ? const TripPage([], 'next-page')
        : TripPage([makeTrip('later-trip', 'Later trip', null).trip], null);
  }
}

class DelayedPageTrips extends FixtureTrips {
  final nextPage = Completer<TripPage>();
  int firstReads = 0;
  @override
  Future<TripPage> list({Object? after}) async {
    if (after != null) return nextPage.future;
    firstReads++;
    return TripPage([makeTrip('first', 'Current trip', null).trip], 'next');
  }
}

TripPlan makeTrip(
  String id,
  String title,
  int? startDay, {
  List<dynamic> days = days,
}) => TripPlan(
  TripSummary(id, {
    'title': title,
    'state': 'OPEN',
    'zone': 'Europe/Lisbon',
    'destinationName': destination.name,
    'startDay': startDay,
    'revision': 1,
  }),
  days,
);

Future<void> start(WidgetTester tester, FixtureTrips repo, double width) async {
  tester.view.devicePixelRatio = 1;
  tester.view.physicalSize = Size(width, 910);
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        tripsProvider.overrideWithValue(repo),
        if (const bool.fromEnvironment('TRIPMATE_AFTERGLOW'))
          tripReviewEnabledProvider.overrideWithValue(true),
        if (const bool.fromEnvironment('TRIPMATE_AFTERGLOW'))
          tripDesktopHeaderProvider.overrideWithValue(true),
      ],
      child: const TripMateShellApp(),
    ),
  );
  await tester.pumpAndSettle();
  await tester.tap(find.text('Trips').first);
  await tester.pumpAndSettle();
}

Future<void> choose(WidgetTester tester, int index, String value) async {
  await tester.tap(find.byType(DropdownButtonFormField<String>).at(index));
  await tester.pumpAndSettle();
  await tester.tap(find.text(value).last);
  await tester.pumpAndSettle();
}

void main() {
  testWidgets(
    'a changed loaded older page is invalidated without losing the first page',
    (tester) async {
      final repo = PagedWatchingTrips();
      addTearDown(repo.changes.close);
      addTearDown(repo.olderChanges.close);
      await tester.pumpWidget(
        ProviderScope(
          child: MaterialApp(home: Scaffold(body: TripsScreen(repo))),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('More trips'));
      await tester.pumpAndSettle();
      expect(find.text('Older trip'), findsOneWidget);
      repo.olderChanges.add([repo.older]);
      await tester.pumpAndSettle();
      expect(find.text('Older trip'), findsOneWidget);
      repo.olderChanges.add([]);
      await tester.pumpAndSettle();
      expect(find.text('Older trip'), findsNothing);
      expect(find.text('First trip'), findsOneWidget);
      expect(find.text('More trips'), findsOneWidget);
    },
  );
  testWidgets(
    'trip list refreshes on visible changes and stops watching when hidden',
    (tester) async {
      final repo = WatchingTrips()
        ..trips['one'] = makeTrip('one', 'First trip', null);
      addTearDown(repo.changes.close);
      Widget screen(bool visible) => ProviderScope(
        child: MaterialApp(
          home: Scaffold(
            body: TripsVisibility(visible, child: TripsScreen(repo)),
          ),
        ),
      );
      await tester.pumpWidget(screen(true));
      await tester.pumpAndSettle();
      expect(find.text('First trip'), findsOneWidget);
      repo.trips.clear();
      repo.trips['two'] = makeTrip('two', 'Second trip', null);
      repo.changes.add(null);
      await tester.pumpAndSettle();
      expect(find.text('First trip'), findsNothing);
      expect(find.text('Second trip'), findsOneWidget);
      await tester.pumpWidget(screen(false));
      await tester.pumpAndSettle();
      final reads = repo.reads;
      repo.changes.add(null);
      await tester.pumpAndSettle();
      expect(repo.reads, reads);
      await tester.pumpWidget(screen(true));
      await tester.pumpAndSettle();
      repo.changes.add(null);
      await tester.pumpAndSettle();
      expect(repo.reads, greaterThan(reads));
    },
  );
  testWidgets('active trip banner requires the confirmed current itinerary', (
    tester,
  ) async {
    final now = DateTime.utc(2026, 12, 6, 12);
    final today = civilDay(DateTime.utc(2026, 12, 6));
    final current = makeTrip('active', 'Active trip', today - 1);
    final elapsed = makeTrip('elapsed', 'Elapsed trip', today - 6);
    final repo = FixtureTrips()
      ..trips.addAll({'active': current, 'elapsed': elapsed});
    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(
              child: GroupedTripGallery(
                [current.trip, elapsed.trip],
                now,
                repo: repo,
              ),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Trip in progress'), findsOneWidget);
    expect(find.text('Open itinerary'), findsOneWidget);
    expect(find.text('Active trip'), findsOneWidget);
    expect(find.text('Elapsed trip'), findsOneWidget);
    expect(find.text('Open trips'), findsOneWidget);
  });
  test('unapplied trip notes are isolated to the session container', () {
    final first = ProviderContainer(
      overrides: [tripNotesScratchProvider.overrideWith(TripNotesScratch.new)],
    );
    final second = ProviderContainer(
      overrides: [tripNotesScratchProvider.overrideWith(TripNotesScratch.new)],
    );
    addTearDown(first.dispose);
    addTearDown(second.dispose);
    first.read(tripNotesScratchProvider.notifier).retain('trip-1', {
      null: 'Private draft',
    });
    expect(
      first.read(tripNotesScratchProvider)['trip-1']?[null],
      'Private draft',
    );
    expect(second.read(tripNotesScratchProvider), isEmpty);
    first.read(tripNotesScratchProvider.notifier).retain('trip-1', {});
    expect(first.read(tripNotesScratchProvider), isEmpty);
  });

  if (const bool.fromEnvironment('TRIPMATE_AFTERGLOW')) {
    testWidgets(
      'pending creation disables navigation and retries the same request',
      (tester) async {
        final repo = DelayedCreationTrips();
        await start(tester, repo, 1440);
        await tester.tap(find.text('New trip'));
        await tester.pumpAndSettle();
        await tester.enterText(
          find.byType(TextFormField).first,
          'Pending trip',
        );
        await choose(tester, 0, destination.name);
        await choose(tester, 1, 'Europe/Lisbon');
        await tester.tap(find.text('Review trip'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('Create private trip'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 100));
        expect(find.text('Creating trip…'), findsOneWidget);
        final explore = find
            .ancestor(
              of: find.text('Explore'),
              matching: find.byType(TextButton),
            )
            .first;
        expect(tester.widget<TextButton>(explore).onPressed, isNull);
        expect(repo.submitted, hasLength(1));
        repo.pending.completeError(StateError('response lost'));
        await tester.pumpAndSettle();
        expect(find.text('Confirmation unavailable'), findsOneWidget);
        expect(tester.widget<TextButton>(explore).onPressed, isNull);
        await tester.tap(find.text('Leave and check Trips'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('Review pending creation'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('Check and retry'));
        await tester.pumpAndSettle();
        expect(repo.submitted, hasLength(2));
        expect(identical(repo.submitted.first, repo.submitted.last), isTrue);
        expect(repo.trips, hasLength(1));
      },
    );
    testWidgets(
      'Afterglow reviews before creating and permits correcting details',
      (tester) async {
        final repo = FixtureTrips();
        await start(tester, repo, 1440);
        await tester.tap(find.text('New trip'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('Review trip'));
        await tester.pumpAndSettle();
        expect(find.text('Enter a trip name.'), findsOneWidget);
        expect(repo.submitted, isEmpty);
        await tester.enterText(
          find.byType(TextFormField).first,
          'Harbor weekend',
        );
        await choose(tester, 0, 'Porto Vela');
        await choose(tester, 1, 'Europe/Lisbon');
        expect(find.text('Enter a trip name.'), findsNothing);
        expect(find.text('Choose a destination.'), findsNothing);
        expect(find.text('Choose a timezone.'), findsNothing);
        await tester.tap(find.text('Review trip'));
        await tester.pumpAndSettle();
        expect(find.text('Review your trip'), findsOneWidget);
        expect(find.text('Harbor weekend'), findsOneWidget);
        expect(repo.submitted, isEmpty);
        await tester.tap(find.text('Back to trip details'));
        await tester.pumpAndSettle();
        await tester.enterText(
          find.byType(TextFormField).first,
          'Revised weekend',
        );
        await tester.tap(find.text('Review trip'));
        await tester.pumpAndSettle();
        expect(find.text('Review your trip'), findsOneWidget);
        expect(find.text('Revised weekend'), findsOneWidget);
        await tester.scrollUntilVisible(
          find.text('Create private trip'),
          220,
          scrollable: find.byType(Scrollable).last,
        );
        await tester.tap(find.text('Create private trip'));
        await tester.pumpAndSettle();
        expect(repo.submitted.length, 1);
        expect(repo.trips.values.single.trip.title, 'Revised weekend');
      },
    );
    testWidgets('Afterglow date menu cancels, dismisses and confirms', (
      tester,
    ) async {
      final repo = FixtureTrips();
      await start(tester, repo, 1440);
      await tester.tap(find.text('New trip'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextFormField).first, 'Dated journey');
      await choose(tester, 0, 'Porto Vela');
      await choose(tester, 1, 'Europe/Lisbon');
      await tester.tap(find.text('Set trip dates'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Review trip'));
      await tester.pumpAndSettle();
      expect(find.text('Choose a start date.'), findsOneWidget);
      expect(repo.submitted, isEmpty);
      await tester.tap(find.text('Choose start date'));
      await tester.pumpAndSettle();
      expect(find.byType(CalendarDatePicker), findsOneWidget);
      final initial = tester
          .widget<CalendarDatePicker>(find.byType(CalendarDatePicker))
          .initialDate!;
      final day = initial.day == 15 ? 14 : 15;
      final selected = DateTime(initial.year, initial.month, day);
      final dayButton = find.descendant(
        of: find.byType(CalendarDatePicker),
        matching: find.text('$day'),
      );
      await tester.tap(dayButton);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Cancel date'));
      await tester.pumpAndSettle();
      expect(find.byType(CalendarDatePicker), findsNothing);
      expect(find.text('Choose start date'), findsOneWidget);
      await tester.tap(find.text('Choose start date'));
      await tester.pumpAndSettle();
      expect(
        tester
            .widget<CalendarDatePicker>(find.byType(CalendarDatePicker))
            .initialDate,
        initial,
      );
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(find.byType(CalendarDatePicker), findsNothing);
      await tester.tap(find.text('Choose start date'));
      await tester.pumpAndSettle();
      await tester.tap(dayButton);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Select date'));
      await tester.pumpAndSettle();
      expect(find.text('Choose a start date.'), findsNothing);
      await tester.tap(find.textContaining('End date ·'));
      await tester.pumpAndSettle();
      final endCalendar = tester.widget<CalendarDatePicker>(
        find.byType(CalendarDatePicker),
      );
      expect(civilDay(endCalendar.firstDate), civilDay(selected));
      expect(civilDay(endCalendar.lastDate), civilDay(selected) + 6);
      await tester.tap(
        find.descendant(
          of: find.byType(CalendarDatePicker),
          matching: find.text('${day + 2}'),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Select date'));
      await tester.pumpAndSettle();
      final startLabel = MaterialLocalizations.of(
        tester.element(find.text('Review trip')),
      ).formatMediumDate(selected);
      await tester.tap(find.text(startLabel));
      await tester.pumpAndSettle();
      await tester.tap(
        find.descendant(
          of: find.byType(CalendarDatePicker),
          matching: find.text('${day - 1}'),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Select date'));
      await tester.pumpAndSettle();
      final locale = MaterialLocalizations.of(
        tester.element(find.text('Review trip')),
      );
      final earlier = DateTime(initial.year, initial.month, day - 1);
      await tester.tap(find.text(locale.formatMediumDate(earlier)));
      await tester.pumpAndSettle();
      await tester.tap(
        find.descendant(
          of: find.byType(CalendarDatePicker),
          matching: find.text('22'),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Select date'));
      await tester.pumpAndSettle();
      expect(
        find.text(
          'End date · ${locale.formatMediumDate(DateTime(initial.year, initial.month, 22))}',
        ),
        findsOneWidget,
      );
      await tester.tap(
        find.text(
          locale.formatMediumDate(DateTime(initial.year, initial.month, 22)),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(
        find.descendant(
          of: find.byType(CalendarDatePicker),
          matching: find.text('${day - 1}'),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Select date'));
      await tester.pumpAndSettle();
      final maxEnd = earlier.add(const Duration(days: 6));
      await tester.tap(
        find.text('End date · ${locale.formatMediumDate(maxEnd)}'),
      );
      await tester.pumpAndSettle();
      await tester.tap(
        find.descendant(
          of: find.byType(CalendarDatePicker),
          matching: find.text('${day + 2}'),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Select date'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Review trip'));
      await tester.pumpAndSettle();
      expect(find.text('Review your trip'), findsOneWidget);
      await tester.tap(find.text('Back to trip details'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Review trip'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Create private trip'));
      await tester.pumpAndSettle();
      expect(repo.trips.values.single.trip.startDay, civilDay(selected) - 1);
      expect(repo.submittedDrafts.single.dayCount, 4);
      expect(repo.trips.values.single.days.length, 4);
    });
    testWidgets('A copied guide supplies its destination through review', (
      tester,
    ) async {
      final repo = FixtureTrips();
      final source = TripSource({
        'title': 'A riverside guide',
        'kind': 'guide',
        'version': '1',
        'destinationId': destination.id,
        'destinationName': destination.name,
        'days': days,
      });
      final router = GoRouter(
        routes: [
          GoRoute(
            path: '/',
            builder: (context, state) => Scaffold(
              body: TextButton(
                onPressed: () =>
                    openTripCreation(context, repo, source: source),
                child: const Text('Copy guide'),
              ),
            ),
          ),
          GoRoute(
            path: '/trips/:id',
            builder: (context, state) =>
                const Scaffold(body: Text('Created trip')),
          ),
        ],
      );
      addTearDown(router.dispose);
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(1440, 910);
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await tester.pumpWidget(
        ProviderScope(
          overrides: [tripReviewEnabledProvider.overrideWithValue(true)],
          child: MaterialApp.router(routerConfig: router),
        ),
      );
      await tester.tap(find.text('Copy guide'));
      await tester.pumpAndSettle();
      expect(find.text('Porto Vela'), findsOneWidget);
      await choose(tester, 1, 'Europe/Lisbon');
      await tester.tap(find.text('Review trip'));
      await tester.pumpAndSettle();
      expect(find.text('Review your trip'), findsOneWidget);
      expect(find.text('Porto Vela'), findsOneWidget);
      await tester.tap(find.text('Back to trip details'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Review trip'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Create private trip'));
      await tester.pumpAndSettle();
      expect(repo.submitted, hasLength(1));
    });
    testWidgets('Afterglow protects unsaved trip details when closing', (
      tester,
    ) async {
      final repo = FixtureTrips();
      await start(tester, repo, 1440);
      await tester.tap(find.text('New trip'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextFormField).first, 'Unsaved trip');
      await tester.tap(find.byTooltip('Cancel creation'));
      await tester.pumpAndSettle();
      expect(find.text('Discard trip details?'), findsOneWidget);
      await tester.tap(find.text('Keep editing'));
      await tester.pumpAndSettle();
      expect(find.text('Unsaved trip'), findsOneWidget);
      expect(repo.submitted, isEmpty);
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(find.text('Discard trip details?'), findsOneWidget);
      await tester.tap(find.text('Discard changes'));
      await tester.pumpAndSettle();
      expect(find.text('New trip'), findsOneWidget);
      expect(repo.submitted, isEmpty);
    });
    return;
  }
  testWidgets('late page is ignored after refresh or repository replacement', (
    tester,
  ) async {
    final old = DelayedPageTrips();
    final replacement = FixtureTrips()
      ..trips['replacement'] = makeTrip(
        'replacement',
        'Replacement trip',
        null,
      );
    Widget screen(TripRepository repo) => ProviderScope(
      child: MaterialApp(home: Scaffold(body: TripsScreen(repo))),
    );
    await tester.pumpWidget(screen(old));
    await tester.pumpAndSettle();
    await tester.tap(find.text('More trips'));
    await tester.pump();
    await tester.tap(find.byTooltip('Refresh Trips'));
    await tester.pumpAndSettle();
    old.nextPage.complete(
      TripPage([makeTrip('stale', 'Stale trip', null).trip], null),
    );
    await tester.pumpAndSettle();
    expect(find.text('Current trip'), findsOneWidget);
    expect(find.text('Stale trip'), findsNothing);
    await tester.pumpWidget(screen(replacement));
    await tester.pumpAndSettle();
    expect(find.text('Replacement trip'), findsOneWidget);
    expect(find.text('Current trip'), findsNothing);
  });
  testWidgets('late page cannot cross a repository replacement', (
    tester,
  ) async {
    final old = DelayedPageTrips();
    final replacement = FixtureTrips()
      ..trips['replacement'] = makeTrip('replacement', 'New owner trip', null);
    Widget screen(TripRepository repo) => ProviderScope(
      child: MaterialApp(home: Scaffold(body: TripsScreen(repo))),
    );
    await tester.pumpWidget(screen(old));
    await tester.pumpAndSettle();
    await tester.tap(find.text('More trips'));
    await tester.pump();
    await tester.pumpWidget(screen(replacement));
    await tester.pumpAndSettle();
    expect(find.text('New owner trip'), findsOneWidget);
    old.nextPage.complete(
      TripPage([makeTrip('stale', 'Old owner trip', null).trip], null),
    );
    await tester.pumpAndSettle();
    expect(find.text('New owner trip'), findsOneWidget);
    expect(find.text('Old owner trip'), findsNothing);
  });
  testWidgets('an empty trip page retains its next cursor', (tester) async {
    final repo = EmptyFirstPageTrips();
    await start(tester, repo, 1440);
    expect(find.text('No trips yet'), findsNothing);
    expect(find.text('More trips'), findsOneWidget);
    final previous = repo.cursors.where((value) => value == 'next-page').length;
    await tester.tap(find.text('More trips'));
    await tester.pumpAndSettle();
    expect(find.text('Later trip'), findsOneWidget);
    expect(
      repo.cursors.where((value) => value == 'next-page').length,
      previous + 1,
    );
  });
  test(
    'B05-U01 civil dates handle rollover without device-zone conversion',
    () {
      final first = civilDay(DateTime.utc(2028, 2, 28, 23));
      final trip = makeTrip('one', 'Coastal plan', first);
      expect(trip.dateAt(1), DateTime.utc(2028, 2, 29));
      expect(makeTrip('two', 'Undated plan', null).dateAt(0), isNull);
      expect(civilDate(earliestTripDay), DateTime.utc(2020));
    },
  );

  test('B05-U02 copies have fresh scoped day and item identities', () {
    final left = makeTrip('fresh-left', 'Guide copy', null);
    final right = makeTrip('fresh-right', 'Guide copy', null);
    expect(left.dayId(0), isNot(right.dayId(0)));
    expect(left.itemId(0, 0), isNot(left.itemId(1, 0)));
    expect(left.itemId(0, 0), isNot(right.itemId(0, 0)));
    expect(left.days, right.days);
  });

  test('B05-U03 exact draft reconciliation rejects changed fields and source digest', () {
    final source = TripSource({'digest': 'original'});
    const draft = TripDraft('Weekend', destination, 'Europe/Lisbon', null);
    final copied = TripDraft(
      'Weekend',
      destination,
      'Europe/Lisbon',
      null,
      source: source,
    );
    final header = <String, dynamic>{
      'title': 'Weekend',
      'destinationId': 'porto-vela',
      'destinationName': 'Porto Vela',
      'zone': 'Europe/Lisbon',
      'startDay': null,
      'origin': source.origin,
    };
    expect(copied.matches(header), isTrue);
    expect(draft.matches(header), isFalse);
    expect(copied.matches({...header, 'title': 'Changed'}), isFalse);
    expect(
      copied.matches({
        ...header,
        'origin': {...source.origin, 'digest': 'changed'},
      }),
      isFalse,
    );
  });

  test('range creation reconciliation binds the initial day count', () {
    const draft = TripDraft(
      'Weekend',
      destination,
      'Europe/Lisbon',
      20787,
      dayCount: 3,
    );
    final original = <String, dynamic>{
      'title': 'Weekend',
      'destinationId': destination.id,
      'destinationName': destination.name,
      'zone': 'Europe/Lisbon',
      'startDay': 20787,
      'origin': null,
      'initialDayCount': 3,
    };
    expect(draft.matches(original), isTrue);
    expect(draft.matches({...original, 'initialDayCount': 2}), isFalse);
    expect(
      creationDigest(original),
      isNot(creationDigest({...original, 'initialDayCount': 2})),
    );
    final legacy = {...original}..remove('initialDayCount');
    expect(
      const TripDraft(
        'Weekend',
        destination,
        'Europe/Lisbon',
        20787,
      ).matches(legacy),
      isTrue,
    );
    expect(draft.matches(legacy), isFalse);
  });

  testWidgets(
    'destination prefill validates choices and preserves pending creation',
    (tester) async {
      final repo = FixtureTrips()..outcomes = [TripCommandStatus.unknown];
      final router = GoRouter(
        routes: [
          GoRoute(
            path: '/',
            builder: (context, _) => Scaffold(
              body: Column(
                children: [
                  TextButton(
                    onPressed: () => openTripCreation(
                      context,
                      repo,
                      initialDestinationId: 'missing',
                    ),
                    child: const Text('Unknown destination'),
                  ),
                  TextButton(
                    onPressed: () => openTripCreation(
                      context,
                      repo,
                      initialDestinationId: destination.id,
                    ),
                    child: const Text('Plan destination'),
                  ),
                ],
              ),
            ),
          ),
        ],
      );
      addTearDown(router.dispose);
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(1440, 910);
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await tester.pumpWidget(
        ProviderScope(
          overrides: [tripReviewEnabledProvider.overrideWithValue(false)],
          child: MaterialApp.router(routerConfig: router),
        ),
      );
      await tester.tap(find.text('Unknown destination'));
      await tester.pumpAndSettle();
      expect(find.text('Porto Vela'), findsNothing);
      await tester.tap(find.byTooltip('Cancel creation'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Plan destination'));
      await tester.pumpAndSettle();
      expect(find.text('Porto Vela'), findsOneWidget);
      await tester.enterText(
        find.byType(TextFormField).first,
        'Prefilled trip',
      );
      await choose(tester, 1, 'Europe/Lisbon');
      await tester.tap(find.text('Create private trip'));
      await tester.pumpAndSettle();
      expect(find.text('Confirmation unavailable'), findsOneWidget);
      await tester.tap(find.text('Leave and check Trips'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Unknown destination'));
      await tester.pumpAndSettle();
      expect(find.text('Prefilled trip'), findsOneWidget);
      expect(find.text('Porto Vela'), findsOneWidget);
      expect(repo.submitted, hasLength(1));
    },
  );

  testWidgets(
    'B05-W01 cancel creates nothing and requires explicit destination/zone',
    (tester) async {
      final repo = FixtureTrips();
      await start(tester, repo, 390);
      expect(find.text('No trips yet'), findsOneWidget);
      await tester.tap(find.text('New trip'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextFormField), 'A quiet weekend');
      await tester.tap(find.text('Create private trip'));
      await tester.pumpAndSettle();
      expect(find.text('Choose a destination.'), findsOneWidget);
      expect(find.text('Choose a timezone.'), findsOneWidget);
      await tester.tap(find.byTooltip('Cancel creation'));
      await tester.pumpAndSettle();
      expect(repo.submitted, isEmpty);
      expect(find.text('No trips yet'), findsOneWidget);
    },
  );

  testWidgets(
    'B05-W02 uncertain creation retains one operation when leaving and resuming',
    (tester) async {
      final repo = FixtureTrips()
        ..outcomes = [TripCommandStatus.unknown, TripCommandStatus.confirmed];
      await start(tester, repo, 390);
      await tester.tap(find.text('New trip'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextFormField), 'A quiet weekend');
      await choose(tester, 0, destination.name);
      await choose(tester, 1, 'Europe/Lisbon');
      await tester.tap(find.text('Create private trip'));
      await tester.pumpAndSettle();
      expect(find.text('Confirmation unavailable'), findsOneWidget);
      await tester.tap(find.text('Leave and check Trips'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Review pending creation'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Check and retry'));
      await tester.pumpAndSettle();
      expect(repo.submitted, hasLength(2));
      expect(identical(repo.submitted.first, repo.submitted.last), isTrue);
      expect(repo.trips, hasLength(1));
      expect(find.text('No stops planned'), findsOneWidget);
      expect(find.text('Undated trip'), findsOneWidget);
    },
  );

  for (final width in [390.0, 768.0, 1440.0]) {
    testWidgets(
      'B05 workspace at ${width.toInt()} px selects the itinerary from calendar',
      (tester) async {
        final repo = FixtureTrips();
        final first = civilDay(DateTime.utc(2027, 1, 31));
        repo.trips['example'] = makeTrip(
          'example',
          'Dated coastal trip',
          first,
        );
        await start(tester, repo, width);
        await tester.tap(find.text('Dated coastal trip'));
        await tester.pumpAndSettle();
        expect(find.text('Amber Quay'), findsOneWidget);
        await tester.ensureVisible(find.byTooltip('Next month'));
        await tester.tap(find.byTooltip('Next month'));
        await tester.pumpAndSettle();
        final second = find.byTooltip(RegExp('Go to itinerary day 2,'));
        await tester.ensureVisible(second);
        await tester.tap(second);
        await tester.pumpAndSettle();
        expect(find.text('Day 2 · Up to the terraces'), findsOneWidget);
        expect(find.text('Cedar Terrace'), findsOneWidget);
        expect(find.text('February 2027'), findsOneWidget);
        expect(tester.takeException(), isNull);
      },
    );
  }
}
