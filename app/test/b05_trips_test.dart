import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tripmate/app/shell.dart';
import 'package:tripmate/features/trips/repository.dart';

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
    final result = outcomes.isEmpty
        ? TripCommandStatus.confirmed
        : outcomes.removeAt(0);
    if (result == TripCommandStatus.confirmed) {
      trips[operation.targetId] = makeTrip(
        operation.targetId,
        draft.title,
        draft.startDay,
        days: const [
          {'label': 'Start planning', 'stops': []},
        ],
      );
    }
    return result;
  }

  @override
  Future<TripCommandStatus> changeLifecycle(TripOperation operation) async =>
      TripCommandStatus.unavailable;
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
      overrides: [tripsProvider.overrideWithValue(repo)],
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
