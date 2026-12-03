part of 'screens.dart';

class CommunityScreen extends ConsumerStatefulWidget {
  const CommunityScreen(this.repo, {this.author, super.key});
  final DiscoveryRepository? repo;
  final String? author;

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

  @override
  void initState() {
    super.initState();
    if (widget.repo != null) load();
  }

  Future<void> load({bool append = false}) async {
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
    final repo = widget.repo!;
    try {
      final author = widget.author;
      final authorProfile = author == null ? null : await repo.profile(author);
      final unavailable = author != null && authorProfile == null;
      final page = unavailable
          ? const ContentPage<ContentCard>([])
          : await repo.posts(author: author, cursor: append ? cursor : null);
      if (!mounted) return;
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
      if (mounted) {
        setState(() {
          failure = error;
          items = [];
          cursor = null;
        });
      }
    } finally {
      if (mounted) {
        setState(() => loading = false);
        if (refreshQueued) {
          refreshQueued = false;
          await load();
        }
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final repo = widget.repo;
    final author = widget.author;
    final social = ref.watch(socialProvider);
    final trips = ref.watch(tripsProvider);
    ref.listen(socialRefreshProvider, (_, _) => load());
    return PageFrame(
      maxWidth: 780,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                author == null
                    ? 'Community'
                    : profile?['name'] as String? ?? 'Profile',
                key: author == null ? const ValueKey('page-Community') : null,
                style: Theme.of(context).textTheme.displaySmall,
              ),
            ),
            if (repo != null)
              IconButton(
                tooltip: 'Refresh feed',
                onPressed: loading ? null : load,
                icon: const Icon(Icons.refresh),
              ),
          ],
        ),
        if (author == null &&
            repo != null &&
            trips != null &&
            social != null) ...[
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              if (repo is FirestoreDiscovery && social is FirestoreSocial)
                OutlinedButton.icon(
                  onPressed: () => openPanel(
                    context,
                    'Living Guides',
                    _GuideLibrary(repo, social, trips),
                  ),
                  icon: const Icon(Icons.map_outlined),
                  label: const Text('Living Guides'),
                ),
              FilledButton.icon(
                onPressed: () async {
                  final changed = await composePost(
                    context,
                    social,
                    repo,
                    trips,
                  );
                  if (mounted && changed == true) {
                    ref.read(socialRefreshProvider.notifier).changed();
                  }
                },
                icon: const Icon(Icons.edit_outlined),
                label: const Text('New story'),
              ),
            ],
          ),
          const SizedBox(height: 8),
        ],
        if (author == null)
          const Text(
            'Recent stories from TripMate members.',
            style: TextStyle(color: Editorial.quiet),
          ),
        if (profile?['bio'] case final String bio when bio.trim().isNotEmpty)
          Text(bio),
        const SizedBox(height: 18),
        if (repo == null)
          const StatePanel('Community requires fixture sign-in')
        else if (failure != null)
          failedContent(load, error: failure)
        else if (loading && items.isEmpty)
          loadingContent()
        else if (profileUnavailable)
          const StatePanel('Profile unavailable')
        else ...[
          if (items.isEmpty) const StatePanel('No published posts yet'),
          for (final card in items) ...[
            EditorialPanel(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    [
                      if (card.data['authorName'] case final String name) name,
                      if (card.data['publicationKind'] == 'guide')
                        'Living Guide',
                      if (card.data['synthetic'] == true)
                        'Fictional sandbox post',
                      card.publishedOn,
                    ].join(' · '),
                    style: const TextStyle(color: Editorial.quiet),
                  ),
                  const SizedBox(height: 7),
                  Text(
                    card.title,
                    style: Theme.of(context).textTheme.headlineSmall,
                  ),
                  if (card.image != null) ...[
                    const SizedBox(height: 10),
                    BundledImage(card.image),
                  ],
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8,
                    children: [
                      FilledButton.tonal(
                        onPressed: () async {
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
                        child: Text('Read ${card.title}'),
                      ),
                      if (author == null)
                        TextButton(
                          onPressed: () =>
                              openProfile(context, repo, card.authorId),
                          child: const Text('Author profile'),
                        ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
          ],
          if (loading)
            loadingContent()
          else if (cursor != null)
            OutlinedButton(
              onPressed: () => load(append: true),
              child: const Text('Load more posts'),
            ),
        ],
      ],
    );
  }
}
