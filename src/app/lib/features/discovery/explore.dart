part of 'screens.dart';

/// Destination overview backed by the active discovery catalog.
class DestinationPage extends ConsumerStatefulWidget {
  const DestinationPage(this.repo, this.id, {super.key});
  final DiscoveryRepository repo;
  final String id;
  @override
  ConsumerState<DestinationPage> createState() => _DestinationPageState();
}

class _DestinationPageState extends ConsumerState<DestinationPage> {
  late Future<Catalog> catalog = widget.repo.catalog();
  void refreshCatalog() {
    setState(() {
      catalog = widget.repo.catalog();
    });
  }

  @override
  void didUpdateWidget(DestinationPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.repo != widget.repo || oldWidget.id != widget.id) {
      catalog = widget.repo.catalog();
    }
  }

  @override
  Widget build(BuildContext context) => PageFrame(
    children: [
      Align(
        alignment: Alignment.centerLeft,
        child: TextButton.icon(
          onPressed: () => context.go('/explore'),
          icon: const Icon(Icons.chevron_left),
          label: Text(afterglowText(context, 'Explore')),
        ),
      ),
      const SizedBox(height: 12),
      loadContent(catalog, refreshCatalog, (data) {
        final destination = data.destinations
            .where((item) => item['id'] == widget.id)
            .firstOrNull;
        if (destination == null) {
          return StatePanel(afterglowText(context, 'Destination unavailable'));
        }
        final candidates = {
          for (final card in data.places)
            if (card.data['destinationId'] == widget.id) card.ref.id: card,
        };
        final places = widget.id == 'singapore'
            ? [for (final id in SingaporePhoto.highlightOrder) ?candidates[id]]
            : <ContentCard>[];
        final guides = data.guides
            .where((card) => card.data['destinationId'] == widget.id)
            .take(3)
            .toList();
        final trips = ref.watch(tripsProvider);
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            LayoutBuilder(
              builder: (context, constraints) {
                final title = Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      destination['name'] as String,
                      style: Theme.of(context).textTheme.headlineLarge,
                    ),
                    const SizedBox(height: 5),
                    Text(
                      afterglowText(
                        context,
                        destination['area'] as String? ?? '',
                      ),
                    ),
                  ],
                );
                final action = trips == null
                    ? const SizedBox.shrink()
                    : FilledButton.icon(
                        onPressed: () => openTripCreation(
                          context,
                          trips,
                          initialDestinationId: widget.id,
                        ),
                        icon: const Icon(Icons.add),
                        label: Text(
                          '${afterglowText(context, 'Plan a trip to')} ${destination['name']}',
                        ),
                      );
                if (constraints.maxWidth >= 700) {
                  return Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(child: title),
                      const SizedBox(width: 16),
                      action,
                    ],
                  );
                }
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [title, const SizedBox(height: 12), action],
                );
              },
            ),
            const SizedBox(height: 24),
            if (widget.id == 'singapore') ...[
              LayoutBuilder(
                builder: (context, constraints) => constraints.maxWidth >= 700
                    ? Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            flex: 2,
                            child: SingaporePhoto.marina.image(height: 340),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Column(
                              children: [
                                SingaporePhoto.chinatown.image(height: 166),
                                const SizedBox(height: 8),
                                SingaporePhoto.grove.image(height: 166),
                              ],
                            ),
                          ),
                        ],
                      )
                    : SingaporePhoto.marina.image(height: 240),
              ),
              Wrap(
                children: [
                  SingaporePhoto.marina.credits(context),
                  if (MediaQuery.sizeOf(context).width >= 700) ...[
                    SingaporePhoto.chinatown.credits(context),
                    SingaporePhoto.grove.credits(context),
                  ],
                ],
              ),
            ],
            const SizedBox(height: 18),
            Text(
              '${afterglowText(context, 'Explore')} ${destination['name']}',
              style: Theme.of(context).textTheme.headlineSmall,
            ),
            const SizedBox(height: 8),
            Text(
              afterglowText(
                context,
                destination['description'] as String? ?? '',
              ),
            ),
            if (places.isNotEmpty) ...[
              const SizedBox(height: 28),
              TodayContentGrid(
                widget.repo,
                places,
                heading: 'Places to explore',
                destinationId: widget.id,
              ),
            ],
            if (guides.isNotEmpty) ...[
              const SizedBox(height: 28),
              TodayContentGrid(
                widget.repo,
                guides,
                heading: 'Guides for this destination',
                destinationId: widget.id,
              ),
            ],
            const SizedBox(height: 28),
            _DestinationStories(widget.repo, widget.id, data, refreshCatalog),
            if (data.notice != null) ...[
              const SizedBox(height: 24),
              Text(data.notice!, style: Theme.of(context).textTheme.bodySmall),
            ],
          ],
        );
      }),
    ],
  );
}

class _DestinationStories extends ConsumerStatefulWidget {
  const _DestinationStories(
    this.repo,
    this.destinationId,
    this.catalog,
    this.retryCatalog, {
    this.placeId,
  });
  final DiscoveryRepository repo;
  final String destinationId;
  final Catalog catalog;
  final VoidCallback retryCatalog;
  final String? placeId;
  @override
  ConsumerState<_DestinationStories> createState() =>
      _DestinationStoriesState();
}

class _DestinationStoriesState extends ConsumerState<_DestinationStories> {
  late Future<ContentPage<ContentCard>> stories = load();
  ContentPage<ContentCard>? appended;
  Object? moreError;
  bool stale = false;
  bool loadingMore = false;
  int generation = 0;

  Future<ContentPage<ContentCard>> load({Object? cursor}) async {
    final repo = widget.repo;
    final catalog = widget.catalog;
    final destinationId = widget.destinationId;
    if (repo is FirestoreDiscovery) {
      return repo.destinationStoryPage(
        catalog,
        destinationId,
        placeId: widget.placeId,
        cursor: cursor,
      );
    }
    final page = await repo.posts(cursor: cursor);
    final resolved = await Future.wait(
      page.items.map((item) => repo.resolve(item.ref)),
    );
    final cards = storiesForDestination(
      catalog,
      destinationId,
      resolved
          .where(
            (item) =>
                item.status == TargetStatus.available && item.card != null,
          )
          .map((item) => item.card!),
      placeId: widget.placeId,
      limit: 12,
    );
    return ContentPage(cards, cursor: page.cursor);
  }

  Future<void> loadMore(ContentPage<ContentCard> previous) async {
    final next = previous.cursor;
    if (next == null || loadingMore) return;
    final request = generation;
    setState(() {
      loadingMore = true;
      moreError = null;
    });
    try {
      final page = await load(cursor: next);
      if (!mounted || request != generation) return;
      setState(() {
        appended = ContentPage([
          ...previous.items,
          ...page.items,
        ], cursor: page.cursor);
        loadingMore = false;
      });
    } catch (error) {
      if (!mounted || request != generation) return;
      if (error is StaleFeed) {
        setState(() {
          generation++;
          appended = null;
          loadingMore = false;
          stale = true;
        });
        widget.retryCatalog();
        return;
      }
      setState(() {
        loadingMore = false;
        moreError = error;
      });
    }
  }

  void refresh() {
    setState(() {
      generation++;
      appended = null;
      moreError = null;
      stale = false;
      loadingMore = false;
      stories = load();
    });
  }

  @override
  void didUpdateWidget(_DestinationStories oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.repo != widget.repo ||
        oldWidget.destinationId != widget.destinationId ||
        oldWidget.placeId != widget.placeId ||
        oldWidget.catalog != widget.catalog) {
      generation++;
      appended = null;
      moreError = null;
      stale = false;
      loadingMore = false;
      stories = load();
    }
  }

  @override
  Widget build(BuildContext context) {
    ref.listen(socialRefreshProvider, (_, _) => refresh());
    if (stale) {
      return failedContent(widget.retryCatalog, error: const StaleFeed());
    }
    return FutureBuilder<ContentPage<ContentCard>>(
      future: stories,
      builder: (context, snapshot) {
        if (snapshot.connectionState != ConnectionState.done) {
          return loadingContent();
        }
        if (snapshot.hasError) {
          final error = snapshot.error;
          return failedContent(() {
            if (error is StaleFeed) {
              widget.retryCatalog();
            } else {
              refresh();
            }
          }, error: error);
        }
        final page = appended ?? snapshot.data!;
        final cards = page.items;
        if (cards.isNotEmpty) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              TodayContentGrid(
                widget.repo,
                cards,
                stories: true,
                heading: widget.placeId == null
                    ? 'Recent stories for this destination'
                    : 'Community stories',
                itemWrapper: (card, child) => _SavedStoryAccessCard(
                  key: ValueKey(card.ref.key),
                  repo: widget.repo,
                  card: card,
                  reload: refresh,
                  remove: (_) async {},
                  removing: false,
                  saved: false,
                  useTickerVisibility: true,
                  child: child,
                ),
              ),
              if (page.cursor != null)
                TextButton(
                  onPressed: loadingMore ? null : () => loadMore(page),
                  child: Text(
                    afterglowText(
                      context,
                      moreError == null
                          ? 'Load more stories'
                          : 'Retry loading more stories',
                    ),
                  ),
                ),
              if (moreError != null)
                Text(afterglowText(context, 'Could not load more stories.')),
            ],
          );
        }
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              afterglowText(
                context,
                widget.placeId == null
                    ? 'Recent stories for this destination'
                    : 'Community stories',
              ),
              style: Theme.of(context).textTheme.headlineSmall,
            ),
            const SizedBox(height: 8),
            Text(
              afterglowText(
                context,
                'No matching stories in the latest posts.',
              ),
            ),
            TextButton(
              onPressed: () => context.go('/community'),
              child: Text(afterglowText(context, 'Community')),
            ),
            if (page.cursor != null)
              TextButton(
                onPressed: loadingMore ? null : () => loadMore(page),
                child: Text(
                  afterglowText(
                    context,
                    moreError == null
                        ? 'Load more stories'
                        : 'Retry loading more stories',
                  ),
                ),
              ),
            if (moreError != null)
              Text(afterglowText(context, 'Could not load more stories.')),
          ],
        );
      },
    );
  }
}

class ExploreScreen extends StatefulWidget {
  const ExploreScreen(
    this.repo, {
    this.includeCommunity = true,
    this.searchFocus,
    this.initialDestination,
    this.initialQuery,
    this.initialKind,
    super.key,
  });
  final DiscoveryRepository? repo;
  final bool includeCommunity;
  final FocusNode? searchFocus;
  final String? initialDestination;
  final String? initialQuery;
  final ContentKind? initialKind;

  @override
  State<ExploreScreen> createState() => _ExploreScreenState();
}

class _ExploreScreenState extends State<ExploreScreen> {
  late Future<Catalog>? catalog = widget.repo?.catalog();
  Future<ContentPage<ContentCard>>? searchPosts;
  late final search = TextEditingController(text: widget.initialQuery);
  Timer? debounce;
  late ContentKind? kind = widget.initialKind;
  late String? destination = widget.initialDestination;
  String? category;
  int visible = 20;

  bool get includesPosts =>
      widget.includeCommunity &&
      destination == null &&
      category == null &&
      (kind == ContentKind.post ||
          kind == null && search.text.trim().isNotEmpty);

  Future<ContentPage<ContentCard>>? startSearchPosts() {
    final future = widget.repo?.posts();
    // Catalog loading can finish after the post request. Observe an early
    // failure even before the result FutureBuilder is mounted.
    future?.ignore();
    return future;
  }

  void update(VoidCallback change) => setState(() {
    change();
    visible = 20;
    if (includesPosts) searchPosts ??= startSearchPosts();
  });

  void refresh() => update(() {
    catalog = widget.repo?.catalog();
    searchPosts = null;
  });

  @override
  void initState() {
    super.initState();
    if (includesPosts) searchPosts = startSearchPosts();
  }

  @override
  void didUpdateWidget(covariant ExploreScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.repo != widget.repo) {
      catalog = widget.repo?.catalog();
      searchPosts = null;
      if (includesPosts) searchPosts = startSearchPosts();
    }
    if (oldWidget.initialDestination != widget.initialDestination ||
        oldWidget.initialQuery != widget.initialQuery ||
        oldWidget.initialKind != widget.initialKind) {
      destination = widget.initialDestination;
      kind = widget.initialKind;
      category = null;
      search.text = widget.initialQuery ?? '';
      visible = 20;
      if (includesPosts) searchPosts ??= startSearchPosts();
    }
  }

  @override
  void dispose() {
    debounce?.cancel();
    search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final repo = widget.repo;
    if (afterglowEnabled) {
      if (repo == null || catalog == null) {
        return PageFrame(
          maxWidth: AfterglowLayout.maxContentWidth,
          children: [
            Text(
              afterglowText(context, 'Explore'),
              key: const ValueKey('page-Explore'),
              style: Theme.of(context).textTheme.displaySmall,
            ),
            const SizedBox(height: 16),
            const StatePanel('Explore requires fixture sign-in'),
          ],
        );
      }
      return FutureBuilder<Catalog>(
        future: catalog!,
        builder: (context, snapshot) {
          if (snapshot.connectionState != ConnectionState.done) {
            return PageFrame(
              maxWidth: AfterglowLayout.maxContentWidth,
              children: [
                Text(
                  afterglowText(context, 'Explore'),
                  key: const ValueKey('page-Explore'),
                  style: Theme.of(context).textTheme.displaySmall,
                ),
                const SizedBox(height: 20),
                _searchField(),
                const SizedBox(height: 20),
                loadingContent(),
              ],
            );
          }
          if (snapshot.hasError) {
            return PageFrame(
              maxWidth: AfterglowLayout.maxContentWidth,
              children: [
                Text(
                  afterglowText(context, 'Explore'),
                  key: const ValueKey('page-Explore'),
                  style: Theme.of(context).textTheme.displaySmall,
                ),
                const SizedBox(height: 16),
                _searchField(),
                const SizedBox(height: 12),
                _catalogFailure(snapshot.error),
              ],
            );
          }
          final q = search.text.trim();
          final showFeature = q.isEmpty && kind == null && destination == null;
          if (showFeature) {
            return _v6FullBleedExplore(context, snapshot.data!, repo);
          }
          return PageFrame(
            maxWidth: AfterglowLayout.maxContentWidth,
            children: [_browse(context, snapshot.data!, repo)],
          );
        },
      );
    }
    return PageFrame(
      maxWidth: 1240,
      children: [
        Text(
          afterglowText(context, 'Explore'),
          key: const ValueKey('page-Explore'),
          style: Theme.of(context).textTheme.displaySmall,
        ),
        Text(
          afterglowText(context, 'Find places and guides for your next trip.'),
          style: TextStyle(
            color: Theme.of(context).colorScheme.onSurfaceVariant,
          ),
        ),
        const SizedBox(height: 20),
        _searchField(),
        const SizedBox(height: 6),
        if (repo == null || catalog == null)
          const StatePanel('Explore requires fixture sign-in')
        else
          FutureBuilder<Catalog>(
            future: catalog!,
            builder: (context, snapshot) {
              if (snapshot.connectionState != ConnectionState.done) {
                return loadingContent();
              }
              if (snapshot.hasError) {
                return failedContent(refresh, error: snapshot.error);
              }
              return _browse(context, snapshot.data!, repo);
            },
          ),
      ],
    );
  }

  Widget _catalogFailure(Object? error) {
    final quota =
        error is FirebaseException && error.code == 'resource-exhausted';
    final stale = error is StaleFeed;
    final query = search.text.trim();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          spacing: 6,
          children: [
            ChoiceChip(
              label: Text(afterglowText(context, 'All types')),
              selected: kind == null,
              onSelected: (_) => update(() {
                kind = null;
                category = null;
              }),
            ),
            for (final type in ContentKind.values)
              if (widget.includeCommunity || type != ContentKind.post)
                ChoiceChip(
                  label: Text(afterglowText(context, '${type.label}s')),
                  selected: kind == type,
                  onSelected: (selected) => update(() {
                    kind = selected ? type : null;
                    if (kind != ContentKind.place) category = null;
                    if (kind == ContentKind.post) destination = null;
                  }),
                ),
          ],
        ),
        const SizedBox(height: 38),
        Text(
          query.isEmpty
              ? afterglowText(context, 'Browse catalog')
              : '${afterglowText(context, 'Results for')} “$query”',
          style: Theme.of(context).textTheme.headlineSmall,
        ),
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 56),
          child: Center(
            child: Column(
              children: [
                const CircleAvatar(radius: 32, child: Icon(Icons.info_outline)),
                const SizedBox(height: 16),
                Text(
                  afterglowText(
                    context,
                    quota
                        ? 'Quota unavailable'
                        : stale
                        ? 'This feed changed'
                        : 'Could not load content',
                  ),
                  style: Theme.of(context).textTheme.titleLarge,
                ),
                const SizedBox(height: 6),
                Text(
                  afterglowText(
                    context,
                    quota
                        ? 'Try again after service access resets.'
                        : stale
                        ? 'Refresh to see the current release.'
                        : 'Check the connection and try again.',
                  ),
                ),
                if (!quota) ...[
                  const SizedBox(height: 16),
                  FilledButton(
                    onPressed: refresh,
                    child: Text(afterglowText(context, 'Retry')),
                  ),
                ],
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _searchField() => TextField(
    controller: search,
    focusNode: widget.searchFocus,
    onChanged: (_) {
      if (widget.includeCommunity) {
        update(() {});
        return;
      }
      debounce?.cancel();
      debounce = Timer(const Duration(milliseconds: 220), () => update(() {}));
    },
    decoration: InputDecoration(
      labelText: afterglowText(
        context,
        widget.includeCommunity
            ? 'Search places, guides and posts'
            : 'Search places and guides',
      ),
      prefixIcon: const Icon(Icons.search),
      suffixIcon: search.text.trim().isEmpty
          ? null
          : IconButton(
              tooltip: afterglowText(context, 'Clear search'),
              onPressed: () => update(search.clear),
              icon: const Icon(Icons.close),
            ),
    ),
  );

  Widget _browse(BuildContext context, Catalog data, DiscoveryRepository repo) {
    final q = search.text.trim();
    final active =
        q.isNotEmpty || kind != null || destination != null || category != null;
    final theme = Theme.of(context);
    final types = data.places.map((place) => place.category).toSet().toList()
      ..sort();
    final destinations = {
      for (final item in data.destinations) item['id']: item['name'] as String,
    };
    bool includes(ContentCard card) =>
        (kind == null || card.ref.kind == kind) &&
        (destination == null || card.data['destinationId'] == destination) &&
        (category == null || card.category == category) &&
        matchesSearch(q, [
          card.title,
          card.category,
          card.description,
          if (card.data['address'] case final String address) address,
          destinations[card.data['destinationId']] ?? '',
          ...(card.data['searchAliases'] as List? ?? const [])
              .whereType<String>(),
        ]);
    final matches = [
      ...data.places.where(includes),
      ...data.guides.where(includes),
    ];
    final showFeature =
        afterglowEnabled && q.isEmpty && kind == null && destination == null;
    Future<void> openManualFinder() async {
      final choice = await showDialog<ContentRef>(
        context: context,
        builder: (_) => _ManualPlaceFinder(data.places),
      );
      if (context.mounted &&
          mounted &&
          widget.repo == repo &&
          choice != null) {
        await _openDiscoveryCard(context, repo, choice);
      }
    }

    if (afterglowEnabled && showFeature) {
      final singapore = data.destinations
          .where((item) => item['id'] == 'singapore')
          .firstOrNull;
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _v6ExploreHero(
            context,
            types: types,
            onOpenDestination: singapore == null
                ? null
                : () => context.go('/explore/destination/singapore'),
            onOpenManualFinder: widget.includeCommunity
                ? openManualFinder
                : null,
          ),
          const SizedBox(height: AfterglowSpace.section),
          _v6PlacesShowcase(
            context,
            repo: repo,
            data: data,
            onViewAll: singapore == null
                ? null
                : () => context.go('/explore/destination/singapore'),
          ),
          const SizedBox(height: AfterglowSpace.section),
          _v6InterestBar(context, types),
          const SizedBox(height: AfterglowSpace.section),
          if (data.guides.isNotEmpty) ...[
            TodayContentGrid(
              repo,
              data.guides.take(3).toList(),
              heading: 'Featured guides',
            ),
            const SizedBox(height: AfterglowSpace.section),
          ],
          if (widget.includeCommunity) ...[
            _FirstTripStories(repo),
            const SizedBox(height: AfterglowSpace.xxl),
          ],
          if (data.notice != null)
            SelectableText(data.notice!, style: theme.textTheme.bodySmall),
        ],
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (afterglowEnabled) ...[
          Text(
            afterglowText(context, 'Search'),
            key: const ValueKey('page-Explore'),
            style: theme.textTheme.displaySmall,
          ),
          const SizedBox(height: 4),
          Text(
            afterglowText(context, 'Find places and guides for your next trip.'),
            style: TextStyle(color: theme.colorScheme.onSurfaceVariant),
          ),
          const SizedBox(height: 16),
          _searchField(),
          const SizedBox(height: 10),
        ],
        if (afterglowEnabled && widget.includeCommunity)
          Align(
            alignment: Alignment.centerLeft,
            child: TextButton.icon(
              onPressed: openManualFinder,
              icon: const Icon(Icons.search),
              label: Text(afterglowText(context, 'Find a place manually')),
            ),
          ),
        Wrap(
          runSpacing: 0,
          spacing: 6,
          children: [
            ChoiceChip(
              label: Text(afterglowText(context, 'All types')),
              selected: kind == null,
              onSelected: (_) => update(() {
                kind = null;
                category = null;
              }),
            ),
            for (final type in ContentKind.values)
              if (widget.includeCommunity || type != ContentKind.post)
                ChoiceChip(
                  label: Text(afterglowText(context, '${type.label}s')),
                  selected: kind == type,
                  onSelected: (selected) => update(() {
                    kind = selected ? type : null;
                    if (kind != null && kind != ContentKind.place) {
                      category = null;
                    }
                    if (kind == ContentKind.post) destination = null;
                  }),
                ),
            if (!showFeature && (kind == null || kind == ContentKind.place))
              for (final type in types)
                FilterChip(
                  label: Text(type),
                  selected: category == type,
                  onSelected: (on) => update(() => category = on ? type : null),
                ),
            if (destination != null)
              InputChip(
                label: Text(destinations[destination] ?? 'Destination'),
                onDeleted: () => update(() => destination = null),
              ),
            IconButton(
              tooltip: afterglowText(context, 'Refresh Explore'),
              onPressed: refresh,
              icon: const Icon(Icons.refresh),
            ),
          ],
        ),
        const SizedBox(height: 14),
        if (!showFeature && data.notice != null) ...[
          Semantics(
            label: data.notice,
            child: SelectableText(
              data.notice!,
              style: theme.textTheme.bodySmall,
            ),
          ),
          const SizedBox(height: 12),
        ],
        if (!active || showFeature) ...[
          if (!showFeature) ...[
            Text('Featured destination', style: theme.textTheme.headlineSmall),
            const SizedBox(height: 10),
          ],
          if (data.destinations.isEmpty)
            const StatePanel('No destinations in this release'),
          for (final item in data.destinations) ...[
            if (showFeature && item['id'] == 'singapore')
              _SingaporeFeature(
                item,
                () => MediaQuery.sizeOf(context).width >= Editorial.wide
                    ? context.go('/explore/destination/singapore')
                    : update(() => destination = 'singapore'),
              )
            else
              _Destination(
                item,
                () => update(() => destination = item['id'] as String),
              ),
            const SizedBox(height: 20),
          ],
          if (showFeature) ...[
            Text(
              afterglowText(context, 'Explore by interest'),
              style: theme.textTheme.headlineSmall,
            ),
            const SizedBox(height: 6),
            Wrap(
              spacing: 8,
              runSpacing: 6,
              children: [
                ChoiceChip(
                  label: Text(afterglowText(context, 'All interests')),
                  selected: category == null,
                  onSelected: (_) => update(() => category = null),
                ),
                for (final type in types)
                  FilterChip(
                    label: Text(afterglowText(context, type)),
                    selected: category == type,
                    onSelected: (on) =>
                        update(() => category = on ? type : null),
                  ),
              ],
            ),
            const SizedBox(height: 20),
            _placesSection(repo, data, theme, featured: true),
            const SizedBox(height: 22),
          ],
          if (showFeature && data.guides.isNotEmpty)
            TodayContentGrid(
              repo,
              data.guides.take(3).toList(),
              heading: 'Featured guides',
            )
          else ...[
            Text('Guide catalog', style: theme.textTheme.headlineSmall),
            const SizedBox(height: 10),
            if (data.guides.isEmpty)
              const StatePanel('No guides in this release'),
            _CardGrid(repo, data.guides),
          ],
          if (showFeature && widget.includeCommunity) ...[
            const SizedBox(height: 24),
            _FirstTripStories(repo),
          ],
          if (showFeature && data.notice != null) ...[
            const SizedBox(height: 22),
            SelectableText(data.notice!, style: theme.textTheme.bodySmall),
          ],
          if (!showFeature) ...[
            const SizedBox(height: 22),
            _placesSection(repo, data, theme),
          ],
        ] else ...[
          Text(
            afterglowText(
              context,
              q.isEmpty ? 'Browse catalog' : 'Search results',
            ),
            style: theme.textTheme.headlineSmall,
          ),
          const SizedBox(height: 10),
          if (includesPosts && searchPosts != null)
            loadContent(
              searchPosts!,
              refresh,
              (page) => Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    afterglowText(
                      context,
                      'Post search covers the latest feed page.',
                    ),
                    style: TextStyle(
                      color: Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                  ),
                  const SizedBox(height: 8),
                  _results(repo, [
                    ...matches,
                    ...page.items.where(
                      (card) => matchesSearch(q, [card.title]),
                    ),
                  ]),
                ],
              ),
            )
          else
            _results(repo, matches),
        ],
      ],
    );
  }

  Widget _placesSection(
    DiscoveryRepository repo,
    Catalog data,
    ThemeData theme, {
    bool featured = false,
  }) {
    final candidates = data.places
        .where(
          (place) =>
              !featured || category == null || place.category == category,
        )
        .toList();
    final ordered = afterglowEnabled
        ? [
            ...candidates.where(
              (place) => SingaporePhoto.places.containsKey(place.ref.id),
            ),
            ...candidates.where(
              (place) => !SingaporePhoto.places.containsKey(place.ref.id),
            ),
          ]
        : candidates;
    final cards = ordered.take(featured ? 6 : visible).toList();
    if (featured && cards.isNotEmpty) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [TodayContentGrid(repo, cards, heading: 'Places to explore')],
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('Places to explore', style: theme.textTheme.headlineSmall),
        const SizedBox(height: 10),
        if (cards.isEmpty)
          StatePanel(
            data.places.isEmpty
                ? 'No places in this release'
                : 'No places for this interest',
          )
        else
          _CardGrid(repo, cards),
        if (ordered.length > visible) _more(),
      ],
    );
  }

  Widget _results(DiscoveryRepository repo, List<ContentCard> cards) =>
      cards.isEmpty
      ? afterglowEnabled
            ? Padding(
                padding: const EdgeInsets.symmetric(vertical: 44),
                child: Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      CircleAvatar(
                        radius: 32,
                        backgroundColor: Theme.of(context)
                            .colorScheme
                            .surfaceContainerHighest,
                        child: Icon(
                          Icons.search,
                          color: Theme.of(context).colorScheme.onSurfaceVariant,
                        ),
                      ),
                      const SizedBox(height: 18),
                      Text(
                        afterglowText(context, 'No matching content'),
                        style: Theme.of(context).textTheme.titleLarge,
                      ),
                      const SizedBox(height: 8),
                      Text(
                        afterglowText(
                          context,
                          'Try another search or clear the filters.',
                        ),
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          color: Theme.of(context).colorScheme.onSurfaceVariant,
                        ),
                      ),
                      const SizedBox(height: 18),
                      OutlinedButton(
                        onPressed: clearFilters,
                        child: Text(afterglowText(context, 'Clear filters')),
                      ),
                    ],
                  ),
                ),
              )
            : StatePanel(
                afterglowText(context, 'No matching content'),
                message: afterglowText(
                  context,
                  'Try another search or clear the filters.',
                ),
                action: OutlinedButton(
                  onPressed: clearFilters,
                  child: Text(afterglowText(context, 'Clear filters')),
                ),
              )
      : Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (afterglowEnabled && kind == ContentKind.guide)
              _GuideResults(repo, cards.take(visible).toList())
            else
              _CardGrid(repo, cards.take(visible).toList()),
            if (cards.length > visible) _more(),
          ],
        );

  void clearFilters() => update(() {
    search.clear();
    kind = null;
    category = null;
    destination = null;
  });

  Widget _v6FullBleedExplore(
    BuildContext context,
    Catalog data,
    DiscoveryRepository repo,
  ) {
    final theme = Theme.of(context);
    final width = MediaQuery.sizeOf(context).width;
    final compact = AfterglowLayout.isCompact(width);
    final horizontal = compact ? 20.0 : (width >= 1400 ? 112.0 : 32.0);
    final types = data.places.map((place) => place.category).toSet().toList()
      ..sort();
    final singapore = data.destinations
        .where((item) => item['id'] == 'singapore')
        .firstOrNull;
    Future<void> openManualFinder() async {
      final choice = await showDialog<ContentRef>(
        context: context,
        builder: (_) => _ManualPlaceFinder(data.places),
      );
      if (context.mounted &&
          mounted &&
          widget.repo == repo &&
          choice != null) {
        await _openDiscoveryCard(context, repo, choice);
      }
    }

    return ListView(
      padding: EdgeInsets.only(bottom: compact ? 32 : 48),
      children: [
        _v6ExploreHero(
          context,
          types: types,
          onOpenDestination: singapore == null
              ? null
              : () => context.go('/explore/destination/singapore'),
          onOpenManualFinder: widget.includeCommunity ? openManualFinder : null,
        ),
        Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(
              maxWidth: AfterglowLayout.maxContentWidth + 224,
            ),
            child: Padding(
              padding: EdgeInsets.fromLTRB(
                horizontal,
                compact ? 18 : 26,
                horizontal,
                0,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _v6PlacesShowcase(
                    context,
                    repo: repo,
                    data: data,
                    onViewAll: singapore == null
                        ? null
                        : () => context.go('/explore/destination/singapore'),
                  ),
                  SizedBox(height: compact ? 20 : 28),
                  _v6InterestBar(context, types),
                  SizedBox(height: compact ? 28 : 36),
                  if (data.guides.isNotEmpty) ...[
                    TodayContentGrid(
                      repo,
                      data.guides.take(3).toList(),
                      heading: 'Featured guides',
                    ),
                    const SizedBox(height: 32),
                  ],
                  if (widget.includeCommunity) ...[
                    _FirstTripStories(repo),
                    const SizedBox(height: 24),
                  ],
                  if (data.notice != null)
                    SelectableText(
                      data.notice!,
                      style: theme.textTheme.bodySmall,
                    ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _v6ExploreHero(
    BuildContext context, {
    required List<String> types,
    required VoidCallback? onOpenDestination,
    required VoidCallback? onOpenManualFinder,
  }) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    final dark = theme.brightness == Brightness.dark;
    final width = MediaQuery.sizeOf(context).width;
    final compact = AfterglowLayout.isCompact(width);
    final vi = afterglowVietnamese(context);
    final headline = vi
        ? 'Khám phá\nchuyến đi mới.'
        : 'Discover your\nnext journey.';
    final subtitle = vi
        ? 'Đi xa hơn, trải nghiệm sâu hơn. Tìm nơi chốn và những câu chuyện đáng nhớ.'
        : 'Go further, experience deeper. Find places and stories worth returning to.';
    final eyebrow = vi ? 'TRIPMATE / KHÁM PHÁ' : 'TRIPMATE / EXPLORE';
    final photo = SingaporePhoto.marina;

    if (compact) {
      return SizedBox(
        height: 256,
        width: double.infinity,
        child: Stack(
          fit: StackFit.expand,
          children: [
            Image.asset(
              'assets/coastal/${photo.asset}.webp',
              fit: BoxFit.cover,
              alignment: Alignment.topCenter,
              semanticLabel: photo.title,
              errorBuilder: (_, _, _) =>
                  ColoredBox(color: colors.secondaryContainer),
            ),
            DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [
                    Colors.black.withValues(alpha: 0.08),
                    Colors.black.withValues(alpha: 0.42),
                    Colors.black.withValues(alpha: 0.72),
                  ],
                  stops: const [0.0, 0.46, 1.0],
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 28, 20, 18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              headline,
                              key: const ValueKey('page-Explore'),
                              style: theme.textTheme.headlineLarge?.copyWith(
                                color: Colors.white,
                                fontSize: 31,
                                height: 1.08,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              vi
                                  ? 'Đi xa hơn, trải nghiệm sâu hơn.'
                                  : 'Go further, experience deeper.',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: theme.textTheme.bodyMedium?.copyWith(
                                color: Colors.white.withValues(alpha: 0.92),
                              ),
                            ),
                          ],
                        ),
                      ),
                      if (onOpenManualFinder != null) ...[
                        const SizedBox(width: 10),
                        _V6CircleAction(
                          tooltip: afterglowText(
                            context,
                            'Find a place manually',
                          ),
                          icon: Icons.camera_alt_outlined,
                          onPressed: onOpenManualFinder,
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 14),
                  Row(
                    children: [
                      Expanded(child: _v6SearchCapsule(context)),
                      const SizedBox(width: 8),
                      _v6FilterPopover(context, types),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      );
    }

    final wash = dark ? const Color(0xff241C1B) : const Color(0xffFCEEE6);
    final horizontal = width >= 1200 ? 32.0 : 20.0;
    return Container(
      width: double.infinity,
      constraints: const BoxConstraints(minHeight: 398),
      color: wash,
      child: Stack(
        children: [
          Positioned(
            top: 0,
            bottom: 0,
            right: 0,
            width: (width * 0.58).clamp(520.0, 960.0),
            child: Image.asset(
              'assets/coastal/${photo.asset}.webp',
              fit: BoxFit.cover,
              alignment: Alignment.topCenter,
              semanticLabel: photo.title,
              errorBuilder: (_, _, _) => ColoredBox(color: wash),
            ),
          ),
          Positioned.fill(
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.centerLeft,
                  end: Alignment.centerRight,
                  colors: [
                    wash,
                    wash,
                    wash.withValues(alpha: 0.88),
                    wash.withValues(alpha: 0.0),
                  ],
                  stops: const [0.0, 0.36, 0.46, 0.66],
                ),
              ),
            ),
          ),
          Positioned.fill(
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [
                    theme.scaffoldBackgroundColor.withValues(alpha: 0.0),
                    theme.scaffoldBackgroundColor.withValues(alpha: 0.0),
                    theme.scaffoldBackgroundColor.withValues(alpha: 0.42),
                    theme.scaffoldBackgroundColor,
                  ],
                  stops: const [0.0, 0.72, 0.88, 1.0],
                ),
              ),
            ),
          ),
          Center(
            child: ConstrainedBox(
              constraints: BoxConstraints(
                maxWidth: AfterglowLayout.maxContentWidth + horizontal * 2,
              ),
              child: Padding(
                padding: EdgeInsets.fromLTRB(horizontal, 48, horizontal, 42),
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 532),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Text(
                          eyebrow,
                          style: theme.textTheme.labelMedium?.copyWith(
                            color: colors.primary,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 1.35,
                          ),
                        ),
                        const SizedBox(height: 12),
                        Text(
                          headline,
                          key: const ValueKey('page-Explore'),
                          style: theme.textTheme.displayMedium?.copyWith(
                            fontSize: 58,
                            height: 1.04,
                            fontWeight: FontWeight.w800,
                            letterSpacing: -0.5,
                          ),
                        ),
                        const SizedBox(height: 14),
                        Text(
                          subtitle,
                          style: theme.textTheme.bodyLarge?.copyWith(
                            color: colors.onSurfaceVariant,
                            height: 1.45,
                          ),
                        ),
                        const SizedBox(height: 24),
                        Row(
                          children: [
                            Expanded(
                              child: _v6SearchCapsule(
                                context,
                                trailingFilter: _v6FilterPopover(
                                  context,
                                  types,
                                  embedded: true,
                                ),
                              ),
                            ),
                            if (onOpenManualFinder != null) ...[
                              const SizedBox(width: 10),
                              _V6CircleAction(
                                tooltip: afterglowText(
                                  context,
                                  'Find a place manually',
                                ),
                                icon: Icons.camera_alt_outlined,
                                onPressed: onOpenManualFinder,
                              ),
                            ],
                          ],
                        ),
                        if (category case final active?) ...[
                          const SizedBox(height: 10),
                          InputChip(
                            label: Text(afterglowText(context, active)),
                            selected: true,
                            showCheckmark: false,
                            onDeleted: () => update(() => category = null),
                            deleteButtonTooltipMessage: afterglowText(
                              context,
                              'Clear filter',
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _v6SearchCapsule(BuildContext context, {Widget? trailingFilter}) {
    final colors = Theme.of(context).colorScheme;
    final vi = afterglowVietnamese(context);
    return Container(
      height: 54,
      decoration: BoxDecoration(
        color: colors.surface,
        borderRadius: BorderRadius.circular(AfterglowRadii.pill),
        border: Border.all(color: colors.outlineVariant),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.05),
            blurRadius: 12,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      padding: const EdgeInsets.only(left: 16, right: 6),
      child: Row(
        children: [
          Icon(Icons.search, size: 20, color: colors.onSurfaceVariant),
          const SizedBox(width: 10),
          Expanded(
            child: TextField(
              controller: search,
              focusNode: widget.searchFocus,
              onChanged: (_) {
                if (widget.includeCommunity) {
                  update(() {});
                  return;
                }
                debounce?.cancel();
                debounce = Timer(
                  const Duration(milliseconds: 220),
                  () => update(() {}),
                );
              },
              decoration: InputDecoration(
                hintText: vi ? 'Tìm trong Singapore' : 'Search in Singapore',
                border: InputBorder.none,
                enabledBorder: InputBorder.none,
                focusedBorder: InputBorder.none,
                filled: false,
                isDense: true,
                contentPadding: const EdgeInsets.symmetric(vertical: 12),
              ),
            ),
          ),
          if (search.text.trim().isNotEmpty)
            IconButton(
              tooltip: afterglowText(context, 'Clear search'),
              onPressed: () => update(search.clear),
              icon: const Icon(Icons.close, size: 18),
            ),
          ?trailingFilter,
        ],
      ),
    );
  }

  Widget _v6FilterPopover(
    BuildContext context,
    List<String> types, {
    bool embedded = false,
  }) {
    final colors = Theme.of(context).colorScheme;
    final vi = afterglowVietnamese(context);
    return PopupMenuButton<String>(
      tooltip: vi ? 'Lọc theo sở thích' : 'Filter by interest',
      offset: const Offset(0, 48),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AfterglowRadii.popover),
        side: BorderSide(color: colors.outlineVariant),
      ),
      color: colors.surface,
      elevation: 8,
      onSelected: (value) {
        if (value == '__all__') {
          update(() => category = null);
        } else {
          update(() => category = value);
        }
      },
      itemBuilder: (context) => [
        PopupMenuItem<String>(
          value: '__all__',
          child: Row(
            children: [
              Expanded(
                child: Text(
                  afterglowText(context, 'All interests'),
                  style: TextStyle(
                    fontWeight: category == null
                        ? FontWeight.w700
                        : FontWeight.w500,
                    color: category == null ? colors.primary : colors.onSurface,
                  ),
                ),
              ),
              if (category == null)
                Icon(Icons.check, size: 18, color: colors.primary),
            ],
          ),
        ),
        for (final type in types)
          PopupMenuItem<String>(
            value: type,
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    afterglowText(context, type),
                    style: TextStyle(
                      fontWeight: category == type
                          ? FontWeight.w700
                          : FontWeight.w500,
                      color: category == type
                          ? colors.primary
                          : colors.onSurface,
                    ),
                  ),
                ),
                if (category == type)
                  Icon(Icons.check, size: 18, color: colors.primary),
              ],
            ),
          ),
      ],
      child: Container(
        width: embedded ? 38 : 48,
        height: embedded ? 38 : 48,
        decoration: BoxDecoration(
          color: category != null ? colors.secondaryContainer : colors.surface,
          shape: BoxShape.circle,
          border: embedded ? null : Border.all(color: colors.outlineVariant),
        ),
        child: Icon(
          Icons.tune,
          size: 19,
          color: category != null ? colors.primary : colors.onSurface,
        ),
      ),
    );
  }

  Widget _v6PlacesShowcase(
    BuildContext context, {
    required DiscoveryRepository repo,
    required Catalog data,
    required VoidCallback? onViewAll,
  }) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    final vi = afterglowVietnamese(context);
    final width = MediaQuery.sizeOf(context).width;
    final compact = AfterglowLayout.isCompact(width);
    final candidates = data.places
        .where((place) => category == null || place.category == category)
        .toList();
    final ordered = [
      ...candidates.where(
        (place) => SingaporePhoto.places.containsKey(place.ref.id),
      ),
      ...candidates.where(
        (place) => !SingaporePhoto.places.containsKey(place.ref.id),
      ),
    ];
    final cards = ordered.take(compact ? 6 : 4).toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                vi ? 'Địa điểm tại Singapore' : 'Places in Singapore',
                style: compact
                    ? theme.textTheme.headlineSmall?.copyWith(fontSize: 20)
                    : theme.textTheme.headlineSmall,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
            ),
            if (onViewAll != null)
              TextButton(
                onPressed: onViewAll,
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      vi ? 'Xem tất cả' : 'View all',
                      style: TextStyle(
                        color: colors.primary,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(width: 2),
                    Icon(Icons.chevron_right, size: 18, color: colors.primary),
                  ],
                ),
              ),
          ],
        ),
        const SizedBox(height: 16),
        if (cards.isEmpty)
          StatePanel(
            afterglowText(
              context,
              data.places.isEmpty
                  ? 'No places in this release'
                  : 'No places for this interest',
            ),
          )
        else if (compact)
          SizedBox(
            height: 172,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              itemCount: cards.length,
              separatorBuilder: (_, _) => const SizedBox(width: 14),
              itemBuilder: (context, index) => SizedBox(
                width: 264,
                child: _V6PlacePhotoTile(repo: repo, card: cards[index]),
              ),
            ),
          )
        else
          LayoutBuilder(
            builder: (context, constraints) {
              final columns = constraints.maxWidth >= 960
                  ? 4
                  : constraints.maxWidth >= 640
                  ? 2
                  : 1;
              const gap = 20.0;
              final tileWidth =
                  (constraints.maxWidth - gap * (columns - 1)) / columns;
              return Wrap(
                spacing: gap,
                runSpacing: gap,
                children: [
                  for (final card in cards)
                    SizedBox(
                      width: tileWidth,
                      height: 196,
                      child: _V6PlacePhotoTile(repo: repo, card: card),
                    ),
                ],
              );
            },
          ),
      ],
    );
  }

  Widget _v6InterestBar(BuildContext context, List<String> types) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    final vi = afterglowVietnamese(context);
    final compact = AfterglowLayout.isCompact(MediaQuery.sizeOf(context).width);
    IconData iconFor(String? interest) => switch (interest?.toLowerCase()) {
      null => Icons.explore_outlined,
      'outdoors' => Icons.terrain_outlined,
      'culture' => Icons.public_outlined,
      'food' => Icons.restaurant_outlined,
      'waterfront' => Icons.location_on_outlined,
      _ => Icons.place_outlined,
    };
    final items = <({String? value, String label})>[
      (value: null, label: vi ? 'Tất cả' : 'All'),
      for (final type in types)
        (value: type, label: afterglowText(context, type)),
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          vi ? 'Gợi ý theo sở thích' : 'Explore by interest',
          style: compact
              ? theme.textTheme.headlineSmall?.copyWith(fontSize: 20)
              : theme.textTheme.headlineSmall,
        ),
        const SizedBox(height: 14),
        if (compact)
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                for (var i = 0; i < items.length; i++) ...[
                  if (i > 0) const SizedBox(width: 8),
                  _V6InterestTile(
                    label: items[i].label,
                    icon: iconFor(items[i].value),
                    selected: category == items[i].value,
                    onTap: () => update(() => category = items[i].value),
                  ),
                ],
              ],
            ),
          )
        else
          Wrap(
            spacing: 12,
            runSpacing: 10,
            children: [
              for (final item in items)
                ChoiceChip(
                  showCheckmark: false,
                  avatar: Icon(
                    iconFor(item.value),
                    size: 17,
                    color: category == item.value
                        ? colors.primary
                        : colors.onSurfaceVariant,
                  ),
                  label: Text(
                    item.label,
                    style: TextStyle(
                      color: category == item.value
                          ? colors.primary
                          : colors.onSurface,
                      fontWeight: category == item.value
                          ? FontWeight.w700
                          : FontWeight.w600,
                    ),
                  ),
                  selected: category == item.value,
                  onSelected: (_) => update(() => category = item.value),
                ),
            ],
          ),
      ],
    );
  }

  Widget _more() => TextButton(
    onPressed: () => setState(() => visible += 20),
    child: const Text('Show more'),
  );
}

class _V6CircleAction extends StatelessWidget {
  const _V6CircleAction({
    required this.tooltip,
    required this.icon,
    required this.onPressed,
  });

  final String tooltip;
  final IconData icon;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Tooltip(
      message: tooltip,
      excludeFromSemantics: true,
      child: Material(
        color: colors.surface,
        shape: CircleBorder(side: BorderSide(color: colors.outlineVariant)),
        elevation: 1,
        child: InkWell(
          onTap: onPressed,
          customBorder: const CircleBorder(),
          child: SizedBox(
            width: 46,
            height: 46,
            child: Center(
              child: Icon(
                icon,
                size: 20,
                color: colors.onSurface,
                semanticLabel: tooltip,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _V6InterestTile extends StatelessWidget {
  const _V6InterestTile({
    required this.label,
    required this.icon,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final IconData icon;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Semantics(
      selected: selected,
      button: true,
      label: label,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: SizedBox(
          width: 63,
          child: Column(
            children: [
              AnimatedContainer(
                duration: AfterglowMotion.of(context, AfterglowMotion.feedback),
                width: 54,
                height: 54,
                decoration: BoxDecoration(
                  color: selected ? colors.secondaryContainer : colors.surface,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(
                    color: selected
                        ? colors.secondaryContainer
                        : colors.outlineVariant,
                  ),
                ),
                child: Icon(
                  icon,
                  size: 22,
                  color: selected ? colors.primary : colors.onSurface,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                  color: selected ? colors.primary : colors.onSurfaceVariant,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _V6PlacePhotoTile extends StatefulWidget {
  const _V6PlacePhotoTile({required this.repo, required this.card});

  final DiscoveryRepository repo;
  final ContentCard card;

  @override
  State<_V6PlacePhotoTile> createState() => _V6PlacePhotoTileState();
}

class _V6PlacePhotoTileState extends State<_V6PlacePhotoTile> {
  late Future<bool> saved = widget.repo.isSaved(widget.card.ref);
  bool pending = false;

  @override
  void didUpdateWidget(covariant _V6PlacePhotoTile oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.repo != widget.repo ||
        oldWidget.card.ref.key != widget.card.ref.key) {
      saved = widget.repo.isSaved(widget.card.ref);
    }
  }

  Future<void> _toggle(bool next) async {
    if (pending) return;
    setState(() => pending = true);
    try {
      await widget.repo.setSaved(widget.card.ref, next);
      if (mounted) setState(() => saved = Future.value(next));
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              afterglowText(
                context,
                'Could not update Saved. Recheck the item and connection.',
              ),
            ),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => pending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final card = widget.card;
    final colors = Theme.of(context).colorScheme;
    final photo = SingaporePhoto.places[card.ref.id];
    return ClipRRect(
      borderRadius: BorderRadius.circular(AfterglowRadii.media),
      child: Material(
        color: colors.surface,
        child: InkWell(
          onTap: () => _openDiscoveryCard(context, widget.repo, card.ref),
          child: Stack(
            fit: StackFit.expand,
            children: [
              if (photo != null)
                Image.asset(
                  'assets/coastal/${photo.asset}-thumb.webp',
                  fit: BoxFit.cover,
                  semanticLabel: card.title,
                  errorBuilder: (_, _, _) =>
                      ColoredBox(color: colors.secondaryContainer),
                )
              else
                ColoredBox(
                  color: colors.secondaryContainer,
                  child: Icon(Icons.place_outlined, color: colors.primary),
                ),
              Positioned.fill(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topCenter,
                      end: Alignment.bottomCenter,
                      colors: [
                        Colors.black.withValues(alpha: 0.04),
                        Colors.black.withValues(alpha: 0.22),
                        Colors.black.withValues(alpha: 0.78),
                      ],
                      stops: const [0.0, 0.45, 1.0],
                    ),
                  ),
                ),
              ),
              Positioned(
                top: 10,
                right: 10,
                child: FutureBuilder<bool>(
                  future: saved,
                  builder: (context, snapshot) {
                    final isSaved = snapshot.data ?? false;
                    final label =
                        '${isSaved ? 'Remove saved' : 'Save'} ${card.title}';
                    return Tooltip(
                      message: label,
                      excludeFromSemantics: true,
                      child: Material(
                        color: colors.surface.withValues(alpha: 0.94),
                        shape: const CircleBorder(),
                        child: InkWell(
                          onTap: pending ? null : () => _toggle(!isSaved),
                          customBorder: const CircleBorder(),
                          child: SizedBox(
                            width: 40,
                            height: 40,
                            child: Center(
                              child: Icon(
                                isSaved
                                    ? Icons.bookmark
                                    : Icons.bookmark_border,
                                size: 19,
                                color: isSaved
                                    ? colors.primary
                                    : colors.onSurface,
                                semanticLabel: label,
                              ),
                            ),
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
              Positioned(
                left: 14,
                right: 14,
                bottom: 12,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      card.title,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 16.5,
                        height: 1.18,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      afterglowText(context, card.category),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        color: Colors.white.withValues(alpha: 0.88),
                        fontSize: 12,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ManualPlaceFinder extends StatefulWidget {
  const _ManualPlaceFinder(this.places);
  final List<ContentCard> places;

  @override
  State<_ManualPlaceFinder> createState() => _ManualPlaceFinderState();
}

class _ManualPlaceFinderState extends State<_ManualPlaceFinder> {
  String query = '';
  ContentRef? selected;
  final searchController = TextEditingController();

  @override
  void dispose() {
    searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final matches = widget.places
        .where(
          (place) => matchesSearch(query, [
            place.title,
            place.category,
            place.description,
            if (place.data['address'] case final String address) address,
            ...(place.data['searchAliases'] as List? ?? const [])
                .whereType<String>(),
          ]),
        )
        .toList();
    return AlertDialog(
      title: Text(afterglowText(context, 'Find a place manually')),
      content: SizedBox(
        width: 460,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              afterglowText(
                context,
                'Search the place catalog by name, category or address.',
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: searchController,
              autofocus: true,
              onChanged: (value) => setState(() => query = value),
              decoration: InputDecoration(
                labelText: afterglowText(context, 'Search places'),
                prefixIcon: const Icon(Icons.search),
              ),
            ),
            const SizedBox(height: 10),
            Flexible(
              child: matches.isEmpty
                  ? Center(
                      child: Text(afterglowText(context, 'No matching places')),
                    )
                  : ListView.builder(
                      shrinkWrap: true,
                      itemCount: matches.length,
                      itemBuilder: (context, index) {
                        final place = matches[index];
                        return Semantics(
                          selected: selected?.key == place.ref.key,
                          child: ListTile(
                            title: Text(place.title),
                            subtitle: Text(place.category),
                            selected: selected?.key == place.ref.key,
                            trailing: selected?.key == place.ref.key
                                ? const Icon(Icons.check_circle_outline)
                                : null,
                            onTap: () => setState(() => selected = place.ref),
                          ),
                        );
                      },
                    ),
            ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: Text(afterglowText(context, 'Cancel')),
        ),
        FilledButton(
          onPressed:
              selected == null ||
                  !matches.any((place) => place.ref.key == selected!.key)
              ? null
              : () => Navigator.pop(context, selected),
          child: Text(afterglowText(context, 'Open selected place')),
        ),
      ],
    );
  }
}

class _GuideResults extends StatefulWidget {
  const _GuideResults(this.repo, this.cards);
  final DiscoveryRepository repo;
  final List<ContentCard> cards;

  @override
  State<_GuideResults> createState() => _GuideResultsState();
}

class _GuideResultsState extends State<_GuideResults> {
  late Future<Map<String, bool>> states = load();

  Future<Map<String, bool>> load() {
    final refs = widget.cards.map((card) => card.ref).toList();
    final repo = widget.repo;
    if (repo is FirestoreDiscovery) return repo.savedStates(refs);
    return Future.wait(refs.map(repo.isSaved)).then(
      (values) => {
        for (var i = 0; i < refs.length; i++) refs[i].key: values[i],
      },
    );
  }

  @override
  void didUpdateWidget(covariant _GuideResults oldWidget) {
    super.didUpdateWidget(oldWidget);
    final oldKeys = oldWidget.cards.map((card) => card.ref.key).join('\u0000');
    final newKeys = widget.cards.map((card) => card.ref.key).join('\u0000');
    if (oldWidget.repo != widget.repo || oldKeys != newKeys) states = load();
  }

  @override
  Widget build(BuildContext context) {
    final photos = widget.cards
        .map((card) => SingaporePhoto.guideCovers[card.ref.id])
        .whereType<SingaporePhoto>()
        .toSet();
    return ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 716),
      child: Column(
        children: [
          FutureBuilder<Map<String, bool>>(
            future: states,
            builder: (context, snapshot) {
              if (!snapshot.hasError) return const SizedBox.shrink();
              return Semantics(
                liveRegion: true,
                child: Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Row(
                    children: [
                      const Expanded(
                        child: Text(
                          'Could not load saved status. Check your connection and try again.',
                        ),
                      ),
                      TextButton(
                        onPressed: () => setState(() {
                          states = load();
                        }),
                        child: const Text('Retry saved status'),
                      ),
                    ],
                  ),
                ),
              );
            },
          ),
          for (final (index, card) in widget.cards.indexed) ...[
            if (index > 0) const Divider(height: 1),
            _GuideResultRow(
              key: ValueKey(card.ref.key),
              repo: widget.repo,
              card: card,
              states: states,
              retry: () => setState(() {
                states = load();
              }),
            ),
          ],
          if (photos.isNotEmpty) const SizedBox.shrink(),
        ],
      ),
    );
  }
}

class _GuideResultRow extends StatefulWidget {
  const _GuideResultRow({
    required this.repo,
    required this.card,
    required this.states,
    required this.retry,
    super.key,
  });
  final DiscoveryRepository repo;
  final ContentCard card;
  final Future<Map<String, bool>> states;
  final VoidCallback retry;

  @override
  State<_GuideResultRow> createState() => _GuideResultRowState();
}

class _GuideResultRowState extends State<_GuideResultRow> {
  late Future<bool> saved = fromBatch();
  bool pending = false;

  Future<bool> fromBatch() =>
      widget.states.then((values) => values[widget.card.ref.key]!);

  @override
  void didUpdateWidget(covariant _GuideResultRow oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.repo != widget.repo ||
        oldWidget.card.ref.key != widget.card.ref.key ||
        oldWidget.states != widget.states) {
      saved = fromBatch();
    }
  }

  Future<void> toggle(bool value) async {
    if (pending) return;
    final repo = widget.repo;
    final ref = widget.card.ref;
    setState(() => pending = true);
    try {
      await repo.setSaved(ref, value);
      if (mounted && repo == widget.repo && ref.key == widget.card.ref.key) {
        setState(() {
          saved = Future.value(value);
        });
      }
    } catch (_) {
      if (mounted && repo == widget.repo && ref.key == widget.card.ref.key) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              'Could not update Saved. Check your connection and try again.',
            ),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => pending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final card = widget.card;
    final photo = SingaporePhoto.guideCovers[card.ref.id];
    return ListTile(
      contentPadding: const EdgeInsets.symmetric(vertical: 4),
      leading: photo != null
          ? SizedBox(width: 64, child: photo.image(height: 54, thumbnail: true))
          : CircleAvatar(
              backgroundColor: Theme.of(context)
                  .colorScheme
                  .surfaceContainerHighest,
              child: Icon(
                Icons.menu_book_outlined,
                color: Theme.of(context).colorScheme.onSurfaceVariant,
              ),
            ),
      title: Text(card.title),
      subtitle: Text(
        [
          card.ref.kind.label,
          if (card.ref.version.isNotEmpty) card.ref.version,
        ].join(' · '),
      ),
      trailing: FutureBuilder<bool>(
        future: saved,
        builder: (context, snapshot) {
          if (snapshot.connectionState != ConnectionState.done) {
            return const SizedBox(
              width: 48,
              height: 48,
              child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
            );
          }
          if (snapshot.hasError) {
            return IconButton(
              tooltip: 'Retry saved status for ${card.title}',
              onPressed: widget.retry,
              icon: const Icon(Icons.refresh),
            );
          }
          final value = snapshot.requireData;
          final label =
              '${value ? 'Remove saved guide' : 'Save guide'} ${card.title}';
          return Tooltip(
            message: label,
            excludeFromSemantics: true,
            child: IconButton(
              onPressed: pending ? null : () => toggle(!value),
              icon: Icon(
                value ? Icons.bookmark : Icons.bookmark_border,
                semanticLabel: label,
              ),
            ),
          );
        },
      ),
      onTap: () async {
        await _openDiscoveryCard(context, widget.repo, card.ref);
        if (mounted) {
          setState(() {
            saved = widget.repo.isSaved(widget.card.ref);
          });
        }
      },
    );
  }
}

class _SingaporeFeature extends StatelessWidget {
  const _SingaporeFeature(
    this.data,
    this.open, {
    this.photo,
    this.label = 'Featured destination',
    this.title,
    this.description,
    this.minHeight = 272,
    this.contentWidth = 450,
    this.contentPadding = const EdgeInsets.all(28),
    this.labelTitleGap = 8,
    this.titleDescriptionGap = 6,
    this.descriptionButtonGap = 18,
    this.showCredit = true,
    this.uppercaseLabel = false,
    this.showArrow = false,
  });

  final Data data;
  final VoidCallback open;
  final SingaporePhoto? photo;
  final String label;
  final String? title;
  final String? description;
  final double minHeight;
  final double contentWidth;
  final EdgeInsets contentPadding;
  final double labelTitleGap;
  final double titleDescriptionGap;
  final double descriptionButtonGap;
  final bool showCredit;
  final bool uppercaseLabel;
  final bool showArrow;

  @override
  Widget build(BuildContext context) {
    final photo = this.photo ?? SingaporePhoto.places['stb-1016']!;
    final theme = Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(16),
          child: Stack(
            children: [
              Positioned.fill(
                child: Image.asset(
                  'assets/coastal/${photo.asset}.webp',
                  fit: BoxFit.cover,
                  alignment: Alignment.center,
                  semanticLabel: showCredit ? photo.title : photo.attribution,
                  errorBuilder: (_, _, _) =>
                      const ColoredBox(color: Afterglow.ink),
                ),
              ),
              const Positioned.fill(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: [Color(0xed1f2430), Color(0x761f2430)],
                      stops: [.12, 1],
                    ),
                  ),
                ),
              ),
              ConstrainedBox(
                constraints: BoxConstraints(minHeight: minHeight),
                child: Padding(
                  padding: contentPadding,
                  child: Align(
                    alignment: Alignment.centerLeft,
                    child: ConstrainedBox(
                      constraints: BoxConstraints(maxWidth: contentWidth),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            uppercaseLabel
                                ? afterglowText(context, label).toUpperCase()
                                : afterglowText(context, label),
                            style: theme.textTheme.labelLarge?.copyWith(
                              color: Afterglow.peach,
                            ),
                          ),
                          SizedBox(height: labelTitleGap),
                          Text(
                            afterglowText(
                              context,
                              title ?? data['name'] as String,
                            ),
                            style: theme.textTheme.displaySmall?.copyWith(
                              color: Colors.white,
                            ),
                          ),
                          SizedBox(height: titleDescriptionGap),
                          Text(
                            afterglowText(
                              context,
                              description ?? data['description'] as String,
                            ),
                            style: theme.textTheme.bodyLarge?.copyWith(
                              color: Colors.white,
                            ),
                          ),
                          SizedBox(height: descriptionButtonGap),
                          FilledButton(
                            onPressed: open,
                            style: FilledButton.styleFrom(
                              backgroundColor: Afterglow.ivory,
                              foregroundColor: Afterglow.ink,
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                if (showArrow) ...[
                                  const Icon(Icons.arrow_forward, size: 16),
                                  const SizedBox(width: 8),
                                ],
                                Text(
                                  '${afterglowText(context, 'Explore')} ${data['name']}',
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
        if (showCredit)
          Align(
            alignment: Alignment.centerRight,
            child: photo.credits(context),
          ),
      ],
    );
  }
}

class _Destination extends StatelessWidget {
  const _Destination(this.data, this.open);
  final Data data;
  final VoidCallback open;

  @override
  Widget build(BuildContext context) => EditorialPanel(
    padding: const EdgeInsets.all(10),
    child: LayoutBuilder(
      builder: (context, constraints) {
        final wide = constraints.maxWidth >= 620;
        final photo = afterglowEnabled && data['id'] == 'singapore'
            ? SingaporePhoto.marina
            : null;
        final height = wide ? 246.0 : 166.0;
        final image =
            photo?.image(height: height) ??
            BundledImage(data['image'] as String?, height: height);
        final details = Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                data['area'] as String,
                style: TextStyle(
                  color: Theme.of(context).colorScheme.onSurfaceVariant,
                ),
              ),
              Text(
                data['name'] as String,
                style: Theme.of(context).textTheme.headlineLarge,
              ),
              const SizedBox(height: 6),
              Text(data['description'] as String),
              const SizedBox(height: 14),
              FilledButton(
                onPressed: open,
                child: Text(
                  '${afterglowText(context, 'Explore')} ${data['name']}',
                ),
              ),
              if (photo != null) photo.credits(context),
            ],
          ),
        );
        if (data['image'] == null && photo == null) {
          return SizedBox(
            width: double.infinity,
            child: DecoratedBox(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(12),
                gradient: LinearGradient(
                  colors: [
                    Theme.of(context).colorScheme.secondaryContainer,
                    Theme.of(context).colorScheme.surface,
                  ],
                ),
              ),
              child: details,
            ),
          );
        }
        return wide
            ? Row(
                children: [
                  Expanded(flex: 3, child: image),
                  Expanded(flex: 2, child: details),
                ],
              )
            : Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [image, details],
              );
      },
    ),
  );
}

class _CardGrid extends StatelessWidget {
  const _CardGrid(this.repo, this.cards);
  final DiscoveryRepository repo;
  final List<ContentCard> cards;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) {
      final columns = constraints.maxWidth >= 820
          ? 3
          : constraints.maxWidth >= 510
          ? 2
          : 1;
      const gap = 12.0;
      final width = (constraints.maxWidth - gap * (columns - 1)) / columns;
      return Wrap(
        spacing: gap,
        runSpacing: gap,
        children: [
          for (final card in cards)
            SizedBox(
              width: width,
              child: EditorialPanel(
                padding: EdgeInsets.zero,
                child: Material(
                  color: Colors.transparent,
                  child: InkWell(
                    borderRadius: BorderRadius.circular(16),
                    onTap: () => _openDiscoveryCard(context, repo, card.ref),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        if (afterglowEnabled)
                          Stack(
                            children: [
                              ClipRRect(
                                borderRadius: const BorderRadius.vertical(
                                  top: Radius.circular(16),
                                ),
                                child: (card.ref.kind == ContentKind.place
                                        ? SingaporePhoto.forPlace(
                                            card.ref.id,
                                            category: card.category,
                                          )
                                        : SingaporePhoto.forStory(card.title))
                                    .image(height: 152, thumbnail: true),
                              ),
                              Positioned(
                                top: 10,
                                left: 10,
                                child: Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 9,
                                    vertical: 4,
                                  ),
                                  decoration: BoxDecoration(
                                    color: Colors.black.withValues(alpha: .58),
                                    borderRadius: BorderRadius.circular(999),
                                  ),
                                  child: Text(
                                    afterglowText(context, card.ref.kind.label),
                                    style: const TextStyle(
                                      color: Colors.white,
                                      fontSize: 11,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ),
                              ),
                            ],
                          )
                        else if (card.image != null)
                          BundledImage(card.image, height: 134),
                        SizedBox(
                          height: afterglowEnabled ? 74 : null,
                          child: ListTile(
                            dense: afterglowEnabled,
                            title: Text(
                              card.title,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: Theme.of(context).textTheme.titleSmall
                                  ?.copyWith(fontWeight: FontWeight.w700),
                            ),
                            subtitle: Text(
                              [
                                afterglowText(context, card.ref.kind.label),
                                if (card.category.isNotEmpty)
                                  afterglowText(context, card.category),
                                if (card.ref.version.isNotEmpty)
                                  card.ref.version,
                              ].join(' · '),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                            trailing: const Icon(
                              Icons.chevron_right_rounded,
                              size: 18,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
        ],
      );
    },
  );
}
