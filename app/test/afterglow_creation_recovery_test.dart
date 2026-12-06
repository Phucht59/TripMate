import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tripmate/features/privacy/recovery.dart';
import 'package:tripmate/features/trips/creation_recovery.dart';

RecoveryResult entry(String target, String state, {String? title}) => (
  intent: RecoveryIntent(
    'operation',
    'CREATE',
    target,
    0,
    DateTime.utc(2026, 12, 5),
    'digest',
  ),
  state: state,
  title: title,
);

void main() {
  testWidgets(
    'recovery is on demand and delayed results cannot cross accounts',
    (tester) async {
      final account = ValueNotifier(0);
      final first = Completer<List<RecoveryResult>>();
      var calls = 0;
      Future<List<RecoveryResult>> loadFirst() {
        calls++;
        return first.future;
      }

      Future<List<RecoveryResult>> loadSecond() async => [
        entry('trip-two', 'uncertain'),
        entry('trip-three', 'confirmed', title: 'Harbor trip'),
      ];
      final router = GoRouter(
        routes: [
          GoRoute(
            path: '/',
            builder: (_, _) => Scaffold(
              body: ValueListenableBuilder<int>(
                valueListenable: account,
                builder: (_, value, _) => TripCreationRecovery(
                  key: ValueKey(value),
                  load: value == 0 ? loadFirst : loadSecond,
                ),
              ),
            ),
          ),
          GoRoute(
            path: '/trips/:id',
            builder: (_, state) =>
                Scaffold(body: Text('Opened ${state.pathParameters['id']}')),
          ),
        ],
      );
      addTearDown(router.dispose);
      addTearDown(account.dispose);
      await tester.pumpWidget(MaterialApp.router(routerConfig: router));
      expect(calls, 0);
      await tester.tap(find.text('Check recent creations'));
      await tester.pump();
      expect(calls, 1);
      expect(find.text('Checking saved requests…'), findsOneWidget);
      account.value = 1;
      await tester.pump();
      first.complete([
        entry('old-trip', 'confirmed', title: 'Old account trip'),
      ]);
      await tester.pump();
      expect(find.text('Old account trip'), findsNothing);
      await tester.tap(find.text('Check recent creations'));
      await tester.pumpAndSettle();
      expect(find.text('Trip creation · not confirmed'), findsOneWidget);
      expect(find.text('Harbor trip'), findsOneWidget);
      expect(find.text('Open trip'), findsOneWidget);
      await tester.tap(find.text('Open trip'));
      await tester.pumpAndSettle();
      expect(find.text('Opened trip-three'), findsOneWidget);
    },
  );

  testWidgets('an unavailable check can be retried', (tester) async {
    var calls = 0;
    Future<List<RecoveryResult>> load() async {
      if (++calls == 1) throw StateError('offline');
      return [];
    }

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(body: TripCreationRecovery(load: load)),
      ),
    );
    await tester.tap(find.text('Check recent creations'));
    await tester.pumpAndSettle();
    expect(find.text('Could not check requests'), findsOneWidget);
    await tester.tap(find.text('Retry'));
    await tester.pumpAndSettle();
    expect(find.text('No recent trip creation requests.'), findsOneWidget);
  });
}
