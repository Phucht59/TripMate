import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../features/discovery/afterglow_create.dart';
import '../features/discovery/afterglow_search.dart';
import '../features/discovery/repository.dart';
import '../features/discovery/screens.dart';
import '../features/offline/downloads_screen.dart';
import '../features/offline/platform.dart';
import '../features/offline/status.dart';
import '../features/privacy/screen.dart';
import '../features/sharing/repository.dart';
import '../features/sharing/viewer.dart';
import '../features/social/inbox.dart';
import '../features/today/screen.dart';
import '../features/trips/repository.dart';
import '../features/trips/workspace.dart';
import 'account.dart';
import 'afterglow.dart';
import 'afterglow_language.dart';
import 'afterglow_navigation.dart';
import 'design.dart';
import 'pilot_diagnostics.dart';
import 'runtime.dart';
import 'session_controls.dart';

const names = [
  'Today',
  'Explore',
  'Trips',
  'Community',
  if (afterglowEnabled) 'Saved',
];
const paths = [
  '/today',
  '/explore',
  '/trips',
  '/community',
  if (afterglowEnabled) '/saved',
  if (afterglowEnabled) '/inbox',
  if (afterglowEnabled) '/account',
];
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
    this.onEnterPrepared,
    this.travelContext,
    this.initialLocation,
  });
  final VoidCallback? onSignOut;
  final VoidCallback? onLock;
  final VoidCallback? onReconnect;
  final Future<void> Function(PreparedPrompt)? onEnterPrepared;
  final TodaySession? travelContext;
  final String? initialLocation;

  @override
  State<TripMateShellApp> createState() => _TripMateShellAppState();
}

class _TripMateShellAppState extends State<TripMateShellApp> {
  late final todaySession = widget.travelContext ?? TodaySession();
  late final GoRouter router = GoRouter(
    initialLocation: widget.initialLocation ?? paths[0],
    overridePlatformDefaultLocation: widget.travelContext == null,
    errorBuilder: (context, state) => Scaffold(
      appBar: AppBar(title: const Text('TripMate')),
      body: PageFrame(
        children: [
          StatePanel(
            'Page unavailable',
            action: FilledButton(
              onPressed: () => context.go('/today'),
              child: const Text('Back to Today'),
            ),
          ),
        ],
      ),
    ),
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
                  builder: (context, state) => _Page(
                    index: i,
                    todaySession: todaySession,
                    destination: state.uri.queryParameters['destination'],
                    query: state.uri.queryParameters['q'],
                    contentType: state.uri.queryParameters['type'],
                    attachment: state.uri.queryParameters['post'],
                    tripFilter: state.uri.queryParameters['filter'],
                    onSignOut: widget.onSignOut,
                  ),
                  routes: [
                    if (i == 1 && afterglowEnabled)
                      GoRoute(
                        path: 'destination/:destinationId',
                        builder: (_, state) => Consumer(
                          builder: (_, ref, _) {
                            final repo = ref.watch(discoveryProvider);
                            return repo == null
                                ? const PageFrame(
                                    children: [
                                      StatePanel('Discovery unavailable'),
                                    ],
                                  )
                                : DestinationPage(
                                    repo,
                                    state.pathParameters['destinationId']!,
                                  );
                          },
                        ),
                      ),
                    if (i == 1 && afterglowEnabled)
                      GoRoute(
                        path: 'guide/:guideId/:version',
                        builder: (_, state) => Consumer(
                          builder: (_, ref, _) {
                            final repo = ref.watch(discoveryProvider);
                            final version = state.pathParameters['version']!;
                            if (repo == null ||
                                !RegExp(r'^v[1-9][0-9]{0,5}$')
                                    .hasMatch(version)) {
                              return const PageFrame(
                                children: [StatePanel('Guide unavailable')],
                              );
                            }
                            return GuidePage(
                              repo,
                              state.pathParameters['guideId']!,
                              version,
                            );
                          },
                        ),
                      ),
                    if (i == 1 && afterglowEnabled)
                      GoRoute(
                        path: 'place/:placeId',
                        builder: (_, state) => Consumer(
                          builder: (_, ref, _) {
                            final repo = ref.watch(discoveryProvider);
                            return repo == null
                                ? const PageFrame(
                                    children: [
                                      StatePanel('Discovery unavailable'),
                                    ],
                                  )
                                : PlacePage(
                                    repo,
                                    state.pathParameters['placeId']!,
                                  );
                          },
                        ),
                      ),
                    if (i == 3 && afterglowEnabled)
                      GoRoute(
                        path: 'profile/edit',
                        onExit: (context, _) => ProviderScope.containerOf(
                          context,
                          listen: false,
                        ).read(profileEditorGuardProvider).canLeave(),
                        builder: (_, _) => Consumer(
                          builder: (_, ref, _) {
                            final repo = ref.watch(discoveryProvider);
                            return repo is FirestoreDiscovery && repo.fixture
                                ? ProfileEditorPage(repo)
                                : const PageFrame(
                                    children: [
                                      StatePanel('Profile unavailable'),
                                    ],
                                  );
                          },
                        ),
                      ),
                    if (i == 3 && afterglowEnabled)
                      GoRoute(
                        path: 'profile/:profileId',
                        builder: (_, state) => Consumer(
                          builder: (_, ref, _) {
                            final repo = ref.watch(discoveryProvider);
                            return repo == null
                                ? const PageFrame(
                                    children: [
                                      StatePanel('Profile unavailable'),
                                    ],
                                  )
                                : CommunityScreen(
                                    repo,
                                    author: state.pathParameters['profileId']!,
                                    profilePage: true,
                                    profileTab:
                                        state.uri.queryParameters['tab'],
                                  );
                          },
                        ),
                      ),
                    if (i == 3 && afterglowEnabled)
                      GoRoute(
                        path: 'post/:postId',
                        builder: (_, state) => Consumer(
                          builder: (_, ref, _) {
                            final repo = ref.watch(discoveryProvider);
                            return repo == null
                                ? const PageFrame(
                                    children: [StatePanel('Post unavailable')],
                                  )
                                : PostPage(
                                    repo,
                                    state.pathParameters['postId']!,
                                  );
                          },
                        ),
                      ),
                    if (i == 2 && afterglowEnabled)
                      GoRoute(
                        path: 'offline',
                        builder: (_, _) => Consumer(
                          builder: (_, ref, _) {
                            final access = ref.watch(preparedAccessProvider);
                            final trips = ref.watch(tripsProvider);
                            if (access == null || trips == null) {
                              return const PageFrame(
                                children: [
                                  StatePanel(
                                    'Offline downloads unavailable in this session',
                                  ),
                                ],
                              );
                            }
                            return OfflineDownloadsScreen(
                              key: ObjectKey(access),
                              access: access,
                              trips: trips,
                              enterOffline: widget.onEnterPrepared,
                              reconnect: widget.onReconnect,
                            );
                          },
                        ),
                      ),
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
                                final access = ref.watch(
                                  preparedAccessProvider,
                                );
                                return repo == null && access?.offline == true
                                    ? OfflineSharedItinerary(
                                        access!,
                                        id,
                                        key: ValueKey(id),
                                      )
                                    : repo == null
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
                            settingsMode:
                                state.uri.queryParameters['view'] == 'settings',
                            key: ValueKey((
                              state.pathParameters['tripId'],
                              int.tryParse(
                                    state.uri.queryParameters['day'] ?? '',
                                  ) ??
                                  0,
                            )),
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
  Widget build(BuildContext context) {
    if (!afterglowEnabled) {
      return MaterialApp.router(
        title: 'TripMate',
        theme: Editorial.theme(),
        routerConfig: router,
      );
    }
    return ValueListenableBuilder(
      valueListenable: AfterglowAppearance.instance,
      builder: (context, mode, _) => ValueListenableBuilder(
        valueListenable: AfterglowLanguage.instance,
        builder: (context, locale, _) => ValueListenableBuilder<bool>(
          valueListenable: AfterglowAccountPreferences.reduceMotion,
          builder: (context, reduceMotion, _) => ValueListenableBuilder<String>(
            valueListenable: AfterglowAccountPreferences.dateFormat,
            builder: (context, _, _) => SessionControls(
              signOut: widget.onSignOut,
              child: MaterialApp.router(
                title: 'TripMate',
                theme: Afterglow.theme(),
                darkTheme: Afterglow.theme(dark: true),
                themeMode: mode,
                locale: locale,
                supportedLocales: const [Locale('en'), Locale('vi')],
                localizationsDelegates: GlobalMaterialLocalizations.delegates,
                themeAnimationDuration:
                    reduceMotion ||
                        WidgetsBinding
                            .instance
                            .platformDispatcher
                            .accessibilityFeatures
                            .disableAnimations
                    ? Duration.zero
                    : const Duration(milliseconds: 180),
                builder: (context, child) {
                  final media = MediaQuery.of(context);
                  return MediaQuery(
                    data: media.copyWith(
                      disableAnimations:
                          reduceMotion || media.disableAnimations,
                    ),
                    child: child ?? const SizedBox.shrink(),
                  );
                },
                routerConfig: router,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

final _exploreSearchFocus = Provider.autoDispose<FocusNode>((ref) {
  final focus = FocusNode();
  ref.onDispose(focus.dispose);
  return focus;
});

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
  const _Page({
    required this.index,
    required this.todaySession,
    this.destination,
    this.query,
    this.contentType,
    this.attachment,
    this.tripFilter,
    this.onSignOut,
  });
  final int index;
  final TodaySession todaySession;
  final String? destination;
  final String? query;
  final String? contentType;
  final String? attachment;
  final String? tripFilter;
  final VoidCallback? onSignOut;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final repo = ref.watch(discoveryProvider);
    final offline = ref.watch(preparedAccessProvider)?.offline == true;
    final localPwa = ref.watch(localPwaProvider);
    final workspace = ref.watch(localWorkspaceProvider);
    if (localPwa && (index == 3 || index == 1 && !workspace)) {
      return PageFrame(
        children: [
          Text(names[index], style: Theme.of(context).textTheme.displaySmall),
          const SizedBox(height: 12),
          StatePanel(
            'Unavailable in this preview',
            message: workspace
                ? 'Community requires a member session. Explore and plan trips on this device.'
                : 'Open Today or Trips to use the demo itinerary and its place details.',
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
    if (index == 1) {
      return ExploreScreen(
        repo,
        includeCommunity: !localPwa,
        initialDestination: afterglowEnabled && destination == 'singapore'
            ? destination
            : null,
        initialQuery: afterglowEnabled ? query : null,
        initialKind: afterglowEnabled
            ? switch (contentType) {
                'guide' => ContentKind.guide,
                'place' => ContentKind.place,
                _ => null,
              }
            : null,
        searchFocus: workspace || ref.watch(runtimeProvider)?.fixture == true
            ? ref.watch(_exploreSearchFocus)
            : null,
      );
    }
    if (index == 3) return CommunityScreen(repo);
    if (index == 4) {
      return repo != null
          ? SavedScreen(repo)
          : const PageFrame(
              children: [StatePanel('Saved is available online')],
            );
    }
    if (index == 5) {
      return repo is FirestoreDiscovery && repo.fixture
          ? InboxScreen(
              repo,
              attachment:
                  attachment != null &&
                      RegExp(r'^[a-z0-9][a-z0-9-]{0,47}$').hasMatch(attachment!)
                  ? attachment
                  : null,
            )
          : const PageFrame(
              children: [StatePanel('Inbox requires a member session')],
            );
    }
    if (index == 6) {
      return repo != null && onSignOut != null
          ? accountSettingsScreen(repo, onSignOut!)
          : const PageFrame(
              children: [StatePanel('Account settings are unavailable')],
            );
    }
    final trips = ref.watch(tripsProvider);
    if (index == 0 && trips != null) {
      return TodayScreen(trips, repo, todaySession);
    }
    if (index == 2 && trips != null) {
      return TripsScreen(trips, routeFilter: tripFilter);
    }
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
    final fixtureAccount =
        runtime?.fixture == true && repo != null && onSignOut != null;
    final localPwa = ref.watch(localPwaProvider);
    final workspace = ref.watch(localWorkspaceProvider);
    final desktopWorkspace =
        wide && repo != null && (workspace || fixtureAccount);
    final searchFocus = !afterglowEnabled && desktopWorkspace
        ? ref.watch(_exploreSearchFocus)
        : null;
    final branch = TodayTabVisibility(
      index == 0,
      child: CommunityVisibility(
        index == 3,
        child: TripsVisibility(index == 2, child: navigation),
      ),
    );
    final colors = Theme.of(context).colorScheme;
    final compactShell = AfterglowLayout.isCompact(
      MediaQuery.sizeOf(context).width,
    );
    final profileInitials = repo != null && repo.profileId.isNotEmpty
        ? repo.profileId.substring(0, repo.profileId.length >= 2 ? 2 : 1).toUpperCase()
        : null;
    final actions = <Widget>[
      if (afterglowEnabled && fixtureAccount) ...[
        const SizedBox(width: 6),
        IconButton(
          tooltip: afterglowText(context, 'Inbox'),
          isSelected: index == 5,
          onPressed: () => index == 5 ? context.go('/inbox') : go(5),
          style: compactShell
              ? null
              : IconButton.styleFrom(
                  minimumSize: const Size(40, 40),
                  fixedSize: const Size(40, 40),
                  backgroundColor: index == 5
                      ? colors.secondaryContainer
                      : colors.surface,
                  side: BorderSide(color: colors.outlineVariant),
                ),
          icon: const AfterglowGlyph('message', size: 18),
        ),
      ],
      if (fixtureAccount) ...[
        const SizedBox(width: 6),
        IconButton(
          tooltip: afterglowEnabled
              ? afterglowText(context, 'Account')
              : 'Account',
          isSelected: afterglowEnabled && index == 6,
          onPressed: () =>
              afterglowEnabled ? go(6) : openAccount(context, repo, onSignOut!),
          style: afterglowEnabled
              ? IconButton.styleFrom(
                  minimumSize: const Size(38, 38),
                  fixedSize: const Size(38, 38),
                  backgroundColor: colors.secondaryContainer,
                  foregroundColor: colors.primary,
                  padding: EdgeInsets.zero,
                )
              : null,
          icon: afterglowEnabled && profileInitials != null
              ? Text(
                  profileInitials,
                  style: TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w800,
                    color: colors.primary,
                  ),
                )
              : const Icon(Icons.account_circle_outlined),
        ),
      ] else if (onSignOut != null)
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
      if (runtime != null && repo != null && !afterglowEnabled)
        Center(
          child: Padding(
            padding: const EdgeInsets.only(right: 4),
            child: Tooltip(
              message: runtime.namespace,
              child: Text(
                runtime.fixture ? 'Local demo' : 'Cloud sandbox',
                style: TextStyle(
                  color: Theme.of(context).colorScheme.onSurfaceVariant,
                ),
              ),
            ),
          ),
        ),
      if (localPwa && !desktopWorkspace)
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
      if (!afterglowEnabled &&
          !desktopWorkspace &&
          repo != null &&
          (!localPwa || workspace))
        IconButton(
          tooltip: 'Saved',
          onPressed: () => openSaved(context, repo),
          icon: const Icon(Icons.bookmark_outline),
        ),
      if (onSignOut != null && !fixtureAccount)
        IconButton(
          tooltip: 'Sign out',
          onPressed: onSignOut,
          icon: const Icon(Icons.logout),
        ),
      const SizedBox(width: 8),
    ];
    if (afterglowEnabled) {
      final width = MediaQuery.sizeOf(context).width;
      final compact = AfterglowLayout.isCompact(width);
      final location = GoRouterState.of(context).uri.path;
      final hideCompactDock =
          location == '/community/profile/edit' || location == '/inbox';
      return Scaffold(
        // Let anchored menus receive outside taps in otherwise empty page space.
        body: Listener(
          behavior: HitTestBehavior.opaque,
          child: Column(
            children: [
              AfterglowNavigation(
                index: index,
                destinations: names,
                onSelect: go,
                search: repo == null
                    ? null
                    : AfterglowSearch(repo, key: ValueKey(('search', index))),
                create: repo == null || index == 3 || compact
                    ? null
                    : AfterglowCreate(
                        key: ValueKey(('create', index)),
                        discovery: repo,
                      ),
                actions: actions,
              ),
              Expanded(
                child: SavedVisibility(
                  index == 4,
                  child: InboxVisibility(index == 5, child: branch),
                ),
              ),
            ],
          ),
        ),
        bottomNavigationBar: compact && !hideCompactDock
            ? AfterglowCompactDock(currentBranch: index, onSelectBranch: go)
            : null,
      );
    }
    return Scaffold(
      appBar: desktopWorkspace
          ? null
          : AppBar(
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
              actions: actions,
            ),
      body: SafeArea(
        top: desktopWorkspace,
        bottom: false,
        child: desktopWorkspace
            ? Row(
                children: [
                  _WorkspaceSidebar(
                    index,
                    go,
                    () => openSaved(context, repo),
                    account: fixtureAccount ? repo.profileId : null,
                  ),
                  const VerticalDivider(width: 1),
                  Expanded(
                    child: Column(
                      children: [
                        if (index != 1 || fixtureAccount)
                          Material(
                            color: Editorial.white,
                            child: Container(
                              height: 64,
                              padding: const EdgeInsets.symmetric(
                                horizontal: 12,
                              ),
                              child: Row(
                                children: [
                                  Expanded(
                                    child: Center(
                                      child: index == 1
                                          ? null
                                          : ConstrainedBox(
                                              constraints: const BoxConstraints(
                                                maxWidth: 470,
                                              ),
                                              child: SizedBox(
                                                width: double.infinity,
                                                child: OutlinedButton.icon(
                                                  style: OutlinedButton.styleFrom(
                                                    alignment:
                                                        Alignment.centerLeft,
                                                    backgroundColor:
                                                        Editorial.paper,
                                                    foregroundColor:
                                                        Theme.of(context)
                                                            .colorScheme
                                                            .onSurfaceVariant,
                                                    side: const BorderSide(
                                                      color: Editorial.line,
                                                    ),
                                                  ),
                                                  onPressed: () {
                                                    go(1);
                                                    searchFocus?.requestFocus();
                                                  },
                                                  icon: const Icon(
                                                    Icons.search,
                                                    size: 19,
                                                  ),
                                                  label: const Text(
                                                    'Search places and guides',
                                                  ),
                                                ),
                                              ),
                                            ),
                                    ),
                                  ),
                                  if (fixtureAccount) ...actions,
                                ],
                              ),
                            ),
                          ),
                        if (index != 1 || fixtureAccount)
                          const Divider(height: 1),
                        Expanded(child: branch),
                      ],
                    ),
                  ),
                ],
              )
            : wide
            ? Row(
                children: [
                  NavigationRail(
                    backgroundColor: Editorial.white,
                    minWidth: 118,
                    selectedIndex: index < names.length ? index : null,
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

class _WorkspaceSidebar extends StatelessWidget {
  const _WorkspaceSidebar(
    this.index,
    this.select,
    this.openSaved, {
    this.account,
  });
  final int index;
  final ValueChanged<int> select;
  final VoidCallback openSaved;
  final String? account;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return SizedBox(
      width: 188,
      child: Material(
        color: Editorial.white,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(12, 16, 12, 8),
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(8, 0, 8, 24),
                    child: Row(
                      children: [
                        Container(
                          width: 32,
                          height: 32,
                          decoration: BoxDecoration(
                            color: Editorial.clay,
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: const Icon(
                            Icons.terrain,
                            color: Colors.white,
                            size: 22,
                          ),
                        ),
                        const SizedBox(width: 9),
                        Text(
                          'TripMate',
                          style: theme.textTheme.titleLarge?.copyWith(
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ],
                    ),
                  ),
                  for (var i = 0; i < names.length; i++)
                    ListTile(
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                      ),
                      leading: Icon(icons[i], size: 20),
                      title: Text(names[i]),
                      selected: index == i,
                      selectedTileColor: Editorial.tint,
                      selectedColor: Editorial.clay,
                      onTap: () => select(i),
                    ),
                  const Divider(height: 28),
                  ListTile(
                    leading: const Icon(Icons.bookmark_outline, size: 20),
                    title: const Text('Saved'),
                    onTap: openSaved,
                  ),
                ],
              ),
            ),
            ListTile(
              leading: Icon(
                account == null
                    ? Icons.lock_outline
                    : Icons.account_circle_outlined,
                color: Theme.of(context).colorScheme.onSurfaceVariant,
                size: 19,
              ),
              title: Text(
                account == null ? 'Local only' : '@$account',
                style: TextStyle(
                  color: Theme.of(context).colorScheme.onSurfaceVariant,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
