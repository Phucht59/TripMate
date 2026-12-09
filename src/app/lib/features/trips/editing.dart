import 'dart:convert';
import 'dart:math';

import 'repository.dart';

const unscheduledBucket = 'unscheduled';
const privateNoteLimit = 240;
const tripDescriptionLimit = 240;
const timingModes = {
  'UNSCHEDULED': 'Unscheduled',
  'FLEXIBLE_LOCAL': 'Flexible local',
  'FIXED_LOCAL': 'Fixed local',
  'FIXED_INSTANT': 'Fixed instant (UTC)',
};

String freshPlanId(String tripId, String kind) {
  final random = Random.secure();
  final suffix = List.generate(
    12,
    (_) => random.nextInt(256).toRadixString(16).padLeft(2, '0'),
  ).join();
  return '$tripId:$kind:$suffix';
}

Map<String, dynamic> asRow(dynamic value) =>
    Map<String, dynamic>.from(value as Map);
List<TripData> asRows(dynamic value) => (value as List).map(asRow).toList();

String clockLabel(int minute) =>
    '${(minute ~/ 60).toString().padLeft(2, '0')}:${(minute % 60).toString().padLeft(2, '0')}';

int? parseClock(String text) {
  final match = RegExp(r'^(\d{1,2}):(\d{2})$').firstMatch(text.trim());
  if (match == null) return null;
  final hours = int.parse(match[1]!);
  final minutes = int.parse(match[2]!);
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null;
}

int? parseUtcMinute(String text) {
  if (!RegExp(r'^\d{4}-\d\d-\d\dT\d\d:\d\dZ$').hasMatch(text.trim())) {
    return null;
  }
  final value = DateTime.tryParse(text.trim());
  if (value == null ||
      '${value.toIso8601String().substring(0, 16)}Z' != text.trim()) {
    return null;
  }
  return value.millisecondsSinceEpoch ~/ Duration.millisecondsPerMinute;
}

String utcLabel(int minute) =>
    '${DateTime.fromMillisecondsSinceEpoch(minute * 60000, isUtc: true).toIso8601String().substring(0, 16)}Z';

Map<String, dynamic> timingInput(
  String mode,
  int? duration, {
  int? minute,
  int? instant,
}) => {
  'mode': mode,
  'duration': duration,
  'minute': minute,
  'instant': instant,
};

String canonicalEdit(Object? value) {
  if (value is List) return '[${value.map(canonicalEdit).join(',')}]';
  if (value is Map<String, dynamic>) {
    final keys = value.keys.toList()..sort();
    return '{${keys.map((key) => '${jsonEncode(key)}:${canonicalEdit(value[key])}').join(',')}}';
  }
  return jsonEncode(value);
}

class EditDraft {
  EditDraft(this.base)
    : title = base.trip.title,
      description = base.trip.description,
      startDay = base.trip.startDay,
      zone = base.trip.zone,
      days = [
        for (final (index, source) in base.days.indexed)
          {
            'id': base.dayId(index),
            'label': source['label'],
            'stops': [
              for (final (ordinal, item) in (source['stops'] as List).indexed)
                {
                  'mode': 'UNSCHEDULED',
                  ...asRow(item),
                  'id': base.itemId(index, ordinal),
                },
            ],
          },
      ],
      unscheduled = asRows(base.unscheduled);
  final TripPlan base;
  String title;
  String description;
  int? startDay;
  String zone;
  bool anchorsPending = false;
  final List<TripData> days;
  final List<TripData> unscheduled;
  final changes = <TripData>[];

  TripPlan get projection => TripPlan(
    TripSummary(base.trip.id, {
      ...base.trip.data,
      'title': title,
      'description': description,
      'startDay': startDay,
      'zone': zone,
    }),
    days,
    unscheduled: unscheduled,
  );

  List<TripData>? bucket(String id) {
    if (id == unscheduledBucket) return unscheduled;
    for (final day in days) {
      if (day['id'] == id) return day['stops'] as List<TripData>;
    }
    return null;
  }

  Iterable<TripData> get all => [
    ...days.expand((day) => day['stops'] as List<TripData>),
    ...unscheduled,
  ];
  bool repeated(String placeId) =>
      all.any((item) => item['placeId'] == placeId);
  bool fixed(TripData row) =>
      (row['mode'] as String? ?? '').startsWith('FIXED');

  (List<TripData>, int)? find(String id) {
    for (final items in [
      ...days.map((day) => day['stops'] as List<TripData>),
      unscheduled,
    ]) {
      final index = items.indexWhere((item) => item['id'] == id);
      if (index >= 0) return (items, index);
    }
    return null;
  }

  bool apply(TripData command) {
    if (changes.length >= 50) return false;
    final type = command['type'];
    final id = command['id'] as String?;
    final target = command['bucket'] == null
        ? null
        : bucket(command['bucket'] as String);
    final found = id == null ? null : find(id);
    switch (type) {
      case 'set-trip-details':
        final name = command['title'];
        final details = command['description'];
        if ((name != null &&
                (name is! String ||
                    name.isEmpty ||
                    name.trim() != name ||
                    name.length > 120)) ||
            (details != null &&
                (details is! String ||
                    details.trim() != details ||
                    details.length > tripDescriptionLimit)) ||
            ((name == null || title == name) &&
                (details == null || description == details))) {
          return false;
        }
        if (name is String) title = name;
        if (details is String) description = details;
      case 'add-day':
        if (days.length >= 7 || bucket(id!) != null) return false;
        days.add({'id': id, 'label': command['label'], 'stops': <TripData>[]});
      case 'remove-day':
        final index = days.indexWhere((day) => day['id'] == id);
        if (days.length <= 1 || index < 0) return false;
        final removed = days.removeAt(index);
        if (command['handling'] == 'unscheduled') {
          unscheduled.addAll(removed['stops'] as List<TripData>);
        }
        anchorsPending |= all.any(fixed);
      case 'schedule-range':
        final count = command['dayCount'];
        final additions = command['append'];
        if (command['startDay'] is! int ||
            count is! int ||
            count < 1 ||
            count > 7 ||
            additions is! List ||
            additions.length != max(0, count - days.length)) {
          return false;
        }
        final ids = days.map((row) => row['id']).toSet();
        for (final id in additions) {
          if (id is! String || !ids.add(id)) return false;
        }
        final moved = [
          for (final day in days.skip(count)) ...day['stops'] as List<TripData>,
        ];
        if ((moved.isNotEmpty && command['keepRemoved'] != true) ||
            unscheduled.length + moved.length > 48) {
          return false;
        }
        if (count < days.length) days.removeRange(count, days.length);
        unscheduled.addAll(moved);
        for (final id in additions) {
          days.add({
            'id': id,
            'label': 'Day ${days.length + 1}',
            'stops': <TripData>[],
          });
        }
        continue schedule;
      schedule:
      case 'schedule':
        startDay = command['startDay'] as int?;
        zone = command['zone'] as String;
        anchorsPending |= all.any(fixed);
      case 'add-item':
        if (target == null ||
            found != null ||
            target.length >= (identical(target, unscheduled) ? 48 : 24) ||
            all.length >= 96) {
          return false;
        }
        target.add({
          'id': id,
          'title': command['title'],
          'placeId': command['placeId'],
          ...asRow(command['timing']),
          'draftTiming': true,
        });
      case 'edit-item':
        if (found == null) return false;
        found.$1[found.$2] = {
          ...found.$1[found.$2],
          'title': command['title'],
          if (command['timing'] != null) ...{
            ...asRow(command['timing']),
            'draftTiming': true,
            'displayMinute': null,
            'checkStart': null,
          },
        };
      case 'remove-item':
        if (found == null) return false;
        found.$1.removeAt(found.$2);
      case 'set-progress':
        if (found == null) return false;
        final row = found.$1[found.$2];
        final progress = command['progress'];
        if (!['PLANNED', 'COMPLETED', 'SKIPPED'].contains(progress) ||
            (row['progress'] ?? 'PLANNED') == progress) {
          return false;
        }
        if (progress == 'PLANNED') {
          row.remove('progress');
        } else {
          row['progress'] = progress;
        }
      case 'set-private-note':
        final text = command['text'];
        if (id != null && found == null) return false;
        if (text != null &&
            (text is! String ||
                text.isEmpty ||
                text.length > privateNoteLimit ||
                text.trim() != text)) {
          return false;
        }
      case 'move-item':
        if (target == null || found == null) return false;
        final before = command['before'];
        if (before == id ||
            (before != null && !target.any((row) => row['id'] == before)) ||
            (!identical(target, found.$1) &&
                target.length >= (identical(target, unscheduled) ? 48 : 24))) {
          return false;
        }
        final row = found.$1.removeAt(found.$2);
        final index = before == null
            ? target.length
            : target.indexWhere((row) => row['id'] == before);
        if (fixed(row) && !identical(found.$1, target)) anchorsPending = true;
        target.insert(index, row);
      default:
        return false;
    }
    changes.add(command);
    return true;
  }
}

String editDescription(TripData change) => switch (change['type']) {
  'set-trip-details' => 'Edit trip details',
  'add-day' => 'Add day · ${change['label']}',
  'add-item' => 'Add activity · ${change['title']}',
  'edit-item' => 'Edit activity · ${change['title']}',
  'move-item' => 'Move or reorder activity',
  'remove-item' => 'Remove activity',
  'set-progress' => 'Update activity progress',
  'set-private-note' => 'Update private note',
  'remove-day' => 'Remove day',
  'schedule' => 'Change trip dates or timezone',
  'schedule-range' => 'Change the date range to ${change['dayCount']} days',
  _ => 'Change itinerary',
};

class TimingReview {
  const TimingReview(this.conflicts, this.unknown, this.checked);
  final List<String> conflicts;
  final int unknown;
  final int checked;
}

TimingReview reviewTiming(Iterable<TripData> items) {
  final known = <(int, int, String)>[];
  var unknown = 0;
  for (final item in items) {
    final begin = item['checkStart'] as int?;
    final duration = item['duration'] as int?;
    if (begin == null || duration == null) {
      unknown++;
    } else if (duration > 0) {
      known.add((begin, begin + duration, item['title'] as String));
    }
  }
  final conflicts = <String>[];
  for (var i = 0; i < known.length; i++) {
    for (var j = i + 1; j < known.length; j++) {
      final a = known[i], b = known[j];
      if (a.$1 < b.$2 && b.$1 < a.$2) conflicts.add('${a.$3} overlaps ${b.$3}');
    }
  }
  return TimingReview(conflicts, unknown, known.length);
}
