import '../today/travel_day.dart';
import 'repository.dart';

enum TripListFilter { all, upcoming, completed }

bool matchesTripFilter(TripSummary trip, TripListFilter filter, DateTime now) {
  final day = filter == TripListFilter.upcoming
      ? travelLocalDay(now, trip.zone)
      : null;
  return switch (filter) {
    TripListFilter.all => true,
    TripListFilter.upcoming =>
      !trip.closed &&
          trip.startDay != null &&
          day != null &&
          trip.startDay! >= day,
    TripListFilter.completed => trip.closed,
  };
}
