import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tripmate/features/offline/downloads_screen.dart';
import 'package:tripmate/features/offline/package.dart';
import 'package:tripmate/features/offline/service.dart';
import 'package:tripmate/features/offline/shared_authority.dart';
import 'package:tripmate/features/offline/status.dart';
import 'package:tripmate/features/sharing/repository.dart';
import 'package:tripmate/features/sharing/viewer.dart';

import 'offline_fixture.dart';

void main() {
  const viewId = 'SharedView0000000001';
  late Directory directory;
  late FixtureDevice device;
  late PreparedDownloads downloads;
  var now = fixtureClock;
  var revision = 1;
  var enabled = true;
  var networkAvailable = true;
  var reads = 0;
  int? changeOnRead;
  int? revokeOnRead;
  SharedPreparedAuthority authority() => SharedPreparedAuthority(
    principal: fixturePrincipal,
    signedInPrincipal: () => fixturePrincipal,
    clock: () => now,
    readView: (id) async {
      if (!networkAvailable) throw StateError('simulated offline');
      reads++;
      if (reads == changeOnRead) revision++;
      if (reads == revokeOnRead) enabled = false;
      if (!enabled) return null;
      return SharedView(id, {
        'schema': 1,
        'revision': revision,
        'releaseId': 'fixture',
        'policyDigest': 'digest',
        'destination': 'Synthetic harbor',
        'startDay': null,
        'zone': 'Etc/UTC',
        'offlineAllowed': true,
        'days': [
          {
            'ordinal': 1,
            'stops': [
              {
                'name': 'Quay',
                'address': null,
                'attribution': 'Synthetic source',
                'minute': null,
              },
            ],
          },
        ],
        'unscheduled': <dynamic>[],
      });
    },
    readGrant: (_) async => enabled
        ? (revision: 1, expiresAt: now.add(const Duration(hours: 1)))
        : null,
  );

  setUp(() async {
    directory = await Directory.systemTemp.createTemp(
      'tripmate-shared-storage-',
    );
    device = FixtureDevice();
    now = fixtureClock;
    revision = 1;
    enabled = true;
    networkAvailable = true;
    reads = 0;
    changeOnRead = null;
    revokeOnRead = null;
    downloads = fixtureDownloads(
      File('${directory.path}/fixture.sqlite'),
      device,
      clock: () => now,
    );
  });
  tearDown(() async {
    await downloads.store.close();
    await directory.delete(recursive: true);
  });

  test('shared and owner packages coexist, survive unlock and revoke independently', () async {
    final owner = FixtureAuthority();
    final shared = authority();
    await downloads.prepare(owner, fixtureTrip);
    await downloads.prepareShared(shared, viewId);
    await downloads.lock();
    final restored = await downloads.unlock(
      expectedPrincipal: fixturePrincipal,
    );
    expect(restored.trip(fixtureTrip), isNotNull);
    expect(restored.sharedTrip(viewId)!.view.destination, 'Synthetic harbor');
    expect(await downloads.reconcile(owner), isTrue);
    expect(downloads.unlocked!.sharedTrip(viewId), isNotNull);
    enabled = false;
    expect(await downloads.reconcileShared(shared), isTrue);
    expect(downloads.unlocked!.sharedTrip(viewId), isNull);
    expect(downloads.unlocked!.trip(fixtureTrip), isNotNull);
    expect(
      (await downloads.store.downloads())
          .singleWhere((row) => row.id == viewId)
          .bytes,
      isNull,
    );
  });

  test(
    'a changed projection during staged refresh leaves the old package intact',
    () async {
      final shared = authority();
      await downloads.prepareShared(shared, viewId);
      reads = 0;
      changeOnRead = 2;
      await expectLater(
        downloads.prepareShared(shared, viewId),
        throwsA(
          isA<DownloadFailure>().having(
            (e) => e.issue,
            'issue',
            DownloadIssue.changed,
          ),
        ),
      );
      expect((await downloads.unlock()).sharedTrip(viewId)!.view.revision, 1);
    },
  );

  test('revocation before commit rolls back a refresh', () async {
    final shared = authority();
    await downloads.prepareShared(shared, viewId);
    reads = 0;
    revokeOnRead = 2;
    await expectLater(
      downloads.prepareShared(shared, viewId),
      throwsA(isA<DownloadFailure>()),
    );
    expect(downloads.shared(fixturePrincipal, viewId), isNull);
    expect((await downloads.store.downloads()).single.bytes, isNull);
    expect((await downloads.unlock()).sharedTrip(viewId), isNull);
  });

  test(
    'transient verification failure retains the package and clears after retry',
    () async {
      final shared = authority();
      await downloads.prepareShared(shared, viewId);
      networkAvailable = false;
      expect(await downloads.reconcileShared(shared), isFalse);
      expect(downloads.verificationUnavailable, isTrue);
      expect(downloads.shared(fixturePrincipal, viewId), isNotNull);
      networkAvailable = true;
      expect(await downloads.reconcileShared(shared), isTrue);
      expect(downloads.verificationUnavailable, isFalse);
    },
  );

  test(
    'a shared view cannot replace an owned trip with the same identifier',
    () async {
      await downloads.prepare(FixtureAuthority(), fixtureTrip);
      await expectLater(
        downloads.prepareShared(authority(), fixtureTrip),
        throwsA(
          isA<DownloadFailure>().having(
            (e) => e.issue,
            'issue',
            DownloadIssue.changed,
          ),
        ),
      );
      expect((await downloads.unlock()).trip(fixtureTrip), isNotNull);
    },
  );

  test(
    'grant expiry is enforced after the package has been unlocked',
    () async {
      await downloads.prepareShared(authority(), viewId);
      now = now.add(const Duration(hours: 1));
      expect(
        await downloads.status(fixturePrincipal, viewId),
        DownloadState.invalid,
      );
      expect(downloads.shared(fixturePrincipal, viewId), isNull);
      expect((await downloads.unlock()).sharedTrip(viewId), isNull);
    },
  );

  testWidgets('open shared itinerary hides its content at grant expiry', (
    tester,
  ) async {
    await downloads.prepareShared(authority(), viewId);
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: OfflineSharedItinerary(
            PreparedAccess(downloads, fixturePrincipal),
            viewId,
          ),
        ),
      ),
    );
    await tester.pump();
    expect(find.text('Synthetic harbor'), findsOneWidget);
    expect(find.text('Offline · View only'), findsOneWidget);
    now = now.add(const Duration(hours: 1));
    await tester.pump(const Duration(hours: 1));
    expect(find.text('Synthetic harbor'), findsNothing);
    expect(find.text('Shared download expired or unavailable'), findsOneWidget);
    await tester.pumpWidget(const SizedBox.shrink());
  });
  testWidgets(
    'download manager hides a shared destination when its grant expires',
    (tester) async {
      await downloads.prepareShared(authority(), viewId);
      final access = PreparedAccess(downloads, fixturePrincipal);
      await tester.pumpWidget(
        ProviderScope(
          child: MaterialApp(
            home: Scaffold(
              body: OfflineDownloadsScreen(
                access: access,
                trips: PreparedTripRepository(downloads, fixturePrincipal),
              ),
            ),
          ),
        ),
      );
      await tester.runAsync(
        () async => Future<void>.delayed(const Duration(milliseconds: 100)),
      );
      await tester.pump();
      expect(find.text('Synthetic harbor'), findsOneWidget);
      now = now.add(const Duration(hours: 1));
      await tester.pump(const Duration(hours: 1));
      await tester.runAsync(
        () async => Future<void>.delayed(const Duration(milliseconds: 100)),
      );
      await tester.pump();
      expect(find.text('Synthetic harbor'), findsNothing);
      expect(find.text('Download expired or invalid'), findsOneWidget);
      await tester.pumpWidget(const SizedBox.shrink());
    },
  );
}
