part of 'app.dart';

Future<int?> showPostDiscussion(BuildContext context, Story story, int photo) {
  final size = MediaQuery.sizeOf(context);
  Widget content(bool showPhoto) => Semantics(
    role: SemanticsRole.dialog,
    namesRoute: true,
    label: coastalLabel(context, 'Comments'),
    explicitChildNodes: true,
    container: true,
    child: _PostDiscussion(
      story.id,
      initialPhoto: photo,
      showPhoto: showPhoto,
      onOpenProfile: (id) {
        if (context.mounted) {
          context.push(
            id == demo(context).account ? '/profile' : '/people/$id',
          );
        }
      },
      onOpenPlace: (place) {
        if (context.mounted) openContent(context, place.key);
      },
      onPlanPlace: (place) {
        if (context.mounted) unawaited(chooseTrip(context, place));
      },
    ),
  );
  if (size.width < 700) {
    return showModalBottomSheet<int>(
      context: context,
      useRootNavigator: true,
      isScrollControlled: true,
      useSafeArea: true,
      sheetAnimationStyle: CoastalMotion.style(context, CoastalMotion.panel),
      builder: (context) => Padding(
        padding: EdgeInsets.only(
          bottom: MediaQuery.viewInsetsOf(context).bottom,
        ),
        child: FractionallySizedBox(heightFactor: .84, child: content(false)),
      ),
    );
  }
  return showDialog<int>(
    context: context,
    animationStyle: CoastalMotion.dialogStyle(context),
    builder: (context) => Dialog(
      semanticsRole: SemanticsRole.none,
      insetPadding: const EdgeInsets.symmetric(horizontal: 28, vertical: 20),
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      child: SizedBox(
        width: 1080,
        height: math.min(690, size.height - 65),
        child: content(true),
      ),
    ),
  );
}

class _PostDiscussion extends StatefulWidget {
  const _PostDiscussion(
    this.storyId, {
    required this.initialPhoto,
    required this.showPhoto,
    required this.onOpenProfile,
    required this.onOpenPlace,
    required this.onPlanPlace,
  });
  final String storyId;
  final int initialPhoto;
  final bool showPhoto;
  final ValueChanged<String> onOpenProfile;
  final ValueChanged<Place> onOpenPlace, onPlanPlace;

  @override
  State<_PostDiscussion> createState() => _PostDiscussionState();
}

class _PostDiscussionState extends State<_PostDiscussion> {
  final scroll = ScrollController();
  late int activePhoto = widget.initialPhoto;

  @override
  void dispose() {
    scroll.dispose();
    super.dispose();
  }

  void revealLatestComment() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (scroll.hasClients) scroll.jumpTo(scroll.position.maxScrollExtent);
    });
  }

  @override
  Widget build(BuildContext context) {
    final story = demo(context).story(widget.storyId);
    if (story == null) {
      return const CoastalState(
        Icons.comments_disabled_outlined,
        'This discussion is unavailable',
      );
    }
    final discussion = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 6, 6, 6),
          child: Row(
            children: [
              Expanded(
                child: Semantics(
                  header: true,
                  child: CoastalText(
                    'Comments',
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                ),
              ),
              IconButton(
                tooltip: coastalLabel(context, 'Close comments'),
                autofocus: true,
                icon: const Icon(Icons.close),
                onPressed: () => Navigator.of(context).pop(activePhoto),
              ),
            ],
          ),
        ),
        const Divider(height: 1),
        Expanded(
          child: ListView(
            controller: scroll,
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
            children: [
              byline(context, story.author),
              const SizedBox(height: 12),
              Text(story.title, style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 4),
              Text(story.caption),
              if (demo(context).place(story.placeId) case final place?)
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: TripPostLocation(
                    place,
                    onOpen: () {
                      Navigator.of(context).pop(activePhoto);
                      widget.onOpenPlace(place);
                    },
                    onPlan: () {
                      Navigator.of(context).pop(activePhoto);
                      widget.onPlanPlace(place);
                    },
                  ),
                ),
              const Divider(),
              PostReplies(
                story.id,
                onOpenProfile: (id) {
                  Navigator.of(context).pop(activePhoto);
                  widget.onOpenProfile(id);
                },
              ),
            ],
          ),
        ),
        const Divider(height: 1),
        SafeArea(
          top: false,
          minimum: const EdgeInsets.all(12),
          child: ReplyComposer(story.id, onSent: revealLatestComment),
        ),
      ],
    );
    if (!widget.showPhoto || story.photos.isEmpty) return discussion;
    return LayoutBuilder(
      builder: (context, box) => Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Expanded(
            flex: 3,
            child: ColoredBox(
              color: Coastal.ink,
              child: PhotoCarousel(
                story.photos,
                initialIndex: activePhoto,
                fit: BoxFit.contain,
                radius: 0,
                height: box.maxHeight,
                label: story.title,
                photoNames: _storyPhotoNames,
                onChange: (value) => activePhoto = value,
              ),
            ),
          ),
          VerticalDivider(width: 1, color: line(context)),
          Expanded(flex: 2, child: discussion),
        ],
      ),
    );
  }
}

class PostReplies extends StatelessWidget {
  const PostReplies(this.storyId, {this.onOpenProfile, super.key});
  final String storyId;
  final ValueChanged<String>? onOpenProfile;

  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    final comments = repo.comments(storyId);
    if (comments.isEmpty) return const CoastalText('Start the conversation.');
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final comment in comments)
          if (repo.profile(comment.author) case final author?)
            _CoastalHover(
              child: ListTile(
                contentPadding: const EdgeInsets.symmetric(
                  horizontal: 5,
                  vertical: 2,
                ),
                leading: CoastAvatar(author, size: 30),
                title: Text(
                  author.name,
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                subtitle: Text(comment.body),
                onTap: () {
                  if (onOpenProfile case final show?) {
                    show(author.id);
                  } else {
                    context.push(
                      author.id == repo.account
                          ? '/profile'
                          : '/people/${author.id}',
                    );
                  }
                },
              ),
            ),
      ],
    );
  }
}

class ReplyComposer extends StatefulWidget {
  const ReplyComposer(this.storyId, {this.focusNode, this.onSent, super.key});
  final String storyId;
  final FocusNode? focusNode;
  final VoidCallback? onSent;

  @override
  State<ReplyComposer> createState() => _ReplyComposerState();
}

class _ReplyComposerState extends State<ReplyComposer> {
  final input = TextEditingController();

  @override
  void dispose() {
    input.dispose();
    super.dispose();
  }

  void send() {
    final text = input.text.trim();
    if (text.isEmpty) return;
    demo(context).addComment(widget.storyId, text);
    input.clear();
    widget.onSent?.call();
  }

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, width) {
      final compact =
          width.maxWidth < MediaQuery.textScalerOf(context).scale(190) + 120;
      return Row(
        children: [
          Expanded(
            child: TextField(
              controller: input,
              focusNode: widget.focusNode,
              maxLength: 280,
              textInputAction: TextInputAction.send,
              decoration: _inlineComposerDecoration(context, 'Write a comment'),
              onSubmitted: (_) => send(),
            ),
          ),
          const SizedBox(width: 8),
          ListenableBuilder(
            listenable: input,
            builder: (_, _) {
              final onSend = input.text.trim().isEmpty ? null : send;
              return compact
                  ? IconButton(
                      tooltip: coastalLabel(context, 'Post comment'),
                      icon: const Icon(Icons.send_outlined),
                      onPressed: onSend,
                    )
                  : TextButton(
                      onPressed: onSend,
                      child: const CoastalText('Post comment'),
                    );
            },
          ),
        ],
      );
    },
  );
}

class TripPostLocation extends StatelessWidget {
  const TripPostLocation(this.place, {this.onOpen, this.onPlan, super.key});
  final Place place;
  final VoidCallback? onOpen, onPlan;

  @override
  Widget build(BuildContext context) => Wrap(
    spacing: 6,
    children: [
      TextButton.icon(
        onPressed: onOpen ?? () => openContent(context, place.key),
        icon: const Icon(Icons.place_outlined, size: 17),
        label: Text(place.title),
      ),
      TextButton.icon(
        onPressed: onPlan ?? () => chooseTrip(context, place),
        icon: const Icon(Icons.add, size: 17),
        label: const CoastalText('Add to trip'),
      ),
    ],
  );
}
