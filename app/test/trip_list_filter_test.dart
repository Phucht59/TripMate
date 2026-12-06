import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tripmate/features/trips/gallery.dart';
import 'package:tripmate/features/trips/list_filter.dart';
import 'package:tripmate/features/trips/repository.dart';

void main() {
  TripSummary trip(String state, int? day, [String zone = 'Asia/Singapore']) =>
      TripSummary('fixture', {'state': state, 'startDay': day, 'zone': zone});
  final instant = DateTime.utc(2026, 12, 5, 18);
  final december6 = civilDay(DateTime.utc(2026, 12, 6));

  testWidgets(
    'all trips group future dates and closed state without inferring active plans',
    (tester) async {
      TripSummary item(
        String title,
        String state,
        int? day, [
        String zone = 'Asia/Singapore',
      ]) => TripSummary(title, {
        'title': title,
        'state': state,
        'startDay': day,
        'zone': zone,
        'destinationName': 'Porto',
      });
      await tester.pumpWidget(
        ProviderScope(
          child: MaterialApp(
            home: Scaffold(
              body: SingleChildScrollView(
                child: GroupedTripGallery([
                  item('Today trip', 'OPEN', december6),
                  item('Future trip', 'OPEN', december6 + 1),
                  item('Unknown zone', 'OPEN', december6 + 1, 'Invalid/Zone'),
                  item('Closed trip', 'CLOSED', december6 + 1),
                ], instant),
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Open trips'), findsOneWidget);
      expect(find.text('Upcoming trips'), findsOneWidget);
      expect(find.text('Closed trips'), findsOneWidget);
      final openY = tester.getTopLeft(find.text('Open trips')).dy;
      final futureY = tester.getTopLeft(find.text('Upcoming trips')).dy;
      expect(tester.getTopLeft(find.text('Today trip')).dy, greaterThan(openY));
      expect(
        tester.getTopLeft(find.text('Unknown zone')).dy,
        lessThan(futureY),
      );
      expect(
        tester.getTopLeft(find.text('Future trip')).dy,
        greaterThan(futureY),
      );
    },
  );

  test('upcoming compares the date in each trip timezone', () {
    expect(
      matchesTripFilter(
        trip('OPEN', december6 - 1),
        TripListFilter.upcoming,
        instant,
      ),
      false,
    );
    expect(
      matchesTripFilter(
        trip('OPEN', december6),
        TripListFilter.upcoming,
        instant,
      ),
      true,
    );
    expect(
      matchesTripFilter(
        trip('OPEN', december6 - 1, 'Etc/UTC'),
        TripListFilter.upcoming,
        instant,
      ),
      true,
    );
    expect(
      matchesTripFilter(trip('OPEN', null), TripListFilter.upcoming, instant),
      false,
    );
    expect(
      matchesTripFilter(
        trip('CLOSED', december6),
        TripListFilter.upcoming,
        instant,
      ),
      false,
    );
    expect(
      matchesTripFilter(
        trip('OPEN', december6, 'Unknown/Zone'),
        TripListFilter.upcoming,
        instant,
      ),
      false,
    );
  });

  test('completed follows the confirmed lifecycle', () {
    expect(
      matchesTripFilter(
        trip('CLOSED', null),
        TripListFilter.completed,
        instant,
      ),
      true,
    );
    expect(
      matchesTripFilter(
        trip('OPEN', december6 - 1),
        TripListFilter.completed,
        instant,
      ),
      false,
    );
    expect(
      matchesTripFilter(trip('OPEN', null), TripListFilter.all, instant),
      true,
    );
  });
}
