import 'dart:async';
import 'dart:math' as math;
import 'dart:ui' show FontFeature, FontVariation, SemanticsRole;

import 'package:material_ui/material_ui.dart';
import 'package:flutter/foundation.dart' show listEquals, setEquals;
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart' show DateFormat, NumberFormat;

import '../discovery/repository.dart' show matchesSearch, normalizeSearch;
import 'demo_repository.dart';
import 'browser_storage.dart';
import 'fixtures.dart';
import 'models.dart';

part 'design.dart';
part 'copy.dart';
part 'travel_home.dart';
part 'trip_copies.dart';
part 'components.dart';
part 'discovery.dart';
part 'planning.dart';
part 'activity_editor.dart';
part 'community.dart';
part 'discussion.dart';
part 'inbox.dart';
part 'workspace.dart';

CoastalDemoRepository demo(BuildContext context) =>
    context.dependOnInheritedWidgetOfExactType<_DemoScope>()!.notifier!;

class _DemoScope extends InheritedNotifier<CoastalDemoRepository> {
  const _DemoScope({
    required CoastalDemoRepository repository,
    required super.child,
  }) : super(notifier: repository);
}

class CoastalApp extends StatefulWidget {
  const CoastalApp({required this.repository, super.key});
  final CoastalDemoRepository repository;

  @override
  State<CoastalApp> createState() => _CoastalAppState();
}

class _CoastalAppState extends State<CoastalApp> {
  final planners = <String, List<_PlannerPageState>>{};
  final tripSettings = <String, List<_TripSettingsPageState>>{};
  final tripCreators = <_CreateTripPageState>[];
  final postEditors = <_ComposePageState>[];
  final profileEditors = <_EditProfilePageState>[];
  late CoastalPreferences preferences = widget.repository.preferences;

  late final router = GoRouter(
    redirect: (_, state) =>
        !widget.repository.isSample && state.uri.path == '/signin'
        ? '/profile'
        : !widget.repository.signedIn && state.uri.path != '/signin'
        ? '/signin'
        : null,
    errorBuilder: (context, state) => Scaffold(
      body: Center(
        child: CoastalState(
          Icons.explore_outlined,
          'This page isn’t available',
          action: FilledButton(
            onPressed: () => context.go('/'),
            child: const CoastalText('Go to Today'),
          ),
        ),
      ),
    ),
    routes: [
      route('/signin', (_, _) => const SignInPage()),
      StatefulShellRoute(
        builder: (_, state, child) =>
            CoastalShell(path: state.uri.path, child: child),
        navigatorContainerBuilder: (_, shell, children) => _CoastalSections(
          activeIndex: shell.currentIndex,
          transientIndex: children.length - 1,
          children: children,
        ),
        branches: [
          StatefulShellBranch(
            routes: [
              route('/', (_, _) => const TodayPage(), sectionRoot: true),
            ],
          ),
          StatefulShellBranch(
            routes: [
              route(
                '/explore',
                (_, _) => const ExplorePage(),
                sectionRoot: true,
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              route('/trips', (_, _) => const TripsPage(), sectionRoot: true),
            ],
          ),
          StatefulShellBranch(
            routes: [
              route(
                '/community',
                (_, _) => widget.repository.isSample
                    ? const CommunityPage()
                    : const ProfilePage(),
                sectionRoot: true,
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              route('/saved', (_, _) => const SavedPage(), sectionRoot: true),
            ],
          ),
          // Detail pages and editors keep their normal route lifetime.
          StatefulShellBranch(
            routes: [
              route(
                '/search',
                (_, s) => SearchPage(
                  query: s.uri.queryParameters['q'] ?? '',
                  category: s.uri.queryParameters['category'] ?? 'All',
                  demoUnavailable:
                      widget.repository.isSample &&
                      s.uri.queryParameters['demo'] == 'unavailable',
                ),
              ),
              route('/destination', (_, _) => const DestinationPage()),
              route('/place/:id', (_, s) => PlacePage(s.pathParameters['id']!)),
              route('/guide/:id', (_, s) => GuidePage(s.pathParameters['id']!)),
              route(
                '/create-trip',
                (_, s) => CreateTripPage(
                  guide: s.uri.queryParameters['guide'],
                  fromSaved: s.uri.queryParameters['saved'] == '1',
                  initialPlace: s.uri.queryParameters['place'],
                ),
              ),
              route(
                '/trip/:id',
                (_, s) => PlannerPage(
                  s.pathParameters['id']!,
                  initialPlace: s.uri.queryParameters['add'],
                  initialActivity: s.uri.queryParameters['edit'],
                  openUnscheduled:
                      s.uri.queryParameters['day'] == 'unscheduled',
                  viewPreparedCopy: s.uri.queryParameters['copy'] == 'offline',
                ),
              ),
              route('/trip/:id/settings', (_, s) {
                final id = s.pathParameters['id']!;
                return TripSettingsPage(id, key: ValueKey(id));
              }),
              route(
                '/trip/:id/sharing',
                (_, s) => SharingPage(s.pathParameters['id']!),
              ),
              route('/post/new', (_, _) => const ComposePage()),
              route('/inbox', (_, _) => const InboxPage()),
              route(
                '/inbox/:id',
                (_, s) => InboxPage(
                  personId: s.pathParameters['id'],
                  post: s.uri.queryParameters['post'],
                ),
                animatesContent: true,
              ),
              route('/post/:id', (_, s) => PostPage(s.pathParameters['id']!)),
              route(
                '/post/:id/find',
                (_, s) => RecognitionPage(
                  s.pathParameters['id']!,
                  photoIndex:
                      int.tryParse(s.uri.queryParameters['photo'] ?? '') ?? 0,
                ),
              ),
              route(
                '/people/:id',
                (_, s) => ProfilePage(id: s.pathParameters['id']),
              ),
              route('/profile', (_, _) => const ProfilePage()),
              route('/profile/edit', (_, _) => const EditProfilePage()),
              route('/preferences', (_, _) => const PreferencesPage()),
              route('/downloads', (_, _) => const DownloadsPage()),
            ],
          ),
        ],
      ),
    ],
  );

  GoRoute route(
    String path,
    GoRouterWidgetBuilder builder, {
    bool sectionRoot = false,
    bool animatesContent = false,
  }) => GoRoute(
    path: path,
    onExit: switch (path) {
      '/create-trip' => (_, _) {
        if (!widget.repository.signedIn) return true;
        return tripCreators.lastOrNull?.discardBeforeLeaving() ?? true;
      },
      '/trip/:id' => (_, state) {
        if (!widget.repository.signedIn) return true;
        return planners[state.pathParameters['id']]?.lastOrNull
                ?.discardBeforeLeaving() ??
            true;
      },
      '/trip/:id/settings' => (_, state) {
        if (!widget.repository.signedIn) return true;
        return tripSettings[state.pathParameters['id']]?.lastOrNull
                ?.discardBeforeLeaving() ??
            true;
      },
      '/post/new' => (_, _) {
        if (!widget.repository.signedIn) return true;
        return postEditors.lastOrNull?.discardBeforeLeaving() ?? true;
      },
      '/profile/edit' => (_, _) {
        if (!widget.repository.signedIn) return true;
        return profileEditors.lastOrNull?.discardBeforeLeaving() ?? true;
      },
      _ => null,
    },
    pageBuilder: (context, state) {
      final child = builder(context, state);
      if (sectionRoot || animatesContent) {
        return NoTransitionPage<void>(
          key: state.pageKey,
          name: state.uri.path,
          child: child,
        );
      }
      final duration =
          widget.repository.preferences.reduceMotion ||
              MediaQuery.maybeOf(context)?.disableAnimations == true
          ? Duration.zero
          : CoastalMotion.page;
      return CustomTransitionPage<void>(
        key: state.pageKey,
        name: state.uri.path,
        transitionDuration: duration,
        reverseTransitionDuration: duration == Duration.zero
            ? Duration.zero
            : CoastalMotion.exit,
        child: child,
        transitionsBuilder: (context, animation, _, child) =>
            MediaQuery.disableAnimationsOf(context)
            ? child
            : _CoastalPageTransition(animation: animation, child: child),
      );
    },
  );

  @override
  void initState() {
    super.initState();
    GoRouter.optionURLReflectsImperativeAPIs = true;
    widget.repository.addListener(updatePreferences);
  }

  void updatePreferences() {
    if (!widget.repository.signedIn) return;
    final latest = widget.repository.preferences;
    if (latest != preferences) setState(() => preferences = latest);
  }

  @override
  void dispose() {
    widget.repository.removeListener(updatePreferences);
    router.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => _DemoScope(
    repository: widget.repository,
    child: MaterialApp.router(
      title: 'TripMate · Travel your way',
      debugShowCheckedModeBanner: false,
      supportedLocales: const [Locale('en'), Locale('vi')],
      locale: Locale(preferences.language == 'Tiếng Việt' ? 'vi' : 'en'),
      localizationsDelegates: const [
        _CoastalVietnameseMaterialDelegate(),
        ...GlobalMaterialLocalizations.delegates,
      ],
      theme: Coastal.theme(
        Brightness.light,
        reduceMotion:
            preferences.reduceMotion || MediaQuery.disableAnimationsOf(context),
      ),
      darkTheme: Coastal.theme(
        Brightness.dark,
        reduceMotion:
            preferences.reduceMotion || MediaQuery.disableAnimationsOf(context),
      ),
      themeMode: switch (preferences.appearance) {
        'Dark' => ThemeMode.dark,
        'System' => ThemeMode.system,
        _ => ThemeMode.light,
      },
      themeAnimationDuration: Duration.zero,
      routerConfig: router,
      builder: (context, child) {
        final media = MediaQuery.of(context);
        return MediaQuery(
          data: media.copyWith(
            alwaysUse24HourFormat: preferences.clock24,
            disableAnimations:
                media.disableAnimations || preferences.reduceMotion,
          ),
          child: child!,
        );
      },
    ),
  );
}

class _CoastalPageTransition extends StatelessWidget {
  const _CoastalPageTransition({required this.animation, required this.child});

  final Animation<double> animation;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final progress = animation.drive(CurveTween(curve: CoastalMotion.curve));
    final canvas = Theme.of(context).scaffoldBackgroundColor;
    return Material(
      color: canvas,
      animationDuration: Duration.zero,
      child: ClipRect(
        child: AnimatedBuilder(
          animation: progress,
          builder: (_, child) => Stack(
            fit: StackFit.expand,
            children: [
              Transform.translate(
                offset: Offset(
                  0,
                  (1 - progress.value) * CoastalMotion.pageTravel,
                ),
                child: child,
              ),
              // Tint the opaque canvas without a full-page opacity layer.
              if (progress.value < 1)
                IgnorePointer(
                  child: ColoredBox(
                    color: canvas.withValues(
                      alpha: (1 - progress.value) * CoastalMotion.pageTint,
                    ),
                  ),
                ),
            ],
          ),
          child: child,
        ),
      ),
    );
  }
}

class _CoastalSections extends StatefulWidget {
  const _CoastalSections({
    required this.activeIndex,
    required this.transientIndex,
    required this.children,
  });

  final int activeIndex;
  final int transientIndex;
  final List<Widget> children;

  @override
  State<_CoastalSections> createState() => _CoastalSectionsState();
}

class _CoastalSectionsState extends State<_CoastalSections>
    with SingleTickerProviderStateMixin {
  late final _transition = AnimationController(
    vsync: this,
    duration: CoastalMotion.section,
    value: 1,
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.disableAnimationsOf(context)) _transition.value = 1;
  }

  @override
  void didUpdateWidget(covariant _CoastalSections oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.activeIndex == widget.activeIndex) return;
    // The detail route supplies its own motion when entering the last branch.
    if (widget.activeIndex == widget.transientIndex ||
        MediaQuery.disableAnimationsOf(context)) {
      _transition.value = 1;
    } else {
      _transition.forward(from: 0);
    }
  }

  @override
  void dispose() {
    _transition.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => _CoastalPageTransition(
    animation: _transition,
    child: Stack(
      fit: StackFit.expand,
      children: [
        for (final (index, child) in widget.children.indexed)
          Offstage(
            key: ValueKey(index),
            offstage: index != widget.activeIndex,
            child: ExcludeFocus(
              excluding: index != widget.activeIndex,
              child: TickerMode(
                enabled: index == widget.activeIndex,
                child: RepaintBoundary(
                  child:
                      index == widget.transientIndex &&
                          index != widget.activeIndex
                      ? const SizedBox.shrink()
                      : child,
                ),
              ),
            ),
          ),
      ],
    ),
  );
}

const navigation = [
  (path: '/', label: 'Today', icon: Icons.home_outlined),
  (path: '/explore', label: 'Explore', icon: Icons.explore_outlined),
  (path: '/trips', label: 'Trips', icon: Icons.luggage_outlined),
  (path: '/community', label: 'Community', icon: Icons.people_outline),
  (path: '/saved', label: 'Saved', icon: Icons.bookmark_border),
  (path: '/downloads', label: 'Downloads', icon: Icons.download_outlined),
  (path: '/preferences', label: 'Settings', icon: Icons.settings_outlined),
];

class CoastalShell extends StatefulWidget {
  const CoastalShell({required this.path, required this.child, super.key});
  final String path;
  final Widget child;

  @override
  State<CoastalShell> createState() => _CoastalShellState();
}

class _CoastalShellState extends State<CoastalShell> {
  bool collapsed = false;
  late int _primarySection = selected < 4 ? selected : 0;
  final searchFocus = FocusNode(debugLabel: 'Global search');

  @override
  void didUpdateWidget(covariant CoastalShell oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (selected < 4) _primarySection = selected;
  }

  @override
  void dispose() {
    searchFocus.dispose();
    super.dispose();
  }

  int get selected => switch (widget.path.split('/')[1]) {
    'explore' || 'search' || 'destination' || 'place' || 'guide' => 1,
    'trips' || 'trip' || 'create-trip' || 'downloads' => 2,
    'community' || 'post' || 'people' || 'inbox' || 'profile' => 3,
    'saved' => 4,
    'preferences' => 6,
    _ => 0,
  };

  Widget sectionNavigation(
    BuildContext context, {
    required bool compact,
    required String Function(String) label,
    required IconData Function(String, IconData) navIcon,
  }) {
    final items = navigation.take(4).toList();
    final titles = items.map((item) => label(item.label)).toList();
    final textStyle = Theme.of(context).textTheme.labelLarge;
    final widths = <double>[];
    final starts = <double>[];
    var total = 0.0;
    for (final titleText in titles) {
      var width = 44.0;
      if (!compact) {
        final title = TextPainter(
          text: TextSpan(text: titleText, style: textStyle),
          textDirection: Directionality.of(context),
          textScaler: MediaQuery.textScalerOf(context),
        )..layout();
        width = (title.width + 53).ceilToDouble();
        title.dispose();
      }
      starts.add(total);
      widths.add(width);
      total += width + 2;
    }
    final current = _primarySection;
    final duration = durationOf(context, CoastalMotion.navigation);
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: SizedBox(
        width: total - 2,
        height: 44,
        child: Stack(
          children: [
            AnimatedPositionedDirectional(
              key: const ValueKey('navigation-indicator'),
              duration: duration,
              curve: CoastalMotion.curve,
              start: starts[current],
              width: widths[current],
              top: 4,
              bottom: 4,
              child: IgnorePointer(
                child: AnimatedOpacity(
                  duration: duration,
                  opacity: selected < items.length ? 1 : 0,
                  child: DecoratedBox(
                    decoration: ShapeDecoration(
                      color: selection(context),
                      shape: const StadiumBorder(),
                    ),
                  ),
                ),
              ),
            ),
            Row(
              children: [
                for (final (index, item) in items.indexed) ...[
                  if (index > 0) const SizedBox(width: 2),
                  SizedBox(
                    width: widths[index],
                    child: Semantics(
                      selected: selected == index,
                      child: compact
                          ? IconButton(
                              tooltip: titles[index],
                              color: selected == index
                                  ? scheme(context).primary
                                  : scheme(context).onSurfaceVariant,
                              onPressed: () => context.go(item.path),
                              icon: Icon(
                                navIcon(item.label, item.icon),
                                size: 19,
                              ),
                            )
                          : TextButton(
                              onPressed: () => context.go(item.path),
                              style: TextButton.styleFrom(
                                minimumSize: const Size(44, 44),
                                padding: EdgeInsets.zero,
                                shape: const StadiumBorder(),
                                foregroundColor: selected == index
                                    ? scheme(context).primary
                                    : scheme(context).onSurfaceVariant,
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    navIcon(item.label, item.icon),
                                    size: 19,
                                  ),
                                  const SizedBox(width: 7),
                                  Text(titles[index], style: textStyle),
                                ],
                              ),
                            ),
                    ),
                  ),
                ],
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget account(Traveler person, {bool full = false}) =>
      PopupMenuButton<String>(
        tooltip: coastalLabel(context, 'Account menu'),
        popUpAnimationStyle: CoastalMotion.popoverStyle(context),
        onSelected: (value) =>
            value == '/signin' ? switchAccount(context) : context.push(value),
        itemBuilder: (_) => [
          const PopupMenuItem(
            value: '/profile',
            child: CoastalText('Travel journal'),
          ),
          const PopupMenuItem(
            value: '/preferences',
            child: CoastalText('Account & preferences'),
          ),
          PopupMenuItem(
            value: '/downloads',
            child: CoastalText(
              demo(context).isSample ? 'Offline & downloads' : 'Trip copies',
            ),
          ),
          if (demo(context).isSample)
            const PopupMenuItem(
              value: '/signin',
              child: CoastalText('Switch account'),
            ),
        ],
        child: Padding(
          padding: const EdgeInsets.all(8),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              CoastAvatar(person, size: full ? 36 : 29),
              if (full) ...[
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    person.name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontWeight: FontWeight.w600),
                  ),
                ),
              ],
              const Icon(Icons.expand_more, size: 16),
            ],
          ),
        ),
      );

  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    String label(String value) => coastalLabel(context, switch (value) {
      'Community' when !repo.isSample => 'Journal',
      'Downloads' when !repo.isSample => 'Trip copies',
      _ => value,
    });
    IconData navIcon(String value, IconData original) => switch (value) {
      'Community' when !repo.isSample => Icons.auto_stories_outlined,
      'Downloads' when !repo.isSample => Icons.copy_outlined,
      _ => original,
    };
    final person = repo.me;
    if (person == null) return const SizedBox.shrink();
    return LayoutBuilder(
      builder: (context, box) {
        final desktop = box.maxWidth >= 860;
        final canExpand =
            box.maxWidth >= 1280 &&
            MediaQuery.textScalerOf(context).scale(14) <= 18;
        final rail = collapsed || !canExpand;
        return CallbackShortcuts(
          bindings: {
            const SingleActivator(LogicalKeyboardKey.keyK, control: true):
                searchFocus.requestFocus,
            const SingleActivator(LogicalKeyboardKey.keyK, meta: true):
                searchFocus.requestFocus,
          },
          child: Focus(
            autofocus: true,
            child: Scaffold(
              bottomNavigationBar: desktop
                  ? null
                  : NavigationBar(
                      height: 62,
                      animationDuration: durationOf(
                        context,
                        CoastalMotion.toggle,
                      ),
                      selectedIndex: math.min(selected, 4),
                      onDestinationSelected: (i) =>
                          context.go(navigation[i].path),
                      destinations: [
                        for (final item in navigation.take(5))
                          NavigationDestination(
                            icon: Icon(navIcon(item.label, item.icon)),
                            label: label(item.label),
                          ),
                      ],
                    ),
              body: SafeArea(
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        children: [
                          Container(
                            height: desktop ? 68 : 60,
                            decoration: BoxDecoration(
                              color: surface(context),
                              border: Border(
                                bottom: BorderSide(color: line(context)),
                              ),
                            ),
                            padding: EdgeInsets.symmetric(
                              horizontal: desktop ? 30 : 12,
                            ),
                            child: Row(
                              children: [
                                Brand(compact: !desktop || rail),
                                const SizedBox(width: 10),
                                if (desktop) ...[
                                  if (canExpand)
                                    IconButton(
                                      tooltip: coastalLabel(
                                        context,
                                        rail
                                            ? 'Expand navigation'
                                            : 'Compact navigation',
                                      ),
                                      onPressed: () => setState(
                                        () => collapsed = !collapsed,
                                      ),
                                      icon: Icon(
                                        rail
                                            ? Icons.unfold_more
                                            : Icons.unfold_less,
                                        size: 18,
                                      ),
                                    ),
                                  ConstrainedBox(
                                    constraints: BoxConstraints(
                                      maxWidth: rail ? 220 : 535,
                                    ),
                                    child: sectionNavigation(
                                      context,
                                      compact: rail,
                                      label: label,
                                      navIcon: navIcon,
                                    ),
                                  ),
                                  IconButton(
                                    tooltip: coastalLabel(context, 'Saved'),
                                    isSelected: selected == 4,
                                    selectedIcon: const Icon(Icons.bookmark),
                                    onPressed: () => context.go('/saved'),
                                    icon: const Icon(Icons.bookmark_border),
                                  ),
                                  const SizedBox(width: 12),
                                ],
                                Expanded(
                                  child: Align(
                                    alignment: Alignment.centerLeft,
                                    child: ConstrainedBox(
                                      constraints: const BoxConstraints(
                                        maxWidth: 420,
                                      ),
                                      child: CoastalSearch(
                                        focusNode: searchFocus,
                                        compact: true,
                                      ),
                                    ),
                                  ),
                                ),
                                if (desktop)
                                  Padding(
                                    padding: const EdgeInsets.only(
                                      left: 14,
                                      right: 4,
                                    ),
                                    child: CoastalText(
                                      repo.offline
                                          ? 'Demo offline'
                                          : repo.isSample
                                          ? 'Sample workspace'
                                          : 'On this browser',
                                      style: Theme.of(context)
                                          .textTheme
                                          .labelSmall,
                                    ),
                                  ),
                                if (repo.isSample)
                                  IconButton(
                                    tooltip: coastalLabel(context, 'Inbox'),
                                    onPressed: () => context.push('/inbox'),
                                    icon: const Icon(
                                      Icons.chat_bubble_outline,
                                      size: 20,
                                    ),
                                  ),
                                account(person),
                              ],
                            ),
                          ),
                          if (repo.offline)
                            Container(
                              width: double.infinity,
                              color: selection(context),
                              padding: const EdgeInsets.symmetric(
                                horizontal: 16,
                                vertical: 8,
                              ),
                              child: CoastalText(
                                'Offline simulation · working with demo data',
                                style: TextStyle(
                                  color:
                                      Theme.of(context).brightness ==
                                          Brightness.dark
                                      ? Coastal.darkWarning
                                      : Coastal.warning,
                                ),
                              ),
                            ),
                          if (!repo.storageAvailable)
                            ColoredBox(
                              color: selection(context),
                              child: const Padding(
                                padding: EdgeInsets.all(10),
                                child: CoastalText(
                                  'This browser couldn’t save your travel workspace. Changes are temporary.',
                                ),
                              ),
                            ),
                          Expanded(child: widget.child),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}

Future<void> switchAccount(BuildContext context) async {
  final repo = demo(context);
  if (await confirm(
        context,
        'Sign out of this demo account?',
        'You can choose another fictional traveler. Unapplied edits will be discarded.',
        'Sign out',
      ) &&
      context.mounted) {
    final messenger = ScaffoldMessenger.of(context);
    messenger.clearSnackBars();
    messenger.removeCurrentSnackBar();
    repo.signOut();
    context.go('/signin');
  }
}

void openContent(BuildContext context, ContentKey key) =>
    context.push('/${key.kind.name}/${key.id}');

void backOr(BuildContext context, String path) {
  if (context.canPop()) {
    context.pop();
  } else {
    context.go(path);
  }
}

String searchPath(String query, {String category = 'All'}) => Uri(
  path: '/search',
  queryParameters: {
    'q': query.trim(),
    if (category != 'All') 'category': category,
  },
).toString();
