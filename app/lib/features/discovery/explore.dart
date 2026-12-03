part of 'screens.dart';

class ExploreScreen extends StatefulWidget {
  const ExploreScreen(
    this.repo, {
    this.includeCommunity = true,
    this.searchFocus,
    super.key,
  });
  final DiscoveryRepository? repo;
  final bool includeCommunity;
  final FocusNode? searchFocus;

  @override
  State<ExploreScreen> createState() => _ExploreScreenState();
}

class _ExploreScreenState extends State<ExploreScreen> {
  late Future<Catalog>? catalog = widget.repo?.catalog();
  Future<ContentPage<ContentCard>>? searchPosts;
  final search = TextEditingController();
  Timer? debounce;
  ContentKind? kind;
  String? destination;
  String? category;
  int visible = 20;

  bool get includesPosts =>
      widget.includeCommunity &&
      destination == null &&
      category == null &&
      (kind == ContentKind.post ||
          kind == null && search.text.trim().isNotEmpty);

  void update(VoidCallback change) => setState(() {
    change();
    visible = 20;
    if (includesPosts) searchPosts ??= widget.repo?.posts();
  });

  void refresh() => update(() {
    catalog = widget.repo?.catalog();
    searchPosts = null;
  });

  @override
  void dispose() {
    debounce?.cancel();
    search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final repo = widget.repo;
    return PageFrame(
      maxWidth: 1240,
      children: [
        Text(
          'Explore',
          key: const ValueKey('page-Explore'),
          style: Theme.of(context).textTheme.displaySmall,
        ),
        const Text(
          'Find places and guides for your next trip.',
          style: TextStyle(color: Editorial.quiet),
        ),
        const SizedBox(height: 20),
        if (repo == null || catalog == null)
          const StatePanel('Explore requires fixture sign-in')
        else
          loadContent(
            catalog!,
            refresh,
            (data) => _browse(context, data, repo),
          ),
      ],
    );
  }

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
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        TextField(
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
            labelText: widget.includeCommunity
                ? 'Search places, guides and posts'
                : 'Search places and guides',
            prefixIcon: const Icon(Icons.search),
            suffixIcon: q.isEmpty
                ? null
                : IconButton(
                    tooltip: 'Clear search',
                    onPressed: () => update(search.clear),
                    icon: const Icon(Icons.close),
                  ),
          ),
        ),
        const SizedBox(height: 6),
        Wrap(
          runSpacing: 0,
          spacing: 6,
          children: [
            ChoiceChip(
              label: const Text('All types'),
              selected: kind == null,
              onSelected: (_) => update(() {
                kind = null;
                category = null;
              }),
            ),
            for (final type in ContentKind.values)
              if (widget.includeCommunity || type != ContentKind.post)
                ChoiceChip(
                  label: Text('${type.label}s'),
                  selected: kind == type,
                  onSelected: (selected) => update(() {
                    kind = selected ? type : null;
                    if (kind != null && kind != ContentKind.place) {
                      category = null;
                    }
                    if (kind == ContentKind.post) destination = null;
                  }),
                ),
            if (kind == null || kind == ContentKind.place)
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
              tooltip: 'Refresh Explore',
              onPressed: refresh,
              icon: const Icon(Icons.refresh),
            ),
          ],
        ),
        const SizedBox(height: 14),
        if (data.notice case final notice?) ...[
          Semantics(
            label: notice,
            child: SelectableText(notice, style: theme.textTheme.bodySmall),
          ),
          const SizedBox(height: 12),
        ],
        if (!active) ...[
          Text('Featured destination', style: theme.textTheme.headlineSmall),
          const SizedBox(height: 10),
          if (data.destinations.isEmpty)
            const StatePanel('No destinations in this release'),
          for (final item in data.destinations) ...[
            _Destination(
              item,
              () => update(() => destination = item['id'] as String),
            ),
            const SizedBox(height: 20),
          ],
          Text('Guide catalog', style: theme.textTheme.headlineSmall),
          const SizedBox(height: 10),
          if (data.guides.isEmpty)
            const StatePanel('No guides in this release'),
          _CardGrid(repo, data.guides),
          const SizedBox(height: 22),
          Text('Places to explore', style: theme.textTheme.headlineSmall),
          const SizedBox(height: 10),
          if (data.places.isEmpty)
            const StatePanel('No places in this release'),
          _CardGrid(repo, data.places.take(visible).toList()),
          if (data.places.length > visible) _more(),
        ] else ...[
          Text(
            q.isEmpty ? 'Browse catalog' : 'Search results',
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
                  const Text(
                    'Post search covers the latest feed page.',
                    style: TextStyle(color: Editorial.quiet),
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

  Widget _results(DiscoveryRepository repo, List<ContentCard> cards) =>
      cards.isEmpty
      ? StatePanel(
          'No matching content',
          message: 'Try another search or clear the filters.',
          action: OutlinedButton(
            onPressed: () => update(() {
              search.clear();
              kind = null;
              category = null;
              destination = null;
            }),
            child: const Text('Clear filters'),
          ),
        )
      : Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _CardGrid(repo, cards.take(visible).toList()),
            if (cards.length > visible) _more(),
          ],
        );

  Widget _more() => TextButton(
    onPressed: () => setState(() => visible += 20),
    child: const Text('Show more'),
  );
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
        final image = BundledImage(
          data['image'] as String?,
          height: wide ? 246 : 166,
        );
        final details = Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                data['area'] as String,
                style: const TextStyle(color: Editorial.quiet),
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
                child: Text('Explore ${data['name']}'),
              ),
            ],
          ),
        );
        if (data['image'] == null) {
          return SizedBox(
            width: double.infinity,
            child: DecoratedBox(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(12),
                gradient: const LinearGradient(
                  colors: [Editorial.tint, Editorial.white],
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
                    onTap: () => openContent(context, repo, card.ref),
                    child: Column(
                      children: [
                        if (card.image != null)
                          BundledImage(card.image, height: 134),
                        ListTile(
                          title: Text(card.title),
                          subtitle: Text(
                            [
                              card.ref.kind.label,
                              if (card.category.isNotEmpty) card.category,
                              if (card.ref.version.isNotEmpty) card.ref.version,
                            ].join(' · '),
                          ),
                          trailing: const Icon(Icons.chevron_right),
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
