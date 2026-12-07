part of 'screens.dart';

class _GuideLibrary extends ConsumerStatefulWidget {
  const _GuideLibrary(this.repo, this.social, this.trips);
  final FirestoreDiscovery repo;
  final FirestoreSocial social;
  final TripRepository trips;

  @override
  ConsumerState<_GuideLibrary> createState() => _GuideLibraryState();
}

class _GuideLibraryState extends ConsumerState<_GuideLibrary> {
  late Future<ContentPage<ContentCard>> search = widget.repo.guidePosts();
  late final Future<Catalog> catalog = widget.repo.catalog();
  String query = '';
  String? destination;
  bool mine = false;

  void refresh() {
    setState(() {
      search = widget.repo.guidePosts();
    });
  }

  void more(ContentPage<ContentCard> loaded) => setState(() {
    search = widget.repo
        .guidePosts(cursor: loaded.cursor)
        .then(
          (next) => ContentPage([
            ...loaded.items,
            ...next.items,
          ], cursor: next.cursor),
        );
  });

  @override
  Widget build(BuildContext context) {
    ref.listen(socialRefreshProvider, (_, _) => refresh());
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    return PageFrame(
      maxWidth: 620,
      children: [
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [
                colors.primary.withValues(alpha: .16),
                colors.surfaceContainerLow,
              ],
            ),
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: colors.outlineVariant),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                afterglowText(context, 'Share your travel route'),
                style: theme.textTheme.titleMedium?.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                afterglowText(
                  context,
                  'Curate your favorite stops into a reusable guide.',
                ),
                style: theme.textTheme.bodySmall?.copyWith(
                  color: colors.onSurfaceVariant,
                ),
              ),
              const SizedBox(height: 12),
              FilledButton.icon(
                style: FilledButton.styleFrom(
                  minimumSize: const Size(0, 44),
                  shape: const StadiumBorder(),
                ),
                onPressed: () async {
                  final published = await editLivingGuide(
                    context,
                    widget.social,
                    widget.repo,
                    widget.trips,
                  );
                  if (mounted && published == true) {
                    ref.read(socialRefreshProvider.notifier).changed();
                  }
                },
                icon: const Icon(Icons.add, size: 18),
                label: Text(afterglowText(context, 'Create or resume guide')),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        TextField(
          onChanged: (value) => setState(() => query = value),
          decoration: InputDecoration(
            hintText: afterglowText(context, 'Search published guides'),
            prefixIcon: const Icon(Icons.search, size: 19),
            filled: true,
            fillColor: colors.surfaceContainerLow,
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(999),
              borderSide: BorderSide(color: colors.outlineVariant),
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(999),
              borderSide: BorderSide(color: colors.outlineVariant),
            ),
            contentPadding: const EdgeInsets.symmetric(
              horizontal: 16,
              vertical: 12,
            ),
          ),
        ),
        const SizedBox(height: 12),
        FutureBuilder(
          future: catalog,
          builder: (context, snapshot) {
            final available = snapshot.data?.destinations ?? [];
            return Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                ChoiceChip(
                  label: Text(afterglowText(context, 'All destinations')),
                  selected: destination == null,
                  showCheckmark: false,
                  onSelected: (_) => setState(() => destination = null),
                ),
                for (final item in available)
                  ChoiceChip(
                    label: Text(item['name'] as String),
                    selected: destination == item['id'] as String,
                    showCheckmark: false,
                    onSelected: (_) =>
                        setState(() => destination = item['id'] as String),
                  ),
                FilterChip(
                  label: Text(afterglowText(context, 'My published guides')),
                  selected: mine,
                  showCheckmark: false,
                  onSelected: (value) => setState(() => mine = value),
                ),
              ],
            );
          },
        ),
        const SizedBox(height: 14),
        loadContent(search, refresh, (page) {
          final matches = page.items
              .where(
                (card) =>
                    (!mine || card.authorId == widget.repo.profileId) &&
                    (destination == null ||
                        card.data['guideDestinationId'] == destination) &&
                    matchesSearch(query, [
                      card.title,
                      '${card.data['authorName'] ?? ''}',
                    ]),
              )
              .toList();
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (matches.isEmpty)
                Container(
                  padding: const EdgeInsets.symmetric(
                    vertical: 28,
                    horizontal: 16,
                  ),
                  decoration: BoxDecoration(
                    color: colors.surfaceContainerLow,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                      color: colors.outlineVariant.withValues(alpha: .6),
                    ),
                  ),
                  child: Column(
                    children: [
                      Icon(
                        Icons.menu_book_outlined,
                        size: 28,
                        color: colors.onSurfaceVariant.withValues(alpha: .7),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        page.cursor == null
                            ? afterglowText(context, 'No matching guides')
                            : afterglowText(
                                context,
                                'No matches in loaded guides',
                              ),
                        style: theme.textTheme.titleSmall?.copyWith(
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                ),
              for (final card in matches) ...[
                InkWell(
                  borderRadius: BorderRadius.circular(16),
                  onTap: () => openContent(
                    context,
                    widget.repo,
                    card.ref,
                    title: 'Living Guide',
                  ),
                  child: Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: colors.surfaceContainerLow,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: colors.outlineVariant),
                    ),
                    child: Row(
                      children: [
                        ClipRRect(
                          borderRadius: BorderRadius.circular(12),
                          child: SizedBox(
                            width: 64,
                            height: 64,
                            child: SingaporePhoto.forStory(
                              card.title,
                            ).image(height: 64),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                card.title,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: theme.textTheme.titleSmall?.copyWith(
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              const SizedBox(height: 3),
                              Text(
                                '${card.data['authorName']} · ${card.data['version']}',
                                style: theme.textTheme.bodySmall?.copyWith(
                                  color: colors.onSurfaceVariant,
                                ),
                              ),
                            ],
                          ),
                        ),
                        Icon(
                          Icons.chevron_right_rounded,
                          color: colors.onSurfaceVariant,
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 10),
              ],
              if (page.cursor != null)
                OutlinedButton(
                  style: OutlinedButton.styleFrom(shape: const StadiumBorder()),
                  onPressed: () => more(page),
                  child: Text(afterglowText(context, 'Load more guides')),
                ),
            ],
          );
        }),
      ],
    );
  }
}
