part of 'screens.dart';

/// A routable desktop place detail keeps the global navigation available.
class PlacePage extends StatefulWidget {
  const PlacePage(this.repo, this.id, {super.key});
  final DiscoveryRepository repo;
  final String id;

  @override
  State<PlacePage> createState() => _PlacePageState();
}

class _PlacePageState extends State<PlacePage> {
  late Future<TargetResult> target = _resolve();
  late Future<Catalog> catalog = widget.repo.catalog();
  late Future<List<ContentCard>> guideVersions = _loadGuideVersions();
  DateTime reviewDate = DateTime.now();

  Future<TargetResult> _resolve() =>
      widget.repo.resolve(ContentRef(ContentKind.place, widget.id));
  Future<List<ContentCard>> _loadGuideVersions() async {
    final repo = widget.repo;
    final current = await catalog;
    if (repo is FirestoreDiscovery) return repo.catalogGuideVersions(current);
    final versions = await Future.wait(
      current.guides.map((guide) => repo.resolve(guide.ref)),
    );
    return versions
        .where(
          (result) =>
              result.status == TargetStatus.available && result.card != null,
        )
        .map((result) => result.card!)
        .toList();
  }

  void refreshRelated() => setState(() {
    target = _resolve();
    catalog = widget.repo.catalog();
    guideVersions = _loadGuideVersions();
  });
  void refresh() => refreshRelated();

  @override
  void didUpdateWidget(PlacePage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.id != widget.id || oldWidget.repo != widget.repo) {
      target = _resolve();
      catalog = widget.repo.catalog();
      guideVersions = _loadGuideVersions();
    }
  }

  Future<void> selectReviewDate() async {
    final selected = await showDatePicker(
      context: context,
      initialDate: reviewDate,
      firstDate: DateTime(2020),
      lastDate: DateTime(2100),
    );
    if (mounted && selected != null) setState(() => reviewDate = selected);
  }

  @override
  Widget build(BuildContext context) => PageFrame(
    children: [
      Align(
        alignment: Alignment.centerLeft,
        child: TextButton.icon(
          onPressed: () {
            if (context.canPop()) {
              context.pop();
            } else {
              context.go('/explore');
            }
          },
          icon: const Icon(Icons.chevron_left),
          label: Text(afterglowText(context, 'Explore')),
        ),
      ),
      const SizedBox(height: 12),
      loadContent(target, refresh, (result) {
        if (result.status != TargetStatus.available || result.card == null) {
          return StatePanel(afterglowText(context, 'Place unavailable'));
        }
        final card = result.card!;
        final data = card.data;
        final photo = SingaporePhoto.places[card.ref.id];
        final facts = (data['facts'] as List? ?? const []);
        final title = Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(card.title, style: Theme.of(context).textTheme.headlineLarge),
            const SizedBox(height: 6),
            Text(
              afterglowText(context, card.category),
              style: Theme.of(context).textTheme.bodyMedium,
            ),
          ],
        );
        final actions = Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            _SaveButton(widget.repo, card.ref),
            AddPlaceToTrip((id: card.ref.id, title: card.title)),
          ],
        );
        final image = photo != null
            ? Column(
                children: [
                  photo.image(height: 320),
                  Align(
                    alignment: Alignment.centerRight,
                    child: photo.credits(context),
                  ),
                ],
              )
            : BundledImage(card.image, height: 320);
        final overview = Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              afterglowText(context, card.category).toUpperCase(),
              style: Theme.of(context).textTheme.labelLarge,
            ),
            const SizedBox(height: 8),
            Text(
              afterglowText(context, 'About this place'),
              style: Theme.of(context).textTheme.headlineSmall,
            ),
            const SizedBox(height: 10),
            if (card.description.isNotEmpty) Text(card.description),
            const SizedBox(height: 20),
            Text(
              afterglowText(context, 'Address'),
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const SizedBox(height: 4),
            Text(
              data['address'] as String? ??
                  afterglowText(context, 'Address unavailable'),
            ),
            if (data['freshness'] == 'stale') ...[
              const SizedBox(height: 8),
              Text(
                afterglowVietnamese(context)
                    ? 'Thông tin danh mục cũ · ${data['observedOn']}. Địa chỉ và khả năng tiếp cận hiện tại chưa được xác minh.'
                    : 'Historical catalog record · ${data['observedOn']}. Current address and access are unverified.',
              ),
            ],
            const SizedBox(height: 12),
            OutlinedButton.icon(
              onPressed: refresh,
              icon: const Icon(Icons.refresh),
              label: Text(afterglowText(context, 'Recheck')),
            ),
          ],
        );
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            LayoutBuilder(
              builder: (context, constraints) => constraints.maxWidth >= 700
                  ? Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(child: title),
                        const SizedBox(width: 16),
                        actions,
                      ],
                    )
                  : Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [title, const SizedBox(height: 12), actions],
                    ),
            ),
            const SizedBox(height: 24),
            LayoutBuilder(
              builder: (context, constraints) => constraints.maxWidth >= 700
                  ? Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(flex: 5, child: image),
                        const SizedBox(width: 28),
                        Expanded(flex: 3, child: overview),
                      ],
                    )
                  : Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [image, const SizedBox(height: 16), overview],
                    ),
            ),
            const SizedBox(height: 24),
            loadContent(guideVersions, refreshRelated, (versions) {
              final guides = versions
                  .where((guide) {
                    final days = guide.data['days'];
                    return days is List &&
                        days.whereType<Map>().any((day) {
                          final stops = day['stops'];
                          return stops is List && stops.contains(card.ref.id);
                        });
                  })
                  .take(2)
                  .toList();
              if (guides.isEmpty) return const SizedBox.shrink();
              return TodayContentGrid(
                widget.repo,
                guides,
                heading: afterglowText(context, 'Guides featuring this place'),
                maxColumns: 2,
                destinationId: data['destinationId'] as String?,
              );
            }),
            const SizedBox(height: 24),
            loadContent(catalog, refreshRelated, (catalog) {
              final destination = data['destinationId'] as String?;
              final candidates = {
                for (final place in catalog.places)
                  if (place.ref.id != card.ref.id &&
                      place.data['destinationId'] == destination)
                    place.ref.id: place,
              };
              final nearby = destination == 'singapore'
                  ? [
                      for (final id in SingaporePhoto.highlightOrder)
                        ?candidates[id],
                    ].take(3).toList()
                  : <ContentCard>[];
              if (nearby.isEmpty) return const SizedBox.shrink();
              return TodayContentGrid(
                widget.repo,
                nearby,
                heading: afterglowText(
                  context,
                  'More places in this destination',
                ),
                destinationId: destination,
              );
            }),
            if (data['destinationId'] case final String destinationId) ...[
              const SizedBox(height: 24),
              loadContent(
                catalog,
                refreshRelated,
                (currentCatalog) => _DestinationStories(
                  widget.repo,
                  destinationId,
                  currentCatalog,
                  refreshRelated,
                  placeId: card.ref.id,
                ),
              ),
            ],
            const SizedBox(height: 24),
            Text(
              afterglowText(context, 'Practical details'),
              style: Theme.of(context).textTheme.headlineSmall,
            ),
            if (result.source case final source?)
              Text(
                afterglowVietnamese(context)
                    ? 'Nguồn · ${source['attribution']} · bản phát hành ${source['version']}'
                    : 'Source · ${source['attribution']} · release ${source['version']}',
              ),
            if (facts.isNotEmpty)
              TextButton.icon(
                icon: const Icon(Icons.event_outlined),
                label: Text(
                  '${afterglowText(context, 'Review date')} · ${reviewDate.toIso8601String().split('T').first}',
                ),
                onPressed: selectReviewDate,
              )
            else
              StatePanel(
                afterglowText(context, 'Practical details unavailable'),
              ),
            for (final row in facts)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: _Fact((row as Map).cast<String, dynamic>(), reviewDate),
              ),
            if (widget.repo case final FirestoreDiscovery repo
                when repo.fixture)
              PlaceReviewSection(repo, card, key: ValueKey(card.ref.id)),
          ],
        );
      }),
    ],
  );
}

/// Desktop route for an exact, current guide version.
class GuidePage extends StatefulWidget {
  const GuidePage(this.repo, this.id, this.version, {super.key});
  final DiscoveryRepository repo;
  final String id;
  final String version;
  @override
  State<GuidePage> createState() => _GuidePageState();
}

class _GuidePageState extends State<GuidePage> {
  late Future<TargetResult> target = resolve();
  Future<TargetResult> resolve() => widget.repo.resolve(
    ContentRef(ContentKind.guide, widget.id, version: widget.version),
  );
  void refresh() {
    setState(() {
      target = resolve();
    });
  }

  @override
  void didUpdateWidget(GuidePage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.repo != widget.repo ||
        oldWidget.id != widget.id ||
        oldWidget.version != widget.version) {
      target = resolve();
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
          label: const Text('Explore'),
        ),
      ),
      const SizedBox(height: 12),
      loadContent(target, refresh, (result) {
        if (result.status == TargetStatus.unavailable) {
          return const StatePanel('Guide unavailable');
        }
        if (result.status == TargetStatus.superseded) {
          return StatePanel(
            'This guide version is no longer current',
            message: 'Open the current version to review its itinerary.',
            action: OutlinedButton(
              onPressed: () =>
                  _openDiscoveryCard(context, widget.repo, result.card!.ref),
              child: const Text('Open current preview'),
            ),
          );
        }
        final card = result.card!;
        final photo = SingaporePhoto.guideCovers[card.ref.id];
        final days = card.data['days'] as List? ?? const [];
        final summary = Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(card.title, style: Theme.of(context).textTheme.headlineLarge),
            const SizedBox(height: 8),
            Text(card.description),
            const SizedBox(height: 8),
            Text(
              'Guide version ${card.ref.version} · ${days.length} ${days.length == 1 ? 'day' : 'days'}',
            ),
            const SizedBox(height: 14),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                TripSourceAction(card.ref.key, template: false),
                _SaveButton(widget.repo, card.ref),
                OutlinedButton.icon(
                  onPressed: refresh,
                  icon: const Icon(Icons.refresh),
                  label: const Text('Recheck'),
                ),
              ],
            ),
          ],
        );
        final cover = photo == null
            ? BundledImage(card.image, height: 245)
            : Column(
                children: [
                  photo.image(height: 245),
                  Align(
                    alignment: Alignment.centerRight,
                    child: photo.credits(context),
                  ),
                ],
              );
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            LayoutBuilder(
              builder: (context, constraints) => constraints.maxWidth >= 700
                  ? Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(child: summary),
                        const SizedBox(width: 28),
                        Expanded(child: cover),
                      ],
                    )
                  : Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [summary, const SizedBox(height: 18), cover],
                    ),
            ),
            const SizedBox(height: 28),
            Text('Itinerary', style: Theme.of(context).textTheme.headlineSmall),
            const SizedBox(height: 8),
            const Text('Choose your own dates and times when planning.'),
            for (final (index, day) in days.indexed)
              ExpansionTile(
                key: ValueKey('${card.ref.key}:$index'),
                initiallyExpanded: index == 0,
                title: Text('Day ${index + 1} · ${day['name']}'),
                subtitle: Text('${(day['stops'] as List).length} places'),
                children: [
                  for (final id in (day['stops'] as List).cast<String>())
                    _ReferenceRow(
                      widget.repo,
                      ContentRef(ContentKind.place, id),
                      fullPage: true,
                    ),
                ],
              ),
            if (result.source case final source?) ...[
              const SizedBox(height: 20),
              Text(
                'Source · ${source['attribution']} · release ${source['version']}',
                style: Theme.of(context).textTheme.bodySmall,
              ),
            ],
          ],
        );
      }),
    ],
  );
}

/// Full desktop post page, resolved through the same authority as the feed.
class PostPage extends ConsumerStatefulWidget {
  const PostPage(this.repo, this.id, {super.key});
  final DiscoveryRepository repo;
  final String id;

  @override
  ConsumerState<PostPage> createState() => _PostPageState();
}

enum _PostAccess { checking, ready, unavailable, error }

class _PostPageState extends ConsumerState<PostPage>
    with WidgetsBindingObserver {
  late Future<TargetResult> target = load();
  StreamSubscription<PostAccessSnapshot>? subscription;
  Timer? verificationTimer;
  _PostAccess access = _PostAccess.checking;
  bool? branchActive;
  bool foreground = true;
  int generation = 0;
  String? observedVersion;

  Future<TargetResult> load() =>
      widget.repo.resolve(ContentRef(ContentKind.post, widget.id));

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    foreground =
        WidgetsBinding.instance.lifecycleState == null ||
        WidgetsBinding.instance.lifecycleState == AppLifecycleState.resumed;
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final active = CommunityVisibility.of(context);
    if (branchActive != active) {
      branchActive = active;
      restartAccess();
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final next = state == AppLifecycleState.resumed;
    if (foreground == next) return;
    setState(() {
      foreground = next;
      restartAccess();
    });
  }

  void restartAccess() {
    generation++;
    verificationTimer?.cancel();
    verificationTimer = null;
    subscription?.cancel();
    subscription = null;
    observedVersion = null;
    access = _PostAccess.checking;
    final repo = widget.repo;
    if (repo is! PostAccessRepository) {
      target = load();
      access = _PostAccess.ready;
      return;
    }
    if (branchActive != true || !foreground) return;
    final request = generation;
    scheduleVerificationTimeout(request);
    subscription = (repo as PostAccessRepository)
        .watchPostAccess(widget.id)
        .listen(
          (event) {
            if (!mounted || generation != request) return;
            setState(() {
              if (!event.authoritative) {
                access = _PostAccess.checking;
                observedVersion = null;
                scheduleVerificationTimeout(request);
              } else if (event.version == null) {
                verificationTimer?.cancel();
                verificationTimer = null;
                access = _PostAccess.unavailable;
                observedVersion = null;
              } else {
                verificationTimer?.cancel();
                verificationTimer = null;
                if (access != _PostAccess.ready ||
                    observedVersion != event.version) {
                  observedVersion = event.version;
                  target = load();
                }
                access = _PostAccess.ready;
              }
            });
          },
          onError: (Object error, StackTrace _) {
            if (!mounted || generation != request) return;
            setState(() {
              verificationTimer?.cancel();
              verificationTimer = null;
              observedVersion = null;
              access =
                  error is FirebaseException &&
                      (error.code == 'permission-denied' ||
                          error.code == 'not-found')
                  ? _PostAccess.unavailable
                  : _PostAccess.error;
            });
          },
        );
  }

  void scheduleVerificationTimeout(int request) {
    verificationTimer ??= Timer(const Duration(seconds: 12), () {
      verificationTimer = null;
      if (!mounted || generation != request || access != _PostAccess.checking) {
        return;
      }
      setState(() => access = _PostAccess.error);
    });
  }

  void refresh() {
    if (widget.repo is PostAccessRepository) {
      setState(restartAccess);
    } else {
      setState(() {
        target = load();
      });
    }
  }

  @override
  void didUpdateWidget(covariant PostPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.repo != widget.repo || oldWidget.id != widget.id) {
      restartAccess();
    }
  }

  @override
  void dispose() {
    generation++;
    verificationTimer?.cancel();
    subscription?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => PageFrame(
    maxWidth: 1168,
    children: [
      Align(
        alignment: Alignment.centerLeft,
        child: TextButton.icon(
          onPressed: () => context.go('/community'),
          icon: const Icon(Icons.chevron_left),
          label: const Text('Community'),
        ),
      ),
      if (access == _PostAccess.checking)
        const StatePanel('Verifying post access')
      else if (access == _PostAccess.unavailable)
        StatePanel(
          'Post unavailable',
          action: OutlinedButton(
            onPressed: refresh,
            child: const Text('Retry'),
          ),
        )
      else if (access == _PostAccess.error)
        StatePanel(
          'Could not verify post access',
          action: OutlinedButton(
            onPressed: refresh,
            child: const Text('Retry'),
          ),
        )
      else
        loadContent(target, refresh, (result) {
          final card = result.card;
          if (result.status != TargetStatus.available || card == null) {
            return const StatePanel('Post unavailable');
          }
          final data = card.data;
          final privateStory = data['audience'] == 'private';
          final author = result.author?['name'] as String? ?? card.authorId;
          final attachment = data['attachment'];
          final content = EditorialPanel(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Align(
                  alignment: Alignment.centerLeft,
                  child: TextButton(
                    onPressed: () =>
                        openProfile(context, widget.repo, card.authorId),
                    child: Text(author),
                  ),
                ),
                Text(card.title, style: Theme.of(context).textTheme.titleLarge),
                if (privateStory)
                  Text(afterglowText(context, 'Only you can view this story')),
                const SizedBox(height: 8),
                Text(data['body'] as String? ?? ''),
                if (afterglowMediaEnabled && data['media'] is List) ...[
                  const SizedBox(height: 14),
                  StoryPhotos(
                    readUploadedPhotos(data['media']),
                    post: card.ref.id,
                    height: 390,
                  ),
                ] else if (card.image != null) ...[
                  const SizedBox(height: 14),
                  BundledImage(card.image, height: 390),
                ],
                const SizedBox(height: 12),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    if (widget.repo case final FirestoreDiscovery repo
                        when repo.fixture && !privateStory)
                      PostLikeButton(
                        repo,
                        card.ref.id,
                        key: ValueKey(card.ref.id),
                      ),
                    if (!privateStory) _SaveButton(widget.repo, card.ref),
                    if (!privateStory &&
                        widget.repo is FirestoreDiscovery &&
                        (widget.repo as FirestoreDiscovery).fixture)
                      TextButton.icon(
                        onPressed: () => context.go(
                          Uri(
                            path: '/inbox',
                            queryParameters: {'post': card.ref.id},
                          ).toString(),
                        ),
                        icon: const Icon(Icons.send_outlined),
                        label: const Text('Send in a message'),
                      ),
                    if (!privateStory && card.authorId == widget.repo.profileId)
                      TextButton(
                        onPressed: () async {
                          await openContent(context, widget.repo, card.ref);
                          if (mounted) refresh();
                        },
                        child: const Text('Manage post'),
                      ),
                    if (privateStory &&
                        card.authorId == widget.repo.profileId &&
                        ref.watch(socialProvider) != null &&
                        ref.watch(tripsProvider) != null) ...[
                      TextButton(
                        onPressed: () async {
                          final social = ref.read(socialProvider);
                          final trips = ref.read(tripsProvider);
                          if (social == null || trips == null) return;
                          final changed = await composePost(
                            context,
                            social,
                            widget.repo,
                            trips,
                            existing: card,
                          );
                          if (mounted &&
                              changed == true &&
                              ref.read(socialProvider) == social &&
                              ref.read(discoveryProvider) == widget.repo) {
                            ref.read(socialRefreshProvider.notifier).changed();
                            refresh();
                          }
                        },
                        child: Text(afterglowText(context, 'Edit post')),
                      ),
                      TextButton(
                        onPressed: () async {
                          final social = ref.read(socialProvider);
                          if (social == null) return;
                          final removed = await removePublishedPost(
                            context,
                            social,
                            card,
                          );
                          if (mounted &&
                              removed == true &&
                              ref.read(socialProvider) == social &&
                              ref.read(discoveryProvider) == widget.repo) {
                            ref.read(socialRefreshProvider.notifier).changed();
                            this.context.go(
                              '/community/profile/${Uri.encodeComponent(widget.repo.profileId)}?tab=private',
                            );
                          }
                        },
                        child: Text(afterglowText(context, 'Remove post')),
                      ),
                    ],
                  ],
                ),
                if (data['templateKey'] case final String templateKey
                    when !privateStory)
                  TripSourceAction(
                    templateKey,
                    template: data['publicationKind'] != 'guide',
                  ),
              ],
            ),
          );
          final sidebar = Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (attachment is Map) ...[
                _PostAttachment(
                  widget.repo,
                  ContentRef.fromAttachment(attachment.cast<String, dynamic>()),
                ),
                const SizedBox(height: 28),
              ],
              if (widget.repo case final FirestoreDiscovery repo
                  when repo.fixture && !privateStory) ...[
                Text(
                  'Comments',
                  style: Theme.of(context).textTheme.headlineSmall,
                ),
                const SizedBox(height: 10),
                Semantics(
                  container: true,
                  explicitChildNodes: true,
                  child: PostDiscussion(
                    repo,
                    card.ref.id,
                    key: ValueKey((repo.uid, card.ref.id)),
                  ),
                ),
              ],
            ],
          );
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(card.title, style: Theme.of(context).textTheme.displaySmall),
              const SizedBox(height: 4),
              Text(
                [
                  author,
                  if (card.publishedOn.isNotEmpty) card.publishedOn,
                ].join(' · '),
              ),
              const SizedBox(height: 24),
              LayoutBuilder(
                builder: (_, constraints) {
                  if (constraints.maxWidth < 800) {
                    return Column(
                      children: [content, const SizedBox(height: 24), sidebar],
                    );
                  }
                  return Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(flex: 5, child: content),
                      const SizedBox(width: 28),
                      Expanded(flex: 3, child: sidebar),
                    ],
                  );
                },
              ),
            ],
          );
        }),
    ],
  );
}

class _PostAttachment extends StatefulWidget {
  const _PostAttachment(this.repo, this.reference);
  final DiscoveryRepository repo;
  final ContentRef reference;
  @override
  State<_PostAttachment> createState() => _PostAttachmentState();
}

class _PostAttachmentState extends State<_PostAttachment> {
  late Future<TargetResult> target = widget.repo.resolve(widget.reference);
  void refresh() {
    setState(() {
      target = widget.repo.resolve(widget.reference);
    });
  }

  @override
  void didUpdateWidget(covariant _PostAttachment oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.repo != widget.repo ||
        oldWidget.reference.key != widget.reference.key) {
      target = widget.repo.resolve(widget.reference);
    }
  }

  @override
  Widget build(BuildContext context) => loadContent(target, refresh, (result) {
    final card = result.card;
    if (result.status != TargetStatus.available || card == null) {
      return const StatePanel('Attached content unavailable');
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'Explore this attachment',
          style: Theme.of(context).textTheme.headlineSmall,
        ),
        const SizedBox(height: 8),
        TextButton.icon(
          onPressed: () => _openDiscoveryCard(context, widget.repo, card.ref),
          icon: Icon(
            card.ref.kind == ContentKind.place
                ? Icons.place_outlined
                : Icons.menu_book_outlined,
          ),
          label: Text(card.title),
        ),
        if (card.ref.kind == ContentKind.place)
          Align(
            alignment: Alignment.centerRight,
            child: AddPlaceToTrip((id: card.ref.id, title: card.title)),
          ),
      ],
    );
  });
}

class _ContentDetail extends ConsumerStatefulWidget {
  const _ContentDetail(this.repo, this.reference);
  final DiscoveryRepository repo;
  final ContentRef reference;

  @override
  ConsumerState<_ContentDetail> createState() => _ContentDetailState();
}

class _ContentDetailState extends ConsumerState<_ContentDetail> {
  DateTime reviewDate = DateTime.now();
  late Future<TargetResult> target = widget.repo.resolve(widget.reference);
  void refresh() => setState(() {
    target = widget.repo.resolve(widget.reference);
  });

  @override
  Widget build(BuildContext context) => PageFrame(
    maxWidth: 720,
    children: [
      loadContent(target, refresh, (result) {
        if (result.status == TargetStatus.unavailable) {
          return const StatePanel('Content unavailable');
        }
        if (result.status == TargetStatus.superseded) {
          return StatePanel(
            'This guide version is no longer current',
            message: 'Open the current version to review its itinerary.',
            action: OutlinedButton(
              onPressed: () =>
                  openContent(context, widget.repo, result.card!.ref),
              child: const Text('Open current preview'),
            ),
          );
        }
        final card = result.card!;
        final data = card.data;
        final source = result.source;
        final photo = afterglowEnabled && card.ref.kind == ContentKind.place
            ? SingaporePhoto.places[card.ref.id]
            : null;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (photo != null) ...[
              photo.image(height: 225),
              Align(
                alignment: Alignment.centerRight,
                child: photo.credits(context),
              ),
            ] else if (card.image != null) ...[
              BundledImage(card.image, height: 182),
              const SizedBox(height: 14),
            ],
            Text(card.title, style: Theme.of(context).textTheme.headlineLarge),
            if (card.description.isNotEmpty) Text(card.description),
            const SizedBox(height: 12),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                _SaveButton(widget.repo, card.ref),
                if (afterglowEnabled && card.ref.kind == ContentKind.post)
                  if (widget.repo case final FirestoreDiscovery repo
                      when repo.fixture)
                    PostLikeButton(
                      repo,
                      card.ref.id,
                      key: ValueKey(card.ref.id),
                    ),
                if (card.ref.kind == ContentKind.place)
                  AddPlaceToTrip((id: card.ref.id, title: card.title)),
                if (card.ref.kind == ContentKind.guide)
                  TripSourceAction(card.ref.key, template: false),
                OutlinedButton.icon(
                  onPressed: refresh,
                  icon: const Icon(Icons.refresh),
                  label: const Text('Recheck'),
                ),
              ],
            ),
            const SizedBox(height: 18),
            if (source != null)
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: Text(
                  'Source · ${source['attribution']} · release ${source['version']}',
                  style: TextStyle(
                    color: Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
                ),
              ),
            if (card.ref.kind == ContentKind.place) ...[
              Text(
                card.category,
                style: Theme.of(context).textTheme.titleMedium,
              ),
              Text(data['address'] as String? ?? 'Address unavailable'),
              if (data['freshness'] == 'stale')
                Text(
                  'Historical catalog record · ${data['observedOn']}. Current address and access are unverified.',
                  style: TextStyle(
                    color: Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
                ),
              const SizedBox(height: 12),
              if ((data['facts'] as List? ?? const []).isNotEmpty)
                TextButton.icon(
                  icon: const Icon(Icons.event_outlined),
                  label: Text(
                    'Review date · ${reviewDate.toIso8601String().split('T').first}',
                  ),
                  onPressed: selectReviewDate,
                ),
              for (final row in (data['facts'] as List? ?? const []))
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: _Fact(
                    (row as Map).cast<String, dynamic>(),
                    reviewDate,
                  ),
                ),
              if ((data['facts'] as List? ?? const []).isEmpty)
                const StatePanel('Practical details unavailable'),
              if (afterglowEnabled)
                if (widget.repo case final FirestoreDiscovery repo
                    when repo.fixture)
                  PlaceReviewSection(repo, card, key: ValueKey(card.ref.id)),
            ],
            if (card.ref.kind == ContentKind.guide) ...[
              Text(
                'Guide version ${card.ref.version}',
                style: Theme.of(context).textTheme.titleMedium,
              ),
              const SizedBox(height: 7),
              Text(
                data['sourceId'] == 'tripmate-editorial'
                    ? 'Editorial suggestions for relative days. Set your own dates and times when planning.'
                    : 'Preview only. Saving keeps this exact version in Saved.',
              ),
              const SizedBox(height: 12),
              for (final (index, day) in (data['days'] as List).indexed) ...[
                EditorialPanel(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Day ${index + 1} · ${day['name']}',
                        style: Theme.of(context).textTheme.titleMedium,
                      ),
                      for (final id in (day['stops'] as List).cast<String>())
                        _ReferenceRow(
                          widget.repo,
                          ContentRef(ContentKind.place, id),
                        ),
                    ],
                  ),
                ),
                const SizedBox(height: 8),
              ],
            ],
            if (card.ref.kind == ContentKind.post) ...[
              if (afterglowMediaEnabled && data['media'] is List)
                StoryPhotos(
                  readUploadedPhotos(data['media']),
                  post: card.ref.id,
                ),
              if (data['publicationKind'] == 'guide')
                Text('Living Guide · ${data['version']} · Sandbox members')
              else if (data['synthetic'] == true)
                const Text('Fictional sandbox post'),
              TextButton(
                onPressed: () =>
                    openProfile(context, widget.repo, card.authorId),
                child: Text(result.author!['name'] as String),
              ),
              Text(
                card.publishedOn,
                style: TextStyle(
                  color: Theme.of(context).colorScheme.onSurfaceVariant,
                ),
              ),
              const SizedBox(height: 10),
              Text(data['body'] as String),
              if (afterglowEnabled)
                if (widget.repo case final FirestoreDiscovery repo
                    when repo.fixture)
                  Wrap(
                    spacing: 8,
                    children: [
                      TextButton.icon(
                        icon: const AfterglowGlyph('message', size: 16),
                        label: const Text('Discussion'),
                        onPressed: () => openDiscussion(context, repo, card),
                      ),
                      TextButton(
                        onPressed: () {
                          final router = GoRouter.of(context);
                          Navigator.of(context).pop();
                          router.go(
                            Uri(
                              path: '/inbox',
                              queryParameters: {'post': card.ref.id},
                            ).toString(),
                          );
                        },
                        child: const Text('Send post in a message'),
                      ),
                    ],
                  ),
              if (data['attachment'] case final Map attachment) ...[
                const SizedBox(height: 16),
                EditorialPanel(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Travel attachment',
                        style: Theme.of(context).textTheme.titleMedium,
                      ),
                      _ReferenceRow(
                        widget.repo,
                        ContentRef.fromAttachment(
                          attachment.cast<String, dynamic>(),
                        ),
                        actionable: true,
                      ),
                    ],
                  ),
                ),
              ],
              if (data['templateKey'] case final String templateKey)
                TripSourceAction(
                  templateKey,
                  template: data['publicationKind'] != 'guide',
                ),
              if (card.authorId == widget.repo.profileId) ...[
                if (card.ref.id.startsWith('story-'))
                  authorActions(card)
                else if (widget.repo is! FirestoreDiscovery ||
                    (widget.repo as FirestoreDiscovery).fixture)
                  TextButton(
                    onPressed: () => _withdraw(card.ref.id),
                    child: const Text('Remove post'),
                  ),
              ],
            ],
          ],
        );
      }),
    ],
  );

  Widget authorActions(ContentCard card) {
    final social = ref.watch(socialProvider);
    final trips = ref.watch(tripsProvider);
    if (social == null || trips == null) return const SizedBox.shrink();
    final guide = card.data['publicationKind'] == 'guide';
    return Wrap(
      spacing: 10,
      children: [
        TextButton(
          onPressed: () async {
            final changed = guide && social is FirestoreSocial
                ? await editLivingGuide(
                    context,
                    social,
                    widget.repo,
                    trips,
                    published: card,
                  )
                : await composePost(
                    context,
                    social,
                    widget.repo,
                    trips,
                    existing: card,
                  );
            if (mounted && changed == true) {
              ref.read(socialRefreshProvider.notifier).changed();
              refresh();
            }
          },
          child: Text(guide ? 'Edit guide' : 'Edit post'),
        ),
        TextButton(
          onPressed: () async {
            final removed = await removePublishedPost(context, social, card);
            if (mounted && removed == true) {
              ref.read(socialRefreshProvider.notifier).changed();
              Navigator.of(context).pop(true);
            }
          },
          child: Text(guide ? 'Unpublish guide' : 'Remove post'),
        ),
      ],
    );
  }

  Future<void> selectReviewDate() async {
    final selected = await showDatePicker(
      context: context,
      initialDate: reviewDate,
      firstDate: DateTime(2020),
      lastDate: DateTime(2100),
    );
    if (!mounted || selected == null) return;
    setState(() {
      reviewDate = selected;
      target = widget.repo.resolve(widget.reference);
    });
  }

  Future<void> _withdraw(String id) async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Remove this post?'),
        content: const Text(
          'Members will lose access through the feed and Saved.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: const Text('Remove'),
          ),
        ],
      ),
    );
    if (confirm != true || !mounted) return;
    try {
      await widget.repo.withdrawPost(id);
      if (mounted) Navigator.of(context).pop(true);
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(const SnackBar(content: Text('Could not remove post.')));
      }
    }
  }
}

class _Fact extends StatelessWidget {
  const _Fact(this.data, this.reviewDate);
  final Data data;
  final DateTime reviewDate;

  @override
  Widget build(BuildContext context) {
    final status = switch (factStatusFor(data, reviewDate)) {
      'checked' => 'Checked',
      'estimate' => 'Estimate',
      'stale' => 'Stale · recheck before relying on this',
      _ => 'Unknown',
    };
    return StatePanel(
      data['label'] as String,
      message: [
        afterglowText(context, status),
        if (data['value'] != null) data['value'],
        if (data['checkedOn'] != null)
          '${afterglowText(context, 'Observed')} ${data['checkedOn']}',
      ].join('\n'),
    );
  }
}

class _ReferenceRow extends StatefulWidget {
  const _ReferenceRow(
    this.repo,
    this.reference, {
    this.actionable = false,
    this.fullPage = false,
  });
  final DiscoveryRepository repo;
  final ContentRef reference;
  final bool actionable;
  final bool fullPage;

  @override
  State<_ReferenceRow> createState() => _ReferenceRowState();
}

class _ReferenceRowState extends State<_ReferenceRow> {
  late Future<TargetResult> target = widget.repo.resolve(widget.reference);

  @override
  void didUpdateWidget(_ReferenceRow oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.repo != widget.repo ||
        oldWidget.reference.key != widget.reference.key) {
      target = widget.repo.resolve(widget.reference);
    }
  }

  @override
  Widget build(BuildContext context) => loadContent(
    target,
    () => setState(() {
      target = widget.repo.resolve(widget.reference);
    }),
    (result) => result.status == TargetStatus.available
        ? widget.fullPage && widget.reference.kind == ContentKind.place
              ? _GuidePlaceRow(widget.repo, result.card!)
              : Row(
                  children: [
                    Expanded(
                      child: Align(
                        alignment: Alignment.centerLeft,
                        child: TextButton(
                          onPressed: () => widget.fullPage
                              ? _openDiscoveryCard(
                                  context,
                                  widget.repo,
                                  widget.reference,
                                )
                              : openContent(
                                  context,
                                  widget.repo,
                                  widget.reference,
                                ),
                          child: Text(
                            '${widget.reference.kind.label} · ${result.card!.title}'
                            '${widget.reference.version.isEmpty ? '' : ' · ${widget.reference.version}'}',
                          ),
                        ),
                      ),
                    ),
                    if (widget.actionable &&
                        widget.reference.kind == ContentKind.place)
                      AddPlaceToTrip((
                        id: widget.reference.id,
                        title: result.card!.title,
                      )),
                  ],
                )
        : result.status == TargetStatus.superseded
        ? TextButton(
            onPressed: () =>
                openContent(context, widget.repo, widget.reference),
            child: const Text('Exact guide version superseded'),
          )
        : const Padding(
            padding: EdgeInsets.all(8),
            child: Text('Attachment unavailable'),
          ),
  );
}

class _GuidePlaceRow extends StatelessWidget {
  const _GuidePlaceRow(this.repo, this.card);
  final DiscoveryRepository repo;
  final ContentCard card;

  @override
  Widget build(BuildContext context) {
    final photo = SingaporePhoto.places[card.ref.id];
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 6),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              SizedBox(
                width: 64,
                child:
                    photo?.image(height: 56, thumbnail: true) ??
                    BundledImage(card.image, height: 56),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    TextButton(
                      onPressed: () =>
                          _openDiscoveryCard(context, repo, card.ref),
                      child: Text('Place · ${card.title}'),
                    ),
                    if (photo != null) photo.credits(context),
                  ],
                ),
              ),
            ],
          ),
        ),
        const Divider(height: 1),
      ],
    );
  }
}

class _SaveButton extends StatefulWidget {
  const _SaveButton(this.repo, this.reference);
  final DiscoveryRepository repo;
  final ContentRef reference;

  @override
  State<_SaveButton> createState() => _SaveButtonState();
}

class _SaveButtonState extends State<_SaveButton> {
  late Future<bool> saved = widget.repo.isSaved(widget.reference);
  late _SavedCoordinator coordinator;
  late int seenRevision;
  StreamSubscription<bool>? _savedSubscription;
  int _watchGeneration = 0;
  bool _watchFailed = false;
  bool _membershipWasRejected = false;

  @override
  void initState() {
    super.initState();
    coordinator = _savedCoordinator(widget.repo)..addListener(_savedChanged);
    coordinator.attachMembership(widget.repo);
    seenRevision = coordinator.revision;
    _watchSaved();
  }

  void _watchSaved() {
    final generation = ++_watchGeneration;
    _savedSubscription?.cancel();
    _savedSubscription = null;
    final repo = widget.repo;
    _watchFailed = false;
    if (repo is! SavedWatchRepository) return;
    final key = widget.reference.key;
    void failed() {
      if (!mounted || generation != _watchGeneration || _watchFailed) return;
      setState(() => _watchFailed = true);
    }

    _savedSubscription = (repo as SavedWatchRepository)
        .watchSaved(widget.reference)
        .listen(
          (value) {
            if (!mounted ||
                generation != _watchGeneration ||
                _watchFailed ||
                coordinator.isBusy(key)) {
              return;
            }
            setState(() {
              saved = Future.value(value);
            });
          },
          onError: (Object _) => failed(),
          onDone: failed,
        );
  }

  void _savedChanged() {
    if (!mounted) return;
    if (coordinator.membershipRejected) {
      _membershipWasRejected = true;
      _savedSubscription?.cancel();
      _savedSubscription = null;
      if (!_watchFailed) setState(() => _watchFailed = true);
    } else if (_membershipWasRejected && coordinator.membershipAllowed) {
      _membershipWasRejected = false;
      saved = widget.repo.isSaved(widget.reference);
      _watchSaved();
    }
    setState(() {
      if (seenRevision != coordinator.revision) {
        seenRevision = coordinator.revision;
        if (coordinator.lastChangedKey == widget.reference.key) {
          saved = widget.repo.isSaved(widget.reference);
        }
      }
    });
  }

  @override
  void didUpdateWidget(covariant _SaveButton oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.repo != widget.repo) {
      coordinator.removeListener(_savedChanged);
      coordinator.detachMembership();
      _membershipWasRejected = false;
      coordinator = _savedCoordinator(widget.repo)..addListener(_savedChanged);
      coordinator.attachMembership(widget.repo);
      seenRevision = coordinator.revision;
    }
    if (oldWidget.repo != widget.repo ||
        oldWidget.reference.key != widget.reference.key) {
      saved = widget.repo.isSaved(widget.reference);
      _watchSaved();
    }
  }

  @override
  void dispose() {
    _watchGeneration++;
    _savedSubscription?.cancel();
    coordinator.detachMembership();
    coordinator.removeListener(_savedChanged);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => FutureBuilder<bool>(
    future: saved,
    builder: (context, snapshot) {
      if (_watchFailed) {
        return TextButton(
          onPressed: retrySaved,
          child: Text(afterglowText(context, 'Retry Saved check')),
        );
      }
      if (snapshot.connectionState != ConnectionState.done) {
        return Text(afterglowText(context, 'Checking Saved…'));
      }
      if (snapshot.hasError) {
        return TextButton(
          onPressed: retrySaved,
          child: Text(afterglowText(context, 'Retry Saved check')),
        );
      }
      final value = snapshot.data!;
      final pending = coordinator.isBusy(widget.reference.key);
      return FilledButton.icon(
        onPressed: pending ? null : () => change(!value),
        icon: Icon(value ? Icons.bookmark : Icons.bookmark_border),
        label: Text(
          afterglowText(
            context,
            pending
                ? 'Updating…'
                : value
                ? 'Unsave'
                : 'Save',
          ),
        ),
      );
    },
  );

  void retrySaved() {
    if (_membershipWasRejected) {
      coordinator.retryMembership();
      return;
    }
    setState(() {
      saved = widget.repo.isSaved(widget.reference);
      _watchSaved();
    });
  }

  Future<void> change(bool value) async {
    final repo = widget.repo;
    final reference = widget.reference;
    final operation = coordinator;
    if (!operation.begin(reference.key)) return;
    try {
      await repo.setSaved(reference, value);
    } catch (_) {
      if (mounted &&
          widget.repo == repo &&
          widget.reference.key == reference.key) {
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
      operation.finish(reference.key);
    }
  }
}

class SavedScreen extends StatefulWidget {
  const SavedScreen(this.repo, {this.asPanel = false, super.key});
  final DiscoveryRepository repo;
  final bool asPanel;

  @override
  State<SavedScreen> createState() => _SavedScreenState();
}

class _SavedScreenState extends State<SavedScreen> {
  late Future<ContentPage<SavedItem>> saved;
  final pageStack = <Object?>[null];
  ContentKind? kind;
  String? busyId;
  String query = '';
  final searchController = TextEditingController();
  bool? _visible;
  int accountGeneration = 0;
  late _SavedCoordinator coordinator;
  late int seenRevision;
  StreamSubscription<QuerySnapshot<Data>>? bookmarkSubscription;
  StreamSubscription<DocumentSnapshot<Data>>? membershipSubscription;
  QuerySnapshot<Data>? currentPage;
  DocumentSnapshot<Data>? currentMember;
  Timer? watchTimer;
  int watchGeneration = 0;
  bool checking = false;
  bool watchFailed = false;
  Object? watchError;

  @override
  void initState() {
    super.initState();
    coordinator = _savedCoordinator(widget.repo)..addListener(_savedChanged);
    seenRevision = coordinator.revision;
    saved = Future.value(const ContentPage<SavedItem>([]));
  }

  void _savedChanged() {
    if (!mounted || seenRevision == coordinator.revision) return;
    seenRevision = coordinator.revision;
    if (_visible == true && widget.repo is! FirestoreDiscovery) refresh();
  }

  @override
  void dispose() {
    coordinator.removeListener(_savedChanged);
    stopWatch();
    searchController.dispose();
    super.dispose();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final active = widget.asPanel || SavedVisibility.of(context);
    if (_visible != active) {
      _visible = active;
      if (!active) {
        stopWatch();
        return;
      }
      pageStack.removeRange(1, pageStack.length);
      watchPage();
      if (widget.repo is! FirestoreDiscovery) {
        saved = widget.repo.bookmarks(kind: kind);
      }
    }
  }

  @override
  void didUpdateWidget(SavedScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.repo != widget.repo) {
      accountGeneration++;
      coordinator.removeListener(_savedChanged);
      coordinator = _savedCoordinator(widget.repo)..addListener(_savedChanged);
      seenRevision = coordinator.revision;
      pageStack.removeRange(1, pageStack.length);
      busyId = null;
      watchPage();
      if (widget.repo is! FirestoreDiscovery) {
        saved = widget.repo.bookmarks(kind: kind);
      }
    }
  }

  void stopWatch() {
    watchGeneration++;
    watchTimer?.cancel();
    watchTimer = null;
    bookmarkSubscription?.cancel();
    bookmarkSubscription = null;
    membershipSubscription?.cancel();
    membershipSubscription = null;
    currentPage = null;
    currentMember = null;
  }

  void watchPage() {
    stopWatch();
    final repo = widget.repo;
    watchError = null;
    watchFailed = false;
    if (_visible != true || repo is! FirestoreDiscovery) {
      checking = false;
      return;
    }
    checking = true;
    final request = watchGeneration;
    scheduleWatchTimeout(request);
    void fail(Object error, StackTrace _) {
      if (!mounted ||
          request != watchGeneration ||
          _visible != true ||
          watchFailed) {
        return;
      }
      watchFailed = true;
      watchTimer?.cancel();
      watchTimer = null;
      setState(() {
        checking = false;
        watchError = error;
      });
    }

    void publish() {
      if (!mounted ||
          request != watchGeneration ||
          _visible != true ||
          watchFailed) {
        return;
      }
      final member = currentMember;
      final page = currentPage;
      final memberReady =
          member != null &&
          !member.metadata.isFromCache &&
          !member.metadata.hasPendingWrites;
      final pageReady =
          page != null &&
          !page.metadata.isFromCache &&
          !page.metadata.hasPendingWrites;
      if (memberReady &&
          (member.data()?['enabled'] != true ||
              member.data()?['status'] == 'disabling')) {
        fail(StateError('Membership unavailable'), StackTrace.current);
        return;
      }
      if (memberReady && pageReady) {
        watchTimer?.cancel();
        watchTimer = null;
        setState(() {
          checking = false;
          watchError = null;
          saved = repo.resolveBookmarkPage(page);
        });
      } else {
        scheduleWatchTimeout(request);
        setState(() {
          checking = true;
          watchError = null;
        });
      }
    }

    membershipSubscription = repo.watchMembership().listen((snapshot) {
      if (!mounted || request != watchGeneration || _visible != true) return;
      currentMember = snapshot;
      publish();
    }, onError: fail);
    bookmarkSubscription = repo
        .watchBookmarks(kind: kind, cursor: pageStack.last)
        .listen((snapshot) {
          if (!mounted || request != watchGeneration || _visible != true) {
            return;
          }
          currentPage = snapshot;
          publish();
        }, onError: fail);
  }

  void scheduleWatchTimeout(int request) {
    watchTimer ??= Timer(const Duration(seconds: 12), () {
      watchTimer = null;
      if (!mounted || request != watchGeneration || !checking) return;
      setState(() {
        checking = false;
        watchError = StateError('Saved needs a current connection.');
      });
    });
  }

  void refresh() {
    final repo = widget.repo;
    if (repo is FirestoreDiscovery) {
      final page = currentPage;
      if (!checking &&
          watchError == null &&
          page != null &&
          !page.metadata.isFromCache &&
          !page.metadata.hasPendingWrites) {
        setState(() => saved = repo.resolveBookmarkPage(page));
      } else {
        setState(watchPage);
      }
    } else {
      setState(
        () => saved = repo.bookmarks(kind: kind, cursor: pageStack.last),
      );
    }
  }

  void restartPage() {
    setState(watchPage);
    if (widget.repo is! FirestoreDiscovery) refresh();
  }

  void filter(ContentKind? type) {
    kind = type;
    pageStack.removeRange(1, pageStack.length);
    restartPage();
  }

  @override
  Widget build(BuildContext context) => PageFrame(
    children: [
      Wrap(
        alignment: WrapAlignment.spaceBetween,
        crossAxisAlignment: WrapCrossAlignment.center,
        spacing: 20,
        runSpacing: 12,
        children: [
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                afterglowText(context, 'Saved library'),
                style: Theme.of(context).textTheme.headlineLarge,
              ),
              if (afterglowEnabled && !widget.asPanel) ...[
                const SizedBox(height: 6),
                Text(
                  afterglowText(
                    context,
                    'Your favorite places, guides and stories.',
                  ),
                ),
              ],
            ],
          ),
          if (afterglowEnabled && !widget.asPanel)
            OutlinedButton.icon(
              onPressed: () => context.go('/explore'),
              icon: const Icon(Icons.explore_outlined),
              label: Text(afterglowText(context, 'Explore more')),
            ),
        ],
      ),
      const SizedBox(height: 9),
      TextField(
        controller: searchController,
        onChanged: (value) => setState(() => query = value),
        decoration: InputDecoration(
          labelText: afterglowText(context, 'Search this saved page'),
          prefixIcon: const Icon(Icons.search),
          suffixIcon: query.isEmpty
              ? null
              : IconButton(
                  tooltip: afterglowText(context, 'Clear search'),
                  onPressed: clearSearch,
                  icon: const Icon(Icons.close),
                ),
        ),
      ),
      Wrap(
        spacing: 8,
        runSpacing: 8,
        children: [
          ChoiceChip(
            label: Text(afterglowText(context, 'All saved')),
            selected: kind == null,
            onSelected: (_) => filter(null),
          ),
          for (final type in ContentKind.values)
            ChoiceChip(
              label: Text(afterglowText(context, type.label)),
              selected: kind == type,
              onSelected: (on) => filter(on ? type : null),
            ),
          IconButton(
            tooltip: afterglowText(context, 'Refresh Saved'),
            onPressed: () => filter(kind),
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      const SizedBox(height: 14),
      if (watchError case final error?)
        failedContent(restartPage, error: error)
      else if (checking)
        loadingContent()
      else
        loadContent(saved, refresh, (page) {
          final matches = page.items.where((entry) {
            final card = entry.target.status == TargetStatus.available
                ? entry.target.card
                : null;
            return matchesSearch(query, [
              entry.ref.kind.label,
              if (card != null) card.title,
              if (card?.data['address'] case final String address) address,
            ]);
          }).toList();
          final gridCards = afterglowEnabled && !widget.asPanel
              ? matches
                    .where(
                      (entry) => entry.target.status == TargetStatus.available,
                    )
                    .map((entry) => entry.target.card!)
                    .toList()
              : <ContentCard>[];
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (page.items.isEmpty)
                StatePanel(afterglowText(context, 'Nothing saved here yet')),
              if (page.items.isNotEmpty && matches.isEmpty)
                if (afterglowEnabled && !widget.asPanel)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 56),
                    child: Center(
                      child: Column(
                        children: [
                          const CircleAvatar(
                            radius: 32,
                            child: Icon(Icons.bookmark_border),
                          ),
                          const SizedBox(height: 16),
                          Text(
                            afterglowText(context, 'No matches on this page'),
                            style: Theme.of(context).textTheme.titleLarge,
                          ),
                          const SizedBox(height: 6),
                          Text(
                            afterglowText(
                              context,
                              'Try another search or browse another page.',
                            ),
                          ),
                          const SizedBox(height: 16),
                          OutlinedButton(
                            onPressed: clearSearch,
                            child: Text(afterglowText(context, 'Clear search')),
                          ),
                        ],
                      ),
                    ),
                  )
                else
                  StatePanel(afterglowText(context, 'No matches on this page')),
              if (gridCards.isNotEmpty)
                TodayContentGrid(
                  widget.repo,
                  gridCards,
                  mixed: true,
                  showHeading: false,
                  itemWrapper: (card, child) =>
                      card.ref.kind != ContentKind.post
                      ? child
                      : _SavedStoryAccessCard(
                          key: ValueKey(card.ref.key),
                          repo: widget.repo,
                          card: card,
                          reload: refresh,
                          remove: remove,
                          removing: busyId != null,
                          useSavedVisibility: true,
                          child: child,
                        ),
                ),
              for (final entry in matches.where(
                (entry) =>
                    gridCards.isEmpty ||
                    entry.target.status != TargetStatus.available,
              )) ...[
                EditorialPanel(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        entry.target.status == TargetStatus.available
                            ? entry.target.card!.title
                            : afterglowText(
                                context,
                                'Saved target unavailable',
                              ),
                        style: Theme.of(context).textTheme.titleMedium,
                      ),
                      Text(
                        afterglowText(context, entry.ref.kind.label),
                        style: TextStyle(
                          color: Theme.of(context).colorScheme.onSurfaceVariant,
                        ),
                      ),
                      Wrap(
                        spacing: 8,
                        children: [
                          if (entry.target.status != TargetStatus.unavailable)
                            TextButton(
                              onPressed: () async {
                                if (widget.asPanel) {
                                  await openContent(
                                    context,
                                    widget.repo,
                                    entry.ref,
                                  );
                                } else {
                                  await _openDiscoveryCard(
                                    context,
                                    widget.repo,
                                    entry.ref,
                                  );
                                }
                                if (mounted) refresh();
                              },
                              child: Text(
                                afterglowText(
                                  context,
                                  entry.target.status == TargetStatus.superseded
                                      ? 'Review guide version'
                                      : 'Open',
                                ),
                              ),
                            ),
                          TextButton(
                            onPressed: busyId != null
                                ? null
                                : () => remove(entry.ref),
                            child: Text(
                              afterglowText(
                                context,
                                busyId == entry.ref.key
                                    ? 'Removing…'
                                    : 'Unsave',
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 8),
              ],
              Wrap(
                spacing: 8,
                children: [
                  if (pageStack.length > 1)
                    OutlinedButton(
                      onPressed: () {
                        pageStack.removeLast();
                        restartPage();
                      },
                      child: Text(
                        afterglowText(context, 'Previous saved page'),
                      ),
                    ),
                  if (page.cursor != null)
                    OutlinedButton(
                      onPressed: () {
                        pageStack.add(page.cursor);
                        restartPage();
                      },
                      child: Text(afterglowText(context, 'Next saved page')),
                    ),
                ],
              ),
            ],
          );
        }),
    ],
  );

  void clearSearch() => setState(() {
    searchController.clear();
    query = '';
  });

  Future<void> remove(ContentRef ref) async {
    final repo = widget.repo;
    final generation = accountGeneration;
    bool current() =>
        mounted && widget.repo == repo && accountGeneration == generation;
    setState(() => busyId = ref.key);
    try {
      await repo.setSaved(ref, false);
      if (current() && repo is! FirestoreDiscovery) refresh();
    } catch (_) {
      if (mounted && current()) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Could not unsave this item.')),
        );
      }
    } finally {
      if (current()) setState(() => busyId = null);
    }
  }
}
