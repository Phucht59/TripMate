import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:tripmate/features/offline/authority.dart';
import 'package:tripmate/features/offline/package.dart';
import 'package:tripmate/features/offline/shared_authority.dart';
import 'package:tripmate/features/offline/shared_package.dart';
import 'package:tripmate/features/sharing/repository.dart';

void main() {
  final now = DateTime.utc(2026, 12, 1);
  const scope = PreparedScope('fixture', 'viewer', 'device');
  final projection = <String, dynamic>{
    'schema': 1,
    'revision': 2,
    'releaseId': 'fixture',
    'policyDigest': 'digest',
    'destination': 'Synthetic destination',
    'startDay': null,
    'zone': 'Etc/UTC',
    'days': [
      {
        'ordinal': 1,
        'stops': [
          {
            'name': 'Quay',
            'address': null,
            'attribution': 'Synthetic source',
            'minute': 600,
          },
        ],
      },
    ],
    'unscheduled': <dynamic>[],
    'offlineAllowed': true,
  };
  PreparedSharedPackage capture({DateTime? expiresAt}) =>
      PreparedSharedPackage.capture(
        scope: scope,
        view: SharedView('abcdefghijklmnopqrst', projection),
        grant: (revision: 3, expiresAt: expiresAt),
        now: now,
      );

  test('shared package retains only the approved projection and enforces both expiry limits', () {
    final expires = now.add(const Duration(hours: 2));
    final package = capture(expiresAt: expires);
    expect(package.view.destination, 'Synthetic destination');
    expect(
      package.usableAt(expires.subtract(const Duration(milliseconds: 1))),
      isTrue,
    );
    expect(package.usableAt(expires), isFalse);
    expect(
      () => PreparedSharedPackage.decode(package.encode(), scope, expires),
      throwsA(isA<DownloadFailure>()),
    );
    final longGrant = capture();
    expect(longGrant.usableAt(now.add(const Duration(days: 14))), isFalse);
    expect(
      () => PreparedSharedPackage.decode(
        longGrant.encode(),
        const PreparedScope('fixture', 'other', 'device'),
        now,
      ),
      throwsA(isA<DownloadFailure>()),
    );
  });

  test('shared package rejects missing policy and extra private fields even with a recomputed digest', () {
    final package = capture();
    final decoded = jsonDecode(package.encode()) as Map<String, dynamic>;
    final data = decoded['projection'] as Map<String, dynamic>;
    data['privateNote'] = 'PRIVATE';
    final body = {'manifest': decoded['manifest'], 'projection': data};
    final modified = jsonEncode({...body, 'digest': preparedDigest(body)});
    expect(
      () => PreparedSharedPackage.decode(modified, scope, now),
      throwsA(isA<DownloadFailure>()),
    );
    data.remove('privateNote');
    data.remove('offlineAllowed');
    final legacy = {'manifest': decoded['manifest'], 'projection': data};
    expect(
      () => PreparedSharedPackage.decode(
        jsonEncode({...legacy, 'digest': preparedDigest(legacy)}),
        scope,
        now,
      ),
      throwsA(isA<DownloadFailure>()),
    );
  });
  test('shared authority rejects changed grants and hides revoked or expired packages', () async {
    var signedIn = 'viewer';
    SharedView? serverView = SharedView('abcdefghijklmnopqrst', projection);
    SharedGrant? serverGrant = (
      revision: 3,
      expiresAt: now.add(const Duration(hours: 2)),
    );
    var currentTime = now;
    final authority = SharedPreparedAuthority(
      principal: 'viewer',
      signedInPrincipal: () => signedIn,
      readView: (_) async => serverView,
      readGrant: (_) async => serverGrant,
      clock: () => currentTime,
    );
    final captured = await authority.capture('abcdefghijklmnopqrst');
    final package = capture(expiresAt: serverGrant.expiresAt);
    expect(await authority.review(package), DownloadReview.current);
    serverGrant = (revision: 4, expiresAt: serverGrant.expiresAt);
    await expectLater(
      authority.check(package.viewId, captured),
      throwsA(
        isA<DownloadFailure>().having(
          (e) => e.issue,
          'issue',
          DownloadIssue.changed,
        ),
      ),
    );
    expect(await authority.review(package), DownloadReview.restricted);
    serverGrant = null;
    expect(await authority.review(package), DownloadReview.restricted);
    serverGrant = captured.grant;
    serverView = SharedView(package.viewId, {...projection, 'revision': 3});
    expect(await authority.review(package), DownloadReview.stale);
    signedIn = 'other';
    expect(await authority.review(package), DownloadReview.restricted);
    signedIn = 'viewer';
    serverView = captured.view;
    currentTime = captured.grant.expiresAt!;
    expect(await authority.review(package), DownloadReview.restricted);
  });

  test(
    'shared authority retries one transient read but not a permission denial',
    () async {
      var viewReads = 0;
      final authority = SharedPreparedAuthority(
        principal: 'viewer',
        signedInPrincipal: () => 'viewer',
        readView: (_) async {
          viewReads++;
          if (viewReads == 1) {
            throw const DownloadFailure(DownloadIssue.connection);
          }
          return SharedView('abcdefghijklmnopqrst', projection);
        },
        readGrant: (_) async => (revision: 3, expiresAt: null),
        clock: () => now,
      );
      final recovered = await authority.capture('abcdefghijklmnopqrst');
      expect(recovered.view.id, 'abcdefghijklmnopqrst');
      expect(viewReads, 2);

      var deniedReads = 0;
      final denied = SharedPreparedAuthority(
        principal: 'viewer',
        signedInPrincipal: () => 'viewer',
        readView: (_) async {
          deniedReads++;
          throw const DownloadFailure(DownloadIssue.restricted);
        },
        readGrant: (_) async => (revision: 3, expiresAt: null),
        clock: () => now,
      );
      await expectLater(
        denied.capture('abcdefghijklmnopqrst'),
        throwsA(
          isA<DownloadFailure>().having(
            (error) => error.issue,
            'issue',
            DownloadIssue.restricted,
          ),
        ),
      );
      expect(deniedReads, 1);
    },
  );
}
