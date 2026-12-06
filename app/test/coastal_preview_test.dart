import 'dart:ui' show PointerDeviceKind;

import 'package:flutter_test/flutter_test.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tripmate/features/coastal/app.dart';
import 'package:tripmate/features/coastal/demo_repository.dart';
import 'package:tripmate/features/coastal/models.dart';

void main() {
  testWidgets(
    'Carousel follows a horizontal drag and keeps the photo after a short drag',
    (tester) async {
      final repo = CoastalDemoRepository();
      addTearDown(repo.dispose);
      await tester.pumpWidget(CoastalApp(repository: repo));
      await tester.pumpAndSettle();
      GoRouter.of(tester.element(find.byType(TodayPage)))
          .go('/post/supertrees');
      await tester.pumpAndSettle();
      final carousel = find.byType(PhotoCarousel);
      await tester.ensureVisible(carousel);
      await tester.pumpAndSettle();
      Finder photo(String name) => find.descendant(
        of: carousel,
        matching: find.byWidgetPredicate(
          (widget) =>
              widget is CoastPhoto && widget.label?.endsWith(name) == true,
        ),
      );
      final first = photo('Supertrees');
      final start = tester.getTopLeft(first).dx;
      final gesture = await tester.startGesture(tester.getCenter(carousel));
      await gesture.moveBy(const Offset(-22, 0));
      await gesture.moveBy(const Offset(-32, 0));
      await tester.pump();
      expect(tester.getTopLeft(first).dx, lessThan(start));
      await tester.pump(const Duration(milliseconds: 180));
      await gesture.up();
      await tester.pumpAndSettle();
      expect(tester.getTopLeft(first).dx, closeTo(start, .5));
    },
  );

  testWidgets(
    'A clickable place photo zooms on hover without moving its hitbox',
    (tester) async {
      tester.view.physicalSize = const Size(1440, 1250);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      final repo = CoastalDemoRepository();
      addTearDown(repo.dispose);
      await tester.pumpWidget(CoastalApp(repository: repo));
      await tester.pumpAndSettle();
      GoRouter.of(tester.element(find.byType(TodayPage))).go('/explore');
      await tester.pumpAndSettle();

      final photo = find
          .byWidgetPredicate(
            (widget) =>
                widget is CoastPhoto && widget.hover && widget.onTap != null,
          )
          .first;
      await tester.ensureVisible(photo);
      await tester.pumpAndSettle();
      final bounds = tester.getRect(photo);
      final zoom = find.descendant(
        of: photo,
        matching: find.byType(AnimatedScale),
      );
      final mouse = await tester.createGesture(kind: PointerDeviceKind.mouse);
      await mouse.addPointer(location: const Offset(5, 5));
      await mouse.moveTo(bounds.center);
      await tester.pumpAndSettle();
      expect(tester.widget<AnimatedScale>(zoom).scale, 1.035);
      expect(tester.getRect(photo), bounds);

      await mouse.moveTo(const Offset(5, 5));
      await tester.pumpAndSettle();
      expect(tester.widget<AnimatedScale>(zoom).scale, 1);
      await mouse.removePointer();
      await tester.tap(photo);
      await tester.pumpAndSettle();
      expect(find.byType(PlacePage), findsOneWidget);
    },
  );

  testWidgets(
    'Section switches move the content once and honor reduced motion',
    (tester) async {
      final repo = CoastalDemoRepository();
      addTearDown(repo.dispose);
      await tester.pumpWidget(CoastalApp(repository: repo));
      await tester.pumpAndSettle();
      final router = GoRouter.of(tester.element(find.byType(TodayPage)));

      router.go('/explore');
      await tester.pump();
      final explore = find.descendant(
        of: find.byType(ExplorePage),
        matching: find.byType(Frame),
      );
      final exploreRoute = ModalRoute.of(tester.element(explore))!;
      expect(exploreRoute.transitionDuration, Duration.zero);
      final headerStart = tester.getTopLeft(explore).dy;
      await tester.pumpAndSettle();
      expect(
        headerStart - tester.getTopLeft(explore).dy,
        closeTo(CoastalMotion.pageTravel, .01),
      );

      tester.platformDispatcher.accessibilityFeaturesTestValue =
          const FakeAccessibilityFeatures(disableAnimations: true);
      addTearDown(
        tester.platformDispatcher.clearAccessibilityFeaturesTestValue,
      );
      await tester.pumpAndSettle();
      router.go('/trips');
      await tester.pump();
      final trips = find.descendant(
        of: find.byType(TripsPage),
        matching: find.byType(Frame),
      );
      final reducedStart = tester.getTopLeft(trips);
      await tester.pumpAndSettle();
      expect(tester.getTopLeft(trips), reducedStart);
    },
  );

  testWidgets(
    'Incoming page keeps an opaque canvas during the route animation',
    (tester) async {
      final repo = CoastalDemoRepository();
      addTearDown(repo.dispose);
      await tester.pumpWidget(CoastalApp(repository: repo));
      await tester.pumpAndSettle();
      final router = GoRouter.of(tester.element(find.byType(TodayPage)));
      router.go('/post/supertrees');
      await tester.pumpAndSettle();
      final findPlace = find.widgetWithText(OutlinedButton, 'Find this place');
      await tester.ensureVisible(findPlace);
      await tester.pumpAndSettle();
      await tester.tap(findPlace);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 64));
      final incoming = find.byType(RecognitionPage);
      final route = ModalRoute.of(tester.element(incoming))!;
      expect(route.animation!.value, allOf(greaterThan(0), lessThan(1)));
      final backgrounds = find.ancestor(
        of: incoming,
        matching: find.byWidgetPredicate(
          (widget) => widget is Material && widget.child is ClipRect,
        ),
      );
      final layer = tester.widget<Material>(backgrounds.first);
      expect(layer.color, Coastal.canvas);
      expect((layer.child! as ClipRect).child, isA<AnimatedBuilder>());
      expect(
        find.ancestor(
          of: incoming,
          matching: find.byWidgetPredicate(
            (widget) => widget is FadeTransition && widget.opacity.value < 1,
          ),
        ),
        findsNothing,
      );
      await tester.pumpAndSettle();
    },
  );

  testWidgets('Manual landmark search fits over the mobile keyboard', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(390, 640);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final repo = CoastalDemoRepository();
    addTearDown(repo.dispose);
    await tester.pumpWidget(CoastalApp(repository: repo));
    await tester.pumpAndSettle();
    final router = GoRouter.of(tester.element(find.byType(TodayPage)));
    router.go('/post/hawker/find');
    await tester.pumpAndSettle();
    expect(find.text('No confident match'), findsOneWidget);
    final search = find.widgetWithText(FilledButton, 'Search manually');
    await tester.ensureVisible(search);
    await tester.pumpAndSettle();
    await tester.tap(search);
    await tester.pumpAndSettle();

    tester.view.viewInsets = const FakeViewPadding(bottom: 340);
    await tester.pumpAndSettle();
    final field = find.descendant(
      of: find.byType(Dialog),
      matching: find.byType(TextField),
    );
    expect(tester.getBottomRight(field).dy, lessThan(300));
    expect(tester.takeException(), isNull);
    await tester.enterText(field, 'Kámpong');
    await tester.pump();
    await tester.testTextInput.receiveAction(TextInputAction.search);
    tester.view.resetViewInsets();
    await tester.pumpAndSettle();
    expect(find.text('Selected from the catalog'), findsOneWidget);
    expect(find.text('Sultan Mosque'), findsOneWidget);
    expect(find.text('Confirm location'), findsOneWidget);
    expect(find.text('Add to trip'), findsNothing);
  });

  testWidgets(
    'Loading placeholders pulse twice and become static with reduced motion',
    (tester) async {
      final reduce = ValueNotifier(false);
      addTearDown(reduce.dispose);
      await tester.pumpWidget(
        MaterialApp(
          home: ValueListenableBuilder(
            valueListenable: reduce,
            builder: (context, value, _) => MediaQuery(
              data: MediaQuery.of(context).copyWith(disableAnimations: value),
              child: const Scaffold(body: Skeleton(rows: 2)),
            ),
          ),
        ),
      );
      Color? shade() =>
          (tester
                      .widget<Container>(
                        find
                            .descendant(
                              of: find.byType(Skeleton),
                              matching: find.byType(Container),
                            )
                            .first,
                      )
                      .decoration!
                  as BoxDecoration)
              .color;
      final rest = shade();
      await tester.pump(const Duration(milliseconds: 210));
      expect(shade(), isNot(rest));
      await tester.pump(const Duration(milliseconds: 210));
      expect(shade(), rest);
      await tester.pump(const Duration(milliseconds: 210));
      expect(shade(), isNot(rest));
      await tester.pump(const Duration(milliseconds: 210));
      expect(shade(), rest);
      await tester.pump(const Duration(milliseconds: 16));
      expect(tester.binding.transientCallbackCount, 0);
      reduce.value = true;
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 210));
      expect(shade(), rest);
      await tester.pump();
      expect(tester.binding.transientCallbackCount, 0);
    },
  );

  testWidgets('Button press moves its label and leaves the hitbox stable', (
    tester,
  ) async {
    var tapped = false;
    await tester.pumpWidget(
      MaterialApp(
        theme: Coastal.theme(Brightness.light, reduceMotion: false),
        home: Scaffold(
          body: FilledButton(
            onPressed: () => tapped = true,
            child: const Text('Test press'),
          ),
        ),
      ),
    );
    final button = find.byType(FilledButton);
    final label = find.text('Test press');
    final bounds = tester.getRect(button);
    final start = tester.getRect(label);
    final gesture = await tester.startGesture(tester.getCenter(button));
    await tester.pump();
    await tester.pump(CoastalMotion.press);
    final compressed = tester.getRect(label);
    expect(compressed.center.dy, closeTo(start.center.dy + 1, .01));
    expect(compressed.width, lessThan(start.width));
    expect(tester.getRect(button), bounds);
    await gesture.up();
    await tester.pump();
    await tester.pump(CoastalMotion.release);
    expect(tester.getRect(label), start);
    expect(tapped, isTrue);
  });

  testWidgets('Desktop navigation marker retargets during a tab change', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(1440, 900);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final repo = CoastalDemoRepository();
    addTearDown(repo.dispose);
    await tester.pumpWidget(CoastalApp(repository: repo));
    await tester.pumpAndSettle();

    final marker = find.byKey(const ValueKey('navigation-indicator'));
    final today = tester.getTopLeft(marker).dx;
    final explore = find.widgetWithText(TextButton, 'Explore').first;
    final community = find.widgetWithText(TextButton, 'Community').first;
    final exploreLeft = tester.getTopLeft(explore).dx;
    final communityLeft = tester.getTopLeft(community).dx;

    await tester.tap(explore);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 45));
    final inFlight = tester.getTopLeft(marker).dx;
    expect(inFlight, greaterThan(today));
    expect(inFlight, lessThan(exploreLeft));
    await tester.tap(community);
    await tester.pump();
    expect(tester.getTopLeft(marker).dx, closeTo(inFlight, 1));
    await tester.pumpAndSettle();
    expect(tester.getTopLeft(marker).dx, closeTo(communityLeft, .01));
  });

  testWidgets('Escape immediately after typing still protects activity edits', (
    tester,
  ) async {
    final repo = CoastalDemoRepository();
    addTearDown(repo.dispose);
    await tester.pumpWidget(CoastalApp(repository: repo));
    await tester.pumpAndSettle();
    final router = GoRouter.of(tester.element(find.byType(TodayPage)));
    router.go('/trip/city-break?edit=gallery-stop');
    await tester.pumpAndSettle();

    final field = find.widgetWithText(TextFormField, 'Activity title');
    await tester.showKeyboard(field);
    const title = 'Immediately replaced activity';
    tester.testTextInput.enterText(title);
    await tester.idle();
    expect(tester.widget<TextFormField>(field).controller!.text, title);
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await tester.pumpAndSettle();

    expect(find.byType(ActivityDrawer), findsOneWidget);
    expect(find.text('Discard activity edits?'), findsOneWidget);
    await tester.tap(find.text('Discard changes'));
    await tester.pumpAndSettle();
    expect(find.byType(ActivityDrawer), findsNothing);
    expect(find.text('National Gallery Singapore'), findsWidgets);
    expect(
      repo.trip('city-break')!.days.first.first.title,
      'National Gallery Singapore',
    );
  });

  testWidgets(
    'A keyboard-opened activity panel holds focus and returns it to the opener',
    (tester) async {
      final repo = CoastalDemoRepository();
      addTearDown(repo.dispose);
      await tester.pumpWidget(CoastalApp(repository: repo));
      await tester.pumpAndSettle();
      final router = GoRouter.of(tester.element(find.byType(TodayPage)));
      router.go('/trip/city-break');
      await tester.pumpAndSettle();

      final opener = find.widgetWithText(FilledButton, 'Add activity');
      final owner = Focus.of(
        tester.element(
          find.descendant(of: opener, matching: find.text('Add activity')),
        ),
      );
      owner.requestFocus();
      await tester.pump();
      expect(owner.hasPrimaryFocus, isTrue);
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      expect(find.byType(ActivityDrawer), findsOneWidget);
      final panel = FocusManager.instance.primaryFocus!.ancestors.firstWhere(
        (node) => node is FocusScopeNode,
      );
      expect(panel.hasFocus, isTrue);
      for (var index = 0; index < 15; index++) {
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        await tester.pumpAndSettle();
        expect(FocusManager.instance.primaryFocus!.ancestors, contains(panel));
        expect(owner.hasPrimaryFocus, isFalse);
      }
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(find.byType(ActivityDrawer), findsNothing);
      expect(owner.hasPrimaryFocus, isTrue);
    },
  );

  testWidgets(
    'Reduced motion removes the activity panel slide in both directions',
    (tester) async {
      final repo = CoastalDemoRepository();
      addTearDown(repo.dispose);
      final preferences = repo.preferences;
      repo.savePreferences((
        appearance: preferences.appearance,
        clock24: preferences.clock24,
        dateStyle: preferences.dateStyle,
        language: preferences.language,
        notifications: preferences.notifications,
        reduceMotion: true,
      ));
      await tester.pumpWidget(CoastalApp(repository: repo));
      await tester.pumpAndSettle();
      GoRouter.of(tester.element(find.byType(TodayPage)))
          .go('/trip/city-break');
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(FilledButton, 'Add activity'));
      await tester.pumpAndSettle();
      final panel = ModalRoute.of(tester.element(find.byType(ActivityDrawer)))!;
      expect(panel.transitionDuration, Duration.zero);
      expect(panel.reverseTransitionDuration, Duration.zero);
    },
  );

  testWidgets('Activity panel actions stay above the mobile keyboard', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final repo = CoastalDemoRepository();
    addTearDown(repo.dispose);
    await tester.pumpWidget(CoastalApp(repository: repo));
    await tester.pumpAndSettle();
    GoRouter.of(tester.element(find.byType(TodayPage))).go('/trip/city-break');
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(FilledButton, 'Add activity'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Custom'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextFormField).first, 'Botanic Gardens');
    tester.view.viewInsets = const FakeViewPadding(bottom: 320);
    await tester.pumpAndSettle();
    final save = find.widgetWithText(FilledButton, 'Add to itinerary');
    expect(tester.getBottomRight(save).dy, lessThan(524));
    expect(save.hitTestable(), findsOneWidget);
    await tester.tap(save);
    await tester.pumpAndSettle();
    expect(find.byType(ActivityDrawer), findsNothing);
    tester.view.resetViewInsets();
    await tester.pumpAndSettle();
    final saveDraft = find.widgetWithText(FilledButton, 'Save changes');
    await tester.ensureVisible(saveDraft);
    await tester.tap(saveDraft);
    await tester.pumpAndSettle();
    expect(repo.trip('city-break')!.items(0).last.title, 'Botanic Gardens');
  });

  testWidgets('Tab arrows, Home and End move focus before Enter selects', (
    tester,
  ) async {
    var selected = 'Explore';
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: StatefulBuilder(
            builder: (context, setState) => CoastalTabs(
              const ['Explore', 'Trips', 'Saved'],
              selected,
              (value) => setState(() => selected = value),
            ),
          ),
        ),
      ),
    );
    FocusNode node(String name) => Focus.of(tester.element(find.text(name)));
    node('Explore').requestFocus();
    await tester.pump();
    expect(node('Explore').hasFocus, isTrue);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.pump();
    expect(node('Trips').hasFocus, isTrue);
    expect(selected, 'Explore');
    await tester.sendKeyEvent(LogicalKeyboardKey.end);
    await tester.pump();
    expect(node('Saved').hasFocus, isTrue);
    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    await tester.pumpAndSettle();
    expect(selected, 'Saved');
    await tester.sendKeyEvent(LogicalKeyboardKey.home);
    await tester.pump();
    expect(node('Explore').hasFocus, isTrue);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
    await tester.pump();
    expect(node('Saved').hasFocus, isTrue);
  });

  testWidgets(
    'Prepared itineraries are isolated snapshots and download lifecycle follows the account',
    (tester) async {
      final repo = CoastalDemoRepository();
      addTearDown(repo.dispose);
      const id = 'culture-weekend';
      final original = repo.trip(id)!;
      repo.startDownload(id);
      await tester.pump(const Duration(milliseconds: 440));
      expect(repo.downloads[id]?.phase, DownloadPhase.downloading);
      repo.removePreparedCopies(['city-break', id]);
      expect(repo.preparedTrip('city-break'), isNull);
      expect(repo.trip('city-break'), isNotNull);
      expect(repo.downloads[id]?.phase, DownloadPhase.downloading);
      repo.setOffline(true);
      expect(repo.downloads[id]?.phase, DownloadPhase.failed);
      expect(repo.preparedTrip(id), isNull);
      repo.startDownload(id);
      expect(repo.downloads[id]?.phase, DownloadPhase.failed);

      repo.setOffline(false);
      repo.startDownload(id);
      await tester.pump(const Duration(milliseconds: 2700));
      final copy = repo.preparedTrip(id)!;
      expect(copy.name, original.name);
      expect(() => copy.days.first.clear(), throwsUnsupportedError);
      repo.saveTrip(original.copyWith(name: 'Updated itinerary online'));
      expect(repo.trip(id)?.name, 'Updated itinerary online');
      expect(repo.preparedTrip(id)?.name, original.name);

      repo.signOut();
      final login = repo.signIn((
        email: 'member@tripmate.test',
        password: 'coastal-demo',
      ));
      await tester.pump(const Duration(milliseconds: 450));
      expect(await login, isTrue);
      expect(repo.preparedTrip(id), isNull);
      repo.startDownload('city-break');
      expect(repo.downloads, isEmpty);

      repo.signOut();
      final owner = repo.signIn((
        email: 'owner@tripmate.test',
        password: 'coastal-demo',
      ));
      await tester.pump(const Duration(milliseconds: 450));
      expect(await owner, isTrue);
      expect(repo.preparedTrip(id)?.name, original.name);
      repo.saveTrip(repo.trip(id)!.copyWith(archived: true));
      expect(repo.preparedTrip(id), isNull);
      repo.startDownload(id);
      expect(repo.downloads.containsKey(id), isFalse);

      repo.saveTrip(repo.trip(id)!.copyWith(archived: false));
      repo.startDownload(id);
      final switched = repo.signIn((
        email: 'member@tripmate.test',
        password: 'coastal-demo',
      ));
      await tester.pump(const Duration(milliseconds: 450));
      expect(await switched, isTrue);
      await tester.pump(const Duration(milliseconds: 2700));
      final back = repo.signIn((
        email: 'owner@tripmate.test',
        password: 'coastal-demo',
      ));
      await tester.pump(const Duration(milliseconds: 450));
      expect(await back, isTrue);
      expect(repo.downloads.containsKey(id), isFalse);
    },
  );

  test('Inbox drafts are isolated by account and sending clears only its own draft', () async {
    final repo = CoastalDemoRepository();
    addTearDown(repo.dispose);
    repo.saveMessageDraft(
      'other',
      text: 'Unsaved for Daniel',
      post: 'supertrees',
    );
    repo.saveMessageDraft('member', text: 'Unsaved for Mira');
    expect(repo.recentConversationIds, isEmpty);
    expect(
      repo.messageTraveler('other', 'See you after lunch', post: 'supertrees'),
      isTrue,
    );
    expect(repo.messageDraft('other'), isNull);
    expect(repo.messageDraft('member')?.text, 'Unsaved for Mira');
    expect(repo.messageTraveler('member', 'Good morning'), isTrue);
    expect(repo.recentConversationIds.toList(), ['member', 'other']);

    repo.saveMessageDraft('other', text: 'One more place');
    repo.signOut();
    expect(repo.messageDraft('other'), isNull);
    expect(
      await repo.signIn((
        email: 'member@tripmate.test',
        password: 'coastal-demo',
      )),
      isTrue,
    );
    expect(repo.messageDraft('other'), isNull);
    expect(repo.messagesWith('other'), isEmpty);
    expect(repo.messagesWith('owner').single.text, 'Good morning');
    expect(repo.recentConversationIds.toList(), ['owner']);
    repo.signOut();
    expect(
      await repo.signIn((
        email: 'owner@tripmate.test',
        password: 'coastal-demo',
      )),
      isTrue,
    );
    expect(repo.messageDraft('other')?.text, 'One more place');
  });

  test('Coastal text and action tokens remain legible on both palettes', () {
    double contrast(Color foreground, Color background) {
      final text = foreground.computeLuminance();
      final surface = background.computeLuminance();
      return text >= surface
          ? (text + .05) / (surface + .05)
          : (surface + .05) / (text + .05);
    }

    for (final brightness in Brightness.values) {
      final theme = Coastal.theme(brightness, reduceMotion: false);
      final colors = theme.colorScheme;
      expect(theme.textTheme.displaySmall!.fontFamily, Coastal.displayFamily);
      expect(theme.textTheme.displaySmall!.fontFamilyFallback, [
        Coastal.bodyFamily,
      ]);
      expect(contrast(colors.outline, colors.surface), greaterThanOrEqualTo(3));
      expect(contrast(colors.primary, colors.surface), greaterThanOrEqualTo(3));
      final nav = theme.navigationBarTheme;
      for (final selected in [false, true]) {
        final states = {if (selected) WidgetState.selected};
        final background = selected
            ? nav.indicatorColor!
            : nav.backgroundColor!;
        final icon = nav.iconTheme!.resolve(states)!.color!;
        final label = nav.labelTextStyle!.resolve(states)!.color!;
        expect(icon, selected ? colors.primary : colors.onSurfaceVariant);
        expect(contrast(icon, background), greaterThanOrEqualTo(3));
        expect(
          contrast(label, nav.backgroundColor!),
          greaterThanOrEqualTo(4.5),
        );
      }
      final picker = theme.timePickerTheme;
      final selectedTime = WidgetStateProperty.resolveAs(
        picker.hourMinuteColor!,
        {WidgetState.selected},
      );
      final selectedDialText = WidgetStateProperty.resolveAs(
        picker.dialTextColor!,
        {WidgetState.selected},
      );
      expect(picker.backgroundColor, colors.surface);
      expect(selectedTime, colors.secondaryContainer);
      expect(
        contrast(picker.hourMinuteTextColor!, selectedTime),
        greaterThanOrEqualTo(4.5),
      );
      expect(
        contrast(selectedDialText, picker.dialHandColor!),
        greaterThanOrEqualTo(4.5),
      );
      for (final style in [
        theme.textTheme.headlineMedium,
        theme.textTheme.headlineSmall,
        theme.textTheme.titleLarge,
        theme.textTheme.titleMedium,
        theme.textTheme.bodyLarge,
        theme.textTheme.bodyMedium,
        theme.textTheme.bodySmall,
        theme.textTheme.labelLarge,
        theme.textTheme.labelSmall,
      ]) {
        expect(style!.fontFamily, Coastal.bodyFamily);
        expect(
          contrast(style.color!, theme.scaffoldBackgroundColor),
          greaterThanOrEqualTo(4.5),
        );
        expect(
          contrast(style.color!, colors.surface),
          greaterThanOrEqualTo(4.5),
        );
      }
      expect(
        contrast(colors.onPrimary, colors.primary),
        greaterThanOrEqualTo(4.5),
      );
      expect(
        contrast(colors.onSecondaryContainer, colors.secondaryContainer),
        greaterThanOrEqualTo(4.5),
      );
      expect(
        contrast(colors.onInverseSurface, colors.inverseSurface),
        greaterThanOrEqualTo(4.5),
      );
      expect(
        contrast(
          brightness == Brightness.dark ? Coastal.darkWarning : Coastal.warning,
          colors.secondaryContainer,
        ),
        greaterThanOrEqualTo(4.5),
      );
    }
  });

  testWidgets(
    'Coastal tabs move continuously and settle immediately with reduced motion',
    (tester) async {
      final selected = ValueNotifier('Explore');
      final reduce = ValueNotifier(false);
      addTearDown(selected.dispose);
      addTearDown(reduce.dispose);
      await tester.pumpWidget(
        MaterialApp(
          home: ValueListenableBuilder(
            valueListenable: reduce,
            builder: (context, reduced, _) => MediaQuery(
              data: MediaQuery.of(context).copyWith(disableAnimations: reduced),
              child: Scaffold(
                body: ValueListenableBuilder(
                  valueListenable: selected,
                  builder: (_, value, _) => CoastalTabs(
                    const ['Explore', 'Trips', 'Saved'],
                    value,
                    (next) => selected.value = next,
                  ),
                ),
              ),
            ),
          ),
        ),
      );

      TabController controller() =>
          tester.widget<TabBar>(find.byType(TabBar)).controller!;
      expect(controller().animationDuration, CoastalMotion.toggle);
      await tester.tap(find.text('Trips'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 70));
      expect(controller().animation!.value, allOf(greaterThan(0), lessThan(1)));
      await tester.tap(find.text('Saved'));
      await tester.pumpAndSettle();
      expect(controller().animation!.value, 2);

      reduce.value = true;
      await tester.pumpAndSettle();
      expect(controller().animationDuration, Duration.zero);
      await tester.tap(find.text('Explore'));
      await tester.pump();
      expect(controller().animation!.value, 0);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets(
    'Community switches only the current feed and respects device motion',
    (tester) async {
      tester.view.physicalSize = const Size(1440, 900);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final repo = CoastalDemoRepository();
      addTearDown(repo.dispose);
      repo.toggleFollow('member');
      addTearDown(
        tester.platformDispatcher.clearAccessibilityFeaturesTestValue,
      );
      await tester.pumpWidget(CoastalApp(repository: repo));
      await tester.pumpAndSettle();
      final router = GoRouter.of(tester.element(find.byType(TodayPage)));
      router.go('/community');
      await tester.pumpAndSettle();

      final suggestedGuide = find.widgetWithText(Section, 'A guide to try');
      final originalSidebar = tester.widget<Section>(suggestedGuide);
      Animation<double> opacity() => tester
          .widget<SliverFadeTransition>(
            find.descendant(
              of: find.byType(CommunityPage),
              matching: find.byType(SliverFadeTransition),
            ),
          )
          .opacity;
      expect(opacity().value, 1);
      await tester.tap(find.text('Following'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 38));
      expect(opacity().value, allOf(greaterThan(.88), lessThan(1)));
      expect(find.text('A morning under the Supertrees'), findsNothing);
      expect(tester.widget<Section>(suggestedGuide), same(originalSidebar));

      repo.toggleFollow('member');
      await tester.pumpAndSettle();
      expect(find.text('A morning under the Supertrees'), findsOneWidget);
      repo.toggleFollow('member');
      await tester.pumpAndSettle();
      expect(find.text('A morning under the Supertrees'), findsNothing);

      await tester.tap(find.text('Discover'));
      await tester.pump();
      expect(find.text('A morning under the Supertrees'), findsOneWidget);
      tester.platformDispatcher.accessibilityFeaturesTestValue =
          const FakeAccessibilityFeatures(disableAnimations: true);
      await tester.pump();
      expect(opacity().value, 1);
      await tester.tap(find.text('Following'));
      await tester.pump();
      expect(opacity().value, 1);
    },
  );

  testWidgets(
    'Primary sections keep the selected feed and photo when revisited',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(1440, 900));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      final repo = CoastalDemoRepository();
      addTearDown(repo.dispose);
      await tester.pumpWidget(CoastalApp(repository: repo));
      await tester.pumpAndSettle();
      final router = GoRouter.of(tester.element(find.byType(TodayPage)));
      router.go('/community');
      await tester.pumpAndSettle();

      await tester.tap(find.widgetWithText(Tab, 'Following'));
      await tester.pumpAndSettle();
      final nextPhoto = find.byTooltip('Next photo').first;
      await tester.ensureVisible(nextPhoto);
      await tester.pumpAndSettle();
      await tester.tap(nextPhoto);
      await tester.pumpAndSettle();
      final secondPhoto = find.text('2 / 2');
      expect(secondPhoto, findsOneWidget);
      ScrollPosition feedScroll() =>
          Scrollable.of(tester.element(find.byType(PhotoCarousel).first))
              .position;
      final position = feedScroll();
      position.jumpTo(220);
      await tester.pumpAndSettle();
      final offset = position.pixels;
      expect(offset, greaterThan(0));

      router.go('/');
      await tester.pumpAndSettle();
      expect(find.byType(CommunityPage), findsNothing);
      expect(find.byType(CommunityPage, skipOffstage: false), findsOneWidget);
      expect(secondPhoto, findsNothing);

      router.go('/community');
      await tester.pumpAndSettle();
      expect(secondPhoto, findsOneWidget);
      expect(feedScroll(), same(position));
      expect(position.pixels, offset);
      position.jumpTo(0);
      await tester.pumpAndSettle();
      final tabs = find.descendant(
        of: find.byType(CommunityPage),
        matching: find.byType(TabBar),
      );
      expect(tester.widget<TabBar>(tabs).controller!.index, 1);
      expect(secondPhoto, findsOneWidget);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets('Trip form choices and calendar use the same motion preference', (
    tester,
  ) async {
    final repo = CoastalDemoRepository();
    addTearDown(repo.dispose);
    addTearDown(tester.platformDispatcher.clearAccessibilityFeaturesTestValue);
    await tester.binding.setSurfaceSize(const Size(1440, 900));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    await tester.pumpWidget(CoastalApp(repository: repo));
    await tester.pumpAndSettle();
    GoRouter.of(tester.element(find.byType(TodayPage))).go('/create-trip');
    await tester.pumpAndSettle();

    final source = find.byType(PopupMenuButton<TripSource>);
    await tester.ensureVisible(source);
    await tester.pumpAndSettle();
    expect(
      tester
          .widget<PopupMenuButton<TripSource>>(source)
          .popUpAnimationStyle!
          .duration,
      CoastalMotion.toggle,
    );
    await tester.tap(source);
    await tester.pumpAndSettle();
    await tester.tap(
      find.widgetWithText(PopupMenuItem<TripSource>, 'Use a travel guide'),
    );
    await tester.pumpAndSettle();
    expect(find.text('Travel guide'), findsOneWidget);

    final dateField = find.widgetWithText(InputDecorator, 'Start date');
    final picker = find.byType(DatePickerDialog);
    Future<void> verifyCalendar(Duration duration) async {
      await tester.ensureVisible(dateField);
      await tester.pumpAndSettle();
      await tester.tap(dateField);
      await tester.pumpAndSettle();
      final dialogContext = tester.element(picker);
      final route = ModalRoute.of(dialogContext)!;
      expect(route.transitionDuration, duration);
      expect(route.reverseTransitionDuration, duration);
      Navigator.of(dialogContext).pop();
      await tester.pumpAndSettle();
    }

    await verifyCalendar(CoastalMotion.dialog);
    tester.platformDispatcher.accessibilityFeaturesTestValue =
        const FakeAccessibilityFeatures(disableAnimations: true);
    await tester.pumpAndSettle();
    expect(
      tester
          .widget<PopupMenuButton<TripSource>>(source)
          .popUpAnimationStyle!
          .duration,
      Duration.zero,
    );
    await verifyCalendar(Duration.zero);
  });

  testWidgets(
    'Vietnamese 12-hour preference applies to the itinerary and clock picker',
    (tester) async {
      final repo = CoastalDemoRepository();
      addTearDown(repo.dispose);
      void setClock({required bool use24Hour}) {
        final preferences = repo.preferences;
        repo.savePreferences((
          appearance: preferences.appearance,
          language: 'Tiếng Việt',
          clock24: use24Hour,
          dateStyle: 'ISO',
          reduceMotion: preferences.reduceMotion,
          notifications: preferences.notifications,
        ));
      }

      setClock(use24Hour: false);
      await tester.pumpWidget(CoastalApp(repository: repo));
      await tester.pumpAndSettle();
      expect(find.text('10:00 SA'), findsOneWidget);
      expect(find.textContaining('2026-12-03 · Ngày 1'), findsOneWidget);
      final router = GoRouter.of(tester.element(find.byType(TodayPage)));
      router.go('/trip/city-break?edit=lunch-stop');
      await tester.pumpAndSettle();

      final startTime = find.widgetWithText(InputDecorator, 'Giờ bắt đầu');
      expect(
        find.descendant(of: startTime, matching: find.text('12:30 CH')),
        findsOneWidget,
      );
      await tester.ensureVisible(startTime);
      await tester.pumpAndSettle();
      await tester.tap(startTime);
      await tester.pumpAndSettle();
      final picker = find.byType(TimePickerDialog);
      expect(
        ModalRoute.of(tester.element(picker))!.transitionDuration,
        CoastalMotion.dialog,
      );
      expect(
        find.descendant(of: picker, matching: find.text('SA')),
        findsOneWidget,
      );
      expect(
        find.descendant(of: picker, matching: find.text('CH')),
        findsOneWidget,
      );
      Navigator.of(tester.element(picker)).pop();
      await tester.pumpAndSettle();

      setClock(use24Hour: true);
      await tester.pumpAndSettle();
      expect(
        find.descendant(of: startTime, matching: find.text('12:30')),
        findsOneWidget,
      );
      expect(find.text('12:30 CH'), findsNothing);
    },
  );

  testWidgets(
    'Vietnamese controls and accent-insensitive search work together',
    (tester) async {
      final repo = CoastalDemoRepository();
      addTearDown(repo.dispose);
      final preferences = repo.preferences;
      repo.savePreferences((
        appearance: preferences.appearance,
        language: 'Tiếng Việt',
        clock24: preferences.clock24,
        dateStyle: preferences.dateStyle,
        reduceMotion: preferences.reduceMotion,
        notifications: preferences.notifications,
      ));
      await tester.pumpWidget(CoastalApp(repository: repo));
      await tester.pumpAndSettle();
      final context = tester.element(find.byType(TodayPage));
      expect(Localizations.localeOf(context).languageCode, 'vi');
      GoRouter.of(context).go('/search?q=K%C3%A1mpong&category=Places');
      await tester.pumpAndSettle();
      expect(find.text('Kết quả cho “Kámpong”'), findsOneWidget);
      expect(find.text('Sultan Mosque'), findsOneWidget);
      expect(tester.takeException(), isNull);
    },
  );

  test('A community attachment projects catalog places and leaves private activities out', () {
    final repo = CoastalDemoRepository();
    addTearDown(repo.dispose);
    final trip = repo.trip('city-break')!;
    repo.saveTrip(
      trip.copyWith(
        days: [
          const [
            Activity('medical', 'Medical appointment'),
            Activity(
              'art',
              'Personal comment about gallery visit',
              placeId: 'gallery',
            ),
          ],
          const [],
          const [Activity('park', 'Meet our group', placeId: 'gardens')],
        ],
      ),
    );
    final reviewed = repo.storyItinerary(trip.id, Audience.community);
    expect(reviewed, [
      ['National Gallery Singapore'],
      ['Gardens by the Bay'],
    ]);
    final draft = (
      title: 'City walk',
      caption: 'Two stops in Singapore.',
      photos: ['gardens'],
      placeId: 'gardens',
      tripId: trip.id,
      sharedActivityIds: const ['park'],
      audience: Audience.community,
    );
    final preview = repo.previewStory(draft)!;
    expect(preview.itinerary, [
      ['Gardens by the Bay'],
    ]);
    repo.saveTrip(repo.trip(trip.id)!.copyWith(notes: 'Changed after review'));
    expect(repo.publish(preview), isNull);
    final fresh = repo.previewStory(draft)!;
    expect(repo.publish(fresh)?.itinerary, fresh.itinerary);
    expect(repo.publish(fresh), isNull);
  });

  test(
    'Demo access is scoped to the account and omits trip notes for a viewer',
    () async {
      final repository = CoastalDemoRepository();
      addTearDown(repository.dispose);
      final original = repository.trip('city-break')!;
      repository.saveTrip(
        original.copyWith(
          name: 'Private trip title',
          notes: 'Private reminder',
          days: [
            const [
              Activity('hidden-appointment', 'Private appointment'),
              Activity(
                'private-stop',
                'Meet a friend at the gallery',
                placeId: 'gallery',
                duration: 90,
                notes: 'Private directions',
              ),
            ],
          ],
        ),
      );
      repository.toggleSave(repository.places.first.key);
      repository.signOut();

      expect(repository.trip('city-break'), isNull);
      expect(
        await repository.signIn((
          email: 'member@tripmate.test',
          password: 'wrong',
        )),
        isFalse,
      );
      expect(
        await repository.signIn((
          email: 'member@tripmate.test',
          password: 'coastal-demo',
        )),
        isTrue,
      );
      expect(repository.trip('city-break')?.notes, '');
      final viewer = repository.trip('city-break')!;
      expect(viewer.name, 'Singapore itinerary');
      expect(viewer.days.single.single.title, 'National Gallery Singapore');
      expect(viewer.days.single.single.id, 'view-1-1');
      expect(viewer.days.single.single.duration, 0);
      expect(viewer.days.single.single.notes, '');
      expect(repository.sharedTrips.single.name, viewer.name);
      expect(repository.saved, isEmpty);
      expect(repository.owns('city-break'), isFalse);
      repository.saveTrip(original.copyWith(name: 'Unauthorized change'));

      expect(
        await repository.signIn((
          email: 'owner@tripmate.test',
          password: 'coastal-demo',
        )),
        isTrue,
      );
      expect(repository.trip('city-break')?.name, 'Private trip title');
      expect(repository.trip('city-break')?.notes, 'Private reminder');
      repository.revoke('city-break', 'member');
      expect(
        await repository.signIn((
          email: 'member@tripmate.test',
          password: 'coastal-demo',
        )),
        isTrue,
      );
      expect(repository.trip('city-break'), isNull);
    },
  );

  test('View grants require a current owner review and do not overwrite an existing grant', () {
    final repo = CoastalDemoRepository();
    addTearDown(repo.dispose);
    final source = repo.trip('city-break')!;
    final first = repo.previewShare(source.id, 'other')!;
    expect(first.recipient.name, 'Daniel Tan');
    expect(first.trip.days.first.first.title, 'National Gallery Singapore');
    expect(repo.viewers(source.id), isNot(contains('other')));
    expect(repo.previewShare(source.id, 'outsider'), isNull);

    repo.saveTrip(
      source.copyWith(notes: 'Updated while the owner reviewed access'),
    );
    expect(repo.invite(first), isFalse);
    final reviewed = repo.previewShare(source.id, 'other')!;
    expect(repo.invite(reviewed), isTrue);
    expect(repo.viewers(source.id), contains('other'));
    expect(repo.invite(reviewed), isFalse);
    repo.saveTrip(source.copyWith(archived: true));
    expect(repo.viewers(source.id), isEmpty);
    expect(repo.previewShare(source.id, 'other'), isNull);
  });

  test('A private demo story stays visible only to its author', () async {
    final repository = CoastalDemoRepository();
    addTearDown(repository.dispose);
    final preview = repository.previewStory((
      title: 'A quiet morning',
      caption: 'Near the bay.',
      photos: ['bay'],
      placeId: 'bay',
      tripId: 'city-break',
      sharedActivityIds: null,
      audience: Audience.onlyMe,
    ))!;
    final story = repository.publish(preview)!;
    expect(repository.story(story.id)?.itinerary, isNotEmpty);
    expect(repository.messageTraveler('member', '', post: story.id), isFalse);
    repository.signOut();
    await repository.signIn((
      email: 'member@tripmate.test',
      password: 'coastal-demo',
    ));
    expect(repository.story(story.id), isNull);
  });

  testWidgets('The community feed builds posts as they scroll into view', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(1440, 900);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final repo = CoastalDemoRepository();
    addTearDown(repo.dispose);
    for (var index = 0; index < 12; index++) {
      final preview = repo.previewStory((
        title: 'Travel photo $index',
        caption: 'Singapore in the morning.',
        photos: ['bay'],
        placeId: 'bay',
        tripId: null,
        sharedActivityIds: null,
        audience: Audience.community,
      ));
      repo.publish(preview!);
    }
    await tester.pumpWidget(CoastalApp(repository: repo));
    await tester.pumpAndSettle();
    GoRouter.of(tester.element(find.byType(TodayPage))).go('/community');
    await tester.pumpAndSettle();

    expect(find.text('Travel photo 11'), findsOneWidget);
    expect(find.text('Moments'), findsOneWidget);
    expect(find.text('Travel photo 0'), findsNothing);
    final moments = find.byWidgetPredicate(
      (widget) =>
          widget is ListView && widget.scrollDirection == Axis.horizontal,
    );
    final lastMoment = find.descendant(
      of: moments,
      matching: find.byWidgetPredicate(
        (widget) => widget is CoastPhoto && widget.photo == 'gallery',
      ),
    );
    expect(lastMoment, findsNothing);
    await tester.tap(find.byTooltip('View moments'));
    await tester.pumpAndSettle();
    expect(
      find.descendant(
        of: find.byType(Dialog),
        matching: find.text('A morning under the Supertrees'),
      ),
      findsOneWidget,
    );
    await tester.tap(find.byTooltip('Close moments'));
    await tester.pumpAndSettle();

    await tester.drag(moments, const Offset(-650, 0));
    await tester.pumpAndSettle();
    expect(lastMoment.hitTestable(), findsOneWidget);
    await tester.tap(lastMoment);
    await tester.pumpAndSettle();
    expect(find.text('A morning at the National Gallery'), findsOneWidget);
    await tester.tap(find.byTooltip('Close moments'));
    await tester.pumpAndSettle();

    final scrollable = find
        .descendant(
          of: find.byType(CustomScrollView),
          matching: find.byType(Scrollable),
        )
        .first;
    await tester.scrollUntilVisible(
      find.text('Travel photo 0'),
      600,
      scrollable: scrollable,
    );
    await tester.pumpAndSettle();
    expect(find.text('Travel photo 0'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Explore lays out image rows as they approach the viewport', (
    tester,
  ) async {
    await tester.binding.setSurfaceSize(const Size(1440, 900));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final repo = CoastalDemoRepository();
    addTearDown(repo.dispose);
    await tester.pumpWidget(CoastalApp(repository: repo));
    await tester.pumpAndSettle();
    GoRouter.of(tester.element(find.byType(TodayPage))).go('/explore');
    await tester.pumpAndSettle();

    expect(find.text('Explore by interest'), findsOneWidget);
    final lowerPlace = find.text('Sultan Mosque');
    expect(lowerPlace, findsNothing);
    final scrollable = find
        .descendant(
          of: find.byType(CustomScrollView),
          matching: find.byWidgetPredicate(
            (widget) =>
                widget is Scrollable &&
                widget.axisDirection == AxisDirection.down,
          ),
        )
        .first;
    final firstPlace = find.text('Gardens by the Bay');
    await tester.scrollUntilVisible(firstPlace, 280, scrollable: scrollable);
    expect(firstPlace, findsOneWidget);
    await tester.scrollUntilVisible(lowerPlace, 280, scrollable: scrollable);
    await tester.pumpAndSettle();
    expect(lowerPlace, findsOneWidget);
    await tester.tap(lowerPlace);
    await tester.pumpAndSettle();
    expect(find.byType(PlacePage), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  const viewports = [
    Size(1280, 800),
    Size(1440, 900),
    Size(1536, 864),
    Size(1920, 1080),
    Size(1200, 780),
    Size(1040, 780),
    Size(860, 780),
    Size(390, 844),
    Size(360, 520),
  ];

  for (final size in viewports) {
    testWidgets(
      'Coastal routes lay out cleanly at ${size.width} × ${size.height}',
      (tester) async {
        await tester.binding.setSurfaceSize(size);
        addTearDown(() => tester.binding.setSurfaceSize(null));
        final repository = CoastalDemoRepository();
        await tester.pumpWidget(CoastalApp(repository: repository));
        await tester.pumpAndSettle();
        final router = GoRouter.of(tester.element(find.byType(TodayPage)));
        final destinations = <String, Type>{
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

        for (final route in destinations.entries) {
          router.go(route.key);
          await tester.pumpAndSettle();
          expect(find.byType(route.value), findsOneWidget, reason: route.key);
          expect(tester.takeException(), isNull, reason: route.key);
          if (route.value == PlannerPage) {
            final calendar = find.byTooltip('Calendar');
            await tester.ensureVisible(calendar);
            await tester.pumpAndSettle();
            await tester.tap(calendar);
            await tester.pumpAndSettle();
            expect(find.byType(CalendarDatePicker), findsOneWidget);
            expect(tester.takeException(), isNull, reason: 'Planner calendar');
            final hide = find.byTooltip('Hide calendar');
            await tester.ensureVisible(hide);
            await tester.pumpAndSettle();
            await tester.tap(hide);
            await tester.pumpAndSettle();
          }
        }

        for (final query in ['add=gardens', 'edit=gallery-stop']) {
          router.go('/explore');
          await tester.pumpAndSettle();
          router.go('/trip/city-break?$query');
          await tester.pumpAndSettle();
          expect(find.byType(ActivityDrawer), findsOneWidget);
          expect(tester.takeException(), isNull, reason: query);
          await tester.tap(find.byTooltip('Close activity panel'));
          await tester.pumpAndSettle();
        }
        await tester.pumpWidget(const SizedBox.shrink());
        repository.dispose();
      },
    );
  }
}
