part of 'app.dart';

class TodayPage extends StatelessWidget {
  const TodayPage({super.key});
  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    if (!repo.isSample) return const TravelHome();
    final today = CoastalFixtures.today;
    final current = (repo.offline ? repo.preparedTrips : repo.ownTrips)
        .where(
          (trip) =>
              !trip.archived &&
              !today.isBefore(trip.start) &&
              !today.isAfter(trip.end),
        )
        .lastOrNull;
    if (repo.offline && current == null) {
      return offlineItineraryUnavailable(
        context,
        'No prepared itinerary for today',
      );
    }
    final day = current == null ? 0 : today.difference(current.start).inDays;
    final activities = current?.items(day) ?? const <Activity>[];
    final upcoming =
        activities
            .where(
              (item) =>
                  item.status == ActivityStatus.planned &&
                  item.minute != null &&
                  item.minute! >= CoastalFixtures.nowMinute,
            )
            .toList()
          ..sort((a, b) => a.minute!.compareTo(b.minute!));
    final next = upcoming.firstOrNull;
    return Frame(
      'today',
      children: [
        PageHeading(
          current == null
              ? coastalLabel(context, 'Welcome to TripMate.')
              : coastalLabel(
                  context,
                  'Your day in {destination}.',
                ).replaceFirst('{destination}', current.destination),
          subtitle: current == null
              ? coastalLabel(
                  context,
                  'Find a place you love. Make a trip of it.',
                )
              : '${dateText(context, today)} · ${coastalLabel(context, 'Day {number} of {trip}').replaceFirst('{number}', '${day + 1}').replaceFirst('{trip}', current.name)}',
          action: current == null
              ? null
              : actionLink(
                  'My trips',
                  () => context.go('/trips'),
                  icon: Icons.luggage_outlined,
                ),
        ),
        if (current != null) ...[
          Container(
            padding: const EdgeInsets.all(17),
            decoration: BoxDecoration(
              color: selection(context),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Split(
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Eyebrow(
                    coastalLabel(
                      context,
                      next == null ? 'Current trip' : 'Your next stop',
                    ),
                    color: scheme(context).primary,
                  ),
                  const SizedBox(height: 7),
                  if (next == null)
                    CoastalText(
                      'No upcoming timed activity today',
                      style: Theme.of(context).textTheme.titleLarge,
                    )
                  else
                    _UpcomingStop(next, current),
                ],
              ),
              Wrap(
                spacing: 5,
                crossAxisAlignment: WrapCrossAlignment.center,
                alignment: WrapAlignment.end,
                children: [
                  primary(
                    'View itinerary',
                    () => context.push('/trip/${current.id}'),
                  ),
                  if (next != null && !repo.offline)
                    TextButton(
                      onPressed: () =>
                          context.push('/trip/${current.id}?edit=${next.id}'),
                      child: const CoastalText('Edit activity'),
                    ),
                ],
              ),
              leftFlex: 7,
              rightFlex: 3,
              breakpoint: 740,
              gap: 12,
            ),
          ),
          const SizedBox(height: 16),
        ],
        if (!repo.offline)
          EditorialFeature(
            title: coastalLabel(
              context,
              current == null
                  ? 'Somewhere\nstarts here.'
                  : 'Singapore, beyond\nthe skyline.',
            ),
            photo: current == null ? 'kampong' : 'bay',
            kicker: coastalLabel(
              context,
              current == null
                  ? 'A world to discover'
                  : 'The city edit / Singapore',
            ),
            copy: coastalLabel(
              context,
              current == null
                  ? 'Collect places, build your own itinerary and share the moments that stay with you.'
                  : 'Find gardens, heritage streets and local favorites.',
            ),
            actions: [
              FilledButton(
                style: FilledButton.styleFrom(
                  backgroundColor: Colors.white,
                  foregroundColor: Coastal.petrol,
                ),
                onPressed: () => context.push(
                  current == null ? '/create-trip' : '/destination',
                ),
                child: CoastalText(
                  current == null
                      ? 'Create your first trip'
                      : 'Explore Singapore',
                ),
              ),
              if (current == null)
                TextButton(
                  style: TextButton.styleFrom(foregroundColor: Colors.white),
                  onPressed: () => context.go('/explore'),
                  child: const CoastalText('Explore destinations'),
                ),
            ],
          ),
        if (current != null) ...[
          if (!repo.offline) ...[
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              children: [
                actionLink(
                  'Create a trip',
                  () => context.push('/create-trip'),
                  icon: Icons.add,
                ),
                actionLink(
                  'Use a guide',
                  () => context.push('/guide/three-days'),
                  icon: Icons.menu_book_outlined,
                ),
                actionLink(
                  'Your saved places',
                  () => context.go('/saved'),
                  icon: Icons.bookmark_border,
                ),
              ],
            ),
            Section(
              coastalLabel(context, 'Worth a stop'),
              PhotoGrid([
                for (final place in repo.places.take(3))
                  placeTile(context, place),
              ]),
              action: actionLink(
                'Explore all places',
                () => context.go('/explore'),
              ),
            ),
          ],
          Section(
            coastalLabel(context, 'Today’s itinerary'),
            activities.isEmpty
                ? CoastalState(
                    Icons.event_available,
                    'Your day is open',
                    action: TextButton(
                      onPressed: () => context.push('/trip/${current.id}'),
                      child: CoastalText(
                        repo.offline ? 'View itinerary' : 'Plan this day',
                      ),
                    ),
                  )
                : Column(
                    children: [
                      for (final item in activities)
                        ListTile(
                          contentPadding: EdgeInsets.zero,
                          leading: SizedBox(
                            width: 72,
                            child: Text(
                              clockText(context, item.minute),
                              style: Coastal.clock,
                            ),
                          ),
                          title: Text(item.title),
                          subtitle: Text(
                            '${durationText(context, item.duration)} · ${activityStatusLabel(context, item.status)}',
                          ),
                          trailing: const Icon(Icons.chevron_right),
                          onTap: () => context.push(
                            repo.offline
                                ? '/trip/${current.id}'
                                : '/trip/${current.id}?edit=${item.id}',
                          ),
                        ),
                    ],
                  ),
          ),
        ],
        if (!repo.offline) ...[
          Section(
            coastalLabel(
              context,
              current == null
                  ? 'Ideas for your first trip'
                  : 'Recommended guides',
            ),
            PhotoGrid([
              for (final guide in repo.guides) guideTile(context, guide),
            ]),
          ),
          Section(
            coastalLabel(context, 'Stories from the road'),
            PhotoGrid([
              for (final story in repo.stories.take(3))
                storyTile(context, story),
            ]),
            action: actionLink(
              'Go to Community',
              () => context.go('/community'),
            ),
          ),
        ],
      ],
    );
  }
}

class CoastalSearch extends StatefulWidget {
  const CoastalSearch({
    this.focusNode,
    this.compact = false,
    this.initial = '',
    this.onSearch,
    super.key,
  });
  final FocusNode? focusNode;
  final bool compact;
  final String initial;
  final ValueChanged<String>? onSearch;
  @override
  State<CoastalSearch> createState() => _CoastalSearchState();
}

class _CoastalSearchState extends State<CoastalSearch> {
  late final input = TextEditingController(text: widget.initial);
  late final focus = widget.focusNode ?? FocusNode();
  int submissions = 0;

  @override
  void didUpdateWidget(covariant CoastalSearch oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.initial != widget.initial && input.text != widget.initial) {
      input.value = TextEditingValue(
        text: widget.initial,
        selection: TextSelection.collapsed(offset: widget.initial.length),
      );
    }
  }

  @override
  void dispose() {
    input.dispose();
    if (widget.focusNode == null) focus.dispose();
    super.dispose();
  }

  void submit(String query) {
    focus.unfocus();
    setState(() => submissions++);
    if (widget.onSearch case final callback?) {
      callback(query);
    } else {
      context.push(searchPath(query));
      if (widget.compact) input.clear();
    }
  }

  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    return RawAutocomplete<({String term, bool asQuery})>(
      key: ValueKey(submissions),
      focusNode: focus,
      textEditingController: input,
      displayStringForOption: (option) => option.term,
      optionsBuilder: (value) {
        final term = value.text.trim();
        final titles = repo
            .searchSuggestions(term)
            .where((title) => title != term);
        if (titles.isEmpty) return const [];
        return [
          (term: term, asQuery: true),
          for (final title in titles) (term: title, asQuery: false),
        ];
      },
      onSelected: (option) => submit(option.term),
      fieldViewBuilder: (context, controller, focus, select) =>
          ValueListenableBuilder(
            valueListenable: controller,
            builder: (context, value, _) => TextField(
              controller: controller,
              focusNode: focus,
              textInputAction: TextInputAction.search,
              onSubmitted: (_) {
                final before = submissions;
                select();
                if (submissions == before) submit(controller.text);
              },
              decoration: _searchDecoration(
                context,
                InputDecoration(
                  labelText: coastalLabel(
                    context,
                    widget.compact
                        ? MediaQuery.sizeOf(context).width < 1200
                              ? 'Search'
                              : 'Search places, guides and stories'
                        : 'Search Singapore',
                  ),
                  prefixIcon: IconButton(
                    tooltip: coastalLabel(context, 'Search'),
                    icon: const Icon(Icons.search, size: 19),
                    onPressed: () => submit(controller.text),
                  ),
                  suffixIcon: value.text.isEmpty
                      ? null
                      : IconButton(
                          tooltip: coastalLabel(context, 'Clear search'),
                          icon: const Icon(Icons.close, size: 17),
                          onPressed: () {
                            controller.clear();
                            widget.onSearch?.call('');
                          },
                        ),
                ),
              ),
            ),
          ),
      optionsViewBuilder: (context, select, options) => Align(
        alignment: Alignment.topLeft,
        child: TweenAnimationBuilder<double>(
          duration: durationOf(context, CoastalMotion.toggle),
          curve: CoastalMotion.curve,
          tween: Tween(begin: 0, end: 1),
          builder: (_, value, child) => Transform.translate(
            offset: Offset(0, -4 * (1 - value)),
            child: Opacity(opacity: value, child: child),
          ),
          child: Material(
            elevation: 4,
            color: surface(context),
            borderRadius: BorderRadius.circular(14),
            clipBehavior: Clip.antiAlias,
            child: ConstrainedBox(
              constraints: BoxConstraints(
                maxWidth: math.min(370, MediaQuery.sizeOf(context).width - 70),
                maxHeight: 352,
              ),
              child: ListView(
                shrinkWrap: true,
                padding: const EdgeInsets.symmetric(vertical: 5),
                children: [
                  for (final (index, option) in options.indexed)
                    Builder(
                      builder: (context) => ListTile(
                        dense: true,
                        selected:
                            AutocompleteHighlightedOption.of(context) == index,
                        leading: Icon(
                          option.asQuery ? Icons.search : Icons.north_west,
                          size: 15,
                        ),
                        title: Text(
                          option.asQuery
                              ? coastalLabel(
                                  context,
                                  'Search for “{query}”',
                                ).replaceFirst('{query}', option.term)
                              : option.term,
                        ),
                        onTap: () => select(option),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _UpcomingStop extends StatelessWidget {
  const _UpcomingStop(this.activity, this.trip);

  final Activity activity;
  final CoastalTrip trip;

  @override
  Widget build(BuildContext context) {
    final place = demo(context).place(activity.placeId);
    final time = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          clockText(context, activity.minute),
          style: TextStyle(
            fontSize: 33,
            fontFeatures: Coastal.clock.fontFeatures,
            height: 1,
            letterSpacing: -1.6,
            color: scheme(context).tertiary,
            fontWeight: FontWeight.w800,
          ),
        ),
        const CoastalText('Today'),
      ],
    );
    final details = Row(
      children: [
        if (place != null) ...[
          SizedBox(
            width: 76,
            child: CoastPhoto(place.photo, height: 56, small: true),
          ),
          const SizedBox(width: 11),
        ],
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                activity.title,
                style: Theme.of(context).textTheme.titleMedium,
              ),
              Text(
                '${place?.area ?? trip.destination} · ${trip.name}',
                style: Theme.of(context).textTheme.bodySmall,
              ),
            ],
          ),
        ),
      ],
    );
    final inlineWidth = MediaQuery.textScalerOf(context).scale(145) + 120;
    return LayoutBuilder(
      builder: (_, width) => width.maxWidth < inlineWidth
          ? Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [time, const SizedBox(height: 10), details],
            )
          : Row(
              children: [
                time,
                const SizedBox(width: 15),
                Expanded(child: details),
              ],
            ),
    );
  }
}

class ExplorePage extends StatefulWidget {
  const ExplorePage({super.key});
  static const interests = {
    'Nature': 'gardens',
    'Culture': 'gallery',
    'Food & drink': 'food',
    'City walks': 'chinatown',
  };

  @override
  State<ExplorePage> createState() => _ExplorePageState();
}

class _ExplorePageState extends State<ExplorePage> {
  final _showDirectory = ValueNotifier(false);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _showDirectory.value = true;
    });
  }

  @override
  void dispose() {
    _showDirectory.dispose();
    super.dispose();
  }

  Iterable<Widget> _photoRows<T>(
    Iterable<T> items,
    int columns,
    Widget Function(BuildContext, T) tile,
  ) sync* {
    final entries = items.toList(growable: false);
    for (var start = 0; start < entries.length; start += columns) {
      if (start > 0) yield const SizedBox(height: 18);
      final row = entries.skip(start).take(columns);
      yield Builder(
        builder: (context) =>
            PhotoGrid([for (final item in row) tile(context, item)]),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    final introduction = <Widget>[
      PageHeading(
        coastalLabel(context, 'Explore'),
        subtitle: coastalLabel(
          context,
          'Find places worth going to, and ideas worth keeping.',
        ),
        action: actionLink(
          'Saved places',
          () => context.go('/saved'),
          icon: Icons.bookmark_border,
        ),
      ),
      if (repo.isSample) ...[const CoastalSearch(), const SizedBox(height: 6)],
      CoastalTabs(
        ['Discover', 'Places', 'Guides', if (repo.isSample) 'Stories'],
        'Discover',
        (tab) {
          if (tab != 'Discover') {
            context.push(searchPath('', category: tab));
          }
        },
        opensRoute: true,
      ),
      const SizedBox(height: 18),
      EditorialFeature(
        title: coastalLabel(context, 'Singapore,\nat your pace.'),
        photo: 'grove',
        reverse: true,
        dark: false,
        kicker: coastalLabel(context, 'A city to explore'),
        copy: coastalLabel(
          context,
          'Gardens, hawker lunches and heritage streets. Find your own side of the city.',
        ),
        actions: [
          primary('Explore Singapore', () => context.push('/destination')),
          actionLink(
            repo.isSample
                ? 'Start with a three-day guide'
                : 'Take a look at a route',
            () => context.push('/guide/${repo.guides.first.id}'),
          ),
        ],
      ),
      Section(
        coastalLabel(context, 'Explore by interest'),
        Wrap(
          spacing: 9,
          runSpacing: 8,
          children: [
            for (final interest in ExplorePage.interests.entries)
              ActionChip(
                avatar: const Icon(Icons.arrow_outward, size: 16),
                label: CoastalText(interest.key),
                onPressed: () =>
                    context.push(searchPath('', category: interest.key)),
              ),
          ],
        ),
      ),
    ];
    return Frame.slivers(
      'explore',
      scrollCacheExtent: const ScrollCacheExtent.pixels(48),
      slivers: [
        SliverLayoutBuilder(
          builder: (context, constraints) {
            final columns = _photoColumns(constraints.crossAxisExtent);
            return ValueListenableBuilder(
              valueListenable: _showDirectory,
              builder: (context, showDirectory, _) => SliverList.list(
                children: [
                  ...introduction,
                  if (showDirectory) ...[
                    _SectionHeading(
                      coastalLabel(context, 'Places in Singapore'),
                      action: actionLink(
                        'Browse places',
                        () => context.push(searchPath('', category: 'Places')),
                      ),
                    ),
                    ..._photoRows(
                      repo.places
                          .where((place) => place.photo.isNotEmpty)
                          .take(6),
                      columns,
                      placeTile,
                    ),
                    _SectionHeading(coastalLabel(context, 'Curated guides')),
                    ..._photoRows(repo.guides.take(3), columns, guideTile),
                    if (repo.stories.isNotEmpty) ...[
                      _SectionHeading(coastalLabel(context, 'Travel stories')),
                      ..._photoRows(repo.stories.take(3), columns, storyTile),
                    ],
                  ],
                ],
              ),
            );
          },
        ),
      ],
    );
  }
}

class SearchPage extends StatefulWidget {
  const SearchPage({
    required this.query,
    required this.category,
    this.demoUnavailable = false,
    super.key,
  });

  final String query, category;
  final bool demoUnavailable;

  @override
  State<SearchPage> createState() => _SearchPageState();
}

class _SearchPageState extends State<SearchPage> {
  static const tabs = ['All', 'Places', 'Guides', 'Stories'];
  final scroll = ScrollController();
  Timer? load;
  bool busy = false;
  bool? offline;

  String get query => widget.query.trim();
  String get category =>
      tabs.contains(widget.category) ||
          ExplorePage.interests.containsKey(widget.category)
      ? widget.category
      : 'All';

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final repo = demo(context);
    if (offline == repo.offline) return;
    offline = repo.offline;
    refresh();
  }

  @override
  void didUpdateWidget(covariant SearchPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.query != oldWidget.query ||
        widget.category != oldWidget.category) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted && scroll.hasClients) scroll.jumpTo(0);
      });
    } else if (widget.demoUnavailable == oldWidget.demoUnavailable) {
      return;
    }
    refresh();
  }

  @override
  void dispose() {
    load?.cancel();
    scroll.dispose();
    super.dispose();
  }

  void refresh() {
    load?.cancel();
    final repo = demo(context);
    busy = repo.isSample && !repo.offline;
    if (busy) {
      load = Timer(
        const Duration(milliseconds: 280),
        () => setState(() => busy = false),
      );
    }
  }

  void updateSearch(String nextQuery, String nextCategory) {
    final sameSearch = nextQuery.trim() == query && nextCategory == category;
    if (sameSearch && !widget.demoUnavailable) return;
    // Keep the current browser history entry, including its parent route.
    Router.neglect(
      context,
      () => context.replace(searchPath(nextQuery, category: nextCategory)),
    );
  }

  Widget resultRow(BuildContext context, CoastalSearchHit hit) {
    final repo = demo(context);
    final meta = switch (hit.key.kind) {
      ContentKind.place => () {
        final place = repo.place(hit.key.id)!;
        return '${place.area} · ${coastalLabel(context, place.category)}';
      }(),
      ContentKind.guide => guideMeta(
        context,
        repo.guide(hit.key.id)!.days.length,
      ),
      ContentKind.post => repo.profile(repo.story(hit.key.id)!.author)!.name,
    };
    return _CoastalHover(
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 7),
        child: Row(
          children: [
            SizedBox(
              width: MediaQuery.sizeOf(context).width < 440 ? 67 : 125,
              child: hit.photo.isEmpty
                  ? const Padding(
                      padding: EdgeInsets.symmetric(vertical: 12),
                      child: Icon(Icons.place_outlined),
                    )
                  : CoastPhoto(hit.photo, height: 80, small: true),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: InkWell(
                onTap: () => openContent(context, hit.key),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Eyebrow(
                      coastalLabel(context, switch (hit.key.kind) {
                        ContentKind.place => 'Place',
                        ContentKind.guide => 'Guide',
                        ContentKind.post => 'Post',
                      }),
                    ),
                    Text(
                      hit.title,
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                    Text(meta, style: Theme.of(context).textTheme.bodySmall),
                  ],
                ),
              ),
            ),
            Bookmark(hit.key, compact: true),
            IconButton(
              tooltip: coastalLabel(
                context,
                'View {title}',
              ).replaceFirst('{title}', hit.title),
              icon: const Icon(Icons.chevron_right),
              onPressed: () => openContent(context, hit.key),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    final canSearch = !repo.offline && !busy && !widget.demoUnavailable;
    final hits = canSearch
        ? repo.searchCatalog(
            query,
            category,
            categoryLabels: {
              for (final name in ExplorePage.interests.keys)
                name: coastalLabel(context, name),
            },
          )
        : const <CoastalSearchHit>[];
    final Widget? status;
    if (repo.offline) {
      status = CoastalState(
        Icons.cloud_off_outlined,
        'Search is unavailable offline',
        message:
            'Reconnect in the offline simulation to search the demo catalog.',
        action: primary('Reconnect and retry', () => repo.setOffline(false)),
      );
    } else if (busy) {
      status = const Skeleton();
    } else if (widget.demoUnavailable) {
      status = CoastalState(
        Icons.error_outline,
        'Search couldn’t load',
        message: 'This preview simulates a brief interruption. Try again to reload the catalog.',
        action: primary('Retry search', () => updateSearch(query, category)),
      );
    } else if (hits.isEmpty) {
      status = CoastalState(
        Icons.search_off,
        'No results found',
        flat: true,
        message: 'Try a place name, neighborhood or a broader category.',
        action: actionLink('Browse discovery', () => context.go('/explore')),
      );
    } else {
      status = null;
    }

    return Frame.slivers(
      'search-results',
      maxWidth: 1040,
      controller: scroll,
      slivers: [
        SliverToBoxAdapter(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              PageHeading(
                coastalLabel(context, 'Explore'),
                subtitle: coastalLabel(
                  context,
                  'Find the right place or guide for your plans.',
                ),
              ),
              CoastalSearch(
                initial: query,
                onSearch: (value) => updateSearch(value, category),
              ),
              CoastalTabs(
                tabs,
                tabs.contains(category) ? category : 'Places',
                (value) => updateSearch(query, value),
              ),
              Section(
                query.isEmpty
                    ? coastalLabel(
                        context,
                        '{category} in Singapore',
                      ).replaceFirst(
                        '{category}',
                        coastalLabel(context, category),
                      )
                    : coastalLabel(
                        context,
                        'Results for “{query}”',
                      ).replaceFirst('{query}', query),
                const SizedBox.shrink(),
                action: PopupMenuButton<String>(
                  tooltip: coastalLabel(context, 'Filter results'),
                  initialValue: category,
                  popUpAnimationStyle: CoastalMotion.popoverStyle(context),
                  onSelected: (value) => updateSearch(query, value),
                  itemBuilder: (_) => [
                    for (final value in [
                      ...tabs,
                      ...ExplorePage.interests.keys,
                    ])
                      PopupMenuItem(value: value, child: CoastalText(value)),
                  ],
                  child: const Padding(
                    padding: EdgeInsets.all(12),
                    child: Icon(Icons.tune),
                  ),
                ),
              ),
            ],
          ),
        ),
        _TabBody.sliver(
          (category, query, repo.offline, busy, widget.demoUnavailable),
          child: status != null
              ? SliverToBoxAdapter(child: status)
              : SliverList.builder(
                  itemCount: hits.length,
                  itemBuilder: (context, index) =>
                      resultRow(context, hits[index]),
                ),
        ),
      ],
    );
  }
}

class DestinationPage extends StatelessWidget {
  const DestinationPage({super.key});
  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    return Frame(
      'singapore',
      children: [
        PageHeading(
          'Singapore',
          subtitle: coastalLabel(
            context,
            'Southeast Asia · Gardens, culture & city life',
          ),
          parent: 'Explore',
          onBack: () => backOr(context, '/explore'),
          action: primary(
            'Plan a Singapore trip',
            () => context.push('/create-trip'),
            icon: Icons.add,
          ),
        ),
        Split(
          const CoastPhoto('bay', height: 323, label: 'Marina Bay, Singapore'),
          Column(
            children: [
              CoastPhoto(
                'chinatown',
                height: 155,
                label: coastalLabel(context, 'Chinatown shophouses'),
              ),
              const SizedBox(height: 13),
              const CoastPhoto(
                'gardens',
                height: 155,
                label: 'Gardens by the Bay',
              ),
            ],
          ),
          leftFlex: 2,
          breakpoint: 620,
          gap: 13,
        ),
        Section(
          coastalLabel(context, 'One city, many ways to explore.'),
          const CoastalText(
            'Start by the waterfront, spend an afternoon in the Civic District, or follow the lanes of Chinatown and Kampong Glam to a hawker lunch.',
          ),
          action: actionLink(
            'Explore places',
            () => context.push(searchPath('', category: 'Places')),
          ),
        ),
        Section(
          coastalLabel(context, 'Make these places your own'),
          PhotoGrid([
            for (final place
                in repo.places.where((place) => place.photo.isNotEmpty).take(6))
              placeTile(context, place),
          ]),
        ),
        Section(
          coastalLabel(context, 'Suggested itineraries'),
          PhotoGrid([
            for (final guide in repo.guides) guideTile(context, guide),
          ]),
        ),
        if (repo.stories.isNotEmpty)
          Section(
            coastalLabel(context, 'From the Community'),
            PhotoGrid([
              for (final story in repo.stories.take(3))
                storyTile(context, story),
            ]),
          ),
      ],
    );
  }
}

class PlacePage extends StatelessWidget {
  const PlacePage(this.id, {super.key});
  final String id;
  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    final place = repo.place(id);
    if (place == null) return unavailable(context, '/explore');
    final facts = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (place.about.isNotEmpty)
          Text(place.about, style: Theme.of(context).textTheme.titleLarge),
        if (place.address.isNotEmpty)
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: const Icon(Icons.place_outlined),
            title: const CoastalText('Location'),
            subtitle: Text(place.address),
          ),
        if (place.duration case final duration?)
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: const Icon(Icons.schedule),
            title: const CoastalText('Time to set aside'),
            subtitle: Text(
              coastalLabel(
                context,
                '{minutes} min · planning suggestion',
              ).replaceFirst('{minutes}', '$duration'),
            ),
          ),
        if (place.observedOn != null)
          const ListTile(
            contentPadding: EdgeInsets.zero,
            leading: Icon(Icons.info_outline),
            title: Text('Singapore Tourism Board'),
            subtitle: CoastalText(
              'Address recorded in June 2018. Confirm access and opening hours with the venue.',
            ),
          ),
        if (place.photo.isNotEmpty && repo.catalog != null)
          actionLink(
            'Photo credits',
            () => showPhotoCredits(context, [place.photo, ...place.gallery]),
            icon: Icons.photo_outlined,
          ),
      ],
    );
    return Frame(
      id,
      children: [
        PageHeading(
          place.title,
          subtitle: '${place.area} · ${coastalLabel(context, place.category)}',
          parent: 'Explore',
          onBack: () => backOr(context, '/explore'),
          action: Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              Bookmark(place.key),
              primary(
                'Add to trip',
                () => chooseTrip(context, place),
                icon: Icons.add,
              ),
            ],
          ),
        ),
        if (place.photo.isEmpty)
          facts
        else
          Split(
            PhotoCarousel(
              [place.photo, ...place.gallery],
              label: place.title,
              height: 338,
            ),
            facts,
            leftFlex: 3,
            rightFlex: 2,
          ),
        if (repo.guides.any(
          (guide) => guide.days
              .expand((day) => day)
              .any((item) => item.placeId == place.id),
        ))
          Section(
            coastalLabel(context, 'Plan around this place'),
            PhotoGrid([
              for (final guide in repo.guides.where(
                (guide) => guide.days
                    .expand((day) => day)
                    .any((item) => item.placeId == place.id),
              ))
                guideTile(context, guide),
            ]),
          ),
        Section(
          coastalLabel(context, 'More to explore'),
          PhotoGrid([
            for (final related
                in repo.places.where((item) => item.id != id).take(3))
              placeTile(context, related),
          ]),
        ),
        if (repo.stories.any((story) => story.placeId == id))
          Section(
            coastalLabel(context, 'Traveler photos'),
            PhotoGrid([
              for (final story in repo.stories.where(
                (story) => story.placeId == id,
              ))
                storyTile(context, story),
            ]),
          ),
      ],
    );
  }
}

class GuidePage extends StatelessWidget {
  const GuidePage(this.id, {super.key});
  final String id;
  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    final guide = repo.guide(id);
    if (guide == null) return unavailable(context, '/explore');
    return Frame(
      id,
      children: [
        Align(
          alignment: Alignment.centerLeft,
          child: TextButton.icon(
            onPressed: () => backOr(context, '/explore'),
            icon: const Icon(Icons.arrow_back, size: 17),
            label: const CoastalText('Explore guides'),
          ),
        ),
        const SizedBox(height: 8),
        EditorialFeature(
          title: guide.title,
          photo: guide.photo,
          copy: guide.description,
          kicker: coastalLabel(
            context,
            '{days}-day Singapore itinerary',
          ).replaceFirst('{days}', '${guide.days.length}'),
          dark: false,
          height: 245,
          actions: [
            primary(
              'Use this itinerary',
              () => context.push('/create-trip?guide=$id'),
            ),
            Bookmark(guide.key),
          ],
        ),
        Section(
          coastalLabel(context, 'Itinerary'),
          Split(
            Column(
              children: [
                for (final (index, day) in guide.days.indexed)
                  ExpansionTile(
                    initiallyExpanded: index == 0,
                    expansionAnimationStyle: AnimationStyle(
                      duration: durationOf(context, CoastalMotion.toggle),
                      curve: CoastalMotion.curve,
                    ),
                    title: Text(
                      day.isEmpty
                          ? plannerDayLabel(context, index)
                          : '${plannerDayLabel(context, index)} · ${day.first.title}',
                    ),
                    children: [
                      if (day.isEmpty)
                        const Padding(
                          padding: EdgeInsets.all(12),
                          child: CoastalText('No stops planned.'),
                        ),
                      for (final item in day)
                        ListTile(
                          leading: SizedBox(
                            width: 60,
                            child: Text(
                              clockText(context, item.minute),
                              style: Coastal.clock,
                            ),
                          ),
                          title: Text(item.title),
                          subtitle: Text(durationText(context, item.duration)),
                          trailing: repo.place(item.placeId) == null
                              ? null
                              : const Icon(Icons.chevron_right),
                          onTap: repo.place(item.placeId) == null
                              ? null
                              : () => context.push('/place/${item.placeId}'),
                        ),
                    ],
                  ),
              ],
            ),
            CoastalState(
              Icons.map_outlined,
              'Make it your itinerary',
              message: 'Adjust times and add your own stops after you create your trip.',
              action: actionLink(
                'Review this itinerary',
                () => context.push('/create-trip?guide=$id'),
              ),
            ),
            leftFlex: 2,
          ),
        ),
      ],
    );
  }
}

Future<void> chooseTrip(BuildContext context, Place place) async {
  final trips = demo(context).ownTrips.where((trip) => !trip.archived).toList();
  final id = await showDialog<String>(
    context: context,
    animationStyle: CoastalMotion.dialogStyle(context),
    builder: (dialog) => SimpleDialog(
      title: const CoastalText('Add to trip'),
      children: [
        for (final trip in trips)
          SimpleDialogOption(
            onPressed: () => Navigator.pop(dialog, trip.id),
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 8),
              child: Text(trip.name),
            ),
          ),
        SimpleDialogOption(
          onPressed: () => Navigator.pop(dialog, ''),
          child: const Padding(
            padding: EdgeInsets.symmetric(vertical: 8),
            child: CoastalText('Create a trip with this place'),
          ),
        ),
      ],
    ),
  );
  if (id == null || !context.mounted) return;
  if (id.isEmpty) {
    context.push(
      Uri(
        path: '/create-trip',
        queryParameters: {'place': place.id},
      ).toString(),
    );
  } else {
    context.push('/trip/$id?add=${place.id}');
  }
}
