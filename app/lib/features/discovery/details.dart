part of 'screens.dart';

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
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (card.image != null) ...[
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
                  style: const TextStyle(color: Editorial.quiet),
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
                  style: const TextStyle(color: Editorial.quiet),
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
                style: const TextStyle(color: Editorial.quiet),
              ),
              const SizedBox(height: 10),
              Text(data['body'] as String),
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
        status,
        if (data['value'] != null) data['value'],
        if (data['checkedOn'] != null) 'Observed ${data['checkedOn']}',
      ].join('\n'),
    );
  }
}

class _ReferenceRow extends StatefulWidget {
  const _ReferenceRow(this.repo, this.reference, {this.actionable = false});
  final DiscoveryRepository repo;
  final ContentRef reference;
  final bool actionable;

  @override
  State<_ReferenceRow> createState() => _ReferenceRowState();
}

class _ReferenceRowState extends State<_ReferenceRow> {
  late Future<TargetResult> target = widget.repo.resolve(widget.reference);

  @override
  Widget build(BuildContext context) => loadContent(
    target,
    () => setState(() {
      target = widget.repo.resolve(widget.reference);
    }),
    (result) => result.status == TargetStatus.available
        ? Row(
            children: [
              Expanded(
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: TextButton(
                    onPressed: () =>
                        openContent(context, widget.repo, widget.reference),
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

class _SaveButton extends StatefulWidget {
  const _SaveButton(this.repo, this.reference);
  final DiscoveryRepository repo;
  final ContentRef reference;

  @override
  State<_SaveButton> createState() => _SaveButtonState();
}

class _SaveButtonState extends State<_SaveButton> {
  late Future<bool> saved = widget.repo.isSaved(widget.reference);
  bool pending = false;

  @override
  Widget build(BuildContext context) => FutureBuilder<bool>(
    future: saved,
    builder: (context, snapshot) {
      if (snapshot.connectionState != ConnectionState.done) {
        return const Text('Checking Saved…');
      }
      if (snapshot.hasError) {
        return TextButton(
          onPressed: () => setState(() {
            saved = widget.repo.isSaved(widget.reference);
          }),
          child: const Text('Retry Saved check'),
        );
      }
      final value = snapshot.data!;
      return FilledButton.icon(
        onPressed: pending ? null : () => change(!value),
        icon: Icon(value ? Icons.bookmark : Icons.bookmark_border),
        label: Text(
          pending
              ? 'Updating…'
              : value
              ? 'Unsave'
              : 'Save',
        ),
      );
    },
  );

  Future<void> change(bool value) async {
    setState(() => pending = true);
    try {
      await widget.repo.setSaved(widget.reference, value);
      if (mounted) {
        setState(() {
          saved = Future.value(value);
        });
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              'Could not update Saved. Recheck the item and connection.',
            ),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => pending = false);
    }
  }
}

class _SavedScreen extends StatefulWidget {
  const _SavedScreen(this.repo);
  final DiscoveryRepository repo;

  @override
  State<_SavedScreen> createState() => _SavedScreenState();
}

class _SavedScreenState extends State<_SavedScreen> {
  late Future<ContentPage<SavedItem>> saved = widget.repo.bookmarks();
  final pageStack = <Object?>[null];
  ContentKind? kind;
  String? busyId;
  String query = '';

  void refresh() => setState(
    () => saved = widget.repo.bookmarks(kind: kind, cursor: pageStack.last),
  );

  void filter(ContentKind? type) {
    kind = type;
    pageStack.removeRange(1, pageStack.length);
    refresh();
  }

  @override
  Widget build(BuildContext context) => PageFrame(
    children: [
      Text('Saved library', style: Theme.of(context).textTheme.headlineLarge),
      const SizedBox(height: 9),
      TextField(
        onChanged: (value) => setState(() => query = value),
        decoration: const InputDecoration(
          labelText: 'Search this saved page',
          prefixIcon: Icon(Icons.search),
        ),
      ),
      Wrap(
        spacing: 8,
        runSpacing: 8,
        children: [
          ChoiceChip(
            label: const Text('All saved'),
            selected: kind == null,
            onSelected: (_) => filter(null),
          ),
          for (final type in ContentKind.values)
            ChoiceChip(
              label: Text(type.label),
              selected: kind == type,
              onSelected: (on) => filter(on ? type : null),
            ),
          IconButton(
            tooltip: 'Refresh Saved',
            onPressed: () => filter(kind),
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      const SizedBox(height: 14),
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
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (page.items.isEmpty) const StatePanel('Nothing saved here yet'),
            if (page.items.isNotEmpty && matches.isEmpty)
              const StatePanel('No matches on this page'),
            for (final entry in matches) ...[
              EditorialPanel(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      entry.target.status == TargetStatus.available
                          ? entry.target.card!.title
                          : 'Saved target unavailable',
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                    Text(
                      entry.ref.kind.label,
                      style: const TextStyle(color: Editorial.quiet),
                    ),
                    Wrap(
                      spacing: 8,
                      children: [
                        if (entry.target.status != TargetStatus.unavailable)
                          TextButton(
                            onPressed: () async {
                              await openContent(
                                context,
                                widget.repo,
                                entry.ref,
                              );
                              if (mounted) refresh();
                            },
                            child: Text(
                              entry.target.status == TargetStatus.superseded
                                  ? 'Review guide version'
                                  : 'Open',
                            ),
                          ),
                        TextButton(
                          onPressed: busyId != null
                              ? null
                              : () => remove(entry.ref),
                          child: Text(
                            busyId == entry.ref.key ? 'Removing…' : 'Unsave',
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
                      refresh();
                    },
                    child: const Text('Previous saved page'),
                  ),
                if (page.cursor != null)
                  OutlinedButton(
                    onPressed: () {
                      pageStack.add(page.cursor);
                      refresh();
                    },
                    child: const Text('Next saved page'),
                  ),
              ],
            ),
          ],
        );
      }),
    ],
  );

  Future<void> remove(ContentRef ref) async {
    setState(() => busyId = ref.key);
    try {
      await widget.repo.setSaved(ref, false);
      if (mounted) refresh();
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Could not unsave this item.')),
        );
      }
    } finally {
      if (mounted) setState(() => busyId = null);
    }
  }
}
