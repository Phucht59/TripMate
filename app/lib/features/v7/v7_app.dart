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

GoRouter createV7Router({String initialLocation = '/today'}) {
  return GoRouter(
    initialLocation: initialLocation,
    routes: [
      // Legacy V6 route compatibility redirects
      GoRoute(path: '/', redirect: (_, _) => '/today'),
      GoRoute(path: '/home', redirect: (_, _) => '/today'),
      GoRoute(path: '/discover', redirect: (_, _) => '/explore'),
      GoRoute(path: '/feed', redirect: (_, _) => '/community'),
      GoRoute(path: '/journeys', redirect: (_, _) => '/trips'),
      GoRoute(path: '/bookmarks', redirect: (_, _) => '/saved'),
      GoRoute(path: '/messages', redirect: (_, _) => '/inbox'),
      GoRoute(path: '/preferences', redirect: (_, _) => '/settings'),
      GoRoute(path: '/login', redirect: (_, _) => '/auth'),
      GoRoute(path: '/me', redirect: (_, _) => '/profile/me'),

      ShellRoute(
        builder: (context, state, child) => V7Shell(
          location: state.uri.toString(),
          child: child,
        ),
        routes: [
          GoRoute(
            path: '/today',
            builder: (context, state) => const V7TodayScreen(),
          ),
          GoRoute(
            path: '/explore',
            builder: (context, state) => const V7ExploreScreen(),
          ),
          GoRoute(
            path: '/search',
            builder: (context, state) => V7SearchScreen(
              initialQuery: state.uri.queryParameters['q'] ?? '',
            ),
          ),
          GoRoute(
            path: '/place/:placeId',
            builder: (context, state) => V7PlaceDetailScreen(
              placeId: state.pathParameters['placeId'] ?? '',
            ),
          ),
          GoRoute(
            path: '/guide/:guideId',
            builder: (context, state) => V7LivingGuideScreen(
              guideId: state.pathParameters['guideId'] ?? '',
            ),
          ),
          GoRoute(
            path: '/trips',
            builder: (context, state) => const V7TripsListScreen(),
          ),
          GoRoute(
            path: '/trips/new',
            builder: (context, state) => const V7CreateTripWizardScreen(),
          ),
          GoRoute(
            path: '/trips/:tripId',
            builder: (context, state) => V7TripDetailScreen(
              tripId: state.pathParameters['tripId'] ?? '',
            ),
          ),
          GoRoute(
            path: '/trips/:tripId/planner',
            builder: (context, state) => V7DayPlannerScreen(
              tripId: state.pathParameters['tripId'] ?? '',
            ),
          ),
          GoRoute(
            path: '/publication/:pubId',
            builder: (context, state) => V7PublicationScreen(
              pubId: state.pathParameters['pubId'] ?? '',
            ),
          ),
          GoRoute(
            path: '/community',
            builder: (context, state) => const V7CommunityScreen(),
          ),
          GoRoute(
            path: '/post/:postId',
            builder: (context, state) => V7PostDetailScreen(
              postId: state.pathParameters['postId'] ?? '',
            ),
          ),
          GoRoute(
            path: '/compose',
            builder: (context, state) => const V7ComposeScreen(),
          ),
          GoRoute(
            path: '/saved',
            builder: (context, state) => const V7SavedScreen(),
          ),
          GoRoute(
            path: '/profile/:handle',
            builder: (context, state) => V7ProfileScreen(
              handle: state.pathParameters['handle'] ?? 'me',
            ),
          ),
          GoRoute(
            path: '/inbox',
            builder: (context, state) => const V7InboxScreen(),
          ),
          GoRoute(
            path: '/settings',
            builder: (context, state) => const V7SettingsScreen(),
          ),
          GoRoute(
            path: '/auth',
            builder: (context, state) => const V7AuthScreen(),
          ),
          GoRoute(
            path: '/ops',
            builder: (context, state) => const V7OperationsScreen(),
          ),
          GoRoute(
            path: '/gallery',
            builder: (context, state) => const V7GalleryScreen(),
          ),
        ],
      ),
    ],
  );
}

class TripMateV7App extends ConsumerStatefulWidget {
  const TripMateV7App({super.key, this.initialLocation = '/today'});

  final String initialLocation;

  @override
  ConsumerState<TripMateV7App> createState() => _TripMateV7AppState();
}

class _TripMateV7AppState extends ConsumerState<TripMateV7App> {
  late final GoRouter _router;

  @override
  void initState() {
    super.initState();
    _router = createV7Router(initialLocation: widget.initialLocation);
  }

  @override
  void dispose() {
    _router.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(v7StateProvider);
    return MaterialApp.router(
      title: 'TripMate',
      debugShowCheckedModeBanner: false,
      themeMode: state.themeMode,
      theme: V7Theme.build(V7Colors.light),
      darkTheme: V7Theme.build(V7Colors.dark),
      routerConfig: _router,
    );
  }
}
