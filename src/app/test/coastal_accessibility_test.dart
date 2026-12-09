import 'dart:ui' show SemanticsRole;

import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tripmate/features/coastal/app.dart';
import 'package:tripmate/features/coastal/demo_repository.dart';

void main() {
  const routes = <String, Type>{
    '/': TodayPage,
    '/explore': ExplorePage,
    '/search?q=Gallery': SearchPage,
    '/destination': DestinationPage,
    '/place/gallery': PlacePage,
    '/guide/three-days': GuidePage,
    '/trips': TripsPage,
    '/create-trip': CreateTripPage,
    '/trip/city-break': PlannerPage,
    '/trip/city-break/settings': TripSettingsPage,
    '/community': CommunityPage,
    '/inbox': InboxPage,
    '/inbox/other': InboxPage,
    '/post/supertrees': PostPage,
    '/post/new': ComposePage,
    '/post/supertrees/find': RecognitionPage,
    '/saved': SavedPage,
    '/profile': ProfilePage,
    '/profile/edit': EditProfilePage,
    '/preferences': PreferencesPage,
    '/downloads': DownloadsPage,
    '/trip/city-break/sharing': SharingPage,
    '/signin': SignInPage,
  };

  for (final (size, scale) in [
    (const Size(320, 568), 1.0),
    (const Size(320, 568), 2.0),
    (const Size(390, 844), 2.0),
    (const Size(720, 450), 2.0),
    (const Size(1440, 900), 2.0),
  ]) {
    testWidgets('Coastal routes reflow at $size with text scale $scale', (
      tester,
    ) async {
      tester.view.physicalSize = size;
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      tester.platformDispatcher.textScaleFactorTestValue = scale;
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      final repository = CoastalDemoRepository();
      addTearDown(repository.dispose);

      final layoutErrors = <String>{};
      final onError = FlutterError.onError;
      var activeRoute = '/';
      FlutterError.onError = (details) {
        final message = details.exceptionAsString().split('\n').first;
        final source = details.informationCollector?.call().firstOrNull;
        layoutErrors.add(
          '$activeRoute $message ${source?.toDescription() ?? ''}',
        );
      };
      try {
        await tester.pumpWidget(CoastalApp(repository: repository));
        await tester.pumpAndSettle();
        final firstPage = tester.element(find.byType(TodayPage));
        final router = GoRouter.of(firstPage);
        expect(MediaQuery.textScalerOf(firstPage).scale(10), scale * 10);
        for (final entry in routes.entries) {
          activeRoute = entry.key;
          router.go(entry.key);
          await tester.pumpAndSettle();
          if (find.byType(entry.value).evaluate().length != 1) {
            layoutErrors.add('$activeRoute expected one ${entry.value}');
          }
        }

        activeRoute = '/post/new with the photo picker open';
        router.go('/post/new');
        await tester.pumpAndSettle();
        final selectPhotos = find.byTooltip('Select photos');
        expect(selectPhotos.hitTestable(), findsOneWidget);
        await tester.tap(selectPhotos);
        await tester.pumpAndSettle();
        expect(layoutErrors, isEmpty);
        final picker = find.byType(Dialog);
        expect(picker, findsOneWidget);
        final apply = find.widgetWithText(FilledButton, 'Use selected photos');
        final count = tester.getRect(find.text('0 of 5 photos selected'));
        expect(count.height, greaterThan(0));
        expect(count.top, greaterThanOrEqualTo(0));
        expect(count.bottom, lessThan(tester.getTopLeft(apply).dy));
        expect(apply.hitTestable(), findsOneWidget);
        await tester.tap(apply);
        await tester.pumpAndSettle();
        expect(picker, findsNothing);

        activeRoute = '/downloads with preparation active';
        router.go('/downloads');
        await tester.pumpAndSettle();
        final downloads = find.byType(DownloadsPage);
        final downloadsScroll = find
            .descendant(of: downloads, matching: find.byType(Scrollable))
            .first;
        repository.startDownload('green-escape');
        await tester.pump(const Duration(milliseconds: 220));
        final cancelDownload = find.widgetWithText(
          TextButton,
          'Cancel download',
        );
        await tester.scrollUntilVisible(
          cancelDownload,
          150,
          scrollable: downloadsScroll,
        );
        await tester.pump();
        final progress = find.byType(LinearProgressIndicator);
        expect(progress, findsOneWidget);
        expect(cancelDownload.hitTestable(), findsOneWidget);
        await tester.tap(cancelDownload);
        await tester.pumpAndSettle();
        expect(progress, findsNothing);

        for (final query in ['add=gardens', 'edit=gallery-stop']) {
          activeRoute = '/trip/city-break?$query';
          router.go('/explore');
          await tester.pumpAndSettle();
          router.go(activeRoute);
          await tester.pumpAndSettle();
          final drawer = find.byType(ActivityDrawer);
          expect(drawer, findsOneWidget);
          if (size.height == 450 && scale == 2) {
            final form = find
                .descendant(
                  of: drawer,
                  matching: find.byWidgetPredicate(
                    (widget) =>
                        widget is Scrollable &&
                        widget.axisDirection == AxisDirection.down,
                  ),
                )
                .first;
            final save = find.widgetWithText(
              FilledButton,
              query.startsWith('edit=') ? 'Apply to draft' : 'Add to itinerary',
            );
            await tester.scrollUntilVisible(save, 180, scrollable: form);
            await tester.pumpAndSettle();
            expect(save.hitTestable(), findsOneWidget);
          }
          await tester.tap(find.byTooltip('Close activity panel'));
          await tester.pumpAndSettle();
          expect(drawer, findsNothing);
        }

        activeRoute = '/community with comments open';
        router.go('/community');
        await tester.pumpAndSettle();
        final community = find.byType(CommunityPage);
        final comments = find
            .byWidgetPredicate(
              (widget) => widget is IconButton && widget.tooltip == 'Comments',
            )
            .hitTestable();
        final scrollable = find
            .descendant(
              of: community,
              matching: find.byWidgetPredicate(
                (widget) =>
                    widget is Scrollable &&
                    widget.axisDirection == AxisDirection.down,
              ),
            )
            .first;
        for (var step = 0; step < 16 && comments.evaluate().isEmpty; step++) {
          await tester.drag(scrollable, const Offset(0, -120));
          await tester.pumpAndSettle();
        }
        expect(comments, findsWidgets, reason: layoutErrors.join('\n'));
        await tester.tap(comments.first);
        await tester.pumpAndSettle();
        final dialog = find.byWidgetPredicate(
          (widget) =>
              widget is Semantics &&
              widget.properties.role == SemanticsRole.dialog &&
              widget.properties.label == 'Comments',
        );
        expect(dialog, findsOneWidget);
        final commentField = tester.widget<TextField>(
          find.descendant(of: dialog, matching: find.byType(TextField)),
        );
        expect(commentField.decoration!.filled, isFalse);
        expect(commentField.decoration!.enabledBorder, InputBorder.none);
        expect(
          commentField.decoration!.focusedBorder,
          isA<UnderlineInputBorder>(),
        );
        if (size.width == 320) {
          expect(
            find.descendant(
              of: dialog,
              matching: find.widgetWithIcon(IconButton, Icons.send_outlined),
            ),
            findsOneWidget,
          );
        }
        await tester.tap(find.byTooltip('Close comments'));
        await tester.pumpAndSettle();
        expect(dialog, findsNothing);
      } finally {
        FlutterError.onError = onError;
      }
      expect(layoutErrors.join('\n'), isEmpty);
    });
  }
}
