part of 'screens.dart';

class CommunityScreen extends ConsumerStatefulWidget {
  const CommunityScreen(
    this.repo, {
    this.author,
    this.profilePage = false,
    this.profileTab,
    super.key,
  });
  final DiscoveryRepository? repo;
  final String? author;
  final bool profilePage;
  final String? profileTab;

  @override
  ConsumerState<CommunityScreen> createState() => _CommunityScreenState();
}

class _CommunityScreenState extends ConsumerState<CommunityScreen> {
  List<ContentCard> items = [];
  Object? cursor;
  Data? profile;
  Object? failure;
  bool refreshQueued = false;
  bool loading = false;
  bool profileUnavailable = false;
  bool following = false;
  int generation = 0;
  int guidesRefresh = 0;
  bool? _wasVisible;
  StreamSubscription<ContentPage<ContentCard>>? _feedWatch;
  Timer? _feedWatchTimer;
  int _feedWatchGeneration = 0;
  static const _feedWatchDeadline = Duration(seconds: 6);

  bool get _usesLiveFeed =>
      !widget.profilePage &&
      widget.author == null &&
      widget.repo is PostFeedWatchRepository;

  @override
  void initState() {
    super.initState();
    if (widget.repo != null && !_usesLiveFeed) load();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final visible =
        CommunityVisibility.of(context) && TickerMode.valuesOf(context).enabled;
    final returning = _wasVisible == false && visible;
    _wasVisible = visible;
    if (!visible) {
      _stopFeedWatch();
    } else if (_usesLiveFeed) {
      _scheduleFeedWatch();
    } else if (returning && widget.repo != null) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted && _wasVisible == true) load();
      });
    }
  }

  @override
  void didUpdateWidget(CommunityScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.repo != widget.repo || oldWidget.author != widget.author) {
      _stopFeedWatch();
      generation++;
      items = [];
      cursor = null;
      profile = null;
      failure = null;
      refreshQueued = false;
      loading = false;
      profileUnavailable = false;
      following = false;
      if (_usesLiveFeed) {
        if (_wasVisible == true) _scheduleFeedWatch();
      } else if (widget.repo != null) {
        load();
      }
    }
  }

  void _scheduleFeedWatch() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && _wasVisible == true) _startFeedWatch();
    });
  }

  void _stopFeedWatch() {
    _feedWatchGeneration++;
    _feedWatchTimer?.cancel();
    _feedWatchTimer = null;
    final subscription = _feedWatch;
    _feedWatch = null;
    if (subscription != null) unawaited(subscription.cancel());
  }

  void _startFeedWatch({bool restart = false}) {
    final repo = widget.repo;
    if (!mounted ||
        repo == null ||
        !_usesLiveFeed ||
        _wasVisible != true ||
        repo is! PostFeedWatchRepository) {
      return;
    }
    if (_feedWatch != null && !restart) return;
    _stopFeedWatch();
    final feedRepo = repo as PostFeedWatchRepository;
    final watchGeneration = _feedWatchGeneration;
    setState(() {
      loading = true;
      failure = null;
    });
    _feedWatchTimer = Timer(_feedWatchDeadline, () {
      if (!mounted || watchGeneration != _feedWatchGeneration || !loading) {
        return;
      }
      _stopFeedWatch();
      setState(() {
        failure = TimeoutException('Community feed did not reach the server');
        loading = false;
      });
    });
    final feed = following
        ? feedRepo.watchFollowingPosts()
        : feedRepo.watchPosts();
    final feedFollowing = following;
    _feedWatch = feed.listen(
      (page) {
        if (!mounted ||
            watchGeneration != _feedWatchGeneration ||
            widget.repo != repo ||
            following != feedFollowing ||
            _wasVisible != true) {
          return;
        }
        _feedWatchTimer?.cancel();
        _feedWatchTimer = null;
        setState(() {
          items = page.items;
          cursor = page.cursor;
          failure = null;
          loading = false;
        });
      },
      onError: (Object error, StackTrace stackTrace) {
        if (!mounted ||
            watchGeneration != _feedWatchGeneration ||
            widget.repo != repo) {
          return;
        }
        _feedWatchTimer?.cancel();
        _feedWatchTimer = null;
        setState(() {
          failure = error;
          loading = false;
        });
      },
      onDone: () {
        if (!mounted ||
            watchGeneration != _feedWatchGeneration ||
            widget.repo != repo) {
          return;
        }
        _feedWatchTimer?.cancel();
        _feedWatchTimer = null;
        setState(() {
          failure = StateError('Community feed listener closed');
          loading = false;
        });
      },
    );
  }

  Future<void> load({bool append = false}) async {
    final repo = widget.repo;
    if (repo == null) return;
    if (!append && _usesLiveFeed && _wasVisible == true) {
      _startFeedWatch(restart: true);
      return;
    }
    if (loading) {
      refreshQueued = refreshQueued || !append;
      return;
    }
    setState(() {
      loading = true;
      failure = null;
      if (!append) {
        items = [];
        cursor = null;
        profile = null;
      }
    });
    final requestGeneration = generation;
    final filter = following;
    final author = widget.author;
    bool current() =>
        mounted &&
        generation == requestGeneration &&
        widget.repo == repo &&
        widget.author == author;
    try {
      final authorProfile = author == null ? null : await repo.profile(author);
      if (!current() || filter != following) return;
      final unavailable = author != null && authorProfile == null;
      final page = unavailable
          ? const ContentPage<ContentCard>([])
          : filter && repo is FirestoreDiscovery
          ? await repo.followingPosts(cursor: append ? cursor : null)
          : await repo.posts(author: author, cursor: append ? cursor : null);
      if (!current() || filter != following) return;
      setState(() {
        final byId = {
          for (final card in [...items, ...page.items]) card.ref.id: card,
        };
        items = byId.values.toList();
        cursor = page.cursor;
        profile = authorProfile;
        profileUnavailable = unavailable;
      });
    } catch (error) {
      if (current() && filter == following) {
        setState(() {
          failure = error;
          items = [];
          cursor = null;
        });
      }
    } finally {
      if (current()) {
        setState(() => loading = false);
        if (refreshQueued) {
          refreshQueued = false;
          await load();
        }
      }
    }
  }

  void _filter(bool value) {
    if (value == following) return;
    if (value) _stopFeedWatch();
    setState(() {
      following = value;
      items = [];
      failure = null;
      cursor = null;
    });
    load();
  }

  Future<void> _compose(
    SocialRepository social,
    DiscoveryRepository repo,
    TripRepository trips, {
    bool photo = false,
  }) async {
    var publishedAudience = 'members';
    final published = await composePost(
      context,
      social,
      repo,
      trips,
      photoComposer: photo,
      onPublished: (value) => publishedAudience = value,
    );
    if (mounted &&
        widget.repo == repo &&
        ref.read(socialProvider) == social &&
        published == true) {
      ref.read(socialRefreshProvider.notifier).changed();
      if (afterglowEnabled &&
          MediaQuery.sizeOf(context).width >= Editorial.wide &&
          GoRouter.maybeOf(context) != null) {
        final messenger = ScaffoldMessenger.maybeOf(context);
        final message = afterglowText(context, 'Story published');
        context.go(
          '/community/profile/${Uri.encodeComponent(repo.profileId)}${publishedAudience == 'private' ? '?tab=private' : ''}',
        );
        messenger?.showSnackBar(SnackBar(content: Text(message)));
      }
    }
  }

  Widget profilePage(
    DiscoveryRepository repo,
    String author, {
    Data? liveProfile,
  }) {
    final data = liveProfile ?? profile;
    final own = author == repo.profileId;
    final showSaved = own && widget.profileTab == 'saved';
    final showPrivate =
        own &&
        repo is FirestoreDiscovery &&
        repo.fixture &&
        widget.profileTab == 'private';
    final showGuides =
        widget.profileTab == 'guides' && repo is ProfileGuidesRepository;
    final showMoments =
        widget.profileTab == 'moments' &&
        repo is FirestoreDiscovery &&
        afterglowMediaEnabled;
    if (failure != null) {
      return PageFrame(children: [failedContent(load, error: failure)]);
    }
    if (loading && data == null) {
      return PageFrame(children: [loadingContent()]);
    }
    if ((liveProfile == null && profileUnavailable) || data == null) {
      return PageFrame(
        children: [StatePanel(afterglowText(context, 'Profile unavailable'))],
      );
    }
    final cover = data['coverAsset'] as String? ?? '';
    final avatar = data['avatarAsset'] as String? ?? '';
    return PageFrame(
      maxWidth: 1200,
      children: [
        Align(
          alignment: Alignment.centerLeft,
          child: TextButton.icon(
            onPressed: () => context.go('/community'),
            icon: const Icon(Icons.chevron_left),
            label: Text(afterglowText(context, 'Community')),
          ),
        ),
        const SizedBox(height: 8),
        _CommunityProfileHero(
          cover: cover,
          avatar: avatar,
          name: data['name'] as String? ?? author,
        ),
        const SizedBox(height: 12),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    data['name'] as String? ?? 'Profile',
                    style: Theme.of(context).textTheme.headlineLarge,
                  ),
                  Text(
                    '@$author',
                    style: TextStyle(
                      color: Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                  ),
                  if (data['bio'] case final String bio
                      when bio.trim().isNotEmpty) ...[
                    const SizedBox(height: 8),
                    Text(bio),
                  ],
                ],
              ),
            ),
            if (own && repo is FirestoreDiscovery && repo.fixture)
              OutlinedButton.icon(
                onPressed: () => context.go('/community/profile/edit'),
                icon: const Icon(Icons.edit_outlined),
                label: Text(afterglowText(context, 'Edit profile')),
              )
            else if (!own &&
                repo is FirestoreDiscovery &&
                repo.fixture &&
                data['freezePublication'] != true)
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  ProfileFollow(repo, author, key: ValueKey(author)),
                  OutlinedButton.icon(
                    onPressed: () => context.go('/inbox'),
                    icon: const Icon(Icons.chat_bubble_outline, size: 17),
                    label: Text(afterglowText(context, 'Message')),
                  ),
                ],
              ),
          ],
        ),
        const SizedBox(height: 24),
        Row(
          children: [
            Expanded(
              child: Container(
                padding: const EdgeInsets.all(3),
                decoration: BoxDecoration(
                  color: Theme.of(context).colorScheme.onSurface
                      .withValues(alpha: 0.07),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Wrap(
                  spacing: 2,
                  children: [
                    ChoiceChip(
                      label: Text(afterglowText(context, 'Posts')),
                      selected:
                          !showSaved &&
                          !showGuides &&
                          !showMoments &&
                          !showPrivate,
                      labelStyle: TextStyle(
                        color:
                            !showSaved &&
                                !showGuides &&
                                !showMoments &&
                                !showPrivate
                            ? Theme.of(context).colorScheme.primary
                            : Theme.of(context).colorScheme.onSurfaceVariant,
                        fontWeight:
                            !showSaved &&
                                !showGuides &&
                                !showMoments &&
                                !showPrivate
                            ? FontWeight.w600
                            : FontWeight.w400,
                      ),
                      showCheckmark: false,
                      side: BorderSide.none,
                      backgroundColor: Colors.transparent,
                      selectedColor: Theme.of(context).colorScheme.surface,
                      onSelected: (_) => context.go(
                        '/community/profile/${Uri.encodeComponent(author)}',
                      ),
                    ),
                    if (repo is FirestoreDiscovery && afterglowMediaEnabled)
                      ChoiceChip(
                        label: Text(afterglowText(context, 'Moments')),
                        selected: showMoments,
                        labelStyle: TextStyle(
                          color: showMoments
                              ? Theme.of(context).colorScheme.primary
                              : Theme.of(context).colorScheme.onSurfaceVariant,
                          fontWeight: showMoments
                              ? FontWeight.w600
                              : FontWeight.w400,
                        ),
                        showCheckmark: false,
                        side: BorderSide.none,
                        backgroundColor: Colors.transparent,
                        selectedColor: Theme.of(context).colorScheme.surface,
                        onSelected: (_) => context.go(
                          '/community/profile/${Uri.encodeComponent(author)}?tab=moments',
                        ),
                      ),
                    if (repo is ProfileGuidesRepository)
                      ChoiceChip(
                        label: Text(afterglowText(context, 'Guides')),
                        selected: showGuides,
                        labelStyle: TextStyle(
                          color: showGuides
                              ? Theme.of(context).colorScheme.primary
                              : Theme.of(context).colorScheme.onSurfaceVariant,
                          fontWeight: showGuides
                              ? FontWeight.w600
                              : FontWeight.w400,
                        ),
                        showCheckmark: false,
                        side: BorderSide.none,
                        backgroundColor: Colors.transparent,
                        selectedColor: Theme.of(context).colorScheme.surface,
                        onSelected: (_) => context.go(
                          '/community/profile/${Uri.encodeComponent(author)}?tab=guides',
                        ),
                      ),
                    if (own)
                      ChoiceChip(
                        label: Text(afterglowText(context, 'Saved stories')),
                        selected: showSaved,
                        labelStyle: TextStyle(
                          color: showSaved
                              ? Theme.of(context).colorScheme.primary
                              : Theme.of(context).colorScheme.onSurfaceVariant,
                          fontWeight: showSaved
                              ? FontWeight.w600
                              : FontWeight.w400,
                        ),
                        showCheckmark: false,
                        side: BorderSide.none,
                        backgroundColor: Colors.transparent,
                        selectedColor: Theme.of(context).colorScheme.surface,
                        onSelected: (_) => context.go(
                          '/community/profile/${Uri.encodeComponent(author)}?tab=saved',
                        ),
                      ),
                    if (own && repo is FirestoreDiscovery && repo.fixture)
                      ChoiceChip(
                        label: Text(afterglowText(context, 'Private stories')),
                        selected: showPrivate,
                        showCheckmark: false,
                        side: BorderSide.none,
                        backgroundColor: Colors.transparent,
                        selectedColor: Theme.of(context).colorScheme.surface,
                        onSelected: (_) => context.go(
                          '/community/profile/${Uri.encodeComponent(author)}?tab=private',
                        ),
                      ),
                  ],
                ),
              ),
            ),
            IconButton(
              tooltip: afterglowText(context, 'Refresh profile'),
              onPressed: loading
                  ? null
                  : () {
                      if (showGuides || showMoments || showPrivate) {
                        setState(() => guidesRefresh++);
                      }
                      load();
                    },
              icon: const Icon(Icons.refresh),
            ),
          ],
        ),
        const SizedBox(height: 12),
        if (showPrivate)
          _PrivateStories(repo, key: ValueKey((repo, guidesRefresh)))
        else if (showSaved)
          _ProfileSavedStories(repo, key: ObjectKey(repo))
        else if (showGuides)
          _ProfileGuides(
            repo,
            author,
            key: ValueKey((repo, author, guidesRefresh)),
          )
        else if (showMoments)
          _ProfileMoments(
            repo,
            author,
            key: ValueKey((repo, author, guidesRefresh)),
          )
        else if (items.isEmpty)
          StatePanel(afterglowText(context, 'No published posts yet'))
        else
          TodayContentGrid(
            repo,
            items,
            stories: true,
            showHeading: false,
            itemWrapper: (card, child) => _SavedStoryAccessCard(
              key: ValueKey(card.ref.key),
              repo: repo,
              card: card,
              reload: load,
              remove: (_) async {},
              removing: false,
              saved: false,
              child: child,
            ),
          ),
        if (!showSaved &&
            !showGuides &&
            !showMoments &&
            !showPrivate &&
            loading)
          loadingContent()
        else if (!showSaved &&
            !showGuides &&
            !showMoments &&
            !showPrivate &&
            cursor != null)
          Align(
            alignment: Alignment.centerLeft,
            child: OutlinedButton(
              onPressed: () => load(append: true),
              child: Text(afterglowText(context, 'Load more posts')),
            ),
          ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final repo = widget.repo;
    final author = widget.author;
    final social = ref.watch(socialProvider);
    final trips = ref.watch(tripsProvider);
    final canFollow =
        afterglowEnabled && repo is FirestoreDiscovery && repo.fixture;
    ref.listen(socialRefreshProvider, (_, _) => load());
    if (canFollow) {
      ref.listen(followingRefreshProvider, (_, _) {
        if (following) load();
      });
    }
    if (widget.profilePage && repo != null && author != null) {
      if (repo is FirestoreDiscovery) {
        return _ProfileAccessGate(
          repo: repo,
          author: author,
          retry: load,
          builder: (data) => profilePage(repo, author, liveProfile: data),
        );
      }
      return profilePage(repo, author);
    }
    final header = <Widget>[
      if (afterglowEnabled && profile != null)
        ProfilePhotoPreview(
          cover: profile?['coverAsset'] as String? ?? '',
          avatar: profile?['avatarAsset'] as String? ?? '',
        ),
      LayoutBuilder(
        builder: (context, constraints) {
          final title = Text(
            author == null
                ? afterglowText(context, 'Community')
                : profile?['name'] as String? ?? 'Profile',
            key: author == null ? const ValueKey('page-Community') : null,
            style: Theme.of(context).textTheme.displaySmall,
          );
          final actions = <Widget>[
            if (author == null &&
                repo is FirestoreDiscovery &&
                social is FirestoreSocial &&
                trips != null)
              Padding(
                padding: const EdgeInsets.only(left: 8),
                child: OutlinedButton.icon(
                  onPressed: () => openPanel(
                    context,
                    afterglowText(context, 'Living Guides'),
                    _GuideLibrary(repo, social, trips),
                  ),
                  icon: const Icon(Icons.map_outlined),
                  label: Text(afterglowText(context, 'Living Guides')),
                ),
              ),
            if (author == null &&
                repo != null &&
                trips != null &&
                social != null)
              Padding(
                padding: const EdgeInsets.only(left: 8),
                child: FilledButton.icon(
                  onPressed: () => _compose(social, repo, trips),
                  icon: const Icon(Icons.edit_outlined),
                  label: Text(afterglowText(context, 'New story')),
                ),
              ),
            if (repo != null)
              IconButton(
                tooltip: afterglowText(context, 'Refresh feed'),
                onPressed: loading ? null : load,
                icon: const Icon(Icons.refresh),
              ),
          ];
          if (constraints.maxWidth < 600) {
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                title,
                Wrap(runSpacing: 4, children: actions),
              ],
            );
          }
          return Row(
            children: [
              Expanded(child: title),
              ...actions,
            ],
          );
        },
      ),
      if (author == null) const SizedBox(height: 8),
      if (author == null)
        Text(
          afterglowText(
            context,
            following
                ? 'Recent stories from people you follow.'
                : 'Recent stories from TripMate members.',
          ),
          style: TextStyle(
            color: Theme.of(context).colorScheme.onSurfaceVariant,
          ),
        ),
      if (canFollow &&
          author != null &&
          author != repo.profileId &&
          profile != null &&
          profile?['freezePublication'] != true) ...[
        Text('@$author'),
        const SizedBox(height: 10),
        Align(
          alignment: Alignment.centerLeft,
          child: ProfileFollow(repo, author, key: ValueKey(author)),
        ),
        const SizedBox(height: 8),
      ],
      if (profile?['bio'] case final String bio when bio.trim().isNotEmpty)
        Text(bio),
      const SizedBox(height: 18),
    ];
    Widget feedTab(String label, bool selected, VoidCallback onTap) {
      final colors = Theme.of(context).colorScheme;
      return Semantics(
        selected: selected,
        button: true,
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(8),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              border: Border(
                bottom: BorderSide(
                  color: selected ? colors.primary : Colors.transparent,
                  width: 2.5,
                ),
              ),
            ),
            child: Text(
              afterglowText(context, label),
              style: TextStyle(
                fontSize: 14.5,
                fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                color: selected ? colors.primary : colors.onSurfaceVariant,
              ),
            ),
          ),
        ),
      );
    }

    final filters = afterglowEnabled
        ? [
            feedTab('For you', !following, () => _filter(false)),
            feedTab('Following', following, () => _filter(true)),
          ]
        : [
            ChoiceChip(
              label: Text(afterglowText(context, 'For you')),
              selected: !following,
              onSelected: (_) => _filter(false),
            ),
            ChoiceChip(
              label: Text(afterglowText(context, 'Following')),
              selected: following,
              onSelected: (_) => _filter(true),
            ),
          ];
    final feed = <Widget>[
      if (repo == null)
        const StatePanel('Community requires fixture sign-in')
      else if (failure != null)
        failedContent(load, error: failure)
      else if (loading && items.isEmpty)
        loadingContent()
      else if (profileUnavailable)
        StatePanel(afterglowText(context, 'Profile unavailable'))
      else ...[
        if (items.isEmpty)
          StatePanel(
            afterglowText(
              context,
              following
                  ? (cursor == null
                        ? 'No stories from followed people yet'
                        : 'No followed stories in this page')
                  : 'No published posts yet',
            ),
          ),
        for (final (card, cover) in items.map(
          (card) => (
            card,
            afterglowMediaEnabled
                ? readUploadedPhotos(card.data['media']).firstOrNull
                : null,
          ),
        )) ...[
          _SavedStoryAccessCard(
            key: ValueKey(card.ref.key),
            repo: repo,
            card: card,
            reload: load,
            remove: (_) async {},
            removing: false,
            saved: false,
            child: Container(
              padding: afterglowEnabled
                  ? const EdgeInsets.symmetric(vertical: 18)
                  : const EdgeInsets.all(Editorial.medium),
              decoration: afterglowEnabled
                  ? BoxDecoration(
                      border: Border(
                        bottom: BorderSide(
                          color: Theme.of(context).colorScheme.outlineVariant,
                        ),
                      ),
                    )
                  : BoxDecoration(
                      color: Theme.of(context).colorScheme.surface,
                      border: Border.all(
                        color: Theme.of(context).colorScheme.outlineVariant,
                      ),
                      borderRadius: BorderRadius.circular(Editorial.radius),
                    ),
              child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.center,
                          children: [
                            Expanded(
                              child: InkWell(
                                borderRadius: BorderRadius.circular(12),
                                onTap: author == null
                                    ? () => openProfile(
                                        context,
                                        repo,
                                        card.authorId,
                                      )
                                    : null,
                                child: Padding(
                                  padding: const EdgeInsets.symmetric(
                                    vertical: 2,
                                  ),
                                  child: Row(
                                    children: [
                                      Container(
                                        padding: const EdgeInsets.all(2),
                                        decoration: BoxDecoration(
                                          shape: BoxShape.circle,
                                          border: Border.all(
                                            color: Theme.of(context)
                                                .colorScheme
                                                .primary
                                                .withValues(alpha: .55),
                                            width: 1.5,
                                          ),
                                        ),
                                        child: ExcludeSemantics(
                                          child: CircleAvatar(
                                            radius: 18,
                                            backgroundColor: Theme.of(
                                              context,
                                            ).colorScheme.secondaryContainer,
                                            foregroundColor: Theme.of(
                                              context,
                                            ).colorScheme.primary,
                                            child:
                                                _profileInitials(
                                                  card.data['authorName']
                                                          as String? ??
                                                      card.authorId,
                                                ).isEmpty
                                                ? const Icon(
                                                    Icons.person_outline,
                                                    size: 18,
                                                  )
                                                : Text(
                                                    _profileInitials(
                                                      card.data['authorName']
                                                              as String? ??
                                                          card.authorId,
                                                    ),
                                                    style: const TextStyle(
                                                      fontWeight:
                                                          FontWeight.w700,
                                                      fontSize: 12,
                                                    ),
                                                  ),
                                          ),
                                        ),
                                      ),
                                      const SizedBox(width: 10),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              card.data['authorName']
                                                      as String? ??
                                                  card.authorId,
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                              style: Theme.of(context)
                                                  .textTheme
                                                  .titleMedium
                                                  ?.copyWith(
                                                    fontSize: 14.5,
                                                    fontWeight: FontWeight.w700,
                                                  ),
                                            ),
                                            Text(
                                              [
                                                if (card.authorId.isNotEmpty)
                                                  '@${card.authorId}',
                                                if (card.data['publicationKind'] ==
                                                    'guide')
                                                  afterglowText(
                                                    context,
                                                    'Living Guide',
                                                  ),
                                                if (card.publishedOn.isNotEmpty)
                                                  card.publishedOn,
                                              ].join(' · '),
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                              style: Theme.of(context)
                                                  .textTheme
                                                  .bodySmall
                                                  ?.copyWith(
                                                    color: Theme.of(context)
                                                        .colorScheme
                                                        .onSurfaceVariant,
                                                  ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                            if (afterglowEnabled &&
                                author == null &&
                                card.authorId.isNotEmpty &&
                                card.authorId != repo.profileId &&
                                repo is FirestoreDiscovery &&
                                repo.fixture)
                              ProfileFollow(
                                repo,
                                card.authorId,
                                label: 'Follow @${card.authorId}',
                                compact: true,
                              ),
                          ],
                        ),
                        if (cover case final photo?) ...[
                          const SizedBox(height: 12),
                          InkWell(
                            borderRadius: BorderRadius.circular(16),
                            onTap: () async {
                              if (afterglowEnabled &&
                                  MediaQuery.sizeOf(context).width >=
                                      Editorial.wide) {
                                context.go(
                                  '/community/post/${Uri.encodeComponent(card.ref.id)}',
                                );
                                return;
                              }
                              final changed = await openContent(
                                context,
                                repo,
                                card.ref,
                                title: card.data['publicationKind'] == 'guide'
                                    ? 'Living Guide'
                                    : null,
                              );
                              if (mounted && changed == true) await load();
                            },
                            child: ClipRRect(
                              borderRadius: BorderRadius.circular(16),
                              child: AspectRatio(
                                aspectRatio: 1.45,
                                child: _FeedCover(
                                  photo,
                                  card.ref.id,
                                  key: ValueKey((card.ref.id, photo.id)),
                                ),
                              ),
                            ),
                          ),
                        ] else if (afterglowEnabled) ...[
                          const SizedBox(height: 12),
                          InkWell(
                            borderRadius: BorderRadius.circular(16),
                            onTap: () async {
                              if (MediaQuery.sizeOf(context).width >=
                                  Editorial.wide) {
                                context.go(
                                  '/community/post/${Uri.encodeComponent(card.ref.id)}',
                                );
                                return;
                              }
                              final changed = await openContent(
                                context,
                                repo,
                                card.ref,
                                title: card.data['publicationKind'] == 'guide'
                                    ? 'Living Guide'
                                    : null,
                              );
                              if (mounted && changed == true) await load();
                            },
                            child: ClipRRect(
                              borderRadius: BorderRadius.circular(16),
                              child: Stack(
                                children: [
                                  SingaporePhoto.forStory(
                                    card.title,
                                  ).image(height: 330),
                                  if (card.data['attachment']
                                      case final Map att
                                      when att['title'] is String &&
                                          (att['title'] as String)
                                              .isNotEmpty)
                                    Positioned(
                                      left: 12,
                                      bottom: 12,
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(
                                          horizontal: 10,
                                          vertical: 6,
                                        ),
                                        decoration: BoxDecoration(
                                          color: Colors.black.withValues(
                                            alpha: .62,
                                          ),
                                          borderRadius: BorderRadius.circular(
                                            999,
                                          ),
                                        ),
                                        child: Row(
                                          mainAxisSize: MainAxisSize.min,
                                          children: [
                                            Icon(
                                              att['kind'] == 'guide'
                                                  ? Icons.menu_book_outlined
                                                  : Icons.place_outlined,
                                              size: 14,
                                              color: const Color(0xFFF28C66),
                                            ),
                                            const SizedBox(width: 5),
                                            Text(
                                              att['title'] as String,
                                              style: const TextStyle(
                                                color: Colors.white,
                                                fontSize: 12,
                                                fontWeight: FontWeight.w600,
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ),
                                ],
                              ),
                            ),
                          ),
                        ] else if (card.image != null) ...[
                          const SizedBox(height: 10),
                          BundledImage(card.image),
                        ],
                        const SizedBox(height: 10),
                        Row(
                          children: [
                            Expanded(
                              child: Wrap(
                                spacing: 4,
                                runSpacing: 4,
                                crossAxisAlignment: WrapCrossAlignment.center,
                                children: [
                                  if (repo is FirestoreDiscovery &&
                                      repo.fixture)
                                    PostLikeButton(
                                      repo,
                                      card.ref.id,
                                      key: ValueKey('feed-like-${card.ref.id}'),
                                    ),
                                  if (afterglowEnabled &&
                                      repo is FirestoreDiscovery &&
                                      repo.fixture)
                                    IconButton(
                                      tooltip: afterglowText(
                                        context,
                                        'Discussion',
                                      ),
                                      onPressed: () =>
                                          openDiscussion(context, repo, card),
                                      icon: const Icon(
                                        Icons.chat_bubble_outline,
                                        size: 20,
                                      ),
                                    ),
                                  if (afterglowEnabled &&
                                      repo is FirestoreDiscovery &&
                                      repo.fixture)
                                    IconButton(
                                      tooltip: afterglowText(
                                        context,
                                        'Send in a message',
                                      ),
                                      onPressed: () => context.go(
                                        Uri(
                                          path: '/inbox',
                                          queryParameters: {
                                            'post': card.ref.id,
                                          },
                                        ).toString(),
                                      ),
                                      icon: const Icon(
                                        Icons.send_outlined,
                                        size: 20,
                                      ),
                                    ),
                                  if (!afterglowEnabled)
                                    TextButton(
                                      onPressed: () async {
                                        final changed = await openContent(
                                          context,
                                          repo,
                                          card.ref,
                                          title:
                                              card.data['publicationKind'] ==
                                                  'guide'
                                              ? 'Living Guide'
                                              : null,
                                        );
                                        if (mounted && changed == true) {
                                          await load();
                                        }
                                      },
                                      child: Text('Read ${card.title}'),
                                    ),
                                  if (!afterglowEnabled && author == null)
                                    TextButton(
                                      onPressed: () => openProfile(
                                        context,
                                        repo,
                                        card.authorId,
                                      ),
                                      child: Text(
                                        afterglowText(
                                          context,
                                          'Author profile',
                                        ),
                                      ),
                                    ),
                                ],
                              ),
                            ),
                            _SaveButton(repo, card.ref),
                          ],
                        ),
                        const SizedBox(height: 6),
                        InkWell(
                          borderRadius: BorderRadius.circular(10),
                          onTap: () async {
                            if (afterglowEnabled &&
                                MediaQuery.sizeOf(context).width >=
                                    Editorial.wide) {
                              context.go(
                                '/community/post/${Uri.encodeComponent(card.ref.id)}',
                              );
                              return;
                            }
                            final changed = await openContent(
                              context,
                              repo,
                              card.ref,
                              title: card.data['publicationKind'] == 'guide'
                                  ? 'Living Guide'
                                  : null,
                            );
                            if (mounted && changed == true) await load();
                          },
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                card.title,
                                style: Theme.of(context).textTheme.titleMedium
                                    ?.copyWith(
                                      fontSize: 16.5,
                                      fontWeight: FontWeight.w700,
                                      letterSpacing: -.2,
                                    ),
                              ),
                              if (card.data['summary'] case final String summary
                                  when summary.isNotEmpty) ...[
                                const SizedBox(height: 4),
                                Text(
                                  summary,
                                  maxLines: 3,
                                  overflow: TextOverflow.ellipsis,
                                  style: Theme.of(context).textTheme.bodyMedium
                                      ?.copyWith(
                                        color: Theme.of(
                                          context,
                                        ).colorScheme.onSurfaceVariant,
                                        height: 1.45,
                                      ),
                                ),
                              ],
                            ],
                          ),
                        ),
                      ],
                    ),
            ),
          ),
          const SizedBox(height: 12),
        ],
        if (loading)
          loadingContent()
        else if (cursor != null)
          OutlinedButton(
            onPressed: () => load(append: true),
            child: Text(afterglowText(context, 'Load more posts')),
          ),
      ],
    ];
    if (!afterglowEnabled || author != null || repo == null) {
      return PageFrame(maxWidth: 780, children: [...header, ...feed]);
    }
    return PageFrame(
      maxWidth: 1216,
      children: [
        ...header,
        LayoutBuilder(
          builder: (context, constraints) {
            final leftRail = canFollow && constraints.maxWidth >= 1060;
            final momentsRail = _V6MomentsRail(
              posts: items.take(3).toList(),
              onOpen: (card) async {
                if (MediaQuery.sizeOf(context).width >= Editorial.wide) {
                  context.go(
                    '/community/post/${Uri.encodeComponent(card.ref.id)}',
                  );
                  return;
                }
                final changed = await openContent(
                  context,
                  repo,
                  card.ref,
                  title: card.data['publicationKind'] == 'guide'
                      ? 'Living Guide'
                      : null,
                );
                if (mounted && changed == true) await load();
              },
            );
            final body = Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (canFollow) ...[
                  DecoratedBox(
                    decoration: BoxDecoration(
                      border: Border(
                        bottom: BorderSide(
                          color: Theme.of(context).colorScheme.outlineVariant,
                        ),
                      ),
                    ),
                    child: Row(
                      children: [
                        for (var i = 0; i < filters.length; i++) ...[
                          if (i > 0) const SizedBox(width: 20),
                          filters[i],
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),
                ],
                if (canFollow && !leftRail && afterglowMediaEnabled) ...[
                  CommunityMoments(repo, items),
                  const SizedBox(height: 12),
                ],
                if (TickerMode.valuesOf(context).enabled) ...[
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 14,
                      vertical: 8,
                    ),
                    decoration: BoxDecoration(
                      color: Theme.of(context).colorScheme.surface,
                      borderRadius: BorderRadius.circular(AfterglowRadii.pill),
                      border: Border.all(
                        color: Theme.of(context).colorScheme.outlineVariant,
                      ),
                    ),
                    child: Row(
                      children: [
                        ExcludeSemantics(
                          child: CircleAvatar(
                            radius: 18,
                            backgroundColor: Theme.of(
                              context,
                            ).colorScheme.secondaryContainer,
                            foregroundColor: Theme.of(
                              context,
                            ).colorScheme.primary,
                            child: const Icon(Icons.person_outline, size: 18),
                          ),
                        ),
                        const SizedBox(width: 4),
                        Expanded(
                          child: TextButton(
                            onPressed: social != null && trips != null
                                ? () => _compose(social, repo, trips)
                                : null,
                            style: TextButton.styleFrom(
                              alignment: AlignmentDirectional.centerStart,
                              foregroundColor: Theme.of(context)
                                  .colorScheme
                                  .onSurfaceVariant,
                            ),
                            child: Text(
                              afterglowText(context, 'Share a travel moment'),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ),
                        if (afterglowMediaEnabled &&
                            social != null &&
                            trips != null)
                          IconButton(
                            tooltip: afterglowText(
                              context,
                              'Start a photo or video story',
                            ),
                            onPressed: () =>
                                _compose(social, repo, trips, photo: true),
                            icon: const AfterglowGlyph('photo'),
                          ),
                        AfterglowCreate(discovery: repo),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),
                ],
                ...feed,
              ],
            );
            if (constraints.maxWidth < 900) {
              return body;
            }
            return Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (leftRail) ...[
                  SizedBox(
                    width: 186,
                    child: afterglowMediaEnabled
                        ? CommunityMoments(repo, items)
                        : momentsRail,
                  ),
                  const SizedBox(width: 28),
                ],
                Expanded(
                  child: Align(
                    alignment: Alignment.topCenter,
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 640),
                      child: body,
                    ),
                  ),
                ),
                const SizedBox(width: 28),
                SizedBox(
                  width: 280,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      if (canFollow) _PeopleSuggestions(repo),
                      _GuideSuggestions(repo),
                    ],
                  ),
                ),
              ],
            );
          },
        ),
      ],
    );
  }

  @override
  void dispose() {
    _stopFeedWatch();
    super.dispose();
  }
}

class _ProfileMoments extends ConsumerStatefulWidget {
  const _ProfileMoments(this.repo, this.author, {super.key});
  final FirestoreDiscovery repo;
  final String author;

  @override
  ConsumerState<_ProfileMoments> createState() => _ProfileMomentsState();
}

class _ProfileMomentsState extends ConsumerState<_ProfileMoments> {
  late Future<ContentPage<ContentCard>> page = read();

  Future<ContentPage<ContentCard>> read({Object? cursor}) async {
    final result = await widget.repo.posts(
      author: widget.author,
      cursor: cursor,
    );
    return ContentPage(
      result.items
          .where((card) => readUploadedPhotos(card.data['media']).isNotEmpty)
          .toList(),
      cursor: result.cursor,
    );
  }

  void refresh() {
    setState(() {
      page = read();
    });
  }

  void more(ContentPage<ContentCard> current) => setState(() {
    page = read(cursor: current.cursor).then(
      (next) =>
          ContentPage([...current.items, ...next.items], cursor: next.cursor),
    );
  });

  @override
  void didUpdateWidget(_ProfileMoments oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.repo != widget.repo || oldWidget.author != widget.author) {
      page = read();
    }
  }

  @override
  Widget build(BuildContext context) {
    ref.listen(socialRefreshProvider, (_, _) => refresh());
    return loadContent(
      page,
      refresh,
      (data) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (data.items.isEmpty)
            StatePanel(afterglowText(context, 'No moments in the loaded posts'))
          else
            LayoutBuilder(
              builder: (context, constraints) {
                final columns = constraints.maxWidth >= 720
                    ? 3
                    : constraints.maxWidth >= 460
                    ? 2
                    : 1;
                final width =
                    (constraints.maxWidth - (columns - 1) * 16) / columns;
                final ids = data.items.map((card) => card.ref.id).toList();
                return Wrap(
                  spacing: 16,
                  runSpacing: 16,
                  children: [
                    for (final (index, card) in data.items.indexed)
                      SizedBox(
                        width: width,
                        child: _SavedStoryAccessCard(
                          key: ValueKey(card.ref.key),
                          repo: widget.repo,
                          card: card,
                          reload: refresh,
                          remove: (_) async {},
                          removing: false,
                          saved: false,
                          child: Semantics(
                            button: true,
                            label: afterglowVietnamese(context)
                                ? 'Xem khoảnh khắc ${card.title}'
                                : 'Open moment ${card.title}',
                            child: InkWell(
                              onTap: () =>
                                  openMoment(context, widget.repo, ids, index),
                              borderRadius: BorderRadius.circular(14),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  StoryPhoto(
                                    readUploadedPhotos(card.data['media'])
                                        .first,
                                    post: card.ref.id,
                                    thumbnail: true,
                                    playVideo: false,
                                    height: 200,
                                    key: ValueKey((
                                      card.ref.id,
                                      card.data['version'],
                                    )),
                                  ),
                                  const SizedBox(height: 8),
                                  Text(
                                    card.title,
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: Theme.of(context)
                                        .textTheme
                                        .titleSmall,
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
            ),
          if (data.cursor != null)
            Align(
              alignment: Alignment.centerLeft,
              child: OutlinedButton(
                onPressed: () => more(data),
                child: Text(afterglowText(context, 'Load more moments')),
              ),
            ),
        ],
      ),
    );
  }
}

class _ProfileGuides extends ConsumerStatefulWidget {
  const _ProfileGuides(this.repo, this.author, {super.key});
  final DiscoveryRepository repo;
  final String author;

  @override
  ConsumerState<_ProfileGuides> createState() => _ProfileGuidesState();
}

class _ProfileGuidesState extends ConsumerState<_ProfileGuides> {
  late Future<ContentPage<ContentCard>> page = read();

  Future<ContentPage<ContentCard>> read({Object? cursor}) =>
      (widget.repo as ProfileGuidesRepository).guidePosts(
        author: widget.author,
        cursor: cursor,
      );

  void refresh() {
    setState(() {
      page = read();
    });
  }

  void more(ContentPage<ContentCard> current) => setState(() {
    page = read(cursor: current.cursor).then(
      (next) =>
          ContentPage([...current.items, ...next.items], cursor: next.cursor),
    );
  });

  @override
  void didUpdateWidget(_ProfileGuides oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.repo != widget.repo || oldWidget.author != widget.author) {
      page = read();
    }
  }

  @override
  Widget build(BuildContext context) {
    ref.listen(socialRefreshProvider, (_, _) => refresh());
    return loadContent(
      page,
      refresh,
      (data) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (data.items.isEmpty)
            StatePanel(afterglowText(context, 'No published guides yet'))
          else
            TodayContentGrid(
              widget.repo,
              data.items,
              stories: true,
              showHeading: false,
              itemWrapper: (card, child) => _SavedStoryAccessCard(
                key: ValueKey(card.ref.key),
                repo: widget.repo,
                card: card,
                reload: refresh,
                remove: (_) async {},
                removing: false,
                saved: false,
                child: child,
              ),
            ),
          if (data.cursor != null)
            Align(
              alignment: Alignment.centerLeft,
              child: OutlinedButton(
                onPressed: () => more(data),
                child: Text(afterglowText(context, 'Load more guides')),
              ),
            ),
        ],
      ),
    );
  }
}

String _profileInitials(String name) => name
    .trim()
    .split(RegExp(r'\s+'))
    .where((part) => part.isNotEmpty)
    .take(2)
    .map((part) => part.characters.first.toUpperCase())
    .join();

class _CommunityProfileHero extends StatelessWidget {
  const _CommunityProfileHero({
    required this.cover,
    required this.avatar,
    required this.name,
  });

  final String cover;
  final String avatar;
  final String name;

  @override
  Widget build(BuildContext context) {
    final background = SingaporePhoto.profilePresets[cover];
    final portrait = SingaporePhoto.profilePresets[avatar];
    final initials = _profileInitials(name);
    final colors = Theme.of(context).colorScheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Stack(
          clipBehavior: Clip.none,
          children: [
            if (background != null)
              ClipRRect(
                borderRadius: BorderRadius.circular(20),
                child: background.image(height: 168),
              )
            else
              Container(
                height: 152,
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: Theme.of(context).brightness == Brightness.dark
                        ? [
                            const Color(0xFF2B1F1B),
                            const Color(0xFF1F1917),
                            colors.primary.withValues(alpha: .22),
                          ]
                        : [
                            colors.primary.withValues(alpha: .16),
                            colors.secondaryContainer.withValues(alpha: .45),
                            colors.surfaceContainerHighest,
                          ],
                  ),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(
                    color: colors.outlineVariant.withValues(alpha: .6),
                  ),
                ),
              ),
            Positioned(
              left: 24,
              bottom: -38,
              child: ExcludeSemantics(
                child: Container(
                  width: 96,
                  height: 96,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: colors.secondaryContainer,
                    border: Border.all(color: colors.surface, width: 3),
                  ),
                  child: ClipOval(
                    child: portrait != null
                        ? portrait.image(height: 90, thumbnail: true)
                        : Center(
                            child: Text(
                              initials,
                              style: Theme.of(context).textTheme.headlineSmall
                                  ?.copyWith(
                                    color: colors.onSecondaryContainer,
                                    fontWeight: FontWeight.w700,
                                  ),
                            ),
                          ),
                  ),
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 42),
        if (background != null || portrait != null)
          Wrap(
            children: [
              if (background != null) background.credits(context),
              if (portrait != null && portrait != background)
                portrait.credits(context),
            ],
          ),
      ],
    );
  }
}

class _ProfileAccessGate extends StatefulWidget {
  const _ProfileAccessGate({
    required this.repo,
    required this.author,
    required this.builder,
    required this.retry,
  });
  final FirestoreDiscovery repo;
  final String author;
  final Widget Function(Data) builder;
  final VoidCallback retry;

  @override
  State<_ProfileAccessGate> createState() => _ProfileAccessGateState();
}

class _ProfileAccessGateState extends State<_ProfileAccessGate> {
  late Stream<ProfileAccessSnapshot> access = widget.repo.watchProfileAccess(
    widget.author,
  );

  @override
  void didUpdateWidget(_ProfileAccessGate oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.repo != widget.repo || oldWidget.author != widget.author) {
      access = widget.repo.watchProfileAccess(widget.author);
    }
  }

  @override
  Widget build(BuildContext context) => StreamBuilder<ProfileAccessSnapshot>(
    key: ObjectKey(access),
    stream: access,
    builder: (context, snapshot) {
      if (snapshot.hasError ||
          (snapshot.hasData &&
              snapshot.data!.authoritative &&
              snapshot.data!.profile == null)) {
        return PageFrame(
          children: [
            StatePanel(afterglowText(context, 'Profile unavailable')),
            TextButton(
              onPressed: () {
                setState(
                  () => access = widget.repo.watchProfileAccess(widget.author),
                );
                widget.retry();
              },
              child: Text(afterglowText(context, 'Retry')),
            ),
          ],
        );
      }
      final result = snapshot.data;
      if (result == null || !result.authoritative || result.profile == null) {
        return PageFrame(children: [loadingContent()]);
      }
      return widget.builder(result.profile!);
    },
  );
}

class _ProfileSavedStories extends StatefulWidget {
  const _ProfileSavedStories(this.repo, {super.key});
  final DiscoveryRepository repo;

  @override
  State<_ProfileSavedStories> createState() => _ProfileSavedStoriesState();
}

class _ProfileSavedStoriesState extends State<_ProfileSavedStories> {
  final pageStack = <Object?>[null];
  late Future<ContentPage<SavedItem>> saved;
  late _SavedCoordinator coordinator;
  late int revision;
  bool removing = false;
  bool? active;
  bool checking = false;
  Object? watchError;
  int watchGeneration = 0;
  StreamSubscription<QuerySnapshot<Data>>? subscription;
  StreamSubscription<DocumentSnapshot<Data>>? memberSubscription;
  QuerySnapshot<Data>? currentPage;
  DocumentSnapshot<Data>? currentMember;
  bool watchFailed = false;
  Timer? watchTimer;

  @override
  void initState() {
    super.initState();
    coordinator = _savedCoordinator(widget.repo)..addListener(savedChanged);
    revision = coordinator.revision;
    saved = widget.repo is FirestoreDiscovery
        ? Future.value(const ContentPage<SavedItem>([]))
        : widget.repo.bookmarks(kind: ContentKind.post);
  }

  void savedChanged() {
    if (!mounted || revision == coordinator.revision) return;
    revision = coordinator.revision;
    if (widget.repo is! FirestoreDiscovery) refresh();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final next = CommunityVisibility.of(context);
    if (active == next) return;
    active = next;
    if (next) {
      watchPage();
      if (widget.repo is! FirestoreDiscovery) refresh();
    } else {
      stopWatch();
    }
  }

  void stopWatch() {
    watchGeneration++;
    watchTimer?.cancel();
    watchTimer = null;
    subscription?.cancel();
    subscription = null;
    memberSubscription?.cancel();
    memberSubscription = null;
    currentPage = null;
    currentMember = null;
  }

  void watchPage() {
    stopWatch();
    final repo = widget.repo;
    watchError = null;
    watchFailed = false;
    if (active != true || repo is! FirestoreDiscovery) {
      checking = false;
      return;
    }
    checking = true;
    final request = watchGeneration;
    scheduleWatchTimeout(request);
    void fail(Object error, StackTrace _) {
      if (!mounted ||
          request != watchGeneration ||
          active != true ||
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
          active != true ||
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

    memberSubscription = repo.watchMembership().listen((snapshot) {
      if (!mounted || request != watchGeneration || active != true) return;
      currentMember = snapshot;
      publish();
    }, onError: fail);
    subscription = repo
        .watchBookmarks(kind: ContentKind.post, cursor: pageStack.last)
        .listen((snapshot) {
          if (!mounted || request != watchGeneration || active != true) return;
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
        watchError = StateError('Saved stories need a current connection.');
      });
    });
  }

  void retryWatch() {
    setState(watchPage);
    if (widget.repo is! FirestoreDiscovery) refresh();
  }

  void changePage(Object? cursor, {required bool previous}) {
    if (previous) {
      pageStack.removeLast();
    } else {
      pageStack.add(cursor);
    }
    setState(watchPage);
    if (widget.repo is! FirestoreDiscovery) refresh();
  }

  void refresh() => setState(() {
    saved = widget.repo.bookmarks(
      kind: ContentKind.post,
      cursor: pageStack.last,
    );
  });

  Future<void> removeUnavailable(ContentRef ref) async {
    if (removing) return;
    setState(() => removing = true);
    try {
      await widget.repo.setSaved(ref, false);
      if (mounted && widget.repo is! FirestoreDiscovery) refresh();
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              afterglowText(context, 'Could not unsave this story.'),
            ),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => removing = false);
    }
  }

  @override
  void dispose() {
    stopWatch();
    coordinator.removeListener(savedChanged);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (watchError case final error?) {
      return failedContent(retryWatch, error: error);
    }
    if (checking) return loadingContent();
    return loadContent(saved, refresh, (page) {
      return Semantics(
        container: true,
        label: afterglowText(context, 'Saved stories list'),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            _LiveSavedStories(
              widget.repo,
              page.items,
              reload: refresh,
              remove: removeUnavailable,
              removing: removing,
            ),
            Wrap(
              spacing: 8,
              children: [
                if (pageStack.length > 1)
                  OutlinedButton(
                    onPressed: () => changePage(null, previous: true),
                    child: Text(afterglowText(context, 'Previous saved page')),
                  ),
                if (page.cursor != null)
                  OutlinedButton(
                    onPressed: () => changePage(page.cursor, previous: false),
                    child: Text(afterglowText(context, 'Next saved page')),
                  ),
              ],
            ),
          ],
        ),
      );
    });
  }
}

enum _SavedStoryGate { checking, available, unavailable, error }

class _LiveSavedStories extends StatelessWidget {
  const _LiveSavedStories(
    this.repo,
    this.items, {
    required this.reload,
    required this.remove,
    required this.removing,
  });
  final DiscoveryRepository repo;
  final List<SavedItem> items;
  final VoidCallback reload;
  final Future<void> Function(ContentRef) remove;
  final bool removing;

  @override
  Widget build(BuildContext context) {
    final cards = [
      for (final item in items)
        if (item.target.status == TargetStatus.available &&
            item.target.card != null)
          item.target.card!,
    ];
    final unavailable = items
        .where((item) => item.target.status != TargetStatus.available)
        .toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (items.isEmpty)
          StatePanel(afterglowText(context, 'No saved stories yet')),
        if (cards.isNotEmpty)
          TodayContentGrid(
            repo,
            cards,
            stories: true,
            showHeading: false,
            itemWrapper: (card, child) => _SavedStoryAccessCard(
              key: ValueKey(card.ref.key),
              repo: repo,
              card: card,
              reload: reload,
              remove: remove,
              removing: removing,
              child: child,
            ),
          ),
        for (final item in unavailable)
          Semantics(
            container: true,
            label:
                '${afterglowText(context, 'Unavailable saved story')} ${item.ref.id}',
            child: EditorialPanel(
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      afterglowText(context, 'Saved story unavailable'),
                    ),
                  ),
                  TextButton(
                    onPressed: removing ? null : () => remove(item.ref),
                    child: Text(
                      afterglowText(context, 'Remove unavailable story'),
                    ),
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }
}

class _SavedStoryAccessCard extends StatefulWidget {
  const _SavedStoryAccessCard({
    required this.repo,
    required this.card,
    required this.reload,
    required this.remove,
    required this.removing,
    required this.child,
    this.useSavedVisibility = false,
    this.useTickerVisibility = false,
    this.saved = true,
    super.key,
  });
  final DiscoveryRepository repo;
  final ContentCard card;
  final VoidCallback reload;
  final Future<void> Function(ContentRef) remove;
  final bool removing;
  final Widget child;
  final bool useSavedVisibility;
  final bool useTickerVisibility;
  final bool saved;

  @override
  State<_SavedStoryAccessCard> createState() => _SavedStoryAccessCardState();
}

class _SavedStoryAccessCardState extends State<_SavedStoryAccessCard>
    with WidgetsBindingObserver {
  ScrollPosition? position;
  StreamSubscription<PostAccessSnapshot>? subscription;
  Timer? timer;
  bool active = false;
  bool near = false;
  bool queued = false;
  bool reloadRequested = false;
  int generation = 0;
  String? version;
  _SavedStoryGate gate = _SavedStoryGate.checking;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void didChangeMetrics() => schedule();

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    active = widget.useTickerVisibility
        ? TickerMode.valuesOf(context).enabled
        : widget.useSavedVisibility
        ? SavedVisibility.of(context)
        : CommunityVisibility.of(context);
    final next = Scrollable.maybeOf(context)?.position;
    if (position != next) {
      position?.removeListener(schedule);
      position = next;
      position?.addListener(schedule);
    }
    schedule();
  }

  @override
  void didUpdateWidget(_SavedStoryAccessCard oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.repo != widget.repo ||
        oldWidget.card.ref.key != widget.card.ref.key ||
        oldWidget.card.data['version'] != widget.card.data['version']) {
      stop();
      near = false;
      gate = _SavedStoryGate.checking;
      schedule();
    }
  }

  void stop() {
    generation++;
    timer?.cancel();
    timer = null;
    subscription?.cancel();
    subscription = null;
    version = null;
    reloadRequested = false;
  }

  void schedule() {
    if (queued) return;
    queued = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      queued = false;
      if (!mounted) return;
      var visible = active;
      final box = context.findRenderObject();
      if (visible && box is RenderBox && box.attached && box.hasSize) {
        final RenderObject? viewport = RenderAbstractViewport.maybeOf(box);
        if (viewport is RenderBox && viewport.hasSize) {
          final margin = near ? 256.0 : 128.0;
          final top = box.localToGlobal(Offset.zero, ancestor: viewport).dy;
          final bottom = box
              .localToGlobal(Offset(0, box.size.height), ancestor: viewport)
              .dy;
          visible = bottom >= -margin && top <= viewport.size.height + margin;
        }
      }
      if (near == visible) return;
      near = visible;
      if (visible) {
        setState(start);
      } else {
        stop();
        setState(() => gate = _SavedStoryGate.checking);
      }
    });
  }

  void scheduleTimeout(int request) {
    timer ??= Timer(const Duration(seconds: 12), () {
      timer = null;
      if (!mounted ||
          request != generation ||
          gate != _SavedStoryGate.checking) {
        return;
      }
      setState(() => gate = _SavedStoryGate.error);
    });
  }

  void start() {
    stop();
    final repo = widget.repo;
    if (repo is! PostAccessRepository) {
      gate = _SavedStoryGate.available;
      return;
    }
    gate = _SavedStoryGate.checking;
    final request = generation;
    scheduleTimeout(request);
    subscription = (repo as PostAccessRepository)
        .watchPostAccess(widget.card.ref.id)
        .listen(
          (event) {
            if (!mounted || request != generation || !active || !near) return;
            if (!event.authoritative) {
              scheduleTimeout(request);
              setState(() => gate = _SavedStoryGate.checking);
              return;
            }
            timer?.cancel();
            timer = null;
            final token = event.version;
            if (token == null) {
              setState(() => gate = _SavedStoryGate.unavailable);
              return;
            }
            final previous = version;
            version = token;
            if (token.split(':').first != widget.card.data['version'] ||
                (previous != null && previous != token)) {
              setState(() => gate = _SavedStoryGate.checking);
              if (!reloadRequested) {
                reloadRequested = true;
                WidgetsBinding.instance.addPostFrameCallback((_) {
                  if (mounted && request == generation) widget.reload();
                });
              }
              return;
            }
            setState(() => gate = _SavedStoryGate.available);
          },
          onError: (Object error, StackTrace _) {
            if (!mounted || request != generation || !active || !near) return;
            timer?.cancel();
            timer = null;
            final denied =
                error is FirebaseException &&
                (error.code == 'permission-denied' ||
                    error.code == 'not-found');
            setState(
              () => gate = denied
                  ? _SavedStoryGate.unavailable
                  : _SavedStoryGate.error,
            );
          },
        );
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    position?.removeListener(schedule);
    stop();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (gate == _SavedStoryGate.available) return widget.child;
    if (gate == _SavedStoryGate.unavailable) {
      return Semantics(
        container: true,
        label:
            '${afterglowText(context, widget.saved ? 'Unavailable saved story' : 'Unavailable story')} ${widget.card.ref.id}',
        child: SizedBox(
          height: 260,
          child: EditorialPanel(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Text(
                  afterglowText(
                    context,
                    widget.saved
                        ? 'Saved story unavailable'
                        : 'Story unavailable',
                  ),
                ),
                if (widget.saved)
                  TextButton(
                    onPressed: widget.removing
                        ? null
                        : () => widget.remove(widget.card.ref),
                    child: Text(
                      afterglowText(context, 'Remove unavailable story'),
                    ),
                  ),
                TextButton(
                  onPressed: () {
                    setState(start);
                    widget.reload();
                  },
                  child: Text(afterglowText(context, 'Recheck story')),
                ),
              ],
            ),
          ),
        ),
      );
    }
    if (gate == _SavedStoryGate.error) {
      return SizedBox(
        height: 260,
        child: StatePanel(
          afterglowText(
            context,
            widget.saved
                ? 'Could not verify saved story'
                : 'Could not verify story',
          ),
          action: OutlinedButton(
            onPressed: () => setState(start),
            child: Text(
              afterglowText(
                context,
                widget.saved ? 'Retry saved story' : 'Retry story',
              ),
            ),
          ),
        ),
      );
    }
    if (!near && active) {
      return SizedBox(
        height: 260,
        child: TextButton(
          onPressed: () async {
            await Scrollable.ensureVisible(context);
            if (!mounted || !active || near) return;
            near = true;
            setState(start);
          },
          child: Text(
            afterglowText(
              context,
              widget.saved ? 'Check saved story' : 'Check story',
            ),
          ),
        ),
      );
    }
    return SizedBox(
      height: 260,
      child: ColoredBox(
        color: Theme.of(context).colorScheme.surfaceContainerHighest,
      ),
    );
  }
}

class _PrivateStories extends StatefulWidget {
  const _PrivateStories(this.repo, {super.key});
  final FirestoreDiscovery repo;
  @override
  State<_PrivateStories> createState() => _PrivateStoriesState();
}

class _PrivateStoriesState extends State<_PrivateStories> {
  final items = <ContentCard>[];
  Object? cursor;
  Object? error;
  bool loading = false;
  int generation = 0;

  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load({bool append = false}) async {
    if (loading) return;
    final request = ++generation;
    setState(() {
      loading = true;
      error = null;
      if (!append) {
        items.clear();
        cursor = null;
      }
    });
    try {
      final page = await widget.repo.privateStories(
        cursor: append ? cursor : null,
      );
      if (!mounted || request != generation) return;
      setState(() {
        final known = items.map((item) => item.ref.id).toSet();
        items.addAll(page.items.where((item) => known.add(item.ref.id)));
        cursor = page.cursor;
      });
    } catch (failure) {
      if (mounted && request == generation) setState(() => error = failure);
    } finally {
      if (mounted && request == generation) setState(() => loading = false);
    }
  }

  @override
  void dispose() {
    generation++;
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      for (final card in items)
        _SavedStoryAccessCard(
          key: ValueKey(card.ref.key),
          repo: widget.repo,
          card: card,
          reload: load,
          remove: (_) async {},
          removing: false,
          saved: false,
          child: ListTile(
            leading: const Icon(Icons.lock_outline),
            title: Text(card.title),
            subtitle: Text(
              afterglowText(context, 'Only you can view this story'),
            ),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => context.go(
              '/community/post/${Uri.encodeComponent(card.ref.id)}',
            ),
          ),
        ),
      if (loading)
        loadingContent()
      else if (error != null)
        failedContent(load, error: error)
      else if (items.isEmpty && cursor == null)
        StatePanel(afterglowText(context, 'No private stories yet')),
      if (!loading && error == null && cursor != null)
        Align(
          alignment: Alignment.centerLeft,
          child: OutlinedButton(
            onPressed: () => load(append: true),
            child: Text(afterglowText(context, 'Load more private stories')),
          ),
        ),
    ],
  );
}

class _FeedCover extends StatefulWidget {
  const _FeedCover(this.photo, this.post, {super.key});

  final UploadedPhoto photo;
  final String post;

  @override
  State<_FeedCover> createState() => _FeedCoverState();
}

class _FeedCoverState extends State<_FeedCover> {
  ScrollPosition? _position;
  bool _queued = false;
  bool _load = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final position = Scrollable.maybeOf(context)?.position;
    if (!_load && _position != position) {
      _position?.removeListener(_schedule);
      _position = position;
      _position?.addListener(_schedule);
    }
    _schedule();
  }

  void _schedule() {
    if (_queued || _load) return;
    _queued = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _queued = false;
      if (!mounted || _load) return;
      final box = context.findRenderObject();
      if (box is! RenderBox || !box.attached || !box.hasSize) return;
      final RenderObject? viewport = RenderAbstractViewport.maybeOf(box);
      if (viewport is RenderBox && viewport.hasSize) {
        const lead = 128.0;
        final head = box.localToGlobal(Offset.zero, ancestor: viewport).dy;
        final tail = box
            .localToGlobal(Offset(0, box.size.height), ancestor: viewport)
            .dy;
        if (tail < -lead || head > viewport.size.height + lead) return;
      }
      _position?.removeListener(_schedule);
      _position = null;
      setState(() => _load = true);
    });
  }

  @override
  void dispose() {
    _position?.removeListener(_schedule);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) {
      if (_load) {
        return StoryPhoto(
          widget.photo,
          post: widget.post,
          height: double.infinity,
          thumbnail: constraints.maxWidth < 540,
          key: ValueKey(constraints.maxWidth < 540),
        );
      }
      _schedule();
      return ClipRRect(
        borderRadius: BorderRadius.circular(14),
        child: ColoredBox(
          color: Theme.of(context).colorScheme.surfaceContainer,
        ),
      );
    },
  );
}

class _PeopleSuggestions extends ConsumerStatefulWidget {
  const _PeopleSuggestions(this.repo);
  final FirestoreDiscovery repo;

  @override
  ConsumerState<_PeopleSuggestions> createState() => _PeopleSuggestionsState();
}

class _PeopleSuggestionsState extends ConsumerState<_PeopleSuggestions> {
  late Future<List<MemberDirectoryEntry>> _suggestions = _read();

  Future<List<MemberDirectoryEntry>> _read() async {
    final repo = widget.repo;
    final directory = await MemberDirectory(repo).search('', pageSize: 6);
    final followed = await repo.followedProfiles(
      directory.items.map((person) => person.handle).toSet(),
    );
    return directory.items
        .where((person) => !followed.contains(person.handle))
        .take(3)
        .toList();
  }

  @override
  void didUpdateWidget(_PeopleSuggestions oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.repo != widget.repo) _suggestions = _read();
  }

  @override
  Widget build(BuildContext context) {
    void refresh() {
      setState(() {
        _suggestions = _read();
      });
    }

    ref.listen(followingRefreshProvider, (_, _) => refresh());
    return loadContent(_suggestions, refresh, (people) {
      if (people.isEmpty) return const SizedBox.shrink();
      final theme = Theme.of(context);
      final colors = theme.colorScheme;
      return Padding(
        padding: const EdgeInsets.only(bottom: 24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              afterglowText(context, 'People to follow'),
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 14),
            for (var i = 0; i < people.length; i++) ...[
              if (i > 0) const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: InkWell(
                      borderRadius: BorderRadius.circular(12),
                      onTap: () =>
                          openProfile(context, widget.repo, people[i].handle),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(vertical: 2),
                        child: Row(
                          children: [
                            Container(
                              width: 38,
                              height: 38,
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                color: colors.secondaryContainer,
                              ),
                              alignment: Alignment.center,
                              child: Text(
                                people[i].name
                                    .split(RegExp(r'\s+'))
                                    .where((p) => p.isNotEmpty)
                                    .take(2)
                                    .map((p) => p.substring(0, 1).toUpperCase())
                                    .join(),
                                style: theme.textTheme.labelMedium?.copyWith(
                                  color: colors.primary,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    people[i].name,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: theme.textTheme.bodyMedium?.copyWith(
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                  Text(
                                    '@${people[i].handle}',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: theme.textTheme.bodySmall?.copyWith(
                                      color: colors.onSurfaceVariant,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  ProfileFollow(
                    widget.repo,
                    people[i].handle,
                    initial: false,
                    compact: true,
                    label: 'Follow ${people[i].name}',
                    key: ValueKey(people[i].handle),
                  ),
                ],
              ),
            ],
          ],
        ),
      );
    });
  }
}

class ProfileFollow extends ConsumerStatefulWidget {
  const ProfileFollow(
    this.repo,
    this.profile, {
    this.initial,
    this.label,
    this.compact = false,
    super.key,
  });
  final FollowingRepository repo;
  final String profile;
  final bool? initial;
  final String? label;
  final bool compact;

  @override
  ConsumerState<ProfileFollow> createState() => _ProfileFollowState();
}

class _ProfileFollowState extends ConsumerState<ProfileFollow> {
  late bool? _followed = widget.initial;
  bool _pending = false;
  bool _error = false;
  int _generation = 0;

  @override
  void initState() {
    super.initState();
    if (widget.initial == null) _check();
  }

  @override
  void didUpdateWidget(ProfileFollow oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.repo != widget.repo || oldWidget.profile != widget.profile) {
      _generation++;
      _pending = false;
      _error = false;
      _followed = widget.initial;
      if (_followed == null) _check();
    }
  }

  Future<void> _check([bool? desired]) async {
    final repo = widget.repo;
    final profile = widget.profile;
    final generation = _generation;
    bool current() =>
        mounted &&
        _generation == generation &&
        widget.repo == repo &&
        widget.profile == profile;
    setState(() {
      _pending = true;
      _error = false;
    });
    try {
      if (desired != null) {
        await repo.setFollowing(profile, desired);
        if (!current()) return;
      }
      final values = await repo.followedProfiles({profile});
      if (!current()) return;
      setState(() => _followed = values.contains(profile));
      if (desired != null) {
        ref.read(followingRefreshProvider.notifier).changed();
        if (mounted) {
          final vi = afterglowVietnamese(context);
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              duration: const Duration(seconds: 2),
              content: Text(
                desired
                    ? (vi
                          ? 'Đã theo dõi @$profile'
                          : 'Following @$profile')
                    : (vi
                          ? 'Đã bỏ theo dõi @$profile'
                          : 'Unfollowed @$profile'),
              ),
            ),
          );
        }
      }
    } catch (_) {
      if (current()) setState(() => _error = true);
    } finally {
      if (current()) setState(() => _pending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final followed = _followed;
    if (_error) {
      return OutlinedButton(
        onPressed: _check,
        child: Text(afterglowText(context, 'Recheck follow status')),
      );
    }
    if (widget.compact) {
      return Semantics(
        label: widget.label,
        child: TextButton(
          style: TextButton.styleFrom(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
            minimumSize: const Size(0, 34),
            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
          ),
          onPressed: _pending || followed == null
              ? null
              : () => _check(!followed),
          child: Text(
            afterglowText(
              context,
              followed == null
                  ? '…'
                  : followed
                  ? 'Unfollow'
                  : 'Follow',
            ),
            style: TextStyle(
              color: followed == true
                  ? Theme.of(context).colorScheme.onSurfaceVariant
                  : Theme.of(context).colorScheme.primary,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      );
    }
    return Semantics(
      label: widget.label,
      child: FilledButton.tonalIcon(
        onPressed: _pending || followed == null
            ? null
            : () => _check(!followed),
        icon: Icon(
          followed == true ? Icons.check : Icons.person_add_alt_outlined,
          size: 17,
        ),
        label: Text(
          afterglowText(
            context,
            followed == null
                ? 'Checking follow status…'
                : followed
                ? 'Unfollow'
                : 'Follow',
          ),
        ),
      ),
    );
  }
}

class _GuideSuggestions extends StatefulWidget {
  const _GuideSuggestions(this.repo);

  final DiscoveryRepository repo;

  @override
  State<_GuideSuggestions> createState() => _GuideSuggestionsState();
}

class _GuideSuggestionsState extends State<_GuideSuggestions> {
  late Future<Catalog> _catalog = widget.repo.catalog();

  void _retry() {
    setState(() {
      _catalog = widget.repo.catalog();
    });
  }

  @override
  void didUpdateWidget(_GuideSuggestions oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.repo != widget.repo) _catalog = widget.repo.catalog();
  }

  @override
  Widget build(BuildContext context) =>
      loadContent(_catalog, _retry, (catalog) {
        final guide = catalog.guides
            .where((guide) => guide.ref.id == 'singapore-river-and-bay')
            .firstOrNull;
        if (guide == null) return const SizedBox.shrink();
        final theme = Theme.of(context);
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              afterglowText(context, 'Suggested guide'),
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 12),
            InkWell(
              borderRadius: BorderRadius.circular(16),
              onTap: () => openContent(context, widget.repo, guide.ref),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SingaporePhoto.marina.image(height: 148, thumbnail: true),
                  const SizedBox(height: 10),
                  Text(
                    guide.title,
                    style: theme.textTheme.titleSmall?.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 2),
            SingaporePhoto.marina.credits(context),
          ],
        );
      });
}

class _V6MomentsRail extends StatelessWidget {
  const _V6MomentsRail({required this.posts, required this.onOpen});

  final List<ContentCard> posts;
  final ValueChanged<ContentCard> onOpen;

  @override
  Widget build(BuildContext context) {
    if (posts.isEmpty) return const SizedBox.shrink();
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SizedBox(height: 52),
        Text(
          afterglowVietnamese(context) ? 'Khoảnh khắc' : 'Moments',
          style: theme.textTheme.titleSmall?.copyWith(
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 12),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            for (var i = 0; i < posts.length; i++) ...[
              if (i > 0) const SizedBox(width: 8),
              Expanded(
                child: InkWell(
                  borderRadius: BorderRadius.circular(12),
                  onTap: () => onOpen(posts[i]),
                  child: Column(
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(12),
                        child: SizedBox(
                          height: 82,
                          child: SingaporePhoto.forStory(
                            posts[i].title,
                          ).image(height: 82, thumbnail: true),
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        ((posts[i].data['authorName'] as String?) ??
                                posts[i].authorId)
                            .split(' ')
                            .first,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: theme.textTheme.bodySmall?.copyWith(
                          fontSize: 11.5,
                          color: colors.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ],
        ),
      ],
    );
  }
}
