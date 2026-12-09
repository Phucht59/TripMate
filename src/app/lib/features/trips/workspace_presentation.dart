part of 'workspace.dart';

// Flutter's popup route can miss Escape after a pointer-opened menu on web.
class _EscapePopupMenu<T> extends StatefulWidget {
  const _EscapePopupMenu({
    required this.tooltip,
    required this.itemBuilder,
    required this.onSelected,
    this.iconColor,
  });

  final String tooltip;
  final PopupMenuItemBuilder<T> itemBuilder;
  final PopupMenuItemSelected<T> onSelected;
  final Color? iconColor;

  @override
  State<_EscapePopupMenu<T>> createState() => _EscapePopupMenuState<T>();
}

class _EscapePopupMenuState<T> extends State<_EscapePopupMenu<T>> {
  final _anchor = FocusNode(debugLabel: 'Trip menu anchor');
  final _menu = GlobalKey<PopupMenuButtonState<T>>();
  bool _open = false;

  @override
  void initState() {
    super.initState();
    HardwareKeyboard.instance.addHandler(_handleEscape);
  }

  bool _handleEscape(KeyEvent event) {
    if (!_open ||
        event is! KeyDownEvent ||
        event.logicalKey != LogicalKeyboardKey.escape) {
      return false;
    }
    _open = false;
    Navigator.of(context).pop();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _anchor.requestFocus();
    });
    return true;
  }

  @override
  void dispose() {
    HardwareKeyboard.instance.removeHandler(_handleEscape);
    _anchor.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Focus(
    focusNode: _anchor,
    onKeyEvent: (node, event) {
      if (node.hasFocus &&
          event is KeyDownEvent &&
          (event.logicalKey == LogicalKeyboardKey.enter ||
              event.logicalKey == LogicalKeyboardKey.space)) {
        _menu.currentState?.showButtonMenu();
        return KeyEventResult.handled;
      }
      return KeyEventResult.ignored;
    },
    child: Tooltip(
      message: widget.tooltip,
      excludeFromSemantics: true,
      child: Semantics(
        button: true,
        label: widget.tooltip,
        excludeSemantics: true,
        child: PopupMenuButton<T>(
          key: _menu,
          requestFocus: true,
          tooltip: '',
          iconColor: widget.iconColor,
          itemBuilder: widget.itemBuilder,
          onOpened: () => _open = true,
          onCanceled: () {
            _open = false;
            WidgetsBinding.instance.addPostFrameCallback((_) {
              if (mounted) _anchor.requestFocus();
            });
          },
          onSelected: (value) {
            _open = false;
            widget.onSelected(value);
          },
        ),
      ),
    ),
  );
}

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
            backgroundColor: selected
                ? Theme.of(context).colorScheme.secondaryContainer
                : Colors.transparent,
            foregroundColor: selected
                ? Theme.of(context).colorScheme.primary
                : Theme.of(context).colorScheme.onSurface,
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
  const _TripProgress(this.plan, {this.cover = true});
  final TripPlan plan;
  final bool cover;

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
              color: cover
                  ? TripCover.foreground
                  : Theme.of(context).colorScheme.primary,
              backgroundColor:
                  (cover
                          ? TripCover.foreground
                          : Theme.of(context).colorScheme.primary)
                      .withValues(alpha: 0.26),
            ),
          ),
        ),
        const SizedBox(width: 6),
        Text(
          afterglowVietnamese(context)
              ? 'Đã hoàn thành $completed/$total'
              : '$completed of $total completed',
        ),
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

  void refresh() {
    setState(() {
      stories = widget.repo.recentPosts();
    });
  }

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
                  afterglowText(context, 'Travel Stories'),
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
                  const Divider(height: 20),
                  InkWell(
                    borderRadius: BorderRadius.circular(14),
                    onTap: () => openContent(
                      context,
                      widget.repo,
                      post.ref,
                      title: post.data['publicationKind'] == 'guide'
                          ? 'Living Guide'
                          : null,
                    ),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 4),
                      child: Row(
                        children: [
                          SizedBox(
                            width: 96,
                            height: 64,
                            child: SingaporePhoto.forStory(
                              post.title,
                            ).image(height: 64, thumbnail: true),
                          ),
                          const SizedBox(width: 14),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  [
                                    if (post.data['authorName']
                                        case final String author)
                                      author,
                                    if (post.data['publicationKind'] == 'guide')
                                      'Living Guide',
                                    if (post.data['synthetic'] == true)
                                      'Sandbox',
                                  ].join(' · '),
                                  style: theme.textTheme.labelMedium?.copyWith(
                                    color: Theme.of(
                                      context,
                                    ).colorScheme.onSurfaceVariant,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  post.title,
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                  style: theme.textTheme.titleSmall?.copyWith(
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 8),
                          Icon(
                            Icons.chevron_right,
                            size: 18,
                            color: Theme.of(
                              context,
                            ).colorScheme.onSurfaceVariant,
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ],
            );
          }),
        ],
      ),
    );
  }
}
