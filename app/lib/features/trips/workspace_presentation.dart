part of 'workspace.dart';

class _TripDayButton extends StatelessWidget {
  const _TripDayButton({
    required this.label,
    required this.date,
    required this.selected,
    required this.onSelect,
  });

  final String label;
  final DateTime? date;
  final bool selected;
  final VoidCallback onSelect;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Semantics(
      selected: selected,
      child: SizedBox(
        width: double.infinity,
        child: TextButton(
          onPressed: onSelect,
          style: TextButton.styleFrom(
            alignment: Alignment.centerLeft,
            backgroundColor: selected ? Editorial.tint : Colors.transparent,
            foregroundColor: selected ? Editorial.clay : Editorial.ink,
            minimumSize: const Size(0, Editorial.touch),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(label, style: const TextStyle(fontWeight: FontWeight.w700)),
              if (date case final day?)
                Text(
                  MaterialLocalizations.of(context).formatShortMonthDay(day),
                  style: theme.textTheme.labelSmall,
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _TripProgress extends StatelessWidget {
  const _TripProgress(this.plan);
  final TripPlan plan;

  @override
  Widget build(BuildContext context) {
    var total = 0;
    var completed = 0;
    for (final stops in [
      for (final day in plan.days) day['stops'] as List,
      plan.unscheduled,
    ]) {
      total += stops.length;
      completed += stops
          .where((stop) => stop['progress'] == 'COMPLETED')
          .length;
    }
    if (total == 0) return const SizedBox.shrink();
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        SizedBox.square(
          dimension: 18,
          child: ExcludeSemantics(
            child: CircularProgressIndicator(
              value: completed / total,
              strokeWidth: 2.5,
              color: TripCover.foreground,
              backgroundColor: TripCover.foreground.withValues(alpha: 0.26),
            ),
          ),
        ),
        const SizedBox(width: 6),
        Text('$completed of $total completed'),
      ],
    );
  }
}

class _WorkspaceStories extends ConsumerStatefulWidget {
  const _WorkspaceStories(this.repo);
  final FirestoreDiscovery repo;

  @override
  ConsumerState<_WorkspaceStories> createState() => _WorkspaceStoriesState();
}

class _WorkspaceStoriesState extends ConsumerState<_WorkspaceStories> {
  late Future<List<ContentCard>> stories = widget.repo.recentPosts();

  void refresh() => setState(() => stories = widget.repo.recentPosts());

  @override
  Widget build(BuildContext context) {
    ref.listen(socialRefreshProvider, (_, _) => refresh());
    final theme = Theme.of(context);
    return EditorialPanel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  'Travel Stories',
                  style: theme.textTheme.headlineSmall,
                ),
              ),
              IconButton(
                tooltip: 'Open Community',
                onPressed: () => context.go('/community'),
                icon: const Icon(Icons.arrow_forward),
              ),
            ],
          ),
          loadContent(stories, refresh, (posts) {
            if (posts.isEmpty) return const Text('No published stories yet.');
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                for (final post in posts) ...[
                  const Divider(height: 24),
                  Text(
                    [
                      if (post.data['authorName'] case final String author)
                        author,
                      if (post.data['publicationKind'] == 'guide')
                        'Living Guide',
                      if (post.data['synthetic'] == true) 'Sandbox',
                    ].join(' · '),
                    style: theme.textTheme.labelMedium?.copyWith(
                      color: Editorial.quiet,
                    ),
                  ),
                  TextButton(
                    style: TextButton.styleFrom(
                      alignment: Alignment.centerLeft,
                      padding: EdgeInsets.zero,
                      minimumSize: const Size(0, Editorial.touch),
                    ),
                    onPressed: () => openContent(
                      context,
                      widget.repo,
                      post.ref,
                      title: post.data['publicationKind'] == 'guide'
                          ? 'Living Guide'
                          : null,
                    ),
                    child: Text(post.title),
                  ),
                  if (post.image case final image?)
                    BundledImage(image, height: 116),
                ],
              ],
            );
          }),
        ],
      ),
    );
  }
}
