import 'dart:convert';

import '../sharing/repository.dart';
import '../trips/editing.dart';
import '../trips/repository.dart';
import 'package.dart';

/// A separately versioned, redacted shared itinerary. It must be sealed by the
/// prepared-device vault before storage; the digest alone is not encryption.
class PreparedSharedPackage {
  const PreparedSharedPackage._(this.manifest, this.projection);

  final TripData manifest;
  final TripData projection;

  String get viewId => manifest['viewId'] as String;
  DateTime get savedAt => DateTime.fromMillisecondsSinceEpoch(
    manifest['preparedAt'] as int,
    isUtc: true,
  );
  DateTime? get expiresAt => manifest['expiresAt'] == null
      ? null
      : DateTime.fromMillisecondsSinceEpoch(
          manifest['expiresAt'] as int,
          isUtc: true,
        );
  SharedView get view => SharedView(viewId, projection);

  bool usableAt(DateTime now) =>
      validPreparedAge(savedAt, now) &&
      (expiresAt == null || now.isBefore(expiresAt!));

  static PreparedSharedPackage capture({
    required PreparedScope scope,
    required SharedView view,
    required SharedGrant grant,
    required DateTime now,
  }) {
    final body = {
      'manifest': {
        'schema': 1,
        ...scope.fields,
        'viewId': view.id,
        'preparedAt': now.toUtc().millisecondsSinceEpoch,
        'accessRevision': grant.revision,
        'expiresAt': grant.expiresAt?.toUtc().millisecondsSinceEpoch,
      },
      'projection': view.data,
    };
    return decode(
      jsonEncode({...body, 'digest': preparedDigest(body)}),
      scope,
      now,
    );
  }

  String encode() {
    final body = {'manifest': manifest, 'projection': projection};
    final raw = jsonEncode({...body, 'digest': preparedDigest(body)});
    if (utf8.encode(raw).length > maximumPackageBytes) {
      throw const DownloadFailure(DownloadIssue.tooLarge);
    }
    return raw;
  }

  static PreparedSharedPackage decode(
    String raw,
    PreparedScope scope,
    DateTime now,
  ) {
    if (utf8.encode(raw).length > maximumPackageBytes) {
      throw const DownloadFailure(DownloadIssue.tooLarge);
    }
    try {
      final envelope = asRow(jsonDecode(raw));
      validate(_keys(envelope, ['manifest', 'projection', 'digest']));
      final digest = envelope.remove('digest');
      validate(digest == preparedDigest(envelope));
      final manifest = asRow(envelope['manifest']);
      validate(
        _keys(manifest, [
          'schema',
          'environment',
          'principal',
          'device',
          'viewId',
          'preparedAt',
          'accessRevision',
          'expiresAt',
        ]),
      );
      scope.verify(manifest);
      final viewId = manifest['viewId'];
      final issued = manifest['preparedAt'];
      final expires = manifest['expiresAt'];
      validate(
        manifest['schema'] == 1 &&
            viewId is String &&
            RegExp(r'^[A-Za-z0-9]{20}$').hasMatch(viewId) &&
            _integer(issued, 1, 4165516800000) &&
            _integer(manifest['accessRevision'], 1, 2147483647) &&
            (expires == null || _integer(expires, 1, 253402300799999)),
      );
      final projection = asRow(envelope['projection']);
      _validateProjection(projection);
      final result = PreparedSharedPackage._(manifest, projection);
      validate(result.usableAt(now));
      return result;
    } catch (_) {
      throw const DownloadFailure(DownloadIssue.invalid);
    }
  }
}

bool _keys(TripData row, List<String> keys) =>
    row.length == keys.length && keys.every(row.containsKey);
bool _integer(Object? value, int min, int max) =>
    value is int && value >= min && value <= max;
bool _text(Object? value, int max) =>
    value is String &&
    value.isNotEmpty &&
    value.length <= max &&
    value.trim() == value;

void _validateProjection(TripData row) {
  validate(
    _keys(row, [
      'schema',
      'revision',
      'releaseId',
      'policyDigest',
      'destination',
      'startDay',
      'zone',
      'days',
      'unscheduled',
      'offlineAllowed',
    ]),
  );
  validate(
    row['schema'] == 1 &&
        row['offlineAllowed'] == true &&
        _integer(row['revision'], 1, 2147483647) &&
        _text(row['releaseId'], 96) &&
        _text(row['policyDigest'], 128) &&
        _text(row['destination'], 160) &&
        zones.contains(row['zone']) &&
        (row['startDay'] == null ||
            _integer(row['startDay'], earliestTripDay, latestTripStartDay)) &&
        row['days'] is List &&
        row['unscheduled'] is List,
  );
  final days = row['days'] as List;
  final unscheduled = row['unscheduled'] as List;
  validate(days.isNotEmpty && days.length <= 7 && unscheduled.length <= 48);
  var total = 0;
  void stops(List rows, {required bool scheduled}) {
    total += rows.length;
    for (final raw in rows) {
      final stop = asRow(raw);
      validate(
        _keys(stop, ['name', 'address', 'attribution', 'minute']) &&
            _text(stop['name'], 160) &&
            (stop['address'] == null || _text(stop['address'], 280)) &&
            _text(stop['attribution'], 280) &&
            (stop['minute'] == null ||
                (scheduled && _integer(stop['minute'], 0, 1439))),
      );
    }
  }

  for (final (index, raw) in days.indexed) {
    final day = asRow(raw);
    validate(
      _keys(day, ['ordinal', 'stops']) &&
          day['ordinal'] == index + 1 &&
          day['stops'] is List &&
          (day['stops'] as List).length <= 24,
    );
    stops(day['stops'] as List, scheduled: true);
  }
  stops(unscheduled, scheduled: false);
  validate(total <= 96);
}
