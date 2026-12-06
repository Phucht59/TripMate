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
    return PageFrame(
      maxWidth: 620,
      children: [
        FilledButton.icon(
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
          icon: const Icon(Icons.add),
          label: const Text('Create or resume guide'),
        ),
        const SizedBox(height: 12),
        TextField(
          onChanged: (value) => setState(() => query = value),
          decoration: const InputDecoration(
            labelText: 'Search published guides',
            prefixIcon: Icon(Icons.search),
          ),
        ),
        FutureBuilder(
          future: catalog,
          builder: (context, snapshot) {
            final available = snapshot.data?.destinations ?? [];
            if (available.isEmpty) return const SizedBox.shrink();
            return DropdownButton<String>(
              isExpanded: true,
              value: destination,
              hint: const Text('All destinations'),
              items: [
                const DropdownMenuItem(child: Text('All destinations')),
                for (final item in available)
                  DropdownMenuItem(
                    value: item['id'] as String,
                    child: Text(item['name'] as String),
                  ),
              ],
              onChanged: (value) => setState(() => destination = value),
            );
          },
        ),
        Align(
          alignment: Alignment.centerLeft,
          child: FilterChip(
            label: const Text('My published guides'),
            selected: mine,
            onSelected: (value) => setState(() => mine = value),
          ),
        ),
        const SizedBox(height: 8),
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
                StatePanel(
                  page.cursor == null
                      ? 'No matching guides'
                      : 'No matches in loaded guides',
                ),
              for (final card in matches)
                ListTile(
                  title: Text(card.title),
                  subtitle: Text(
                    '${card.data['authorName']} · ${card.data['version']}',
                  ),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => openContent(
                    context,
                    widget.repo,
                    card.ref,
                    title: 'Living Guide',
                  ),
                ),
              if (page.cursor != null)
                OutlinedButton(
                  onPressed: () => more(page),
                  child: const Text('Load more guides'),
                ),
            ],
          );
        }),
      ],
    );
  }
}
