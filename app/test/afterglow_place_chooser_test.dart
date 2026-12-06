import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tripmate/features/trips/edit_repository.dart';
import 'package:tripmate/features/trips/editor_panels.dart';
import 'package:tripmate/features/trips/repository.dart';

import 'b05_trips_test.dart' show FixtureTrips, makeTrip;
import 'b06_editing_test.dart' show FixtureEdits;

final activeTrips = NotifierProvider<ActiveTrips, TripRepository?>(
  ActiveTrips.new,
);

class ActiveTrips extends Notifier<TripRepository?> {
  @override
  TripRepository? build() => null;
  void select(TripRepository value) => state = value;
}

class DelayedChooserTrips extends FixtureTrips {
  DelayedChooserTrips(this.label);
  final String label;
  final next = Completer<TripPage>();
  int firstReads = 0;
  @override
  Future<TripPage> list({Object? after}) async {
    if (after != null) return next.future;
    firstReads++;
    return TripPage([
      makeTrip('first-$label', '$label $firstReads', null).trip,
    ], 'next');
  }
}

Future<ProviderContainer> openChooser(
  WidgetTester tester,
  DelayedChooserTrips repo,
) async {
  tester.view.devicePixelRatio = 1;
  tester.view.physicalSize = const Size(1440, 900);
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  final container = ProviderContainer(
    overrides: [
      tripsProvider.overrideWith((ref) => ref.watch(activeTrips)),
      tripEditsProvider.overrideWithValue(FixtureEdits()),
      desktopPlaceChooserProvider.overrideWithValue(true),
    ],
  );
  addTearDown(container.dispose);
  container.read(activeTrips.notifier).select(repo);
  await tester.pumpWidget(
    UncontrolledProviderScope(
      container: container,
      child: const MaterialApp(
        home: Scaffold(
          body: Center(child: AddPlaceToTrip((id: 'place', title: 'Place'))),
        ),
      ),
    ),
  );
  await tester.tap(find.text('Add to trip'));
  await tester.pumpAndSettle();
  return container;
}

void main() {
  testWidgets('closed chooser ignores a delayed previous page when reopened', (
    tester,
  ) async {
    final repo = DelayedChooserTrips('Original');
    await openChooser(tester, repo);
    await tester.tap(find.text('More trips'));
    await tester.pump();
    await tester.tap(find.byTooltip('Close trip chooser'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Add to trip'));
    await tester.pumpAndSettle();
    expect(find.text('Original 2'), findsOneWidget);
    repo.next.complete(
      TripPage([makeTrip('stale', 'Stale previous page', null).trip], null),
    );
    await tester.pumpAndSettle();
    expect(find.text('Stale previous page'), findsNothing);
    expect(find.text('Original 2'), findsOneWidget);
    expect(
      tester
          .widget<MenuItemButton>(
            find.widgetWithText(MenuItemButton, 'More trips'),
          )
          .onPressed,
      isNotNull,
    );
    expect(
      tester
          .widget<FilledButton>(find.widgetWithText(FilledButton, 'Continue'))
          .onPressed,
      isNull,
    );
  });

  testWidgets('old account page cannot enter the new account chooser', (
    tester,
  ) async {
    final old = DelayedChooserTrips('Old account');
    final next = DelayedChooserTrips('New account');
    final container = await openChooser(tester, old);
    await tester.tap(find.text('More trips'));
    await tester.pump();
    container.read(activeTrips.notifier).select(next);
    await tester.pumpAndSettle();
    expect(find.text('Old account 1'), findsNothing);
    await tester.tap(find.text('Add to trip'));
    await tester.pumpAndSettle();
    expect(find.text('New account 1'), findsOneWidget);
    old.next.complete(
      TripPage([
        makeTrip('stale', 'Old account private trip', null).trip,
      ], null),
    );
    await tester.pumpAndSettle();
    expect(find.text('Old account private trip'), findsNothing);
    expect(find.text('New account 1'), findsOneWidget);
    expect(
      tester
          .widget<FilledButton>(find.widgetWithText(FilledButton, 'Continue'))
          .onPressed,
      isNull,
    );
  });
}
