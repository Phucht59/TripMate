import 'package:cloud_firestore/cloud_firestore.dart';

import '../trips/editing.dart';
import '../trips/repository.dart';
import 'package.dart';

enum DownloadReview { current, stale, restricted }

bool admitsPreparedCatalog(TripData? pointer) => pointer?['synthetic'] == true;

Future<T> retryPreparedAuthorityRead<T>(Future<T> Function() read) async {
  for (var attempt = 0; attempt < 2; attempt++) {
    try {
      return await read().timeout(const Duration(seconds: 15));
    } on DownloadFailure catch (failure) {
      if (failure.issue != DownloadIssue.connection || attempt == 1) {
        rethrow;
      }
    } on FirebaseException catch (error) {
      if (['permission-denied', 'unauthenticated'].contains(error.code)) {
        throw const DownloadFailure(DownloadIssue.restricted);
      }
      if (attempt == 1) {
        throw const DownloadFailure(DownloadIssue.connection);
      }
    } on TripSnapshotStale {
      throw const DownloadFailure(DownloadIssue.changed);
    } catch (_) {
      if (attempt == 1) {
        throw const DownloadFailure(DownloadIssue.connection);
      }
    }
    await Future<void>.delayed(const Duration(milliseconds: 350));
  }
  throw const DownloadFailure(DownloadIssue.connection);
}

typedef PreparedAuthorityStamp = ({
  TripData plan,
  String catalog,
  String policy,
});
typedef PreparedCapture = ({
  PreparedAuthorityStamp stamp,
  Map<String, TripData> places,
});

abstract interface class PreparedAuthority {
  String get principal;
  Future<PreparedCapture> capture(String tripId);
  Future<void> check(String tripId, PreparedAuthorityStamp expected);
  Future<DownloadReview> review(PreparedPackage package);
}

class FirestorePreparedAuthority implements PreparedAuthority {
  const FirestorePreparedAuthority(this.trips, this.signedInPrincipal);
  final FirestoreTrips trips;
  final String? Function() signedInPrincipal;

  @override
  String get principal => trips.uid;
  FirebaseFirestore get db => trips.db;

  Future<T> _online<T>(Future<T> Function() read) =>
      retryPreparedAuthorityRead(read);

  Future<({PreparedAuthorityStamp stamp, TripData sources})> _readStamp(
    String id,
  ) async {
    if (signedInPrincipal() != principal) {
      throw const DownloadFailure(DownloadIssue.restricted);
    }
    final plan = await trips.read(id);
    if (plan == null ||
        plan.trip.data['ownerId'] != principal ||
        !['OPEN', 'CLOSED'].contains(plan.trip.state)) {
      throw const DownloadFailure(DownloadIssue.restricted);
    }
    final pointer = (await trips.pointer.get(FirestoreTrips.server)).data();
    if (pointer == null ||
        !admitsPreparedCatalog(pointer) ||
        pointer['releaseId'] is! String ||
        pointer['digest'] is! String ||
        pointer['sources'] is! Map ||
        signedInPrincipal() != principal) {
      throw const DownloadFailure(DownloadIssue.restricted);
    }
    final sources = asRow(pointer['sources']);
    return (
      stamp: (
        plan: normalizePreparedPlan(plan),
        catalog: pointer['releaseId'] as String,
        policy: preparedDigest({
          'digest': pointer['digest'],
          'sources': sources,
        }),
      ),
      sources: sources,
    );
  }

  Future<Map<String, TripData>> _places(
    String catalog,
    TripData sources,
    List<String> references,
  ) async {
    final places = <String, TripData>{};
    // Bound parallel I/O and keep all reads on the same published release.
    for (var start = 0; start < references.length; start += 6) {
      await Future.wait(
        references.skip(start).take(6).map((id) async {
          final row =
              (await db
                      .doc('catalogReleases/$catalog/places/$id')
                      .get(FirestoreTrips.server))
                  .data();
          if (row == null || !sources.containsKey(row['sourceId'])) {
            throw const DownloadFailure(DownloadIssue.restricted);
          }
          places[id] = projectPreparedPlace(
            row,
            asRow(sources[row['sourceId']]),
          );
        }),
      );
    }
    return places;
  }

  @override
  Future<PreparedCapture> capture(String tripId) => _online(() async {
    final result = await _readStamp(tripId);
    final places = await _places(
      result.stamp.catalog,
      result.sources,
      planReferences(result.stamp.plan),
    );
    return (stamp: result.stamp, places: places);
  });

  @override
  Future<void> check(String tripId, PreparedAuthorityStamp expected) =>
      _online(() => _checkStamp(tripId, expected));

  Future<void> _checkStamp(
    String tripId,
    PreparedAuthorityStamp expected,
  ) async {
    final latest = (await _readStamp(tripId)).stamp;
    if (latest.catalog != expected.catalog ||
        latest.policy != expected.policy ||
        preparedDigest(latest.plan) != preparedDigest(expected.plan)) {
      throw const DownloadFailure(DownloadIssue.changed);
    }
  }

  @override
  Future<DownloadReview> review(PreparedPackage package) async {
    try {
      return await _online(() async {
        final result = await _readStamp(package.tripId);
        final stamp = result.stamp;
        final latest = await _places(
          stamp.catalog,
          result.sources,
          package.places.keys.toList(),
        );
        await _checkStamp(package.tripId, stamp);
        for (final entry in package.places.entries) {
          if (placeUseRestricted(entry.value, latest[entry.key]!)) {
            return DownloadReview.restricted;
          }
        }
        return stamp.catalog == package.release &&
                stamp.policy == package.policyDigest &&
                preparedDigest(stamp.plan) == preparedDigest(package.plan) &&
                preparedDigest(latest) == preparedDigest(package.places)
            ? DownloadReview.current
            : DownloadReview.stale;
      });
    } on DownloadFailure catch (error) {
      if (error.issue == DownloadIssue.restricted) {
        return DownloadReview.restricted;
      }
      rethrow;
    }
  }
}

TripData projectPreparedPlace(TripData row, TripData source) {
  final fields = source['preparedPlaceFields'] as List? ?? const [];
  if (!fields.contains('name') || row['name'] is! String) {
    throw const DownloadFailure(DownloadIssue.restricted);
  }
  final address = fields.contains('address') ? row['address'] as String? : null;
  final copy = source['placeTextCopy'] as List? ?? const [];
  return {
    'name': row['name'],
    'address': address,
    'facts': fields.contains('facts')
        ? row['facts'] as List? ?? const []
        : const [],
    'source': row['sourceId'],
    'version': source['version'],
    'attribution': source['attribution'],
    'copy': [
      if (copy.contains('name')) 'name',
      if (address != null && copy.contains('address')) 'address',
    ],
  };
}

bool placeUseRestricted(TripData previous, TripData latest) {
  if (previous['source'] != latest['source'] ||
      previous['attribution'] != latest['attribution'] ||
      (previous['address'] != null && latest['address'] == null) ||
      !(latest['copy'] as List).toSet().containsAll(previous['copy'] as List)) {
    return true;
  }
  final currentFacts = asRows(latest['facts']);
  return asRows(previous['facts']).any(
    (fact) => !currentFacts.any(
      (current) =>
          current['label'] == fact['label'] &&
          (fact['value'] == null || current['value'] != null),
    ),
  );
}
