import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../features/discovery/repository.dart';
import '../features/discovery/screens.dart';
import '../features/offline/status.dart';
import '../features/privacy/screen.dart';
import '../features/sharing/repository.dart';
import '../features/sharing/viewer.dart';
import '../features/today/screen.dart';
import '../features/trips/repository.dart';
import '../features/trips/workspace.dart';
import 'design.dart';
import 'pilot_diagnostics.dart';
import 'runtime.dart';

const names = ['Today', 'Explore', 'Trips', 'Community'];
const paths = ['/today', '/explore', '/trips', '/community'];
const icons = [
  Icons.today_outlined,
  Icons.explore_outlined,
  Icons.luggage_outlined,
  Icons.people_outline,
];

class TripMateShellApp extends StatefulWidget {
  const TripMateShellApp({
    super.key,
    this.onSignOut,
    this.onLock,
    this.onReconnect,
  });
  final VoidCallback? onSignOut;
  final VoidCallback? onLock;
  final VoidCallback? onReconnect;

  @override
  State<TripMateShellApp> createState() => _TripMateShellAppState();
}

class _TripMateShellAppState extends State<TripMateShellApp> {
  final todaySession = TodaySession();
  late final GoRouter router = GoRouter(
    initialLocation: paths[0],
    overridePlatformDefaultLocation: true,
    routes: [
      StatefulShellRoute.indexedStack(
        builder: (context, state, navigation) => _Shell(
          navigation: navigation,
          onSignOut: widget.onSignOut,
          onLock: widget.onLock,
          onReconnect: widget.onReconnect,
        ),
        branches: [
          for (var i = 0; i < paths.length; i++)
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: paths[i],
                  builder: (context, state) =>
                      _Page(index: i, todaySession: todaySession),
                  routes: [
                    if (i == 2)
                      GoRoute(
                        path: 'shared',
                        builder: (_, _) => Consumer(
                          builder: (_, ref, _) {
                            final repo = ref.watch(sharingProvider);
                            return repo == null
                                ? const _SharedUnavailable()
                                : SharedTrips(repo);
                          },
                        ),
                        routes: [
                          GoRoute(
                            path: ':viewId',
                            builder: (_, state) => Consumer(
                              builder: (_, ref, _) {
                                final repo = ref.watch(sharingProvider);
                                final id = state.pathParameters['viewId']!;
                                return repo == null
                                    ? const _SharedUnavailable()
                                    : SharedItinerary(
                                        repo,
                                        id,
                                        key: ValueKey(id),
                                      );
                              },
                            ),
                          ),
                        ],
                      ),
                    if (i == 2)
                      GoRoute(
                        path: ':tripId',
                        builder: (context, state) => Consumer(
                          builder: (_, ref, _) => TripDetail(
                            ref.watch(tripsProvider),
                            state.pathParameters['tripId']!,
                            initialDay:
                                int.tryParse(
                                  state.uri.queryParameters['day'] ?? '',
                                ) ??
                                0,
                            key: ValueKey(state.uri),
                          ),
                        ),
                      ),
                  ],
                ),
              ],
            ),
        ],
      ),
    ],
  );

  @override
  void initState() {
    super.initState();
    if (pilotDiagnosticsEnabled) {
      router.routeInformationProvider.addListener(traceRoute);
      traceRoute();
    }
  }

  void traceRoute() {
    final segments = router.routeInformationProvider.value.uri.pathSegments;
    final state = switch (segments) {
      ['trips'] => 'trips',
      ['trips', 'shared'] => 'sharedList',
      ['trips', 'shared', _] => 'viewerItinerary',
      ['trips', _] => 'ownerItinerary',
      ['today'] => 'today',
      _ => 'other',
    };
    pilotTrace('route', state);
  }

  @override
  void dispose() {
    if (pilotDiagnosticsEnabled) {
      router.routeInformationProvider.removeListener(traceRoute);
    }
    router.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => MaterialApp.router(
    title: 'TripMate',
    theme: Editorial.theme(),
    routerConfig: router,
  );
}

class _SharedUnavailable extends StatelessWidget {
  const _SharedUnavailable();
  @override
  Widget build(BuildContext context) => PageFrame(
    children: [
      StatePanel(
        'Shared access unavailable',
        message: 'Shared itineraries require a current online session.',
        action: TextButton(
          onPressed: () => context.go('/trips'),
          child: const Text('My trips'),
        ),
      ),
    ],
  );
}

class _Page extends ConsumerWidget {
  const _Page({required this.index, required this.todaySession});
  final int index;
  final TodaySession todaySession;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final repo = ref.watch(discoveryProvider);
    final offline = ref.watch(preparedAccessProvider)?.offline == true;
    final localPwa = ref.watch(localPwaProvider);
    if (localPwa && (index == 1 || index == 3)) {
      return PageFrame(
        children: [
          Text(names[index], style: Theme.of(context).textTheme.displaySmall),
          const SizedBox(height: 12),
          const StatePanel(
            'Unavailable in this preview',
            message: 'Open Today or Trips to use the demo itinerary and its place details.',
          ),
        ],
      );
    }
    if (offline && (index == 1 || index == 3)) {
      return PageFrame(
        children: [
          Text(names[index], style: Theme.of(context).textTheme.displaySmall),
          const SizedBox(height: 12),
          const StatePanel(
            'Available online',
            message: 'Your prepared itinerary is in Today and Trips.',
          ),
        ],
      );
    }
    if (index == 1) return ExploreScreen(repo);
    if (index == 3) return CommunityScreen(repo);
    final trips = ref.watch(tripsProvider);
    if (index == 0 && trips != null) {
      return TodayScreen(trips, repo, todaySession);
    }
    if (index == 2 && trips != null) return TripsScreen(trips);
    return PageFrame(
      children: [
        Text(
          names[index],
          key: ValueKey('page-${names[index]}'),
          style: Theme.of(context).textTheme.displaySmall,
        ),
        const SizedBox(height: 16),
        if (index == 0)
          StatePanel(
            'No active trip',
            message: 'Start with a place or guide that interests you.',
            action: FilledButton(
              onPressed: () => context.go('/explore'),
              child: const Text('Browse Explore'),
            ),
          )
        else
          StatePanel(
            'No trips yet',
            message: 'Browse your private Saved library for places and guides.',
            action: repo == null
                ? null
                : OutlinedButton(
                    onPressed: () => openSaved(context, repo),
                    child: const Text('Open Saved'),
                  ),
          ),
      ],
    );
  }
}

class _Shell extends ConsumerWidget {
  const _Shell({
    required this.navigation,
    this.onSignOut,
    this.onLock,
    this.onReconnect,
  });
  final StatefulNavigationShell navigation;
  final VoidCallback? onSignOut;
  final VoidCallback? onLock;
  final VoidCallback? onReconnect;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final index = navigation.currentIndex;
    void go(int value) => navigation.goBranch(value);
    final repo = ref.watch(discoveryProvider);
    final wide = MediaQuery.sizeOf(context).width >= Editorial.wide;
    final runtime = ref.watch(runtimeProvider);
    final localPwa = ref.watch(localPwaProvider);
    final branch = TodayTabVisibility(
      index == 0,
      child: TripsVisibility(index == 2, child: navigation),
    );
    return Scaffold(
      appBar: AppBar(
        toolbarHeight: 56,
        title: const Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.terrain, color: Editorial.clay),
            SizedBox(width: 8),
            Flexible(
              child: Text(
                'TripMate',
                style: TextStyle(fontWeight: FontWeight.w800),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ],
        ),
        actions: [
          if (onSignOut != null)
            IconButton(
              tooltip: 'Privacy & Data',
              onPressed: () => openPrivacy(context, repo?.profileId),
              icon: const Icon(Icons.manage_accounts_outlined),
            ),
          if (onReconnect != null)
            IconButton(
              tooltip: 'Reconnect and verify downloads',
              onPressed: onReconnect,
              icon: const Icon(Icons.sync),
            ),
          if (onLock != null)
            IconButton(
              tooltip: 'Lock downloads',
              onPressed: onLock,
              icon: const Icon(Icons.lock_outline),
            ),
          if (runtime != null && repo != null)
            Center(
              child: Padding(
                padding: const EdgeInsets.only(right: 4),
                child: Tooltip(
                  message: runtime.namespace,
                  child: Text(
                    runtime.fixture ? 'Local demo' : 'Cloud sandbox',
                    style: const TextStyle(color: Editorial.quiet),
                  ),
                ),
              ),
            ),
          if (localPwa)
            Center(
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color: Editorial.tint,
                  borderRadius: BorderRadius.circular(Editorial.radius),
                ),
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: Editorial.small,
                    vertical: 4,
                  ),
                  child: Text(
                    'Local only',
                    style: Theme.of(context).textTheme.labelMedium,
                  ),
                ),
              ),
            ),
          if (repo != null && !localPwa)
            IconButton(
              tooltip: 'Saved',
              onPressed: () => openSaved(context, repo),
              icon: const Icon(Icons.bookmark_outline),
            ),
          if (onSignOut != null)
            IconButton(
              tooltip: 'Sign out',
              onPressed: onSignOut,
              icon: const Icon(Icons.logout),
            ),
          const SizedBox(width: 8),
        ],
      ),
      body: SafeArea(
        top: false,
        bottom: false,
        child: wide
            ? Row(
                children: [
                  NavigationRail(
                    backgroundColor: Editorial.white,
                    minWidth: 118,
                    selectedIndex: index,
                    onDestinationSelected: go,
                    labelType: NavigationRailLabelType.all,
                    destinations: [
                      for (var i = 0; i < names.length; i++)
                        NavigationRailDestination(
                          icon: Icon(icons[i]),
                          label: Text(names[i]),
                        ),
                    ],
                  ),
                  const VerticalDivider(width: 1),
                  Expanded(child: branch),
                ],
              )
            : branch,
      ),
      bottomNavigationBar: wide
          ? null
          : NavigationBar(
              height: 66,
              selectedIndex: index,
              onDestinationSelected: go,
              backgroundColor: Editorial.white,
              destinations: [
                for (var i = 0; i < names.length; i++)
                  NavigationDestination(icon: Icon(icons[i]), label: names[i]),
              ],
            ),
    );
  }
}
