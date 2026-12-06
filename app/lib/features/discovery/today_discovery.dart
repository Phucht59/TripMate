part of 'screens.dart';

class TodayDiscovery extends StatefulWidget {
  const TodayDiscovery(
    this.repo, {
    this.firstTrip = false,
    this.featuredDestination = false,
    this.onReady,
    super.key,
  });

  final DiscoveryRepository repo;
  final bool firstTrip;
  final bool featuredDestination;
  final VoidCallback? onReady;

  @override
  State<TodayDiscovery> createState() => _TodayDiscoveryState();
}

class TodayGuideSuggestions extends StatefulWidget {
  const TodayGuideSuggestions(this.repo, this.destinationId, {super.key});
  final DiscoveryRepository repo;
  final String destinationId;

  @override
  State<TodayGuideSuggestions> createState() => _TodayGuideSuggestionsState();
}

class _TodayGuideSuggestionsState extends State<TodayGuideSuggestions> {
  late Future<Catalog> catalog = widget.repo.catalog();

  @override
  void didUpdateWidget(covariant TodayGuideSuggestions oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.repo != widget.repo) catalog = widget.repo.catalog();
  }

  @override
  Widget build(BuildContext context) => loadContent(
    catalog,
    () => setState(() {
      catalog = widget.repo.catalog();
    }),
    (data) {
      final guides = data.guides
          .where((card) => card.data['destinationId'] == widget.destinationId)
          .take(3)
          .toList();
      if (guides.isEmpty) return const SizedBox.shrink();
      return TodayContentGrid(
        widget.repo,
        guides,
        destinationId: widget.destinationId,
      );
    },
  );
}

class _FirstTripStoryCover extends StatelessWidget {
  const _FirstTripStoryCover(this.card);
  final ContentCard card;

  @override
  Widget build(BuildContext context) {
    final photo = afterglowMediaEnabled
        ? readUploadedPhotos(card.data['media']).firstOrNull
        : null;
    if (photo != null) {
      return StoryPhoto(
        photo,
        post: card.ref.id,
        thumbnail: true,
        height: 200,
        key: ValueKey((card.ref.id, photo.id)),
      );
    }
    if (card.image != null) return BundledImage(card.image, height: 200);
    return Container(
      height: 200,
      width: double.infinity,
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(14),
      ),
      child: const Icon(Icons.article_outlined, size: 40),
    );
  }
}

class _FirstTripStories extends ConsumerStatefulWidget {
  const _FirstTripStories(this.repo);
  final DiscoveryRepository repo;

  @override
  ConsumerState<_FirstTripStories> createState() => _FirstTripStoriesState();
}

class TodayCommunitySuggestions extends StatelessWidget {
  const TodayCommunitySuggestions(this.repo, {super.key});
  final DiscoveryRepository repo;

  @override
  Widget build(BuildContext context) => _FirstTripStories(repo);
}

class _FirstTripStoriesState extends ConsumerState<_FirstTripStories> {
  late Future<List<ContentCard>> stories = load();

  Future<List<ContentCard>> load() {
    final repo = widget.repo;
    if (repo is FirestoreDiscovery) return repo.recentPosts();
    return repo.posts().then((page) => page.items.take(3).toList());
  }

  void refresh() {
    setState(() {
      stories = load();
    });
  }

  @override
  void didUpdateWidget(covariant _FirstTripStories oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.repo != widget.repo) stories = load();
  }

  @override
  Widget build(BuildContext context) {
    ref.listen(socialRefreshProvider, (_, _) => refresh());
    return loadContent(stories, refresh, (cards) {
      if (cards.isEmpty) {
        return Row(
          children: [
            Expanded(
              child: Text(
                afterglowText(context, 'No published community stories yet.'),
              ),
            ),
            TextButton(
              onPressed: () => context.go('/community'),
              child: Text(afterglowText(context, 'Community')),
            ),
          ],
        );
      }
      return TodayContentGrid(
        widget.repo,
        cards,
        stories: true,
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
      );
    });
  }
}

// Tied to the repository identity so an in-flight save survives a grid rebuild.
final _savedCoordinators = Expando<_SavedCoordinator>();

_SavedCoordinator _savedCoordinator(DiscoveryRepository repo) =>
    _savedCoordinators[repo] ??= _SavedCoordinator();

class _SavedCoordinator extends ChangeNotifier {
  final Set<String> _pending = {};
  StreamSubscription<bool>? _membershipSubscription;
  DiscoveryRepository? _membershipRepo;
  int _membershipClients = 0;
  int _membershipGeneration = 0;
  bool? _membershipAllowed;
  bool _membershipFailed = false;
  int revision = 0;
  String? lastChangedKey;

  bool get membershipAllowed => _membershipAllowed == true;
  bool get membershipRejected =>
      _membershipAllowed == false || _membershipFailed;

  void attachMembership(DiscoveryRepository repo) {
    _membershipClients++;
    if (_membershipClients == 1) _startMembership(repo);
  }

  void detachMembership() {
    if (_membershipClients == 0 || --_membershipClients != 0) return;
    _membershipGeneration++;
    _membershipSubscription?.cancel();
    _membershipSubscription = null;
    _membershipRepo = null;
    _membershipAllowed = null;
    _membershipFailed = false;
  }

  void retryMembership() {
    final repo = _membershipRepo;
    if (repo != null && _membershipClients > 0) _startMembership(repo);
  }

  void _startMembership(DiscoveryRepository repo) {
    final generation = ++_membershipGeneration;
    _membershipSubscription?.cancel();
    _membershipSubscription = null;
    _membershipRepo = repo;
    _membershipAllowed = null;
    _membershipFailed = false;
    if (repo is! MembershipWatchRepository) {
      _membershipAllowed = true;
      return;
    }
    void fail() {
      if (generation != _membershipGeneration || _membershipFailed) return;
      _membershipAllowed = false;
      _membershipFailed = true;
      notifyListeners();
    }

    _membershipSubscription = (repo as MembershipWatchRepository)
        .watchMembershipAccess()
        .listen(
          (allowed) {
            if (generation != _membershipGeneration) return;
            if (_membershipAllowed == allowed && !_membershipFailed) return;
            _membershipAllowed = allowed;
            _membershipFailed = false;
            notifyListeners();
          },
          onError: (Object _) => fail(),
          onDone: fail,
        );
  }

  bool isBusy(String key) => _pending.contains(key);

  bool begin(String key) {
    if (!_pending.add(key)) return false;
    notifyListeners();
    return true;
  }

  void finish(String key) {
    _pending.remove(key);
    lastChangedKey = key;
    revision++;
    notifyListeners();
  }
}

class TodayContentGrid extends StatefulWidget {
  const TodayContentGrid(
    this.repo,
    this.cards, {
    this.stories = false,
    this.mixed = false,
    this.destinationId,
    this.heading,
    this.maxColumns = 3,
    this.showHeading = true,
    this.itemWrapper,
    super.key,
  });
  final DiscoveryRepository repo;
  final List<ContentCard> cards;
  final bool stories;
  final bool mixed;
  final String? destinationId;
  final String? heading;
  final int maxColumns;
  final bool showHeading;
  final Widget Function(ContentCard card, Widget child)? itemWrapper;

  @override
  State<TodayContentGrid> createState() => _TodayContentGridState();
}

class _TodayContentGridState extends State<TodayContentGrid> {
  late Future<Map<String, bool>> states = load();
  int accountGeneration = 0;
  late _SavedCoordinator coordinator;
  late int seenRevision;

  @override
  void initState() {
    super.initState();
    coordinator = _savedCoordinator(widget.repo)..addListener(_savedChanged);
    seenRevision = coordinator.revision;
  }

  void _savedChanged() {
    if (!mounted) return;
    setState(() {
      if (seenRevision != coordinator.revision) {
        seenRevision = coordinator.revision;
        final changed = coordinator.lastChangedKey;
        if (changed != null) {
          final refs = widget.cards.where((card) => card.ref.key == changed);
          if (refs.isNotEmpty) states = _refreshOne(refs.first.ref);
        }
      }
    });
  }

  @override
  void dispose() {
    coordinator.removeListener(_savedChanged);
    super.dispose();
  }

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

  Future<Map<String, bool>> _refreshOne(ContentRef ref) async {
    final previous = states;
    final repo = widget.repo;
    Map<String, bool> current;
    try {
      current = await previous;
    } catch (_) {
      return load();
    }
    final value = await repo.isSaved(ref);
    return {...current, ref.key: value};
  }

  @override
  void didUpdateWidget(covariant TodayContentGrid oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.repo != widget.repo) {
      accountGeneration++;
      coordinator.removeListener(_savedChanged);
      coordinator = _savedCoordinator(widget.repo)..addListener(_savedChanged);
      seenRevision = coordinator.revision;
    }
    if (oldWidget.repo != widget.repo ||
        oldWidget.cards.map((card) => card.ref.key).join('|') !=
            widget.cards.map((card) => card.ref.key).join('|')) {
      states = load();
    }
  }

  Future<void> toggle(ContentRef ref, Map<String, bool> values) async {
    final repo = widget.repo;
    final operation = coordinator;
    if (!operation.begin(ref.key)) return;
    final generation = accountGeneration;
    bool currentAccount() =>
        mounted && generation == accountGeneration && repo == widget.repo;
    final value = !(values[ref.key] ?? false);
    try {
      await repo.setSaved(ref, value);
    } catch (_) {
      if (mounted && currentAccount()) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              afterglowText(
                context,
                'Could not update Saved. Check your connection and try again.',
              ),
            ),
          ),
        );
      }
    } finally {
      operation.finish(ref.key);
    }
  }

  @override
  Widget build(BuildContext context) {
    final places =
        !widget.stories && widget.cards.first.ref.kind == ContentKind.place;
    final photos = widget.cards
        .where((card) => !widget.mixed || card.ref.kind != ContentKind.post)
        .map(
          (card) => (widget.mixed ? card.ref.kind == ContentKind.place : places)
              ? SingaporePhoto.places[card.ref.id]
              : SingaporePhoto.guideCovers[card.ref.id],
        )
        .whereType<SingaporePhoto>()
        .toSet();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (widget.showHeading)
          Row(
            children: [
              Expanded(
                child: Text(
                  afterglowText(
                    context,
                    widget.heading ??
                        (widget.stories
                            ? 'Stories from the road'
                            : places
                            ? 'Places to explore'
                            : widget.destinationId != null
                            ? 'Suggested guides'
                            : 'Ideas for your first trip'),
                  ),
                  style: Theme.of(context).textTheme.headlineSmall,
                ),
              ),
              TextButton(
                onPressed: () => context.go(
                  widget.stories
                      ? '/community'
                      : Uri(
                          path: '/explore',
                          queryParameters: {
                            'type': places ? 'place' : 'guide',
                            if (widget.destinationId != null)
                              'destination': widget.destinationId!,
                          },
                        ).toString(),
                ),
                child: Text(
                  afterglowText(
                    context,
                    widget.stories
                        ? 'Community'
                        : places
                        ? 'View places'
                        : 'View guides',
                  ),
                ),
              ),
            ],
          ),
        if (widget.showHeading) const SizedBox(height: 10),
        FutureBuilder<Map<String, bool>>(
          future: states,
          builder: (context, snapshot) => Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (snapshot.connectionState == ConnectionState.done &&
                  snapshot.hasError)
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        afterglowText(
                          context,
                          'Could not load saved status. Check your connection and try again.',
                        ),
                      ),
                    ),
                    TextButton(
                      onPressed: () => setState(() {
                        states = load();
                      }),
                      child: Text(afterglowText(context, 'Retry saved status')),
                    ),
                  ],
                ),
              LayoutBuilder(
                builder: (context, constraints) {
                  final columns = constraints.maxWidth >= 820
                      ? widget.maxColumns
                      : constraints.maxWidth >= 510
                      ? 2
                      : 1;
                  const gap = 16.0;
                  final width =
                      (constraints.maxWidth - gap * (columns - 1)) / columns;
                  return Wrap(
                    spacing: gap,
                    runSpacing: gap,
                    children: [
                      for (final card in widget.cards)
                        SizedBox(
                          width: width,
                          child: Builder(
                            builder: (context) {
                              final story = widget.mixed
                                  ? card.ref.kind == ContentKind.post
                                  : widget.stories;
                              final cardIsPlace = widget.mixed
                                  ? card.ref.kind == ContentKind.place
                                  : places;
                              final kindLabel = story
                                  ? 'story'
                                  : cardIsPlace
                                  ? 'place'
                                  : 'guide';
                              final content = Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Stack(
                                    children: [
                                      Material(
                                        color: Colors.transparent,
                                        child: InkWell(
                                          onTap: () async {
                                            await _openDiscoveryCard(
                                              context,
                                              widget.repo,
                                              card.ref,
                                            );
                                            if (mounted) {
                                              setState(() {
                                                states = load();
                                              });
                                            }
                                          },
                                          child: story
                                              ? _FirstTripStoryCover(card)
                                              : (cardIsPlace
                                                            ? SingaporePhoto
                                                                  .places[card
                                                                  .ref
                                                                  .id]
                                                            : SingaporePhoto
                                                                  .guideCovers[card
                                                                  .ref
                                                                  .id])
                                                        ?.image(
                                                          height: 200,
                                                          thumbnail: true,
                                                        ) ??
                                                    BundledImage(
                                                      card.image,
                                                      height: 200,
                                                    ),
                                        ),
                                      ),
                                      if (snapshot.connectionState ==
                                              ConnectionState.done &&
                                          snapshot.hasData)
                                        Positioned(
                                          right: 8,
                                          top: 8,
                                          child: Tooltip(
                                            message:
                                                '${afterglowText(context, snapshot.data![card.ref.key] == true ? 'Remove saved' : 'Save')} ${afterglowText(context, kindLabel)} ${card.title}',
                                            excludeFromSemantics: true,
                                            child: IconButton.filledTonal(
                                              onPressed:
                                                  coordinator.isBusy(
                                                    card.ref.key,
                                                  )
                                                  ? null
                                                  : () => toggle(
                                                      card.ref,
                                                      snapshot.data!,
                                                    ),
                                              icon: Icon(
                                                snapshot.data![card.ref.key] ==
                                                        true
                                                    ? Icons.bookmark
                                                    : Icons.bookmark_border,
                                                semanticLabel:
                                                    '${afterglowText(context, snapshot.data![card.ref.key] == true ? 'Remove saved' : 'Save')} ${afterglowText(context, kindLabel)} ${card.title}',
                                              ),
                                            ),
                                          ),
                                        ),
                                    ],
                                  ),
                                  TextButton(
                                    onPressed: () async {
                                      await _openDiscoveryCard(
                                        context,
                                        widget.repo,
                                        card.ref,
                                      );
                                      if (mounted) {
                                        setState(() {
                                          states = load();
                                        });
                                      }
                                    },
                                    style: TextButton.styleFrom(
                                      padding: EdgeInsets.zero,
                                      alignment: Alignment.centerLeft,
                                    ),
                                    child: Text(
                                      card.title,
                                      style: Theme.of(context)
                                          .textTheme
                                          .titleSmall,
                                    ),
                                  ),
                                  Text(
                                    story
                                        ? [
                                            if (card.data['authorName']
                                                case final String name)
                                              name,
                                            if (card.publishedOn.isNotEmpty)
                                              card.publishedOn,
                                            if (card.data['synthetic'] == true)
                                              afterglowText(
                                                context,
                                                'Fictional sandbox post',
                                              ),
                                          ].join(' · ')
                                        : cardIsPlace
                                        ? [
                                            afterglowText(
                                              context,
                                              card.ref.kind.label,
                                            ),
                                            if (card.category.isNotEmpty)
                                              afterglowText(
                                                context,
                                                card.category,
                                              ),
                                          ].join(' · ')
                                        : '${afterglowText(context, 'Guide')} · ${card.ref.version}',
                                    style: Theme.of(context)
                                        .textTheme
                                        .bodySmall,
                                  ),
                                ],
                              );
                              return widget.itemWrapper?.call(card, content) ??
                                  content;
                            },
                          ),
                        ),
                    ],
                  );
                },
              ),
            ],
          ),
        ),
        if (!widget.stories && photos.isNotEmpty)
          TextButton(
            onPressed: () => showDialog<void>(
              context: context,
              builder: (context) => AlertDialog(
                title: Text(
                  afterglowText(
                    context,
                    widget.mixed
                        ? 'Photo credits'
                        : places
                        ? 'Place photo credits'
                        : 'Guide photo credits',
                  ),
                ),
                content: SingleChildScrollView(
                  child: SelectableText(
                    photos.map((photo) => photo.attribution).join('\n\n'),
                  ),
                ),
                actions: [
                  TextButton(
                    onPressed: () => Navigator.pop(context),
                    child: Text(afterglowText(context, 'Close')),
                  ),
                ],
              ),
            ),
            child: Text(
              afterglowText(
                context,
                widget.mixed
                    ? 'Photo credits'
                    : places
                    ? 'Place photo credits'
                    : 'Guide photo credits',
              ),
            ),
          ),
      ],
    );
  }
}

class _TodayDiscoveryState extends State<TodayDiscovery> {
  late Future<Catalog> _catalog = widget.repo.catalog();

  void _retry() {
    setState(() {
      _catalog = widget.repo.catalog();
    });
  }

  @override
  void didUpdateWidget(covariant TodayDiscovery oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.repo != widget.repo) _catalog = widget.repo.catalog();
  }

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.only(top: widget.featuredDestination ? 8 : 26),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (widget.firstTrip) ...[
          FutureBuilder<Catalog>(
            future: _catalog,
            builder: (context, snapshot) {
              if (snapshot.connectionState != ConnectionState.done ||
                  !snapshot.hasData ||
                  snapshot.data!.guides.isEmpty) {
                return const SizedBox.shrink();
              }
              return Padding(
                padding: const EdgeInsets.only(bottom: 26),
                child: TodayContentGrid(
                  widget.repo,
                  snapshot.data!.guides.take(3).toList(),
                ),
              );
            },
          ),
          _FirstTripStories(widget.repo),
          const SizedBox(height: 26),
        ],
        loadContent(_catalog, _retry, (catalog) {
          if (widget.onReady != null) {
            WidgetsBinding.instance.addPostFrameCallback((_) {
              if (mounted) widget.onReady?.call();
            });
          }
          final singapore = catalog.destinations
              .where((data) => data['id'] == 'singapore')
              .firstOrNull;
          if (singapore == null) return const SizedBox.shrink();
          final candidates = {
            for (final place in catalog.places)
              if (place.data['destinationId'] == 'singapore')
                place.ref.id: place,
          };
          final landmarks = [
            for (final id in SingaporePhoto.highlightOrder.take(3))
              ?candidates[id],
          ];
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (widget.featuredDestination)
                _SingaporeFeature(
                  singapore,
                  () => context.go(
                    MediaQuery.sizeOf(context).width >= Editorial.wide
                        ? '/explore/destination/singapore'
                        : '/explore?destination=singapore',
                  ),
                  photo: SingaporePhoto.marina,
                  label: 'Your destination',
                  title: 'Singapore, from another perspective.',
                  description:
                      'Find memorable moments between the city and nature.',
                  minHeight: 300,
                  contentWidth: 560,
                  contentPadding: const EdgeInsets.fromLTRB(28, 21, 28, 35),
                  labelTitleGap: 20,
                  titleDescriptionGap: 13,
                  descriptionButtonGap: 16,
                  showCredit: false,
                  uppercaseLabel: true,
                  showArrow: true,
                )
              else
                _Destination(
                  singapore,
                  () => context.go('/explore?destination=singapore'),
                ),
              if (landmarks.isNotEmpty) ...[
                SizedBox(height: widget.featuredDestination ? 30 : 26),
                if (widget.featuredDestination)
                  TodayContentGrid(
                    widget.repo,
                    landmarks,
                    destinationId: 'singapore',
                    heading: 'Places worth visiting',
                  )
                else ...[
                  Text(
                    afterglowText(context, 'Places to explore'),
                    style: Theme.of(context).textTheme.headlineSmall,
                  ),
                  const SizedBox(height: 10),
                  _CardGrid(widget.repo, landmarks),
                ],
              ],
            ],
          );
        }),
      ],
    ),
  );
}
