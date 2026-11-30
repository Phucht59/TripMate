import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

final sessionLabelProvider = Provider<String>((ref) => 'LOCAL_UI_PREVIEW');
const names = ['Today', 'Explore', 'Trips', 'Community'];
const paths = ['/today', '/explore', '/trips', '/community'];
const icons = [
  Icons.today_outlined,
  Icons.explore_outlined,
  Icons.luggage_outlined,
  Icons.people_outline,
];
const descriptions = [
  'Personal travel overview. No active trip in this foundation shell.',
  'Destination, place and guide discovery will use one catalog.',
  'Private itinerary workspace. The calendar will derive from confirmed trip dates.',
  'Closed travel community. Posts and reusable itinerary attachments come in later slices.',
];

/// Neutral prototype, intentionally not the approved mobile visual system.
class TripMateShellApp extends StatefulWidget {
  const TripMateShellApp({super.key, this.onSignOut});
  final VoidCallback? onSignOut;
  @override
  State<TripMateShellApp> createState() => _TripMateShellAppState();
}

class _TripMateShellAppState extends State<TripMateShellApp> {
  late final GoRouter router = GoRouter(
    initialLocation: paths[0],
    routes: [
      ShellRoute(
        builder: (context, state, child) => _Shell(
          selected: paths.indexOf(state.uri.path),
          onSignOut: widget.onSignOut,
          child: child,
        ),
        routes: [
          for (var i = 0; i < paths.length; i++)
            GoRoute(
              path: paths[i],
              builder: (context, state) => _Page(index: i),
            ),
        ],
      ),
    ],
  );
  @override
  void dispose() {
    router.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => MaterialApp.router(
    title: 'TripMate Foundation',
    theme: ThemeData(colorSchemeSeed: Colors.blueGrey, useMaterial3: true),
    routerConfig: router,
  );
}

class _Page extends StatelessWidget {
  const _Page({required this.index});
  final int index;
  @override
  Widget build(BuildContext context) => Align(
    alignment: Alignment.topLeft,
    child: SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            '${names[index]} workspace',
            key: ValueKey('page-${names[index]}'),
            style: Theme.of(context).textTheme.headlineMedium,
          ),
          const SizedBox(height: 16),
          Text(descriptions[index]),
          const SizedBox(height: 12),
          const Text(
            'Synthetic foundation only. Feature actions are not implemented.',
          ),
        ],
      ),
    ),
  );
}

class _Shell extends ConsumerWidget {
  const _Shell({required this.selected, required this.child, this.onSignOut});
  final int selected;
  final Widget child;
  final VoidCallback? onSignOut;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final index = selected < 0 ? 0 : selected;
    void go(int value) => context.go(paths[value]);
    final wide = MediaQuery.sizeOf(context).width >= 900;
    return Scaffold(
      appBar: AppBar(
        title: const Text('TripMate'),
        actions: [
          ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 150),
            child: Text(
              ref.watch(sessionLabelProvider),
              overflow: TextOverflow.ellipsis,
            ),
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
      body: wide
          ? Row(
              children: [
                NavigationRail(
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
                Expanded(child: child),
              ],
            )
          : child,
      bottomNavigationBar: wide
          ? null
          : NavigationBar(
              selectedIndex: index,
              onDestinationSelected: go,
              destinations: [
                for (var i = 0; i < names.length; i++)
                  NavigationDestination(icon: Icon(icons[i]), label: names[i]),
              ],
            ),
    );
  }
}
