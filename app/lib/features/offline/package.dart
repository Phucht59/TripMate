import 'dart:convert';

import 'package:crypto/crypto.dart';

import '../discovery/repository.dart';
import '../today/travel_day.dart';
import '../trips/editing.dart';
import '../trips/repository.dart';

const preparedSchema = 1;
const maximumPackageBytes = 256 * 1024;
const maximumDownloads = 6;
const diskReserveBytes = 64 * 1024 * 1024;
const authorizationLifetime = Duration(days: 14);

String preparedDigest(Object? data) =>
    sha256.convert(utf8.encode(canonicalEdit(data))).toString();

enum DownloadIssue {
  notPrepared,
  invalid,
  restricted,
  changed,
  noSpace,
  tooLarge,
  limit,
  deviceLocked,
  passphrase,
  connection,
}

class DownloadFailure implements Exception {
  const DownloadFailure(this.issue);
  final DownloadIssue issue;

  String get message => switch (issue) {
    DownloadIssue.notPrepared => 'No prepared trips on this device.',
    DownloadIssue.invalid =>
      'This download cannot be verified. Prepare it again online.',
    DownloadIssue.restricted =>
      'Offline access to this trip or a required place is restricted.',
    DownloadIssue.changed =>
      'The confirmed trip or source changed. Prepare again.',
    DownloadIssue.noSpace => 'Not enough free storage to prepare this trip.',
    DownloadIssue.tooLarge => 'This trip exceeds the download size limit.',
    DownloadIssue.limit => 'Remove a download before preparing another trip.',
    DownloadIssue.deviceLocked => 'Confirm the device screen lock to continue.',
    DownloadIssue.passphrase =>
      'Enter the offline passphrase to open these downloads.',
    DownloadIssue.connection =>
      'Could not check the current trip. Try again when connected.',
  };
}

void validate(bool condition) {
  if (!condition) throw const DownloadFailure(DownloadIssue.invalid);
}

bool _string(Object? value, int length) =>
    value is String &&
    value.isNotEmpty &&
    value.length <= length &&
    value.trim() == value;
bool _integer(Object? value, int min, int max) =>
    value is int && value >= min && value <= max;
bool _shape(TripData row, List<String> keys) =>
    row.length == keys.length && keys.every(row.containsKey);
final _tripPattern = RegExp(r'^[A-Za-z0-9]{20}$');
final _referencePattern = RegExp(r'^[a-z0-9][a-z0-9-]{0,47}$');
final _digestPattern = RegExp(r'^[a-f0-9]{64}$');
const _timestampCeiling = 4165516800000; // Before 2102 UTC.

class PreparedScope {
  const PreparedScope(this.environment, this.principal, this.device);

  final String environment;
  final String principal;
  final String device;

  TripData get fields => {
    'environment': environment,
    'principal': principal,
    'device': device,
  };
  String get tag => preparedDigest(fields);

  void verify(TripData row) => validate(
    _string(environment, 120) &&
        _string(principal, 128) &&
        _string(device, 64) &&
        fields.entries.every((entry) => row[entry.key] == entry.value),
  );
}

class PreparedGrant {
  const PreparedGrant(this.scope, this.issued);
  final PreparedScope scope;
  final DateTime issued;

  String encode() => jsonEncode({
    'schema': preparedSchema,
    ...scope.fields,
    'issued': issued.millisecondsSinceEpoch,
  });

  static PreparedGrant decode(
    String text,
    String environment,
    String device,
    DateTime now,
  ) {
    try {
      final row = asRow(jsonDecode(text));
      validate(
        _shape(row, ['schema', 'environment', 'principal', 'device', 'issued']),
      );
      validate(
        row['schema'] == preparedSchema &&
            _integer(row['issued'], 1, _timestampCeiling),
      );
      final scope = PreparedScope(
        environment,
        row['principal'] as String,
        device,
      );
      scope.verify(row);
      final issued = DateTime.fromMillisecondsSinceEpoch(
        row['issued'] as int,
        isUtc: true,
      );
      validate(validPreparedAge(issued, now));
      return PreparedGrant(scope, issued);
    } catch (_) {
      throw const DownloadFailure(DownloadIssue.invalid);
    }
  }
}

bool validPreparedAge(DateTime prepared, DateTime now) =>
    !now.isBefore(prepared.subtract(const Duration(minutes: 5))) &&
    now.isBefore(prepared.add(authorizationLifetime));

const _metadataFields = [
  'title',
  'state',
  'destinationName',
  'zone',
  'revision',
  'startDay',
];
const _timingFields = [
  'minute',
  'displayMinute',
  'checkStart',
  'duration',
  'instant',
  'anchorDay',
  'anchorZone',
];
const _factFields = ['label', 'status', 'value', 'checkedOn', 'validThrough'];

TripData normalizePreparedPlan(TripPlan source) {
  TripData row(dynamic raw, String id, int ordinal) => {
    'id': id,
    'ordinal': ordinal,
    'title': raw['title'],
    'placeId': raw['placeId'],
    'mode': raw['mode'] ?? 'UNSCHEDULED',
    if (raw['progress'] != null) 'progress': raw['progress'],
    for (final name in _timingFields) name: raw[name],
  };
  return {
    'trip': {for (final name in _metadataFields) name: source.trip.data[name]},
    'days': [
      for (final (index, day) in source.days.indexed)
        {
          'id': source.dayId(index),
          'ordinal': index,
          'label': day['label'],
          'stops': [
            for (final (ordinal, item) in (day['stops'] as List).indexed)
              row(item, source.itemId(index, ordinal), ordinal),
          ],
        },
    ],
    'unscheduled': [
      for (final (ordinal, item) in source.unscheduled.indexed)
        row(item, item['id'] as String, ordinal),
    ],
  };
}

Iterable<TripData> _items(TripData plan) sync* {
  for (final day in asRows(plan['days'])) {
    yield* asRows(day['stops']);
  }
  yield* asRows(plan['unscheduled']);
}

List<String> planReferences(TripData plan) => ({
  for (final row in _items(plan))
    if (row['placeId'] case final String id) id,
}.toList()..sort());

TripData _inventory(TripData plan) => {
  'days': [for (final day in asRows(plan['days'])) day['id']],
  'items': [for (final item in _items(plan)) item['id']],
  'references': planReferences(plan),
};

TripData _counts(TripData plan, TripData inventory) => {
  for (final key in ['days', 'items', 'references'])
    key: (inventory[key] as List).length,
  'unscheduled': (plan['unscheduled'] as List).length,
};

class PreparedPackage {
  PreparedPackage._(this.manifest, this.plan, this.places);

  final TripData manifest;
  final TripData plan;
  final Map<String, TripData> places;

  String get tripId => manifest['tripId'] as String;
  int get revision => manifest['revision'] as int;
  DateTime get savedAt => DateTime.fromMillisecondsSinceEpoch(
    manifest['preparedAt'] as int,
    isUtc: true,
  );
  String get release => manifest['catalog'] as String;
  String get policyDigest => manifest['policyDigest'] as String;
  TripPlan get itinerary => TripPlan(
    TripSummary(tripId, asRow(plan['trip'])),
    plan['days'] as List,
    unscheduled: plan['unscheduled'] as List,
  );

  TargetResult place(ContentRef ref) {
    final data = ref.kind == ContentKind.place ? places[ref.id] : null;
    if (data == null) return const TargetResult(TargetStatus.unavailable);
    return TargetResult(
      TargetStatus.available,
      card: ContentCard(ref, data),
      source: {
        'attribution': data['attribution'],
        'placeTextCopy': data['copy'],
      },
    );
  }

  static PreparedPackage capture({
    required PreparedScope scope,
    required String id,
    required TripData plan,
    required Map<String, TripData> places,
    required String release,
    required String policyDigest,
    required DateTime now,
  }) {
    final inventory = _inventory(plan);
    final result = PreparedPackage._(
      {
        'schema': preparedSchema,
        ...scope.fields,
        'tripId': id,
        'revision': plan['trip']['revision'],
        'zone': plan['trip']['zone'],
        'preparedAt': now.millisecondsSinceEpoch,
        'catalog': release,
        'policyDigest': policyDigest,
        'counts': _counts(plan, inventory),
        'inventory': inventory,
      },
      plan,
      places,
    );
    return decode(result.encode(), scope, now);
  }

  String encode() {
    final body = {'manifest': manifest, 'plan': plan, 'places': places};
    final result = jsonEncode({...body, 'digest': preparedDigest(body)});
    if (utf8.encode(result).length > maximumPackageBytes) {
      throw const DownloadFailure(DownloadIssue.tooLarge);
    }
    return result;
  }

  static PreparedPackage decode(String raw, PreparedScope scope, DateTime now) {
    if (raw.length > maximumPackageBytes ||
        utf8.encode(raw).length > maximumPackageBytes) {
      throw const DownloadFailure(DownloadIssue.tooLarge);
    }
    try {
      final envelope = asRow(jsonDecode(raw));
      validate(_shape(envelope, ['manifest', 'plan', 'places', 'digest']));
      final digest = envelope.remove('digest');
      validate(digest == preparedDigest(envelope));
      final manifest = asRow(envelope['manifest']);
      scope.verify(manifest);
      validate(
        _shape(manifest, [
          'schema',
          'environment',
          'principal',
          'device',
          'tripId',
          'revision',
          'zone',
          'preparedAt',
          'catalog',
          'policyDigest',
          'counts',
          'inventory',
        ]),
      );
      final id = manifest['tripId'] as String;
      validate(
        manifest['schema'] == preparedSchema && _tripPattern.hasMatch(id),
      );
      validate(
        _string(manifest['catalog'], 96) &&
            _digestPattern.hasMatch(manifest['policyDigest'] as String) &&
            _integer(manifest['preparedAt'], 1, _timestampCeiling),
      );
      final plan = asRow(envelope['plan']);
      _verifyPlan(plan, id, manifest);
      final inventory = _inventory(plan);
      validate(
        preparedDigest(inventory) == preparedDigest(manifest['inventory']),
      );
      validate(
        preparedDigest(_counts(plan, inventory)) ==
            preparedDigest(manifest['counts']),
      );
      final places = asRow(envelope['places'])
          .map((id, row) => MapEntry(id, asRow(row)));
      validate(places.length == (inventory['references'] as List).length);
      for (final id in inventory['references'] as List<String>) {
        validate(places.containsKey(id));
        _verifyPlace(places[id]!);
      }
      final result = PreparedPackage._(manifest, plan, places);
      validate(validPreparedAge(result.savedAt, now));
      return result;
    } catch (_) {
      throw const DownloadFailure(DownloadIssue.invalid);
    }
  }
}

void _verifyPlan(TripData plan, String id, TripData manifest) {
  validate(_shape(plan, ['trip', 'days', 'unscheduled']));
  final trip = asRow(plan['trip']);
  final start = trip['startDay'];
  validate(
    _shape(trip, _metadataFields) &&
        _string(trip['title'], 120) &&
        _string(trip['destinationName'], 120) &&
        ['OPEN', 'CLOSED'].contains(trip['state']) &&
        zones.contains(trip['zone']) &&
        trip['zone'] == manifest['zone'] &&
        _integer(trip['revision'], 1, 2147483647) &&
        trip['revision'] == manifest['revision'] &&
        (start == null || _integer(start, earliestTripDay, latestTripStartDay)),
  );
  final days = asRows(plan['days']);
  final unscheduled = asRows(plan['unscheduled']);
  validate(days.isNotEmpty && days.length <= 7 && unscheduled.length <= 48);
  final dayPattern = RegExp('^$id:d(?:[0-6]|:[a-f0-9]{24})\$');
  final itemPattern = RegExp('^$id:(?:d[0-6]:i[0-9]+|i:[a-f0-9]{24})\$');
  final ids = <String>{};
  var count = 0;
  void verifyItems(List<TripData> rows, {required bool bucket, int? day}) {
    count += rows.length;
    for (final (ordinal, row) in rows.indexed) {
      validate(
        _shape(row, [
              'id',
              'ordinal',
              'title',
              'placeId',
              'mode',
              if (row.containsKey('progress')) 'progress',
              ..._timingFields,
            ]) &&
            itemPattern.hasMatch(row['id'] as String) &&
            ids.add(row['id'] as String) &&
            row['ordinal'] == ordinal &&
            _string(row['title'], 120) &&
            (!row.containsKey('progress') ||
                ['COMPLETED', 'SKIPPED'].contains(row['progress'])) &&
            (row['placeId'] == null ||
                _referencePattern.hasMatch(row['placeId'] as String)),
      );
      final mode = row['mode'];
      final minute = row['minute'];
      final instant = row['instant'];
      final anchor = row['anchorDay'];
      final zone = row['anchorZone'];
      final display = row['displayMinute'];
      final check = row['checkStart'];
      final duration = row['duration'];
      const earliestMinute = earliestTripDay * 1440 - 1440;
      const latestMinute = (latestTripStartDay + 8) * 1440;
      validate(
        timingModes.containsKey(mode) &&
            (display == null || _integer(display, 0, 1439)) &&
            (duration == null || _integer(duration, 0, 10080)) &&
            (check == null || _integer(check, earliestMinute, latestMinute)) &&
            (!bucket || (check == null && display == null)),
      );
      validate(switch (mode) {
        'UNSCHEDULED' => _timingFields.every((field) => row[field] == null),
        'FLEXIBLE_LOCAL' =>
          _integer(minute, 0, 1439) &&
              instant == null &&
              anchor == null &&
              zone == null,
        'FIXED_LOCAL' =>
          _integer(minute, 0, 1439) &&
              _integer(anchor, earliestTripDay, latestTripStartDay + 6) &&
              zones.contains(zone) &&
              _integer(instant, earliestMinute, latestMinute),
        'FIXED_INSTANT' =>
          minute == null &&
              anchor == null &&
              zone == null &&
              _integer(instant, earliestMinute, latestMinute),
        _ => false,
      });
      if (mode == 'FIXED_LOCAL') {
        validate(
          travelLocalMinute(instant as int, zone as String) ==
              (anchor as int) * 1440 + (minute as int),
        );
        if (!bucket) {
          validate(day == anchor && trip['zone'] == zone && check == instant);
        }
      }
      if (!bucket && mode == 'FIXED_INSTANT') {
        validate(day != null && check == instant && display is int);
      }
      if (check case final int resolved) {
        final expectedMinute = mode == 'FIXED_INSTANT' ? display : minute;
        validate(
          day != null &&
              expectedMinute is int &&
              travelLocalMinute(resolved, trip['zone'] as String) ==
                  day * 1440 + expectedMinute,
        );
      }
    }
  }

  for (final (ordinal, day) in days.indexed) {
    validate(
      _shape(day, ['id', 'ordinal', 'label', 'stops']) &&
          dayPattern.hasMatch(day['id'] as String) &&
          ids.add(day['id'] as String) &&
          day['ordinal'] == ordinal &&
          _string(day['label'], 120),
    );
    final rows = asRows(day['stops']);
    validate(rows.length <= 24);
    verifyItems(
      rows,
      bucket: false,
      day: start == null ? null : (start as int) + ordinal,
    );
  }
  verifyItems(unscheduled, bucket: true);
  validate(count <= 96);
}

void _verifyPlace(TripData row) {
  validate(
    _shape(row, [
          'name',
          'address',
          'facts',
          'source',
          'version',
          'attribution',
          'copy',
        ]) &&
        _string(row['name'], 160) &&
        (row['address'] == null || _string(row['address'], 280)) &&
        _referencePattern.hasMatch(row['source'] as String) &&
        _string(row['version'], 120) &&
        _string(row['attribution'], 280),
  );
  final copy = row['copy'] as List;
  validate(
    copy.length <= 2 &&
        copy.toSet().length == copy.length &&
        copy.every(
          (field) => ['name', 'address'].contains(field) && row[field] != null,
        ),
  );
  final facts = asRows(row['facts']);
  validate(facts.length <= 8);
  for (final fact in facts) {
    validate(
      fact.keys.every(_factFields.contains) &&
          _string(fact['label'], 160) &&
          [
            'checked',
            'stale',
            'unknown',
            'estimate',
          ].contains(fact['status']) &&
          (fact['value'] == null || _string(fact['value'], 280)),
    );
    for (final field in ['checkedOn', 'validThrough']) {
      final text = fact[field];
      if (text == null) continue;
      validate(text is String && RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(text));
      final date = DateTime.tryParse('${text}T00:00:00Z');
      validate(date != null && date.toIso8601String().startsWith('${text}T'));
    }
  }
}
