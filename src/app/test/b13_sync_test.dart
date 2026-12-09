import 'dart:async';
import 'dart:io';

import 'package:firebase_core/firebase_core.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tripmate/app/runtime.dart';
import 'package:tripmate/features/offline/package.dart';
import 'package:tripmate/features/trips/sync.dart';

import 'offline_fixture.dart';

const sandbox = ReviewedSandbox(
  options: FirebaseOptions(
    projectId: 'tripmate-test-sandbox',
    apiKey: 'public-configuration-placeholder',
    messagingSenderId: '123',
    appId: '1:123:web:abc',
  ),
  review: 'TEST-ONLY',
);

RuntimeIdentity cloud({
  ReviewedSandbox? approval = sandbox,
  String mode = 'CLOUD_SANDBOX',
  String project = 'tripmate-test-sandbox',
  String host = '',
  String origin = 'http://127.0.0.1:7357',
}) => selectSandbox(
  mode: mode,
  project: project,
  emulatorHost: host,
  reviewed: approval,
  webOrigin: Uri.parse(origin),
);

void main() {
  test('Production mode requires a non-demo project and HTTPS origin', () {
    const options = FirebaseOptions(
      projectId: 'tripmate-v5-release',
      apiKey: 'public-configuration-placeholder',
      messagingSenderId: '123',
      appId: '1:123:web:abc',
    );
    final live = selectProduction(
      mode: 'PRODUCTION',
      project: 'tripmate-v5-release',
      webOrigin: Uri.parse('https://tripmate.example'),
      options: options,
    );
    expect(live.production, isTrue);
    expect(live.fixture, isFalse);
    expect(live.namespace, 'PRODUCTION/tripmate-v5-release');
    expect(
      () => selectProduction(
        mode: 'PRODUCTION',
        project: fixtureProject,
        webOrigin: Uri.parse('https://tripmate.example'),
        options: options,
      ),
      throwsFormatException,
    );
    expect(
      () => selectProduction(
        mode: 'PRODUCTION',
        project: 'tripmate-v5-release',
        webOrigin: Uri.parse('http://127.0.0.1:8080'),
        options: options,
      ),
      throwsFormatException,
    );
  });

  test('B13-U01 explicit entry, project and origin; no cloud fallback', () {
    final address = Uri.parse('http://localhost:7357');
    final local = selectFixture(
      mode: 'LOCAL_FIXTURE',
      host: '127.0.0.1',
      android: false,
      webOrigin: address,
    );
    expect(local.namespace, 'LOCAL_FIXTURE/demo-tripmate-foundation');
    expect(local.journalNamespace, fixtureProject);
    expect(cloud().journalNamespace, 'CLOUD_SANDBOX/tripmate-test-sandbox');
    expect(cloud().emulatorHost, isNull);
    expect(() => cloud(approval: null), throwsFormatException);
    expect(() => cloud(mode: 'LOCAL_FIXTURE'), throwsFormatException);
    expect(() => cloud(project: fixtureProject), throwsFormatException);
    expect(() => cloud(host: '127.0.0.1'), throwsFormatException);
    expect(() => cloud(origin: 'http://192.168.0.2'), throwsFormatException);
    expect(
      () => selectFixture(
        mode: 'CLOUD_SANDBOX',
        host: '127.0.0.1',
        android: false,
        webOrigin: address,
      ),
      throwsFormatException,
    );
  });

  test('B13-U02 cache and pending metadata cannot announce a revision', () {
    expect(
      tripRevisionFromSnapshot(cached: true, pending: false, revision: 81),
      (state: TripSyncState.cached, revision: null),
    );
    expect(
      tripRevisionFromSnapshot(cached: false, pending: true, revision: 82),
      (state: TripSyncState.pending, revision: null),
    );
    expect(
      tripSyncFailure(
        FirebaseException(plugin: 'firestore', code: 'resource-exhausted'),
      ),
      TripSyncState.quota,
    );
  });

  test(
    'B13-U03 a prepared fixture package cannot cross account or runtime',
    () async {
      final directory = await Directory.systemTemp.createTemp('tripmate-b13-');
      final device = FixtureDevice();
      final downloads = fixtureDownloads(
        File('${directory.path}/package.sqlite'),
        device,
      );
      try {
        final saved = await downloads.prepare(FixtureAuthority(), fixtureTrip);
        for (final foreign in [
          PreparedScope(cloud().namespace, fixturePrincipal, device.id),
          PreparedScope(
            'LOCAL_FIXTURE/other-project',
            fixturePrincipal,
            device.id,
          ),
          PreparedScope(fixtureEnvironment, 'other-owner', device.id),
        ]) {
          expect(
            () => PreparedPackage.decode(saved.encode(), foreign, fixtureClock),
            throwsA(isA<DownloadFailure>()),
          );
        }
      } finally {
        await downloads.store.close();
        await directory.delete(recursive: true);
      }
    },
  );

  testWidgets('B13-W01 sync refresh and subscription disposal', (tester) async {
    final first = StreamController<TripRevision>.broadcast();
    final second = StreamController<TripRevision>.broadcast();
    Stream<TripRevision> watch(String id) =>
        (id == 'first' ? first : second).stream;
    var reloads = 0;
    Future<void> show(String id, {bool visible = true, int revision = 1}) =>
        tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: TripSync(
                visible: visible,
                id: id,
                observe: watch,
                confirmed: revision,
                reload: () => reloads++,
              ),
            ),
          ),
        );

    await show('first');
    expect(first.hasListener, isTrue);
    expect(
      find.text('Checking sync · Last confirmed revision 1'),
      findsOneWidget,
    );
    first.add((state: TripSyncState.confirmed, revision: 1));
    await tester.pumpAndSettle();
    expect(find.text('Synced · Confirmed revision 1'), findsOneWidget);
    first.add((state: TripSyncState.cached, revision: null));
    await tester.pumpAndSettle();
    expect(
      find.text('Connection unconfirmed · Last confirmed revision 1'),
      findsOneWidget,
    );
    expect(reloads, 0);
    first.add(
      tripRevisionFromSnapshot(cached: false, pending: true, revision: 1),
    );
    await tester.pumpAndSettle();
    expect(find.text('Synced · Confirmed revision 1'), findsNothing);
    first.add(
      tripRevisionFromSnapshot(cached: false, pending: false, revision: 1),
    );
    await tester.pumpAndSettle();
    expect(find.text('Synced · Confirmed revision 1'), findsOneWidget);
    expect(reloads, 0);
    first.add((state: TripSyncState.confirmed, revision: 2));
    await tester.pumpAndSettle();
    expect(reloads, 1);
    await show('first', revision: 2);
    expect(find.text('Synced · Confirmed revision 2'), findsOneWidget);
    first.addError(
      FirebaseException(plugin: 'firestore', code: 'resource-exhausted'),
    );
    await tester.pumpAndSettle();
    expect(
      find.text('Quota unavailable · Last confirmed revision 2'),
      findsOneWidget,
    );
    await show('second');
    expect(first.hasListener, isFalse);
    expect(second.hasListener, isTrue);
    await show('second', visible: false);
    expect(second.hasListener, isFalse);
    await show('second');
    expect(second.hasListener, isTrue);
    expect(
      find.text('Checking sync · Last confirmed revision 1'),
      findsOneWidget,
    );
    second.add((state: TripSyncState.confirmed, revision: 1));
    await tester.pumpAndSettle();
    second.addError(
      FirebaseException(plugin: 'firestore', code: 'permission-denied'),
    );
    await tester.pumpAndSettle();
    expect(
      find.text('Access rejected · Last confirmed revision 1'),
      findsOneWidget,
    );
    expect(reloads, 2);
    await tester.pumpWidget(const SizedBox.shrink());
    expect(second.hasListener, isFalse);
    await first.close();
    await second.close();
  });

  testWidgets('Closed trip listener stops claiming sync and can reconnect', (
    tester,
  ) async {
    final first = StreamController<TripRevision>.broadcast();
    final second = StreamController<TripRevision>.broadcast();
    var calls = 0;
    var reloads = 0;
    Stream<TripRevision> watch(String id) =>
        (++calls == 1 ? first : second).stream;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: TripSync(
            visible: true,
            id: 'trip',
            observe: watch,
            confirmed: 1,
            reload: () => reloads++,
          ),
        ),
      ),
    );
    first.add((state: TripSyncState.confirmed, revision: 1));
    await tester.pump();
    expect(find.text('Synced · Confirmed revision 1'), findsOneWidget);
    final closed = first.close();
    await tester.pump();
    await closed;
    await tester.pump();
    expect(
      find.text('Connection unavailable · Last confirmed revision 1'),
      findsOneWidget,
    );
    expect(find.text('Synced · Confirmed revision 1'), findsNothing);
    await tester.tap(find.text('Recheck sync'));
    await tester.pump();
    expect(calls, 2);
    expect(reloads, 1);
    second.add((state: TripSyncState.confirmed, revision: 1));
    await tester.pump();
    expect(find.text('Synced · Confirmed revision 1'), findsOneWidget);
    await tester.pumpWidget(const SizedBox.shrink());
    await second.close();
  });

  testWidgets('Closing a rejected listener preserves the access error', (
    tester,
  ) async {
    final changes = StreamController<TripRevision>.broadcast();
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: TripSync(
            visible: true,
            id: 'trip',
            observe: (_) => changes.stream,
            confirmed: 1,
            reload: () {},
          ),
        ),
      ),
    );
    changes.addError(
      FirebaseException(plugin: 'firestore', code: 'permission-denied'),
    );
    await tester.pump();
    final closed = changes.close();
    await tester.pump();
    await closed;
    await tester.pump();
    expect(
      find.text('Access rejected · Last confirmed revision 1'),
      findsOneWidget,
    );
    expect(
      find.text('Connection unavailable · Last confirmed revision 1'),
      findsNothing,
    );
  });
}
