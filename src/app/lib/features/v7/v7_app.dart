import 'dart:async';

import 'package:flutter/foundation.dart' show kProfileMode;
import 'package:flutter/rendering.dart' show debugProfileLayoutsEnabled, debugProfilePaintsEnabled;
import 'package:flutter/services.dart' show TextInput;
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'v7_community_screen.dart';
import 'v7_explore_screen.dart';
import 'v7_profile_saved_inbox_screen.dart';
import 'v7_settings_auth_ops_screen.dart';
import 'v7_shell.dart';
import 'v7_state.dart';
import 'v7_today_screen.dart';
import 'v7_tokens.dart';
import 'v7_trips_screen.dart';

GoRoute _screen(
  String path,
  Widget Function(BuildContext, GoRouterState) build, {
  List<RouteBase> routes = const [],
}) {
  return GoRoute(
    path: path,
    routes: routes,
    pageBuilder: (context, state) => NoTransitionPage<void>(
      key: state.pageKey,
      child: build(context, state),
    ),
  );
}

GoRouter createV7Router({String initialLocation = '/community', bool live = false}) {
  return GoRouter(
    initialLocation: initialLocation,
    overridePlatformDefaultLocation: live && initialLocation != '/community',
    redirect: (_, state) {
      if (!live) return null;
      return switch (state.uri.path) {
        '/auth' || '/ops' || '/gallery' || '/compose' => '/community',
        _ => null,
      };
    },
    routes: [
      // Legacy V6 route compatibility redirects
      GoRoute(path: '/', redirect: (_, _) => '/community'),
      GoRoute(path: '/home', redirect: (_, _) => '/today'),
      GoRoute(path: '/discover', redirect: (_, _) => '/explore'),
      GoRoute(path: '/feed', redirect: (_, _) => '/community'),
      GoRoute(path: '/journeys', redirect: (_, _) => '/trips'),
      GoRoute(path: '/bookmarks', redirect: (_, _) => '/saved'),
      GoRoute(path: '/messages', redirect: (_, _) => '/inbox'),
      GoRoute(path: '/preferences', redirect: (_, _) => '/settings'),
      GoRoute(path: '/login', redirect: (_, _) => '/auth'),
      GoRoute(path: '/me', redirect: (_, _) => '/profile/me'),

      StatefulShellRoute(
        navigatorContainerBuilder: (context, shell, branches) => IndexedStack(
          index: shell.currentIndex,
          children: [
            for (final (index, branch) in branches.indexed)
              Offstage(
                offstage: index != shell.currentIndex,
                child: TickerMode(
                  enabled: index == shell.currentIndex,
                  child: RepaintBoundary(child: branch),
                ),
              ),
          ],
        ),
        builder: (context, state, navigationShell) => V7Shell(
          location: state.uri.toString(),
          child: navigationShell,
        ),
        branches: [
          StatefulShellBranch(routes: [
            _screen('/today', (_, _) => const V7TodayScreen()),
          ]),
          StatefulShellBranch(routes: [
            _screen('/explore', (_, _) => const V7ExploreScreen()),
            _screen('/search', (_, state) => V7SearchScreen(
              initialQuery: state.uri.queryParameters['q'] ?? '',
            )),
            _screen('/place/:placeId', (_, state) => V7PlaceDetailScreen(
              key: ValueKey(state.pathParameters['placeId']),
              placeId: state.pathParameters['placeId']!,
            )),
            _screen('/guide/:guideId', (_, state) => V7LivingGuideScreen(
              key: ValueKey(state.pathParameters['guideId']),
              guideId: state.pathParameters['guideId']!,
            )),
          ]),
          StatefulShellBranch(routes: [
            _screen('/trips', (_, _) => const V7TripsListScreen()),
            _screen('/trips/new', (_, _) => const V7CreateTripWizardScreen()),
            if (!live)
              _screen('/trips/:tripId/invite', (_, state) => V7TripInvitationScreen(
                tripId: state.pathParameters['tripId']!,
              )),
            _screen('/trips/:tripId', (_, state) => V7TripDetailScreen(
              key: ValueKey(state.pathParameters['tripId']),
              tripId: state.pathParameters['tripId']!,
            )),
            _screen('/trips/:tripId/planner', (_, state) => V7DayPlannerScreen(
              key: ValueKey(state.pathParameters['tripId']),
              tripId: state.pathParameters['tripId']!,
              initialDayNumber: int.tryParse(state.uri.queryParameters['day'] ?? ''),
            )),
            _screen('/publication/:pubId', (_, state) => V7PublicationScreen(
              pubId: state.pathParameters['pubId']!,
            )),
          ]),
          StatefulShellBranch(routes: [
            _screen('/community', (_, _) => const V7CommunityScreen(), routes: [
              if (!live)
                GoRoute(
                  path: 'post/:postId',
                  pageBuilder: (context, state) {
                    final mobile = v7UsesPhoneLayout(MediaQuery.sizeOf(context).width);
                    final duration = mobile ? Duration.zero : V7Motion.overlay(context);
                    return CustomTransitionPage<void>(
                      key: state.pageKey,
                      opaque: mobile,
                      barrierDismissible: !mobile,
                      barrierLabel: MaterialLocalizations.of(context).modalBarrierDismissLabel,
                      barrierColor: Colors.black54,
                      transitionDuration: duration,
                      reverseTransitionDuration: duration,
                      transitionsBuilder: (_, animation, _, child) =>
                          FadeTransition(opacity: animation, child: child),
                      child: V7PostDetailScreen(
                        key: ValueKey(state.pathParameters['postId']),
                        postId: state.pathParameters['postId']!,
                        inFeed: true,
                        initialMediaIndex: int.tryParse(state.uri.queryParameters['media'] ?? '') ?? 0,
                      ),
                    );
                  },
                ),
            ]),
            _screen('/post/:postId', (_, state) => V7PostDetailScreen(
              key: ValueKey(state.pathParameters['postId']),
              postId: state.pathParameters['postId']!,
              initialCommentId: state.uri.queryParameters['comment'],
            )),
            GoRoute(
              path: '/compose',
              onExit: (context, _) => confirmV7ComposerExit(context),
              pageBuilder: (_, state) => NoTransitionPage<void>(
                key: state.pageKey, child: const V7ComposeScreen(),
              ),
            ),
          ]),
          StatefulShellBranch(routes: [
            _screen('/saved', (_, _) => const V7SavedScreen()),
          ]),
          StatefulShellBranch(initialLocation: '/profile/me', routes: [
            _screen('/profile/:handle', (_, state) => V7ProfileScreen(
              key: ValueKey(state.pathParameters['handle']),
              handle: state.pathParameters['handle']!,
            )),
            _screen('/inbox', (_, state) => V7InboxScreen(
              conversationId: state.uri.queryParameters['conversation'],
            )),
            _screen('/settings', (_, _) => const V7SettingsScreen()),
            _screen('/auth', (_, _) => const V7AuthScreen()),
            _screen('/ops', (_, _) => const V7OperationsScreen()),
            _screen('/gallery', (_, _) => const V7GalleryScreen()),
          ]),
        ],
      ),
    ],
  );
}

class TripMateV7App extends ConsumerStatefulWidget {
  const TripMateV7App({super.key, this.initialLocation = '/community'});

  final String initialLocation;

  @override
  ConsumerState<TripMateV7App> createState() => _TripMateV7AppState();
}

class _TripMateV7AppState extends ConsumerState<TripMateV7App> {
  late final GoRouter _router;

  @override
  void initState() {
    super.initState();
    if (kProfileMode && const bool.fromEnvironment('TRIPMATE_V71_PROFILE')) {
      debugProfileBuildsEnabled = true;
      debugProfileLayoutsEnabled = true;
      debugProfilePaintsEnabled = true;
    }
    final live = ref.read(v7LiveProvider) != null;
    _router = createV7Router(initialLocation: widget.initialLocation, live: live);
    if (live) {
      _router.routeInformationProvider.addListener(_syncRoute);
      WidgetsBinding.instance.addPostFrameCallback((_) => _syncRoute());
    }
  }

  void _syncRoute() {
    if (!mounted) return;
    final uri = _router.routeInformationProvider.value.uri;
    unawaited(ref.read(v7StateProvider.notifier).openLiveRoute(uri.path));
  }

  @override
  void dispose() {
    _router.routeInformationProvider.removeListener(_syncRoute);
    _router.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    ref.listen(v7StateProvider.select((state) => state.currentUserId), (_, _) {
      FocusManager.instance.primaryFocus?.unfocus();
      TextInput.finishAutofillContext(shouldSave: false);
    });
    final (themeMode, reduceMotion) = ref.watch(v7StateProvider.select(
      (state) => (state.themeMode, state.reducedMotion),
    ));
    return MaterialApp.router(
      title: 'TripMate',
      debugShowCheckedModeBanner: false,
      themeMode: themeMode,
      theme: V7Theme.build(TripMateTokens.light),
      darkTheme: V7Theme.build(TripMateTokens.dark),
      routerConfig: _router,
      builder: (context, child) {
        final media = MediaQuery.of(context);
        final scaleForQa = const bool.fromEnvironment('TRIPMATE_V71_QA') &&
            Uri.base.queryParameters['ui-text-scale'] == '2';
        if (!reduceMotion && !scaleForQa) return child!;
        return MediaQuery(
          data: media.copyWith(
            textScaler: scaleForQa ? const TextScaler.linear(2) : null,
            disableAnimations: reduceMotion ? true : null,
            accessibleNavigation: reduceMotion ? true : null,
          ),
          child: child!,
        );
      },
    );
  }
}
