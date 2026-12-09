import 'package:cloud_firestore/cloud_firestore.dart';

import '../sharing/repository.dart';
import 'authority.dart';
import 'package.dart';
import 'shared_package.dart';

typedef SharedCapture = ({SharedView view, SharedGrant grant});

/// Online checks for a redacted viewer projection. These checks must also run
/// after staging and before publishing a sealed local package.
class SharedPreparedAuthority {
  const SharedPreparedAuthority({
    required this.principal,
    required this.signedInPrincipal,
    required this.readView,
    required this.readGrant,
    this.clock = DateTime.now,
  });

  final String principal;
  final String? Function() signedInPrincipal;
  final Future<SharedView?> Function(String) readView;
  final Future<SharedGrant?> Function(String) readGrant;
  final DateTime Function() clock;

  Future<SharedCapture> capture(String viewId) async {
    if (signedInPrincipal() != principal) {
      throw const DownloadFailure(DownloadIssue.restricted);
    }
    try {
      final view = await retryPreparedAuthorityRead(() => readView(viewId));
      final grant = await retryPreparedAuthorityRead(() => readGrant(viewId));
      if (signedInPrincipal() != principal ||
          view == null ||
          grant == null ||
          view.id != viewId ||
          view.data['offlineAllowed'] != true ||
          grant.revision < 1 ||
          (grant.expiresAt != null && !clock().isBefore(grant.expiresAt!))) {
        throw const DownloadFailure(DownloadIssue.restricted);
      }
      return (view: view, grant: grant);
    } on DownloadFailure {
      rethrow;
    } on FirebaseException catch (error) {
      throw DownloadFailure(
        ['permission-denied', 'unauthenticated'].contains(error.code)
            ? DownloadIssue.restricted
            : DownloadIssue.connection,
      );
    } catch (_) {
      throw const DownloadFailure(DownloadIssue.connection);
    }
  }

  Future<void> check(String viewId, SharedCapture expected) async {
    final actual = await capture(viewId);
    if (preparedDigest(actual.view.data) !=
            preparedDigest(expected.view.data) ||
        actual.grant.revision != expected.grant.revision ||
        actual.grant.expiresAt != expected.grant.expiresAt) {
      throw const DownloadFailure(DownloadIssue.changed);
    }
  }

  Future<DownloadReview> review(PreparedSharedPackage package) async {
    try {
      if (!package.usableAt(clock())) return DownloadReview.restricted;
      final current = await capture(package.viewId);
      if (current.grant.revision != package.manifest['accessRevision'] ||
          current.grant.expiresAt != package.expiresAt) {
        return DownloadReview.restricted;
      }
      return preparedDigest(current.view.data) ==
              preparedDigest(package.projection)
          ? DownloadReview.current
          : DownloadReview.stale;
    } on DownloadFailure catch (error) {
      if (error.issue == DownloadIssue.restricted) {
        return DownloadReview.restricted;
      }
      rethrow;
    }
  }
}
