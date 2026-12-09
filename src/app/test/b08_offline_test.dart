import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart' show RenderRepaintBoundary;
import 'package:flutter/services.dart' show rootBundle;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tripmate/app/shell.dart';
import 'package:tripmate/features/discovery/repository.dart';
import 'package:tripmate/features/offline/authority.dart';
import 'package:tripmate/features/offline/package.dart';
import 'package:tripmate/features/offline/service.dart';
import 'package:tripmate/features/offline/status.dart';
import 'package:tripmate/features/offline/store.dart';
import 'package:tripmate/features/today/travel_day.dart';
import 'package:tripmate/features/trips/repository.dart';

import 'offline_fixture.dart';

Matcher issue(DownloadIssue value) =>
    isA<DownloadFailure>().having((failure) => failure.issue, 'issue', value);

const processPhase = String.fromEnvironment('B08_PROCESS');
const processEvidence = String.fromEnvironment('B08_EVIDENCE_DIR');

void main() {
  if (processPhase.isNotEmpty) {
    test('B08 process fixture $processPhase', () async {
      if (processEvidence.isEmpty) {
        fail('Supply a synthetic evidence directory.');
      }
      final db = File('$processEvidence/cold-fixture.sqlite');
      final downloads = fixtureDownloads(db, FixtureDevice());
      try {
        if (processPhase == 'web-fixture') {
          final package = await downloads.prepare(
            FixtureAuthority(),
            fixtureTrip,
          );
          await File('$processEvidence/browser-package-fixture.json')
              .writeAsString(package.encode());
        } else if (processPhase == 'prepare') {
          final package = await downloads.prepare(
            FixtureAuthority(),
            fixtureTrip,
          );
          final raw = jsonDecode(package.encode()) as Map;
          await File('$processEvidence/package-manifest.json').writeAsString(
            const JsonEncoder.withIndent('  ').convert({
              'manifest': raw['manifest'],
              'digest': raw['digest'],
              'fixture': 'Windows Drift process with test protector',
            }),
          );
        } else if (processPhase == 'interrupt') {
          final authority = FixtureAuthority()
            ..revision = 2
            ..onCheck = () async {
              // The staged row was written and read back inside its transaction.
              File('$processEvidence/interrupt-at-stage.txt').writeAsStringSync(
                'Process terminated after stage validation and before COMMIT.',
                flush: true,
              );
              exit(73);
            };
          await downloads.prepare(authority, fixtureTrip);
          fail('Expected the subprocess to be interrupted.');
        } else if (processPhase == 'open') {
          final session = await downloads.unlock();
          final saved = session.trip(fixtureTrip)!;
          expect(saved.revision, 1);
          final plan = await PreparedTripRepository(
            downloads,
            fixturePrincipal,
          ).read(fixtureTrip);
          expect(plan!.days, hasLength(2));
          expect(plan.unscheduled, hasLength(1));
          expect(
            saved
                .place(const ContentRef(ContentKind.place, 'quay'))
                .card!
                .data['address'],
            '15 Synthetic Quay',
          );
          final bytes = await db.readAsBytes();
          expect(latin1.decode(bytes), isNot(contains('15 Synthetic Quay')));
          final sqlite =
              (await (downloads.store as PreparedStore)
                      .customSelect('SELECT sqlite_version() AS version')
                      .getSingle())
                  .read<String>('version');
          await File('$processEvidence/cold-opening.json').writeAsString(
            const JsonEncoder.withIndent('  ').convert({
              'revision': saved.revision,
              'records': saved.manifest['counts'],
              'sqliteBytes': bytes.length,
              'sqliteVersion': sqlite,
              'networkAuthorityCreated': false,
              'nativeBoundary': 'Windows host process, test protector, no Android Keystore assertion',
            }),
          );
        } else {
          fail('Unexpected fixture phase.');
        }
      } finally {
        await downloads.store.close();
      }
    });
    return;
  }

  late Directory folder;
  late File database;
  late FixtureDevice device;
  late PreparedDownloads downloads;
  late FixtureAuthority authority;
  DateTime now = fixtureClock;
  setUp(() async {
    folder = await Directory.systemTemp.createTemp('tripmate-b08-');
    database = File('${folder.path}/fixture.sqlite');
    now = fixtureClock;
    device = FixtureDevice();
    downloads = fixtureDownloads(database, device, clock: () => now);
    authority = FixtureAuthority();
  });
  tearDown(() async {
    await downloads.store.close();
    await folder.delete(recursive: true);
  });

  test('Prepared inventory scopes byte totals and reflects lock, expiry and removal', () async {
    await downloads.prepare(authority, fixtureTrip);
    final records = await downloads.store.inventory();
    final ready = await downloads.inventory(fixturePrincipal);
    expect(ready.entries.single, (id: fixtureTrip, state: DownloadState.ready));
    expect(
      ready.bytes,
      records.grant!.bytes.length + records.downloads.single.bytes!.length,
    );
    final other = await downloads.inventory('another-owner');
    expect(other.entries, isEmpty);
    expect(other.bytes, 0);
    await downloads.lock();
    final locked = await downloads.inventory(fixturePrincipal);
    expect(locked.entries.single.state, DownloadState.locked);
    expect(locked.bytes, ready.bytes);
    await downloads.unlock();
    now = fixtureClock.add(const Duration(days: 15));
    final expired = await downloads.inventory(fixturePrincipal);
    expect(expired.entries.single.state, isNot(DownloadState.ready));
    now = fixtureClock;
    await downloads.remove(fixturePrincipal, fixtureTrip);
    final removed = await downloads.inventory(fixturePrincipal);
    expect(removed.entries, isEmpty);
    expect(removed.bytes, records.grant!.bytes.length);
  });

  test('B08-S01 complete, validated SQLite snapshot and fresh repository on reopen', () async {
    final saved = await downloads.prepare(authority, fixtureTrip);
    expect(saved.manifest['counts'], {
      'days': 2,
      'items': 3,
      'references': 1,
      'unscheduled': 1,
    });
    expect(saved.manifest['inventory']['references'], ['quay']);
    expect(saved.encode(), isNot(contains('privateNote')));
    expect(saved.encode(), isNot(contains('ownerSecret')));
    expect(saved.encode(), isNot(contains('coordinates')));
    expect(saved.encode(), isNot(contains('remote-invalid')));
    final source = saved.place(const ContentRef(ContentKind.place, 'quay'));
    expect(source.card!.data['facts'], hasLength(1));
    expect(source.source!['placeTextCopy'], ['name', 'address']);
    await downloads.store.close();
    downloads = fixtureDownloads(database, FixtureDevice(), clock: () => now);
    final repo = PreparedTripRepository(downloads, fixturePrincipal);
    expect((await repo.list()).trips, isEmpty);
    final restored = (await downloads.unlock()).trip(fixtureTrip)!;
    expect(restored.encode(), saved.encode());
    expect(
      (await repo.read(fixtureTrip))!.days[1]['stops'][0]['title'],
      'Terrace walk',
    );
    expect(authority.reads, 2);
  });

  test(
    'B08-S02 interruption, revision/policy races and atomic refresh',
    () async {
      await downloads.prepare(authority, fixtureTrip);
      authority.revision = 2;
      authority.onCheck = () async =>
          throw StateError('simulated interruption after stage');
      await expectLater(
        downloads.prepare(authority, fixtureTrip),
        throwsStateError,
      );
      expect((await downloads.unlock()).trip(fixtureTrip)!.revision, 1);
      authority.onCheck = () async {
        authority.catalog = 'withdrawal-release';
      };
      await expectLater(
        downloads.prepare(authority, fixtureTrip),
        throwsA(issue(DownloadIssue.changed)),
      );
      expect((await downloads.unlock()).trip(fixtureTrip)!.revision, 1);
      authority.onCheck = () async {
        authority.revision = 3;
      };
      await expectLater(
        downloads.prepare(authority, fixtureTrip),
        throwsA(issue(DownloadIssue.changed)),
      );
      expect((await downloads.unlock()).trip(fixtureTrip)!.revision, 1);
      authority.onCheck = null;
      await downloads.prepare(authority, fixtureTrip);
      expect((await downloads.unlock()).trip(fixtureTrip)!.revision, 3);
    },
  );

  test(
    'B08-S03 rejects corruption, new schema, wrong account and invalid order',
    () async {
      final saved = await downloads.prepare(authority, fixtureTrip);
      final validScope = PreparedScope(
        fixtureEnvironment,
        fixturePrincipal,
        device.id,
      );
      final otherScope = PreparedScope(
        fixtureEnvironment,
        'other-account',
        device.id,
      );
      expect(
        () => PreparedPackage.decode(saved.encode(), otherScope, now),
        throwsA(issue(DownloadIssue.invalid)),
      );
      for (final scope in [
        PreparedScope('other-environment', fixturePrincipal, device.id),
        PreparedScope(fixtureEnvironment, fixturePrincipal, 'other-device'),
      ]) {
        expect(
          () => PreparedPackage.decode(saved.encode(), scope, now),
          throwsA(issue(DownloadIssue.invalid)),
        );
      }
      final tampered = saved.encode().replaceFirst(
        'Porto Vela',
        'Untrusted city',
      );
      expect(
        () => PreparedPackage.decode(tampered, validScope, now),
        throwsA(issue(DownloadIssue.invalid)),
      );
      String mutate(void Function(Map<String, dynamic>) apply) {
        final envelope = jsonDecode(saved.encode()) as Map<String, dynamic>;
        envelope.remove('digest');
        apply(envelope);
        final digest = preparedDigest(envelope);
        return jsonEncode({...envelope, 'digest': digest});
      }

      for (final input in [
        mutate((body) => body['manifest']['schema'] = 9),
        mutate((body) => body['plan']['days'][0]['ordinal'] = 1),
        mutate((body) => body['plan']['days'][0]['stops'][0]['checkStart']++),
        mutate((body) => body['manifest']['counts']['items'] = 10),
      ]) {
        expect(
          () => PreparedPackage.decode(input, validScope, now),
          throwsA(issue(DownloadIssue.invalid)),
        );
      }
      final store = downloads.store as PreparedStore;
      await store.customStatement(
        'UPDATE prepared_trip SET sealed = zeroblob(48) WHERE trip_id = ?',
        [fixtureTrip],
      );
      final restored = await downloads.unlock();
      expect(restored.hasTrips, isFalse);
      expect(restored.entries[fixtureTrip]!.state, DownloadState.invalid);
      await store.customStatement('PRAGMA user_version = 9');
      await downloads.store.close();
      downloads = fixtureDownloads(database, device, clock: () => now);
      await expectLater(
        downloads.unlock(),
        throwsA(issue(DownloadIssue.invalid)),
      );
    },
  );

  test(
    'B08-S04 reserve and bounded size preserve the previous package',
    () async {
      final saved = await downloads.prepare(authority, fixtureTrip);
      device.bytes = diskReserveBytes;
      await expectLater(
        downloads.prepare(authority, fixtureTrip),
        throwsA(issue(DownloadIssue.noSpace)),
      );
      expect((await downloads.unlock()).trip(fixtureTrip)!.revision, 1);
      device.bytes = diskReserveBytes * 2;
      device.freeSpaceReadings.addAll([device.bytes, diskReserveBytes]);
      authority.revision = 2;
      await expectLater(
        downloads.prepare(authority, fixtureTrip),
        throwsA(issue(DownloadIssue.noSpace)),
      );
      expect((await downloads.unlock()).trip(fixtureTrip)!.revision, 1);
      final scope = PreparedScope(
        fixtureEnvironment,
        fixturePrincipal,
        device.id,
      );
      expect(
        () =>
            PreparedPackage.decode('a' * (maximumPackageBytes + 1), scope, now),
        throwsA(issue(DownloadIssue.tooLarge)),
      );
      expect(saved.encode().length, lessThan(maximumPackageBytes));
      for (var i = 1; i < maximumDownloads; i++) {
        await downloads.prepare(authority, 'PreparedTrip0000000${i + 1}');
      }
      await expectLater(
        downloads.prepare(authority, 'PreparedTrip00000009'),
        throwsA(issue(DownloadIssue.limit)),
      );
      expect((await downloads.store.downloads()).length, maximumDownloads);
    },
  );

  test(
    'B08-S05 missing references, unprepared device and Viewer fail closed',
    () async {
      await expectLater(
        downloads.unlock(),
        throwsA(issue(DownloadIssue.notPrepared)),
      );
      expect(device.prompts, 0);
      authority.owns = false;
      await expectLater(
        downloads.prepare(authority, fixtureTrip),
        throwsA(issue(DownloadIssue.restricted)),
      );
      authority.owns = true;
      authority.missingReference = true;
      await expectLater(
        downloads.prepare(authority, fixtureTrip),
        throwsA(issue(DownloadIssue.invalid)),
      );
      expect(await downloads.store.grant(), isNull);
    },
  );

  test('B08-S06 authorization requires matching device and expiry, sign-out and switch revoke', () async {
    await downloads.prepare(authority, fixtureTrip);
    await downloads.lock();
    device.admitted = false;
    await expectLater(
      downloads.unlock(),
      throwsA(issue(DownloadIssue.deviceLocked)),
    );
    device.admitted = true;
    await expectLater(
      downloads.unlock(expectedPrincipal: 'wrong'),
      throwsA(issue(DownloadIssue.restricted)),
    );
    now = fixtureClock.add(const Duration(days: 15));
    await expectLater(
      downloads.unlock(),
      throwsA(issue(DownloadIssue.invalid)),
    );
    now = fixtureClock;
    await downloads.admitPrincipal('other');
    expect(device.revoked, isTrue);
    expect(await downloads.store.grant(), isNull);
    await downloads.prepare(authority, fixtureTrip);
    await downloads.signOut();
    expect(await downloads.store.downloads(), isEmpty);
    expect(downloads.unlocked, isNull);
  });

  test(
    'B08-S07 reconnect marks an older revision and suppresses known denial',
    () async {
      await downloads.prepare(authority, fixtureTrip);
      authority.revision++;
      authority.reviewReachable = false;
      expect(await downloads.reconcile(authority), isFalse);
      expect(downloads.unlocked!.trip(fixtureTrip)!.revision, 1);
      authority.reviewReachable = true;
      expect(await downloads.reconcile(authority), isTrue);
      expect(
        await downloads.status(fixturePrincipal, fixtureTrip),
        DownloadState.stale,
      );
      authority.restricted = true;
      expect(await downloads.reconcile(authority), isTrue);
      expect(downloads.unlocked!.trip(fixtureTrip), isNull);
      expect((await downloads.store.downloads()).single.bytes, isNull);
      expect(
        (await downloads.unlock()).entries[fixtureTrip]!.state,
        DownloadState.restricted,
      );
    },
  );

  test('B08-S08 removal is local and a signed-out concurrent prepare cannot publish', () async {
    await downloads.prepare(authority, fixtureTrip);
    await downloads.remove(fixturePrincipal, fixtureTrip);
    expect((await downloads.unlock()).hasTrips, isFalse);
    expect(
      (await authority.capture(fixtureTrip)).stamp.plan['trip']['revision'],
      1,
    );
    final staged = Completer<void>(), release = Completer<void>();
    authority.onCheck = () async {
      staged.complete();
      await release.future;
    };
    final attempt = downloads.prepare(authority, fixtureTrip);
    final expected = expectLater(
      attempt,
      throwsA(issue(DownloadIssue.restricted)),
    );
    await staged.future;
    final logout = downloads.signOut();
    release.complete();
    await Future.wait([expected, logout]);
    expect(await downloads.store.grant(), isNull);
    expect(await downloads.store.downloads(), isEmpty);
  });

  test('B08-U01 field use checks deny unknown policy and strip only eligible fields', () {
    final row = {
      'name': 'Quay',
      'sourceId': 'editorial',
      'address': 'Address',
      'facts': [
        {'label': 'Walkway', 'status': 'unknown'},
      ],
      'mapUrl': 'omit',
    };
    final source = {
      'version': '1',
      'attribution': 'Original fixture',
      'preparedPlaceFields': ['name', 'address', 'facts'],
      'placeTextCopy': ['name', 'address'],
    };
    final previous = projectPreparedPlace(row, source);
    expect(previous.containsKey('mapUrl'), isFalse);
    expect(
      () => projectPreparedPlace(row, {}),
      throwsA(issue(DownloadIssue.restricted)),
    );
    final latest = projectPreparedPlace(row, {
      ...source,
      'preparedPlaceFields': ['name'],
    });
    expect(latest['copy'], ['name']);
    expect(latest['address'], isNull);
    expect(placeUseRestricted(previous, latest), isTrue);
  });

  testWidgets(
    'B08-W01 prepared Today, day details and Trips share the local snapshot',
    (tester) async {
      await tester.runAsync(() => downloads.prepare(authority, fixtureTrip));
      if (processEvidence.isNotEmpty) {
        await tester.runAsync(() async {
          final serif = await rootBundle.load('assets/fonts/Newsreader.ttf');
          final icons = await rootBundle.load(
            'fonts/MaterialIcons-Regular.otf',
          );
          final systemRoot = Platform.environment['SystemRoot'];
          final systemFace = systemRoot == null
              ? null
              : File('$systemRoot/Fonts/segoeui.ttf');
          final body = systemFace != null && await systemFace.exists()
              ? await systemFace.readAsBytes()
              : serif.buffer.asUint8List();
          await ui.loadFontFromList(
            serif.buffer.asUint8List(),
            fontFamily: 'Newsreader',
          );
          await ui.loadFontFromList(body, fontFamily: 'Roboto');
          await ui.loadFontFromList(
            icons.buffer.asUint8List(),
            fontFamily: 'MaterialIcons',
          );
        });
      }
      final reads = authority.reads;
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(390, 1100);
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final screenshot = GlobalKey();
      await tester.pumpWidget(
        RepaintBoundary(
          key: screenshot,
          child: ProviderScope(
            overrides: [
              tripsProvider.overrideWithValue(
                PreparedTripRepository(downloads, fixturePrincipal),
              ),
              preparedAccessProvider.overrideWithValue(
                PreparedAccess(downloads, fixturePrincipal),
              ),
              travelClockProvider.overrideWithValue(() => fixtureClock),
            ],
            child: const TripMateShellApp(),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Prepared offline · Saved itinerary'), findsOneWidget);
      expect(find.text('Open Trip Editor'), findsNothing);
      expect(find.text('Today’s itinerary'), findsOneWidget);
      expect(find.text('Available offline'), findsOneWidget);
      Future<void> capture(String basename) async {
        if (processEvidence.isEmpty) return;
        await tester.runAsync(() async {
          final frame =
              screenshot.currentContext!.findRenderObject()!
                  as RenderRepaintBoundary;
          final image = await frame.toImage();
          try {
            final png = await image.toByteData(format: ui.ImageByteFormat.png);
            await File('$processEvidence/$basename.png')
                .writeAsBytes(png!.buffer.asUint8List());
          } finally {
            image.dispose();
          }
        });
      }

      Future<void> reveal(Finder finder, double delta) =>
          tester.scrollUntilVisible(
            finder.hitTestable(),
            delta,
            scrollable: find.byType(Scrollable).first,
          );
      await capture('widget-390-prepared-today');
      final stop = find.descendant(
        of: find.byType(ExpansionTile),
        matching: find.text('Quayside stop'),
      );
      await reveal(stop, 180);
      await tester.tap(stop.hitTestable());
      await tester.pumpAndSettle();
      expect(find.text('15 Synthetic Quay'), findsOneWidget);
      expect(find.text('Map and directions unavailable'), findsOneWidget);
      expect(find.text('Paved in the synthetic survey'), findsOneWidget);
      await reveal(find.text('15 Synthetic Quay'), 150);
      await capture('widget-390-prepared-place');
      await reveal(find.text('Day 2'), -180);
      await tester.tap(find.text('Day 2').hitTestable().first);
      await tester.pumpAndSettle();
      expect(find.text('Terrace walk'), findsOneWidget);
      await reveal(find.text('View prepared trip'), -260);
      await tester.tap(find.text('View prepared trip'));
      await tester.pumpAndSettle();
      expect(find.text('Day 2 · The terrace'), findsOneWidget);
      expect(find.text('Add activity'), findsNothing);
      expect(find.byTooltip('Trip actions'), findsNothing);
      await capture('widget-390-prepared-trip');
      expect(authority.reads, reads);
      await tester.pumpWidget(const SizedBox.shrink());
    },
  );
}
