import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../trips/editing.dart';
import '../trips/repository.dart';
import 'travel_zones.g.dart';

final travelClockProvider = Provider<DateTime Function()>(
  (ref) => DateTime.now,
);

int epochMinute(DateTime instant) =>
    instant.millisecondsSinceEpoch ~/ Duration.millisecondsPerMinute;

int? travelLocalDay(DateTime instant, String zone) {
  final minute = travelLocalMinute(epochMinute(instant), zone);
  return minute == null ? null : minute ~/ 1440;
}

int? travelLocalMinute(int minute, String zone) {
  final transitions = travelZoneTransitions[zone];
  if (transitions == null ||
      minute < transitions.first.$1 ||
      minute >= travelZoneEnd) {
    return null;
  }
  var low = 0;
  var high = transitions.length;
  while (high - low > 1) {
    final middle = (low + high) ~/ 2;
    if (transitions[middle].$1 <= minute) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return minute + transitions[low].$2;
}

enum TravelPhase { undated, upcoming, active, past, closed, dateUnavailable }

TravelPhase travelPhase(TripPlan plan, int? localDay) {
  final start = plan.trip.startDay;
  if (plan.trip.closed) return TravelPhase.closed;
  if (start == null) return TravelPhase.undated;
  if (localDay == null) return TravelPhase.dateUnavailable;
  if (localDay < start) return TravelPhase.upcoming;
  return localDay < start + plan.days.length
      ? TravelPhase.active
      : TravelPhase.past;
}

class TravelActivity {
  const TravelActivity(this.id, this.data, this.day, this.ordinal);

  final String id;
  final TripData data;
  final int? day;
  final int ordinal;

  String get title => data['title'] as String;
  String? get place => data['placeId'] as String?;
  int? get minute => (data['displayMinute'] ?? data['minute']) as int?;
  int? get instant => data['checkStart'] as int?;
  int? get duration => data['duration'] as int?;
  String? get progressLabel => switch (data['progress']) {
    'COMPLETED' => 'Completed',
    'SKIPPED' => 'Skipped',
    _ => null,
  };
  bool get hasTime => switch (data['mode']) {
    'FIXED_INSTANT' => data['instant'] != null || minute != null,
    'FLEXIBLE_LOCAL' || 'FIXED_LOCAL' => minute != null,
    _ => false,
  };
  bool unresolved(TripPlan plan) =>
      hasTime &&
      (day == null ||
          minute == null ||
          (plan.trip.startDay != null && instant == null));

  String timeLabel(TripPlan plan) {
    if (unresolved(plan)) return 'Timing unresolved';
    if (!hasTime) return 'Unscheduled';
    if (plan.trip.startDay == null) return 'Suggested ${clockLabel(minute!)}';
    return clockLabel(minute!);
  }
}

Iterable<TravelActivity> travelActivities(TripPlan plan, int? day) sync* {
  final rows = day == null ? plan.unscheduled : plan.days[day]['stops'] as List;
  for (final (ordinal, row) in rows.indexed) {
    final data = asRow(row);
    yield TravelActivity(
      day == null ? data['id'] as String : plan.itemId(day, ordinal),
      data,
      day,
      ordinal,
    );
  }
}

TravelActivity? nextTravelActivity(TripPlan plan, DateTime now) {
  if (plan.trip.closed ||
      plan.trip.startDay == null ||
      travelLocalDay(now, plan.trip.zone) == null) {
    return null;
  }
  final threshold = now.millisecondsSinceEpoch;
  TravelActivity? next;
  for (var day = 0; day < plan.days.length; day++) {
    for (final item in travelActivities(plan, day)) {
      final instant = item.instant;
      if (item.progressLabel != null ||
          !item.hasTime ||
          item.unresolved(plan) ||
          instant == null ||
          instant * 60000 < threshold) {
        continue;
      }
      // Stable ties keep the first itinerary day and ordinal.
      if (next == null || instant < next.instant!) next = item;
    }
  }
  return next;
}

class TravelSelection {
  const TravelSelection(this.civilDate, this.dayId);
  final int? civilDate;
  final String dayId;

  factory TravelSelection.fromDay(TripPlan plan, int day) => TravelSelection(
    plan.trip.startDay == null ? null : plan.trip.startDay! + day,
    plan.dayId(day),
  );

  int? resolve(TripPlan plan) {
    final start = plan.trip.startDay;
    if (civilDate != null && start != null) {
      final index = civilDate! - start;
      return index >= 0 && index < plan.days.length ? index : null;
    }
    for (var day = 0; day < plan.days.length; day++) {
      if (plan.dayId(day) == dayId) return day;
    }
    return null;
  }
}

class TravelSnapshot {
  const TravelSnapshot(
    this.choices,
    this.active,
    this.selected, {
    this.more = false,
  });

  final List<TripSummary> choices;
  final List<String> active;
  final TripPlan? selected;
  final bool more;
}

Future<TravelSnapshot> readTravelSnapshot(
  TripRepository repo,
  String? preference,
  DateTime now,
) async {
  final choices = <TripSummary>[];
  Object? cursor;
  for (var pageIndex = 0; pageIndex < 2; pageIndex++) {
    final page = await repo.list(after: cursor);
    choices.addAll(page.trips);
    cursor = page.next;
    if (cursor == null) break;
  }

  // B06 plans have one to seven consecutive days. Only potentially active
  // trips require a plan read to determine their exact end date.
  final active = <TripPlan>[];
  TripPlan? preferred;
  for (final trip in choices) {
    final local = travelLocalDay(now, trip.zone);
    final start = trip.startDay;
    final possible =
        !trip.closed &&
        local != null &&
        start != null &&
        local >= start &&
        local - start < 7;
    if (!possible && trip.id != preference) continue;
    final plan = await repo.read(trip.id);
    if (trip.id == preference) preferred = plan;
    if (plan != null &&
        travelPhase(plan, travelLocalDay(now, plan.trip.zone)) ==
            TravelPhase.active) {
      active.add(plan);
    }
  }
  if (preference != null && !choices.any((trip) => trip.id == preference)) {
    preferred = await repo.read(preference);
    if (preferred != null) {
      choices.add(preferred.trip);
      if (travelPhase(preferred, travelLocalDay(now, preferred.trip.zone)) ==
          TravelPhase.active) {
        active.add(preferred);
      }
    }
  }
  if (preference == null && active.isEmpty) {
    TripSummary? defaultTrip;
    int? shortest;
    for (final trip in choices) {
      final local = travelLocalDay(now, trip.zone);
      final start = trip.startDay;
      if (!trip.closed && local != null && start != null && start > local) {
        final countdown = start - local;
        if (shortest == null || countdown < shortest) {
          shortest = countdown;
          defaultTrip = trip;
        }
      }
    }
    defaultTrip ??= choices
        .where((trip) => !trip.closed && trip.startDay == null)
        .firstOrNull;
    defaultTrip ??= choices.where((trip) => !trip.closed).firstOrNull;
    defaultTrip ??= choices.firstOrNull;
    if (defaultTrip != null) preferred = await repo.read(defaultTrip.id);
  }
  return TravelSnapshot(
    choices,
    active.map((plan) => plan.trip.id).toList(),
    preference == null && active.length == 1 ? active.single : preferred,
    more: cursor != null,
  );
}
