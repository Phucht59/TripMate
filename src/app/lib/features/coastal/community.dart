part of 'app.dart';

class CommunityPage extends StatefulWidget {
  const CommunityPage({super.key});
  @override
  State<CommunityPage> createState() => _CommunityPageState();
}

class _CommunityPageState extends State<CommunityPage> {
  final _feed = ValueNotifier('Discover');
  final _showMorePosts = ValueNotifier(false);
  final _showSidebar = ValueNotifier(false);
  final photosByStory = <String, int>{};

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      _showMorePosts.value = true;
      // The feed and its suggestions should be laid out in separate frames.
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _showSidebar.value = true;
      });
      WidgetsBinding.instance.ensureVisualUpdate();
    });
  }

  @override
  void dispose() {
    _feed.dispose();
    _showMorePosts.dispose();
    _showSidebar.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    final moments = <Story>[
      for (final id in ['supertrees', 'hawker', 'lanes', 'water', 'art'])
        ?repo.story(id),
    ];
    final wide = MediaQuery.sizeOf(context).width >= 820;
    final feedContent = ValueListenableBuilder(
      valueListenable: _feed,
      builder: (context, feed, _) =>
          _feedSliver(context, repo, feed, moments, wide),
    );
    final sidebar = ValueListenableBuilder(
      valueListenable: _showSidebar,
      builder: (context, showSidebar, _) => showSidebar
          ? _sidebar(context, repo, moments, wide: wide)
          : const SliverToBoxAdapter(),
    );
    return Frame.slivers(
      'community',
      maxWidth: 1100,
      scrollCacheExtent: const ScrollCacheExtent.pixels(96),
      slivers: [
        SliverToBoxAdapter(
          child: PageHeading(
            coastalLabel(context, 'Community'),
            subtitle: coastalLabel(
              context,
              'Places worth visiting, through the stories and photos of travelers.',
            ),
            editorial: true,
            action: primary(
              'New post',
              () => context.push('/post/new'),
              icon: Icons.edit_outlined,
            ),
          ),
        ),
        if (wide)
          SliverCrossAxisGroup(
            slivers: [
              SliverCrossAxisExpanded(flex: 7, sliver: feedContent),
              SliverCrossAxisExpanded(
                flex: 3,
                sliver: SliverPadding(
                  padding: const EdgeInsets.only(left: 32),
                  sliver: sidebar,
                ),
              ),
            ],
          )
        else ...[
          feedContent,
          sidebar,
        ],
      ],
    );
  }

  Widget _sidebar(
    BuildContext context,
    CoastalDemoRepository repo,
    List<Story> moments, {
    required bool wide,
  }) => SliverList.list(
    children: [
      Section(
        coastalLabel(context, 'Moments'),
        SizedBox(
          height: 79 + MediaQuery.textScalerOf(context).scale(42),
          child: ListView.builder(
            scrollDirection: Axis.horizontal,
            scrollCacheExtent: const ScrollCacheExtent.pixels(0),
            itemCount: moments.length + 1,
            itemBuilder: (context, index) {
              if (index == 0) {
                return SizedBox(
                  width: 108,
                  child: Column(
                    children: [
                      OutlinedButton(
                        onPressed: () => context.push('/post/new'),
                        style: OutlinedButton.styleFrom(
                          minimumSize: const Size(90, 66),
                        ),
                        child: Icon(
                          Icons.add,
                          semanticLabel: coastalLabel(context, 'Your moment'),
                        ),
                      ),
                      const SizedBox(height: 5),
                      const CoastalText(
                        'Your moment',
                        maxLines: 2,
                        textAlign: TextAlign.center,
                      ),
                    ],
                  ),
                );
              }
              final item = moments[index - 1];
              return Padding(
                padding: const EdgeInsets.only(right: 9),
                child: SizedBox(
                  width: 111,
                  child: InkWell(
                    onTap: () => showMoments(context, moments, index - 1),
                    borderRadius: BorderRadius.circular(9),
                    child: Column(
                      children: [
                        CoastPhoto(item.photos.first, height: 66, small: true),
                        const SizedBox(height: 5),
                        Text(
                          repo.profile(item.author)!.name.split(' ').first,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ],
                    ),
                  ),
                ),
              );
            },
          ),
        ),
        action: wide && moments.isNotEmpty
            ? IconButton(
                tooltip: coastalLabel(context, 'View moments'),
                icon: const Icon(Icons.photo_library_outlined, size: 18),
                onPressed: () => showMoments(context, moments, 0),
              )
            : null,
      ),
      Section(
        coastalLabel(context, 'A guide to try'),
        guideTile(context, repo.guides.first),
      ),
      Section(
        coastalLabel(context, 'Your travel circle'),
        Column(
          children: [
            for (final person in repo.people.where(
              (person) => person.id != repo.account && person.id != 'outsider',
            ))
              ListTile(
                contentPadding: EdgeInsets.zero,
                leading: CoastAvatar(person),
                title: Text(person.name),
                onTap: () => context.push('/people/${person.id}'),
                subtitle: Text('@${person.username}'),
                trailing: TextButton(
                  onPressed: () => repo.toggleFollow(person.id),
                  child: CoastalText(
                    repo.following.contains(person.id) ? 'Following' : 'Follow',
                  ),
                ),
              ),
          ],
        ),
      ),
    ],
  );

  Widget _feedSliver(
    BuildContext context,
    CoastalDemoRepository repo,
    String feed,
    List<Story> moments,
    bool wide,
  ) {
    final stories = repo.stories
        .where(
          (story) =>
              story.audience == Audience.community &&
              (feed == 'Discover' || repo.following.contains(story.author)),
        )
        .toList();
    Widget post(Story story) => FocusTraversalGroup(
      key: ValueKey(story.id),
      child: FeedPost(
        story,
        initialPhoto: photosByStory[story.id] ?? 0,
        onPhotoChanged: (index) => photosByStory[story.id] = index,
      ),
    );
    final tabs = SliverToBoxAdapter(
      child: Padding(
        padding: const EdgeInsets.only(bottom: 16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: CoastalTabs(
                    const ['Discover', 'Following'],
                    feed,
                    (value) => _feed.value = value,
                  ),
                ),
                IconButton(
                  tooltip: coastalLabel(context, 'Open conversations'),
                  icon: const Icon(Icons.chat_bubble_outline, size: 19),
                  onPressed: () => context.push('/inbox'),
                ),
              ],
            ),
            if (!wide && moments.isNotEmpty)
              actionLink(
                'Moments',
                () => showMoments(context, moments, 0),
                icon: Icons.photo_library_outlined,
              ),
          ],
        ),
      ),
    );
    return SliverMainAxisGroup(
      slivers: [
        tabs,
        _TabBody.sliver(
          feed,
          child: stories.isEmpty
              ? const SliverToBoxAdapter(
                  child: CoastalState(
                    Icons.people_outline,
                    'Nothing from your circle yet',
                    message: 'Follow a traveler to see their stories here.',
                  ),
                )
              : ValueListenableBuilder(
                  valueListenable: _showMorePosts,
                  child: post(stories.first),
                  builder: (context, showMore, firstPost) {
                    final count = showMore ? stories.length : 1;
                    return SliverList.separated(
                      itemCount: count,
                      separatorBuilder: (_, _) => const SizedBox(height: 20),
                      findItemIndexCallback: (key) {
                        final index = stories.indexWhere(
                          (story) => ValueKey(story.id) == key,
                        );
                        return index < 0 || index >= count ? null : index;
                      },
                      itemBuilder: (_, index) =>
                          index == 0 ? firstPost! : post(stories[index]),
                    );
                  },
                ),
        ),
      ],
    );
  }
}

void showMoments(BuildContext context, List<Story> stories, int index) {
  var active = index;
  var requested = active;
  var announceSelection = false;
  showDialog<void>(
    context: context,
    animationStyle: CoastalMotion.dialogStyle(context),
    builder: (dialog) => StatefulBuilder(
      builder: (context, update) {
        final story = stories[active];
        Future<void> move(int step) async {
          final next = (requested + step).clamp(0, stories.length - 1);
          if (next == requested) return;
          requested = next;
          await _prepareCoastPhoto(context, stories[next].photos.first);
          if (context.mounted && next == requested && next != active) {
            update(() {
              active = next;
              announceSelection = true;
            });
          }
        }

        return Dialog(
          semanticsRole: SemanticsRole.none,
          child: Semantics(
            role: SemanticsRole.dialog,
            container: true,
            explicitChildNodes: true,
            namesRoute: true,
            label: coastalLabel(context, 'Moments'),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 590),
              child: SingleChildScrollView(
                child: Padding(
                  padding: const EdgeInsets.all(13),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              demo(context).profile(story.author)!.name,
                            ),
                          ),
                          IconButton(
                            tooltip: coastalLabel(context, 'Close moments'),
                            autofocus: true,
                            onPressed: () => Navigator.pop(dialog),
                            icon: const Icon(Icons.close),
                          ),
                        ],
                      ),
                      AnimatedSwitcher(
                        duration: durationOf(context, CoastalMotion.media),
                        switchInCurve: CoastalMotion.curve,
                        transitionBuilder: _photoFade,
                        layoutBuilder: _motionLayers,
                        child: CoastPhoto(
                          story.photos.first,
                          key: ValueKey(story.id),
                          height: 350,
                          label: story.title,
                        ),
                      ),
                      const SizedBox(height: 10),
                      Semantics(
                        liveRegion: announceSelection,
                        excludeSemantics: true,
                        label:
                            coastalLabel(
                                  context,
                                  'Moment {number} of {count}. {title}',
                                )
                                .replaceFirst('{number}', '${active + 1}')
                                .replaceFirst('{count}', '${stories.length}')
                                .replaceFirst('{title}', story.title),
                        child: Text(
                          story.title,
                          style: Theme.of(context).textTheme.titleMedium,
                        ),
                      ),
                      Wrap(
                        children: [
                          IconButton(
                            tooltip: coastalLabel(context, 'Previous moment'),
                            onPressed: active == 0 ? null : () => move(-1),
                            icon: const Icon(Icons.chevron_left),
                          ),
                          TextButton(
                            onPressed: () {
                              Navigator.pop(dialog);
                              openContent(context, story.key);
                            },
                            child: const CoastalText('Open story'),
                          ),
                          IconButton(
                            tooltip: coastalLabel(context, 'Next moment'),
                            onPressed: active + 1 == stories.length
                                ? null
                                : () => move(1),
                            icon: const Icon(Icons.chevron_right),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        );
      },
    ),
  );
}

Widget byline(BuildContext context, String id) {
  final person = demo(context).profile(id)!;
  return InkWell(
    onTap: () => context.push('/people/$id'),
    child: Row(
      children: [
        CoastAvatar(person, size: 33),
        const SizedBox(width: 9),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(person.name, style: Theme.of(context).textTheme.titleMedium),
              Text(
                '@${person.username}',
                style: Theme.of(context).textTheme.bodySmall,
              ),
            ],
          ),
        ),
      ],
    ),
  );
}

class FeedPost extends StatefulWidget {
  const FeedPost(
    this.story, {
    required this.initialPhoto,
    required this.onPhotoChanged,
    super.key,
  });
  final Story story;
  final int initialPhoto;
  final ValueChanged<int> onPhotoChanged;
  @override
  State<FeedPost> createState() => _FeedPostState();
}

class _FeedPostState extends State<FeedPost> {
  late int photoIndex = widget.initialPhoto;

  void updatePhoto(int index) {
    photoIndex = index;
    widget.onPhotoChanged(index);
  }

  Future<void> openDiscussion() async {
    final index = await showPostDiscussion(context, widget.story, photoIndex);
    if (mounted && index != null && index != photoIndex) {
      setState(() => updatePhoto(index));
    }
  }

  @override
  Widget build(BuildContext context) {
    final story = widget.story;
    final place = demo(context).place(story.placeId);
    final typography = Theme.of(context).textTheme;
    return DecoratedBox(
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: line(context))),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 7, 8, 7),
            child: LayoutBuilder(
              builder: (context, width) {
                final author = byline(context, story.author);
                final openPost = TextButton(
                  onPressed: () => openContent(context, story.key),
                  child: const CoastalText('Open post'),
                );
                final inlineWidth =
                    MediaQuery.textScalerOf(context).scale(160) + 110;
                return width.maxWidth < inlineWidth
                    ? Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [author, openPost],
                      )
                    : Row(
                        children: [
                          Expanded(child: author),
                          openPost,
                        ],
                      );
              },
            ),
          ),
          if (story.photos.isNotEmpty)
            LayoutBuilder(
              builder: (_, box) => PhotoCarousel(
                story.photos,
                initialIndex: photoIndex,
                height: math.min(
                  400,
                  box.maxWidth * (box.maxWidth < 460 ? .78 : .55),
                ),
                radius: 13,
                label: story.title,
                photoNames: _storyPhotoNames,
                onChange: updatePhoto,
              ),
            ),
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 4, 12, 8),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                PostActions(story, onComment: openDiscussion),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 4),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      InkWell(
                        onTap: () => openContent(context, story.key),
                        child: Text(story.title, style: typography.titleLarge),
                      ),
                      const SizedBox(height: 4),
                      Text(story.caption, style: typography.bodyMedium),
                    ],
                  ),
                ),
                if (place != null) ...[
                  const SizedBox(height: 10),
                  const Divider(height: 1),
                  TripPostLocation(place),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class PostActions extends StatelessWidget {
  const PostActions(this.story, {required this.onComment, super.key});
  final Story story;
  final VoidCallback onComment;
  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    final liked = repo.likes(story.id);
    return Wrap(
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        IconButton(
          tooltip: coastalLabel(context, liked ? 'Unlike post' : 'Like post'),
          isSelected: liked,
          onPressed: () => repo.toggleLike(story.id),
          icon: AnimatedSwitcher(
            duration: durationOf(context, CoastalMotion.toggle),
            switchInCurve: CoastalMotion.curve,
            switchOutCurve: CoastalMotion.curve.flipped,
            child: Icon(
              liked ? Icons.favorite : Icons.favorite_border,
              key: ValueKey(liked),
              color: liked ? scheme(context).error : null,
            ),
          ),
        ),
        if (repo.likeCount(story.id) > 0) Text('${repo.likeCount(story.id)}'),
        IconButton(
          tooltip: coastalLabel(context, 'Comments'),
          onPressed: onComment,
          icon: const Icon(Icons.chat_bubble_outline, size: 19),
        ),
        if (repo.comments(story.id).isNotEmpty)
          Text('${repo.comments(story.id).length}'),

        if (repo.isSample && story.audience == Audience.community)
          IconButton(
            tooltip: coastalLabel(context, 'Send to a traveler'),
            icon: const Icon(Icons.send_outlined, size: 19),
            onPressed: () => pickRecipient(context, story.id),
          ),
        if (story.audience == Audience.community)
          IconButton(
            tooltip: coastalLabel(context, 'Share demo story'),
            onPressed: () async {
              final current = Uri.base;
              try {
                await Clipboard.setData(
                  ClipboardData(
                    text: current
                        .replace(fragment: '/post/${story.id}')
                        .toString(),
                  ),
                );
                if (context.mounted) notice(context, 'Demo story link copied');
              } catch (_) {
                if (context.mounted) {
                  notice(context, 'Couldn’t access the clipboard');
                }
              }
            },
            icon: const Icon(Icons.ios_share_outlined, size: 19),
          ),
        Bookmark(story.key, compact: true),
      ],
    );
  }
}

class PlaceActions extends StatelessWidget {
  const PlaceActions(this.story, {this.photoIndex = 0, super.key});
  final Story story;
  final int photoIndex;
  @override
  Widget build(BuildContext context) {
    final place = demo(context).place(story.placeId);
    return Material(
      color: selection(context),
      borderRadius: BorderRadius.circular(8),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (place != null)
              ListTile(
                contentPadding: const EdgeInsets.symmetric(horizontal: 4),
                leading: SizedBox(
                  width: 48,
                  child: CoastPhoto(place.photo, height: 34, small: true),
                ),
                title: Text(place.title),
                subtitle: Text(place.area),
                trailing: const Icon(Icons.arrow_forward, size: 17),
                onTap: () => openContent(context, place.key),
              ),
            Wrap(
              spacing: 6,
              children: [
                if (demo(context).isSample && story.photos.isNotEmpty)
                  OutlinedButton.icon(
                    onPressed: () => context.push(
                      '/post/${story.id}/find?photo=$photoIndex',
                    ),
                    icon: const Icon(Icons.center_focus_weak, size: 16),
                    label: const CoastalText('Find this place'),
                  ),
                if (place != null)
                  primary(
                    'Add to trip',
                    () => chooseTrip(context, place),
                    icon: Icons.add,
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class PostPage extends StatefulWidget {
  const PostPage(this.id, {super.key});
  final String id;
  @override
  State<PostPage> createState() => _PostPageState();
}

class _PostPageState extends State<PostPage> {
  final commentFocus = FocusNode();
  int index = 0;
  @override
  void dispose() {
    commentFocus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    final story = repo.story(widget.id);
    if (story == null) return unavailable(context, '/community');
    final guide = repo.guide(story.guideId);
    return Frame(
      story.id,
      children: [
        PageHeading(
          story.title,
          parent: repo.isSample ? 'Community' : 'Travel journal',
          onBack: () => backOr(context, '/community'),
          subtitle: story.audience == Audience.onlyMe
              ? coastalLabel(context, 'Private journal entry')
              : coastalLabel(
                  context,
                  'A travel moment by {name}',
                ).replaceFirst('{name}', repo.profile(story.author)!.name),
        ),
        Split(
          story.photos.isEmpty
              ? const SizedBox.shrink()
              : PhotoCarousel(
                  story.photos,
                  height: 482,
                  label: story.title,
                  photoNames: _storyPhotoNames,
                  onChange: (value) => setState(() => index = value),
                ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              byline(context, story.author),
              const SizedBox(height: 14),
              Text(story.caption),
              if (repo.isSample)
                PostActions(story, onComment: commentFocus.requestFocus),
              if (story.placeId != null || repo.isSample)
                Section(
                  coastalLabel(context, 'Want to go here?'),
                  PlaceActions(story, photoIndex: index),
                ),
              if (guide != null)
                actionLink(
                  'Explore related guide',
                  () => openContent(context, guide.key),
                ),
              if (story.itinerary.isNotEmpty)
                Section(
                  coastalLabel(context, 'Travel itinerary'),
                  Column(
                    children: [
                      for (final (index, day) in story.itinerary.indexed)
                        ListTile(
                          title: Text(plannerDayLabel(context, index)),
                          subtitle: Text(day.join(' · ')),
                        ),
                    ],
                  ),
                ),
              if (repo.isSample)
                Section(
                  coastalLabel(context, 'Comments'),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      PostReplies(story.id),
                      const SizedBox(height: 8),
                      ReplyComposer(story.id, focusNode: commentFocus),
                    ],
                  ),
                ),
            ],
          ),
          leftFlex: 6,
          rightFlex: 4,
          breakpoint: story.photos.isEmpty ? double.infinity : 680,
          gap: story.photos.isEmpty ? 0 : 24,
        ),
      ],
    );
  }
}

const _storyPhotoNames = {
  'gardens': 'Supertrees',
  'grove': 'Supertree Grove',
  'gallery': 'National Gallery',
  'chinatown': 'Chinatown',
  'kampong': 'Kampong Glam',
  'food': 'Hawker lunch',
  'bay': 'Marina Bay',
};

enum _PhotoOrderAction { earlier, later, remove }

class ComposePage extends StatefulWidget {
  const ComposePage({super.key});
  @override
  State<ComposePage> createState() => _ComposePageState();
}

class _ComposePageState extends State<ComposePage> {
  final form = GlobalKey<FormState>();
  final title = TextEditingController();
  final caption = TextEditingController();
  final photos = <String>[];
  List<String>? sharedActivityIds;
  String place = '', trip = '';
  Audience audience = Audience.onlyMe;
  String? error;
  String? selectedPhoto;
  bool initialized = false, changed = false;
  _CoastalAppState? app;
  CoastalStoryPreview? review;
  static const photoLimit = 5;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (initialized) return;
    initialized = true;
    app = context.findAncestorStateOfType<_CoastalAppState>();
    app?.postEditors.add(this);
    if (demo(context).isSample) audience = Audience.community;
    if (demo(context).storyDraft case final draft?) {
      title.text = draft.title;
      caption.text = draft.caption;
      photos.addAll(draft.photos);
      place = draft.placeId ?? '';
      trip = draft.tripId ?? '';
      sharedActivityIds = draft.sharedActivityIds;
      audience = draft.audience;
    }
  }

  @override
  void dispose() {
    app?.postEditors.remove(this);
    title.dispose();
    caption.dispose();
    super.dispose();
  }

  Future<bool> discardBeforeLeaving() async {
    if (!changed) return true;
    final discard = await confirm(
      context,
      'Discard these post edits?',
      'Your last saved draft will be kept.',
      'Discard edits',
    );
    if (discard && mounted) changed = false;
    return discard;
  }

  StoryDraft get draft => (
    title: title.text.trim(),
    caption: caption.text.trim(),
    photos: List.unmodifiable(photos),
    placeId: place.isEmpty ? null : place,
    tripId: trip.isEmpty ? null : trip,
    sharedActivityIds: sharedActivityIds,
    audience: audience,
  );

  Future<void> pickSharedStops(
    List<({int day, String id, Place venue})> stops,
  ) async {
    final tripId = trip;
    final selected = stops
        .where((stop) => sharedActivityIds?.contains(stop.id) ?? true)
        .take(12)
        .map((stop) => stop.id)
        .toSet();
    final result = await showDialog<List<String>>(
      context: context,
      animationStyle: CoastalMotion.dialogStyle(context),
      builder: (dialog) => StatefulBuilder(
        builder: (context, update) => AlertDialog(
          title: const CoastalText('Choose stops to share'),
          content: SizedBox(
            width: 435,
            child: SingleChildScrollView(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    coastalLabel(
                      context,
                      '{count} of 12 stops selected',
                    ).replaceFirst('{count}', '${selected.length}'),
                  ),
                  for (final stop in stops)
                    CheckboxListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text(stop.venue.title),
                      subtitle: Text(plannerDayLabel(context, stop.day)),
                      value: selected.contains(stop.id),
                      onChanged:
                          selected.length >= 12 && !selected.contains(stop.id)
                          ? null
                          : (include) => update(() {
                              if (include == true) {
                                selected.add(stop.id);
                              } else {
                                selected.remove(stop.id);
                              }
                            }),
                    ),
                ],
              ),
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialog),
              child: const CoastalText('Cancel'),
            ),
            primary(
              'Use selected stops',
              () => Navigator.pop(dialog, selected.toList()),
            ),
          ],
        ),
      ),
    );
    if (!mounted || result == null || trip != tripId) return;
    setState(() {
      sharedActivityIds = result;
      changed = true;
      error = null;
    });
  }

  Future<void> pick() async {
    final selected = [...photos];
    final result = await showDialog<List<String>>(
      context: context,
      animationStyle: CoastalMotion.dialogStyle(context),
      builder: (dialog) {
        return StatefulBuilder(
          builder: (context, update) => Dialog(
            semanticsRole: SemanticsRole.none,
            insetPadding: const EdgeInsets.all(16),
            clipBehavior: Clip.antiAlias,
            child: Semantics(
              role: SemanticsRole.dialog,
              container: true,
              explicitChildNodes: true,
              namesRoute: true,
              label: coastalLabel(context, 'Choose catalog photos'),
              child: SizedBox(
                width: 630,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Padding(
                      padding: const EdgeInsets.fromLTRB(20, 18, 20, 0),
                      child: Semantics(
                        header: true,
                        child: CoastalText(
                          'Choose catalog photos',
                          style: Theme.of(context).textTheme.titleLarge,
                        ),
                      ),
                    ),
                    Flexible(
                      child: SingleChildScrollView(
                        padding: const EdgeInsets.fromLTRB(20, 12, 20, 12),
                        child: PhotoGrid([
                          for (final option in _storyPhotoNames.entries)
                            Column(
                              children: [
                                CoastPhoto(option.key, height: 92, small: true),
                                CheckboxListTile(
                                  dense: true,
                                  contentPadding: EdgeInsets.zero,
                                  title: CoastalText(option.value),
                                  value: selected.contains(option.key),
                                  onChanged:
                                      selected.length >= photoLimit &&
                                          !selected.contains(option.key)
                                      ? null
                                      : (value) => update(() {
                                          if (value == true) {
                                            selected.add(option.key);
                                          } else {
                                            selected.remove(option.key);
                                          }
                                        }),
                                ),
                              ],
                            ),
                        ]),
                      ),
                    ),
                    const Divider(height: 1),
                    Padding(
                      padding: const EdgeInsets.fromLTRB(20, 10, 20, 12),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Text(
                            coastalLabel(
                                  context,
                                  '{count} of {limit} photos selected',
                                )
                                .replaceFirst('{count}', '${selected.length}')
                                .replaceFirst('{limit}', '$photoLimit'),
                            style: Theme.of(context).textTheme.bodySmall,
                          ),
                          const SizedBox(height: 8),
                          Wrap(
                            alignment: WrapAlignment.end,
                            spacing: 8,
                            runSpacing: 4,
                            children: [
                              TextButton(
                                onPressed: () => Navigator.pop(dialog),
                                child: const CoastalText('Cancel'),
                              ),
                              primary(
                                'Use selected photos',
                                () => Navigator.pop(dialog, List.of(selected)),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );
    if (result != null && mounted && !listEquals(result, photos)) {
      setState(() {
        photos
          ..clear()
          ..addAll(result);
        changed = true;
        error = null;
      });
    }
  }

  Widget _photoTile(
    BuildContext context,
    int index,
    String photo,
    String selected,
  ) {
    final name = coastalLabel(context, _storyPhotoNames[photo] ?? photo);
    void select() => setState(() => selectedPhoto = photo);
    final active = selected == photo;
    return SizedBox(
      key: ValueKey(photo),
      width: 85,
      height: 74,
      child: Stack(
        fit: StackFit.expand,
        children: [
          AnimatedContainer(
            duration: durationOf(context, CoastalMotion.hover),
            curve: CoastalMotion.curve,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: active ? scheme(context).primary : line(context),
                width: 2,
              ),
            ),
            padding: const EdgeInsets.all(2),
            child: Semantics(
              selected: active,
              child: CoastPhoto(
                photo,
                small: true,
                radius: 8,
                hover: true,
                label: index == 0
                    ? '${coastalLabel(context, 'Cover photo')} · $name'
                    : name,
                onTap: select,
              ),
            ),
          ),
          Positioned(
            right: 4,
            bottom: 4,
            child: Material(
              color: surface(context),
              shape: const CircleBorder(),
              clipBehavior: Clip.antiAlias,
              child: PopupMenuButton<_PhotoOrderAction>(
                icon: const Icon(Icons.more_horiz, size: 18),
                tooltip: coastalLabel(
                  context,
                  'Photo actions for {photo}',
                ).replaceFirst('{photo}', name),
                popUpAnimationStyle: CoastalMotion.popoverStyle(context),
                onSelected: (action) => setState(() {
                  final from = photos.indexOf(photo);
                  switch (action) {
                    case _PhotoOrderAction.earlier:
                      photos.insert(from - 1, photos.removeAt(from));
                    case _PhotoOrderAction.later:
                      photos.insert(from + 1, photos.removeAt(from));
                    case _PhotoOrderAction.remove:
                      photos.removeAt(from);
                      if (selectedPhoto == photo) selectedPhoto = null;
                  }
                  changed = true;
                }),
                itemBuilder: (_) => [
                  if (index > 0)
                    const PopupMenuItem(
                      value: _PhotoOrderAction.earlier,
                      child: CoastalText('Move photo earlier'),
                    ),
                  if (index + 1 < photos.length)
                    const PopupMenuItem(
                      value: _PhotoOrderAction.later,
                      child: CoastalText('Move photo later'),
                    ),
                  const PopupMenuItem(
                    value: _PhotoOrderAction.remove,
                    child: CoastalText('Remove photo'),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    final actor = repo.account;
    if (actor == null) return const SizedBox.shrink();
    if (trip.isNotEmpty && !repo.owns(trip)) {
      trip = '';
      sharedActivityIds = null;
    }
    final snapshot = review;
    final itinerary = snapshot?.itinerary ?? const <List<String>>[];
    final shareable = trip.isNotEmpty && audience == Audience.community
        ? repo.shareableStoryStops(trip).toList()
        : const <({int day, String id, Place venue})>[];
    if (snapshot == null) return _editor(context, repo, actor, shareable);
    return Frame(
      'compose',
      maxWidth: 1020,
      children: [
        PageHeading(
          coastalLabel(context, 'Preview your entry'),
          editorial: true,
          parent: 'Keep editing',
          onBack: () => setState(() => review = null),
        ),
        Split(
          snapshot.draft.photos.isNotEmpty
              ? PhotoCarousel(
                  snapshot.draft.photos,
                  height: 420,
                  label: snapshot.draft.title,
                  photoNames: _storyPhotoNames,
                )
              : const SizedBox.shrink(),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              byline(context, actor),
              const SizedBox(height: 14),
              Text(
                snapshot.draft.title,
                style: Theme.of(context).textTheme.headlineSmall,
              ),
              Text(snapshot.draft.caption),
              const Divider(),
              CoastalText(
                snapshot.draft.audience == Audience.community
                    ? 'Visible to demo community'
                    : 'Only me',
              ),
              if (repo.place(snapshot.draft.placeId) case final tagged?)
                Text(tagged.title),
              if (itinerary.isNotEmpty)
                Section(
                  coastalLabel(context, 'Attached itinerary'),
                  Column(
                    children: [
                      for (final (index, stops) in itinerary.indexed)
                        if (stops.isNotEmpty)
                          ListTile(
                            contentPadding: EdgeInsets.zero,
                            title: Text(plannerDayLabel(context, index)),
                            subtitle: Text(stops.join(' · ')),
                          ),
                    ],
                  ),
                ),
              const SizedBox(height: 13),
              Wrap(
                spacing: 8,
                children: [
                  OutlinedButton(
                    onPressed: () => setState(() => review = null),
                    child: const CoastalText('Keep editing'),
                  ),
                  primary(repo.isSample ? 'Publish demo' : 'Save entry', () {
                    final story = repo.publish(snapshot);
                    if (story == null) {
                      setState(() {
                        review = null;
                        error = 'The itinerary changed. Review the post again.';
                      });
                      return;
                    }
                    changed = false;
                    context.go('/profile');
                    notice(context, 'Saved to your travel journal');
                  }),
                ],
              ),
            ],
          ),
          breakpoint: snapshot.draft.photos.isEmpty ? double.infinity : 680,
          gap: snapshot.draft.photos.isEmpty ? 0 : 24,
        ),
      ],
    );
  }

  Widget _editor(
    BuildContext context,
    CoastalDemoRepository repo,
    String actor,
    List<({int day, String id, Place venue})> shareable,
  ) {
    final active = photos.contains(selectedPhoto)
        ? selectedPhoto
        : photos.firstOrNull;
    final heading = repo.isSample
        ? 'Share a travel moment'
        : 'New journal entry';
    return LayoutBuilder(
      builder: (context, width) {
        final compact = width.maxWidth < 680 || width.maxHeight < 450;
        final inset = compact ? 16.0 : 24.0;
        return Align(
          alignment: Alignment.topCenter,
          child: Padding(
            padding: EdgeInsets.symmetric(
              horizontal: compact ? 0 : 24,
              vertical: compact ? 0 : 24,
            ),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 688),
              child: Material(
                color: surface(context),
                borderRadius: BorderRadius.circular(compact ? 0 : 22),
                elevation: compact ? 0 : 3,
                shadowColor: scheme(context).shadow.withValues(alpha: .20),
                clipBehavior: Clip.antiAlias,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Padding(
                      padding: EdgeInsets.symmetric(
                        horizontal: inset - 8,
                        vertical: 4,
                      ),
                      child: Row(
                        children: [
                          IconButton(
                            tooltip: coastalLabel(context, 'Close composer'),
                            onPressed: () => backOr(
                              context,
                              repo.isSample ? '/community' : '/profile',
                            ),
                            icon: const Icon(Icons.close),
                          ),
                          Expanded(
                            child: Semantics(
                              header: true,
                              child: CoastalText(
                                heading,
                                textAlign: TextAlign.center,
                                style: Theme.of(context).textTheme.titleLarge,
                              ),
                            ),
                          ),
                          const SizedBox(width: 44),
                        ],
                      ),
                    ),
                    const Divider(height: 1),
                    Expanded(
                      child: SingleChildScrollView(
                        key: const PageStorageKey('composer-edit'),
                        padding: EdgeInsets.fromLTRB(inset, 16, inset, 10),
                        child: Form(
                          key: form,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              byline(context, actor),
                              if (repo.isSample) ...[
                                const SizedBox(height: 8),
                                coastSelect(
                                  'Audience',
                                  audience,
                                  const {
                                    Audience.community: 'Demo community',
                                    Audience.onlyMe: 'Only me',
                                  },
                                  (value) => setState(() {
                                    audience = value;
                                    changed = true;
                                  }),
                                  localizeChoices: true,
                                  rowIcon: Icons.people_outline,
                                ),
                              ],
                              coastField(
                                'Title',
                                title,
                                validate: requiredText,
                                maxLength: 90,
                                flat: true,
                                onChanged: (_) => changed = true,
                              ),
                              coastField(
                                'Caption',
                                caption,
                                validate: requiredText,
                                lines: 3,
                                maxLength: 650,
                                flat: true,
                                onChanged: (_) => changed = true,
                              ),
                              if (active == null)
                                CoastalState(
                                  Icons.add_photo_alternate_outlined,
                                  repo.isSample
                                      ? 'Start with a photo'
                                      : 'Add an illustration',
                                  message: 'Choose up to five photos from the Wikimedia Commons catalog.',
                                  flat: true,
                                )
                              else ...[
                                AnimatedSwitcher(
                                  duration: durationOf(
                                    context,
                                    CoastalMotion.media,
                                  ),
                                  transitionBuilder: _photoFade,
                                  switchInCurve: CoastalMotion.curve,
                                  layoutBuilder: _motionLayers,
                                  child: CoastPhoto(
                                    active,
                                    key: ValueKey(active),
                                    height: compact ? 190 : 250,
                                    label:
                                        '${coastalLabel(context, active == photos.first ? 'Post cover preview' : 'Photo preview')} · '
                                        '${coastalLabel(context, _storyPhotoNames[active] ?? active)}',
                                  ),
                                ),
                                const SizedBox(height: 12),
                                Wrap(
                                  spacing: 10,
                                  runSpacing: 10,
                                  children: [
                                    for (final (index, photo) in photos.indexed)
                                      _photoTile(context, index, photo, active),
                                    SizedBox(
                                      width: 74,
                                      height: 74,
                                      child: IconButton.filledTonal(
                                        tooltip: coastalLabel(
                                          context,
                                          'Select photos',
                                        ),
                                        onPressed: pick,
                                        style: IconButton.styleFrom(
                                          shape: RoundedRectangleBorder(
                                            borderRadius: BorderRadius.circular(
                                              12,
                                            ),
                                          ),
                                        ),
                                        icon: const Icon(
                                          Icons.add_photo_alternate_outlined,
                                          size: 22,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                              const SizedBox(height: 14),
                              const Divider(height: 1),
                              coastSelect(
                                'Tag a place',
                                place,
                                {
                                  '': coastalLabel(context, 'No location'),
                                  for (final value in repo.places)
                                    value.id: value.title,
                                },
                                (value) => setState(() {
                                  place = value;
                                  changed = true;
                                }),
                                rowIcon: Icons.place_outlined,
                              ),
                              const Divider(height: 1),
                              coastSelect(
                                'Attach itinerary',
                                trip,
                                {
                                  '': coastalLabel(context, 'No itinerary'),
                                  for (final value in repo.ownTrips)
                                    value.id: value.name,
                                },
                                (value) => setState(() {
                                  trip = value;
                                  sharedActivityIds = null;
                                  error = null;
                                  changed = true;
                                }),
                                rowIcon: Icons.calendar_today_outlined,
                              ),
                              if (trip.isNotEmpty)
                                CoastalText(
                                  audience == Audience.community
                                      ? 'Travelers see catalog place names grouped by day.'
                                      : 'Your private entry includes your scheduled activity titles.',
                                ),
                              if (shareable.isNotEmpty)
                                TextButton.icon(
                                  onPressed: () => pickSharedStops(shareable),
                                  icon: const Icon(
                                    Icons.checklist_outlined,
                                    size: 19,
                                  ),
                                  label: const CoastalText(
                                    'Choose shared stops',
                                  ),
                                ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    const Divider(height: 1),
                    Padding(
                      padding: EdgeInsets.symmetric(
                        horizontal: inset,
                        vertical: 9,
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          if (error != null)
                            Padding(
                              padding: const EdgeInsets.only(bottom: 6),
                              child: CoastalText(
                                error!,
                                style: TextStyle(color: scheme(context).error),
                              ),
                            ),
                          Row(
                            children: [
                              if (photos.isEmpty)
                                IconButton(
                                  tooltip: coastalLabel(
                                    context,
                                    'Select photos',
                                  ),
                                  onPressed: pick,
                                  icon: const Icon(
                                    Icons.add_photo_alternate_outlined,
                                  ),
                                ),
                              Expanded(
                                child: Wrap(
                                  alignment: WrapAlignment.end,
                                  spacing: 8,
                                  runSpacing: 4,
                                  children: [
                                    OutlinedButton(
                                      onPressed: () {
                                        repo.saveStoryDraft(draft);
                                        changed = false;
                                        notice(context, 'Draft saved');
                                      },
                                      child: const CoastalText('Save draft'),
                                    ),
                                    primary(
                                      repo.isSample
                                          ? 'Preview post'
                                          : 'Preview entry',
                                      () {
                                        if (!form.currentState!.validate()) {
                                          return;
                                        }
                                        if (repo.isSample && photos.isEmpty) {
                                          setState(
                                            () => error =
                                                'Choose at least one photo.',
                                          );
                                          return;
                                        }
                                        final next = repo.previewStory(draft);
                                        setState(() {
                                          review = next;
                                          error = next == null
                                              ? 'Choose an itinerary with catalog places or remove the attachment.'
                                              : null;
                                        });
                                      },
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}

class RecognitionPage extends StatefulWidget {
  const RecognitionPage(this.id, {required this.photoIndex, super.key});
  final String id;
  final int photoIndex;
  @override
  State<RecognitionPage> createState() => _RecognitionPageState();
}

enum _RecognitionStage { loading, review, rejected, confirmed }

class _RecognitionPageState extends State<RecognitionPage> {
  Timer? task;
  var stage = _RecognitionStage.loading;
  Place? selected;
  bool fromCatalog = false;

  @override
  void initState() {
    super.initState();
    startReview();
  }

  @override
  void didUpdateWidget(covariant RecognitionPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.id != widget.id ||
        oldWidget.photoIndex != widget.photoIndex) {
      startReview();
    }
  }

  void startReview() {
    task?.cancel();
    stage = _RecognitionStage.loading;
    selected = null;
    fromCatalog = false;
    task = Timer(
      const Duration(milliseconds: 720),
      () => setState(() => stage = _RecognitionStage.review),
    );
  }

  @override
  void dispose() {
    task?.cancel();
    super.dispose();
  }

  Future<void> searchManually() async {
    final storyId = widget.id;
    final sourceIndex = widget.photoIndex;
    final match = await showDialog<Place>(
      context: context,
      animationStyle: CoastalMotion.dialogStyle(context),
      builder: (_) => const _RecognitionPlacePicker(),
    );
    if (!mounted ||
        match == null ||
        widget.id != storyId ||
        widget.photoIndex != sourceIndex) {
      return;
    }
    setState(() {
      selected = match;
      stage = _RecognitionStage.review;
      fromCatalog = true;
    });
  }

  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    final story = repo.story(widget.id);
    if (story == null || story.photos.isEmpty || !repo.isSample) {
      return unavailable(context, '/community');
    }
    final photo =
        story.photos[widget.photoIndex.clamp(0, story.photos.length - 1)];
    final candidates = repo.demoLandmarkCandidates(photo);
    final match = selected ?? candidates.firstOrNull;
    final comparison = match == null
        ? null
        : [
            match.photo,
            ...match.gallery,
          ].where((item) => item != photo).firstOrNull;
    final confirmed = stage == _RecognitionStage.confirmed;
    final media = MediaQuery.sizeOf(context);
    final heading = Theme.of(context).textTheme.titleLarge;

    final Widget review;
    if (stage == _RecognitionStage.loading) {
      review = const Column(
        key: ValueKey('loading'),
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CoastalText('Checking the demo photo catalog…'),
          SizedBox(height: 13),
          Skeleton(rows: 2),
        ],
      );
    } else if (stage == _RecognitionStage.rejected || match == null) {
      review = CoastalState(
        Icons.search_off,
        'No confident match',
        key: const ValueKey('no-match'),
        message: 'Search the catalog by name or neighborhood.',
        action: FilledButton(
          autofocus: stage == _RecognitionStage.rejected,
          onPressed: searchManually,
          child: const CoastalText('Search manually'),
        ),
      );
    } else {
      review = Column(
        key: ValueKey((stage, fromCatalog)),
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Semantics(
            liveRegion: true,
            child: CoastalText(
              confirmed
                  ? 'Location confirmed in this demo'
                  : fromCatalog
                  ? 'Selected from the catalog'
                  : 'Possible match',
              style: heading,
            ),
          ),
          if (!confirmed && !fromCatalog && candidates.length > 1) ...[
            const SizedBox(height: 10),
            CoastalText(
              'Suggested landmarks',
              style: Theme.of(context).textTheme.bodySmall,
            ),
            const SizedBox(height: 4),
            Wrap(
              spacing: 8,
              runSpacing: 4,
              children: [
                for (final candidate in candidates)
                  ChoiceChip(
                    label: Text(candidate.title),
                    selected: candidate == match,
                    chipAnimationStyle: CoastalMotion.chipStyle(context),
                    onSelected: (_) => setState(() => selected = candidate),
                  ),
              ],
            ),
          ],
          const SizedBox(height: 8),
          if (comparison != null)
            CoastPhoto(
              comparison,
              height: 154,
              label: coastalLabel(
                context,
                'Comparison photo for {place}',
              ).replaceFirst('{place}', match.title),
            )
          else
            CoastalText(
              'This preview has one photo of this place.',
              style: Theme.of(context).textTheme.bodySmall,
            ),
          const SizedBox(height: 10),
          Text(match.title, style: Theme.of(context).textTheme.titleMedium),
          Text('${match.area} · ${coastalLabel(context, match.category)}'),
          const SizedBox(height: 10),
          if (!confirmed)
            Wrap(
              spacing: 8,
              runSpacing: 7,
              children: [
                primary(
                  'Confirm location',
                  () => setState(() => stage = _RecognitionStage.confirmed),
                ),
                OutlinedButton(
                  onPressed: () =>
                      setState(() => stage = _RecognitionStage.rejected),
                  child: const CoastalText('Not this place'),
                ),
              ],
            )
          else
            Wrap(
              spacing: 7,
              runSpacing: 7,
              children: [
                FilledButton(
                  autofocus: true,
                  onPressed: () => openContent(context, match.key),
                  child: const CoastalText('Explore place'),
                ),
                Bookmark(match.key),
                actionLink(
                  'Add to trip',
                  () => chooseTrip(context, match),
                  icon: Icons.add,
                ),
              ],
            ),
          actionLink('Search manually', searchManually, icon: Icons.search),
        ],
      );
    }

    return Frame(
      'recognition',
      maxWidth: 1060,
      children: [
        PageHeading(
          coastalLabel(context, 'Find this place'),
          parent: 'Back to story',
          onBack: () => backOr(context, '/post/${story.id}'),
          subtitle: coastalLabel(
            context,
            'Compare the photo with suggested landmarks before confirming.',
          ),
        ),
        Split(
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              CoastalText('Photo to identify', style: heading),
              const SizedBox(height: 9),
              CoastPhoto(
                photo,
                height: media.width < 730 ? 225 : 375,
                label: coastalLabel(
                  context,
                  'Photo from {story}',
                ).replaceFirst('{story}', story.title),
              ),
            ],
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Eyebrow(
                coastalLabel(context, 'Simulated recognition · demo examples'),
              ),
              const SizedBox(height: 8),
              AnimatedSwitcher(
                duration: durationOf(context, CoastalMotion.media),
                switchInCurve: CoastalMotion.curve,
                switchOutCurve: CoastalMotion.curve.flipped,
                layoutBuilder: _motionLayers,
                child: review,
              ),
            ],
          ),
          leftFlex: 5,
          rightFlex: 4,
          gap: 28,
        ),
      ],
    );
  }
}

class _RecognitionPlacePicker extends StatefulWidget {
  const _RecognitionPlacePicker();

  @override
  State<_RecognitionPlacePicker> createState() =>
      _RecognitionPlacePickerState();
}

class _RecognitionPlacePickerState extends State<_RecognitionPlacePicker> {
  String query = '';

  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    final hits = repo.offline
        ? const <CoastalSearchHit>[]
        : repo.searchCatalog(query, 'Places', categoryLabels: const {});
    return Dialog(
      semanticsRole: SemanticsRole.none,
      backgroundColor: surface(context),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      insetPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
      child: Semantics(
        role: SemanticsRole.dialog,
        container: true,
        explicitChildNodes: true,
        namesRoute: true,
        label: coastalLabel(context, 'Search manually'),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 456),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Semantics(
                        header: true,
                        child: CoastalText(
                          'Search manually',
                          style: Theme.of(context).textTheme.titleLarge,
                        ),
                      ),
                    ),
                    IconButton(
                      tooltip: coastalLabel(context, 'Close'),
                      onPressed: () => Navigator.pop(context),
                      icon: const Icon(Icons.close),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                if (repo.offline)
                  Flexible(
                    child: SingleChildScrollView(
                      child: CoastalState(
                        Icons.cloud_off_outlined,
                        'Search is unavailable offline',
                        message: 'Reconnect in the offline simulation to search the demo catalog.',
                        action: primary(
                          'Reconnect and retry',
                          () => repo.setOffline(false),
                        ),
                      ),
                    ),
                  )
                else ...[
                  TextField(
                    autofocus: true,
                    textInputAction: TextInputAction.search,
                    decoration: InputDecoration(
                      labelText: coastalLabel(context, 'Find a place'),
                      prefixIcon: const Icon(Icons.search),
                    ),
                    onChanged: (value) => setState(() => query = value),
                    onSubmitted: (value) {
                      final matches = repo.searchCatalog(
                        value,
                        'Places',
                        categoryLabels: const {},
                      );
                      if (matches.length == 1) {
                        Navigator.pop(
                          context,
                          repo.place(matches.single.key.id),
                        );
                      }
                    },
                  ),
                  const SizedBox(height: 8),
                  Flexible(
                    child: ListView.builder(
                      padding: EdgeInsets.zero,
                      shrinkWrap: true,
                      itemCount: hits.isEmpty ? 1 : hits.length,
                      itemBuilder: (context, index) {
                        if (hits.isEmpty) {
                          return Padding(
                            padding: const EdgeInsets.symmetric(vertical: 12),
                            child: Semantics(
                              liveRegion: true,
                              child: const CoastalText('No matching places'),
                            ),
                          );
                        }
                        final hit = hits[index];
                        final place = repo.place(hit.key.id)!;
                        return ListTile(
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 5,
                          ),
                          leading: SizedBox(
                            width: 48,
                            child: CoastPhoto(
                              hit.photo,
                              height: 36,
                              small: true,
                            ),
                          ),
                          title: Text(hit.title),
                          subtitle: Text(place.area),
                          trailing: const Icon(Icons.chevron_right),
                          onTap: () => Navigator.pop(context, place),
                        );
                      },
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}
