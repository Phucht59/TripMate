import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:crypto/crypto.dart';
import 'package:drift/native.dart';
import 'package:tripmate/features/offline/authority.dart';
import 'package:tripmate/features/offline/package.dart';
import 'package:tripmate/features/offline/platform.dart';
import 'package:tripmate/features/offline/service.dart';
import 'package:tripmate/features/offline/store.dart';
import 'package:tripmate/features/trips/repository.dart';

const fixtureEnvironment = 'LOCAL_FIXTURE/demo-tripmate-foundation';
const fixturePrincipal = 'b08-synthetic-owner';
const fixtureDeviceId = 'b08-test-installation';
const fixtureTrip = 'PreparedTrip00000001';
final fixtureClock = DateTime.utc(2026, 12, 1, 7);

class FixtureDevice implements PreparedDevice {
  FixtureDevice({this.id = fixtureDeviceId});
  @override
  final String id;

  bool admitted = true;
  bool authenticated = false;
  bool revoked = false;
  int bytes = diskReserveBytes * 2;
  final freeSpaceReadings = <int>[];
  int prompts = 0;

  @override
  Future<int> freeBytes() async =>
      freeSpaceReadings.isEmpty ? bytes : freeSpaceReadings.removeAt(0);

  @override
  Future<void> authenticate({PreparedPrompt? prompt}) async {
    prompts++;
    if (!admitted) throw const DownloadFailure(DownloadIssue.deviceLocked);
    authenticated = true;
  }

  @override
  Future<void> lock() async => authenticated = false;

  @override
  Future<void> revoke() async {
    authenticated = false;
    revoked = true;
  }

  // Reversible test-only protection to exercise storage, scope and tamper
  // handling. Android uses its own Keystore implementation.
  List<int> _mask(String purpose) =>
      sha256.convert(utf8.encode('$id/$purpose')).bytes;

  @override
  Future<Uint8List> seal(String purpose, String clearText) async {
    if (!authenticated) throw const DownloadFailure(DownloadIssue.deviceLocked);
    revoked = false;
    final mask = _mask(purpose);
    final clear = utf8.encode(clearText);
    return Uint8List.fromList([
      ...Hmac(sha256, mask).convert(clear).bytes,
      for (final (i, byte) in clear.indexed) byte ^ mask[i % mask.length],
    ]);
  }

  @override
  Future<String> unseal(String purpose, Uint8List sealed) async {
    if (!authenticated || revoked || sealed.length < 32) {
      throw const DownloadFailure(DownloadIssue.invalid);
    }
    final mask = _mask(purpose);
    final result = [
      for (var i = 32; i < sealed.length; i++)
        sealed[i] ^ mask[(i - 32) % mask.length],
    ];
    final digest = Hmac(sha256, mask).convert(result).bytes;
    for (var i = 0; i < digest.length; i++) {
      if (sealed[i] != digest[i]) {
        throw const DownloadFailure(DownloadIssue.invalid);
      }
    }
    return utf8.decode(result);
  }
}

class FixtureAuthority implements PreparedAuthority {
  FixtureAuthority({this.principal = fixturePrincipal});
  @override
  final String principal;

  bool owns = true;
  bool missingReference = false;
  bool reviewReachable = true;
  bool restricted = false;
  int revision = 1;
  String catalog = 'b04-synthetic';
  int reads = 0;
  Future<void> Function()? onCheck;

  TripPlan plan(String id) {
    final start = civilDay(fixtureClock);
    return TripPlan(
      TripSummary(id, {
        'ownerId': principal,
        'title': 'Prepared harbor',
        'state': 'OPEN',
        'zone': 'Etc/UTC',
        'destinationName': 'Porto Vela',
        'startDay': start,
        'revision': revision,
        'origin': {'ownerSecret': 'omit'},
      }),
      [
        {
          'id': '$id:d0',
          'label': 'The quay',
          'stops': [
            {
              'id': '$id:d0:i0',
              'title': 'Quayside stop',
              'placeId': 'quay',
              'mode': 'FLEXIBLE_LOCAL',
              'minute': 540,
              'displayMinute': 540,
              'checkStart': start * 1440 + 540,
              'duration': null,
              'privateNote': 'do not retain',
            },
          ],
        },
        {
          'id': '$id:d1',
          'label': 'The terrace',
          'stops': [
            {'title': 'Terrace walk', 'placeId': null},
          ],
        },
      ],
      unscheduled: [
        {
          'id': '$id:i:${'1' * 24}',
          'title': 'Unscheduled visit',
          'placeId': null,
        },
      ],
    );
  }

  PreparedAuthorityStamp stamp(String id) => (
    plan: normalizePreparedPlan(plan(id)),
    catalog: catalog,
    policy: preparedDigest('policy/$catalog'),
  );

  @override
  Future<PreparedCapture> capture(String tripId) async {
    reads++;
    if (!owns) throw const DownloadFailure(DownloadIssue.restricted);
    return (
      stamp: stamp(tripId),
      places: {
        if (!missingReference)
          'quay': projectPreparedPlace(
            {
              'name': 'Synthetic quay',
              'sourceId': 'editorial',
              'address': '15 Synthetic Quay',
              'coordinates': [12, 22],
              'image': 'remote-invalid',
              'facts': [
                {
                  'label': 'Walkway',
                  'status': 'checked',
                  'value': 'Paved in the synthetic survey',
                  'checkedOn': '2026-11-20',
                  'validThrough': '2026-12-20',
                },
              ],
            },
            {
              'version': '1',
              'attribution': 'Original synthetic fixture',
              'preparedPlaceFields': ['name', 'address', 'facts'],
              'placeTextCopy': ['name', 'address'],
            },
          ),
      },
    );
  }

  @override
  Future<void> check(String tripId, PreparedAuthorityStamp expected) async {
    reads++;
    await onCheck?.call();
    if (!owns || restricted) {
      throw const DownloadFailure(DownloadIssue.restricted);
    }
    final newest = stamp(tripId);
    if (preparedDigest(expected.plan) != preparedDigest(newest.plan) ||
        newest.policy != expected.policy) {
      throw const DownloadFailure(DownloadIssue.changed);
    }
  }

  @override
  Future<DownloadReview> review(PreparedPackage package) async {
    reads++;
    if (!reviewReachable) throw const DownloadFailure(DownloadIssue.connection);
    if (!owns || restricted || missingReference) {
      return DownloadReview.restricted;
    }
    return revision == package.revision && catalog == package.release
        ? DownloadReview.current
        : DownloadReview.stale;
  }
}

PreparedDownloads fixtureDownloads(
  File file,
  FixtureDevice device, {
  DateTime Function()? clock,
}) => PreparedDownloads(
  fixtureEnvironment,
  device,
  PreparedStore(
    NativeDatabase(
      file,
      setup: (db) {
        db.execute('PRAGMA synchronous = FULL');
        db.execute('PRAGMA journal_mode = DELETE');
      },
    ),
  ),
  clock: clock ?? () => fixtureClock,
);
