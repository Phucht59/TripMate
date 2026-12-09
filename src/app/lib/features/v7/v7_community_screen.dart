import 'dart:async';
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../social/media_repository.dart' show MediaFailure;
import '../social/media_selection.dart';
import '../social/media_video.dart';
import 'v7_components.dart';
import 'v7_models.dart';
import 'v7_overlays.dart';
import 'v7_state.dart';
import 'v7_tokens.dart';

part 'v7_post_widgets.dart';
part 'v7_post_composer.dart';

/// Community Feed Screen:
/// - Story tray + feed tabs (Dành cho bạn / Đang theo dõi) + first post immediately visible
///   (per prompt D2: NO large hero covering first post; NO per-post Follow button by default).
/// - Multi-photo carousel with clickable per-photo Place tag -> Place Detail.
class V7CommunityScreen extends ConsumerStatefulWidget {
  const V7CommunityScreen({super.key});

  @override
  ConsumerState<V7CommunityScreen> createState() => _V7CommunityScreenState();
}

class _V7CommunityScreenState extends ConsumerState<V7CommunityScreen> {
  late V7ViewSession _session;
  late final ScrollController _feedScroll;

  @override
  void initState() {
    super.initState();
    _session = ref.read(v7ViewSessionProvider);
    _feedScroll = ScrollController(
      initialScrollOffset: _session.feedOffsets[_session.feedTab] ?? 0,
      keepScrollOffset: false,
    )..addListener(() {
      _session.feedOffsets[_session.feedTab] = _feedScroll.offset;
    });
  }

  @override
  void dispose() {
    _feedScroll.dispose();
    super.dispose();
  }

  void _selectFeed(int tab) {
    final offset = _session.feedOffsets[tab] ?? 0;
    setState(() => _session.feedTab = tab);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && _session.feedTab == tab && _feedScroll.hasClients) {
        _feedScroll.jumpTo(offset.clamp(0.0, _feedScroll.position.maxScrollExtent));
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    ref.listen(v7ViewSessionProvider, (_, next) {
      _session = next;
      _selectFeed(next.feedTab);
    });
    ref.watch(v7StateProvider.select((state) => (
      state.users, state.currentUserId, state.followingIds, state.requestedFollowIds,
      state.blockedUserIds, state.blockedByUserIds, state.stories,
    )));
    final state = ref.read(v7StateProvider);
    final c = context.v7;
    final width = MediaQuery.sizeOf(context).width;
    final isDesktop = !v7UsesPhoneLayout(width);

    final tab = _session.feedTab;
    final postKeys = ref.watch(v7StateProvider.select((state) => state.posts
        .where((post) => post.audience != V7Audience.linkOnly && state.canViewPost(post))
        .where((post) => tab == 0 || post.authorId == state.currentUserId ||
            state.followingIds.contains(post.authorId))
        .map((post) => post.id).join('\n')));
    final posts = postKeys.isEmpty ? const <String>[] : postKeys.split('\n');
    final feedHeader = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _buildStoryTray(context, state),
        const SizedBox(height: V7Space.md),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            ChoiceChip(
              label: const Text('Dành cho bạn'),
              selected: tab == 0,
              onSelected: (_) => _selectFeed(0),
            ),
            ChoiceChip(
              label: const Text('Đang theo dõi'),
              selected: tab == 1,
              onSelected: (_) => _selectFeed(1),
            ),
            FilledButton.icon(
              icon: const Icon(Icons.edit_outlined, size: 17),
              label: const Text('Đăng bài'),
              onPressed: () => context.go('/compose'),
            ),
          ],
        ),
        const SizedBox(height: V7Space.md),
        if (posts.isEmpty)
          V7EmptyStateCard(
            icon: Icons.people_outline_rounded,
            title: 'Chưa có bài viết trong mục Đang theo dõi',
            description:
                'Theo dõi thêm người dùng từ danh sách gợi ý để xem nhật ký và lịch trình mới nhất của họ.',
            actionLabel: 'Chuyển sang Dành cho bạn',
            onAction: () => _selectFeed(0),
          )
      ],
    );

    final rightRail = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        V7SurfaceCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Gợi ý kết nối',
                  style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 12),
              ...state.users
                  .where((u) =>
                      !u.isModerator &&
                      u.id != state.currentUserId &&
                      !state.hasBlockWith(u.id))
                  .take(4)
                  .map((u) {
                final following = state.followingIds.contains(u.id);
                final requested = state.requestedFollowIds.contains(u.id);
                return Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: V7AuthorRow(
                    user: u,
                    subtitle: u.isPrivate ? 'Tài khoản riêng tư' : u.location,
                    onTap: () => context.go('/profile/${u.handle}'),
                    trailing: FilledButton(
                      style: FilledButton.styleFrom(
                        backgroundColor: (following || requested)
                            ? c.surfaceSubtle
                            : c.accent,
                        foregroundColor: (following || requested)
                            ? c.inkPrimary
                            : Colors.white,
                        minimumSize: const Size(0, 32),
                        padding: const EdgeInsets.symmetric(horizontal: 12),
                      ),
                      onPressed: () async {
                        if (!await ensureV7SignedIn(context, ref,
                            actionLabel: 'theo dõi')) {
                          return;
                        }
                        ref.read(v7StateProvider.notifier).toggleFollow(u.id);
                      },
                      child: Text(
                        following
                            ? 'Đang theo dõi'
                            : (requested ? 'Đã yêu cầu' : 'Theo dõi'),
                        style: const TextStyle(fontSize: 12),
                      ),
                    ),
                  ),
                );
              }),
            ],
          ),
        ),
        const SizedBox(height: V7Space.md),
        V7SurfaceCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Chủ đề nổi bật',
                  style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 10),
              for (final tag in [
                ('#HoiAn', 'Phố cổ & Đèn lồng'),
                ('#DaLat', 'Săn mây & Cà phê'),
                ('#Singapore', 'City Trip tự túc'),
                ('#DaNang', 'Biển & Bán đảo Sơn Trà'),
              ])
                ListTile(
                  dense: true,
                  contentPadding: EdgeInsets.zero,
                  title: Text(tag.$1,
                      style: TextStyle(
                          fontWeight: FontWeight.w700, color: c.accentInk)),
                  subtitle: Text(tag.$2),
                  trailing: const Icon(Icons.chevron_right_rounded, size: 18),
                  onTap: () => context.go(
                      '/search?q=${Uri.encodeComponent(tag.$1.replaceFirst('#', ''))}'),
                ),
            ],
          ),
        ),
      ],
    );

    final feed = CustomScrollView(
      controller: _feedScroll,
      slivers: [
        SliverPadding(
          padding: EdgeInsets.fromLTRB(isDesktop ? 0 : 12, 18, isDesktop ? 0 : 12, 0),
          sliver: SliverMainAxisGroup(slivers: [
            SliverToBoxAdapter(child: feedHeader),
            SliverList.builder(
              itemCount: posts.length,
              findChildIndexCallback: (key) {
                final index = posts.indexOf((key as ValueKey<String>).value);
                return index < 0 ? null : index;
              },
              itemBuilder: (_, index) => Padding(
                key: ValueKey(posts[index]),
                padding: const EdgeInsets.only(bottom: V7Space.lg),
                child: _V7FeedPostCard(postId: posts[index]),
              ),
            ),
          ]),
        ),
      ],
    );

    return Padding(
      padding: EdgeInsets.symmetric(horizontal: isDesktop ? 24 : 0),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 1120),
          child: isDesktop
              ? Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(flex: 7, child: feed),
                    const SizedBox(width: 24),
                    SizedBox(width: 310, child: SingleChildScrollView(
                      padding: const EdgeInsets.symmetric(vertical: 18),
                      child: rightRail,
                    )),
                  ],
                )
              : feed,
        ),
      ),
    );
  }

  Widget _buildStoryTray(BuildContext context, V7AppState state) {
    final c = context.v7;
    final now = ref.watch(v7StoryClockProvider);
    return V7SurfaceCard(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      child: SizedBox(
        height: 92 + (MediaQuery.textScalerOf(context).scale(12) - 12).clamp(0, double.infinity),
        child: ListView(
          scrollDirection: Axis.horizontal,
          children: [
            // Create Story button
            Padding(
              padding: const EdgeInsets.only(right: 14),
              child: InkWell(
                onTap: () => showV7StoryComposerModal(context, ref),
                borderRadius: BorderRadius.circular(12),
                child: SizedBox(
                  width: 68,
                  child: Column(
                    children: [
                      Container(
                        width: 58,
                        height: 58,
                        decoration: BoxDecoration(
                          color: c.accentSoft,
                          shape: BoxShape.circle,
                          border: Border.all(color: c.accent, width: 1.5),
                        ),
                        child: Icon(Icons.add_rounded,
                            color: c.accentInk, size: 28),
                      ),
                      const SizedBox(height: 6),
                      const Text(
                        'Tạo Story',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                            fontSize: 12, fontWeight: FontWeight.w600),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            ...state.stories
                .where((story) => state.canViewStory(story, now: now))
                .map((story) {
              final author = state.userById(story.authorId);
              final viewed = state.currentUserId != null &&
                  story.viewedBy.contains(state.currentUserId);
              return Padding(
                padding: const EdgeInsets.only(right: 14),
                child: InkWell(
                  onTap: () => showV7StoryViewerModal(context, ref, story),
                  borderRadius: BorderRadius.circular(12),
                  child: Semantics(
                    label: 'Story @${author?.handle ?? ''}',
                    button: true,
                    excludeSemantics: true,
                    child: SizedBox(
                    width: 68,
                    child: Column(
                      children: [
                        V7Avatar.user(
                          author,
                          fallbackInitial: 'T',
                          size: 52,
                          hasStoryRing: true,
                          storyViewed: viewed,
                        ),
                        const SizedBox(height: 5),
                        Text(
                          '@${author?.handle ?? ''}',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                              fontSize: 11.5, fontWeight: FontWeight.w500),
                        ),
                      ],
                    ),
                  )),
                ),
              );
            }),
          ],
        ),
      ),
    );
  }
}

class _V7FeedPostCard extends ConsumerStatefulWidget {
  const _V7FeedPostCard({required this.postId});

  final String postId;

  @override
  ConsumerState<_V7FeedPostCard> createState() => _V7FeedPostCardState();
}

class _V7FeedPostCardState extends ConsumerState<_V7FeedPostCard> {
  int _mediaIndex = 0;

  void _openPost(int index) {
    if (ref.read(v7LiveProvider) != null) {
      context.go('/post/${widget.postId}');
    } else {
      context.go('/community/post/${widget.postId}?media=$index');
    }
  }

  @override
  Widget build(BuildContext context) {
    final (post, author, publication, canViewAttachment) = ref.watch(
      v7StateProvider.select((state) {
        final post = state.postById(widget.postId);
        final author = post == null ? null : state.userById(post.authorId);
        final attachmentId = post?.attachedPublicationId;
        final publication = attachmentId == null ? null : state.publicationById(attachmentId);
        return (post, author, publication, publication != null && state.canViewPublication(publication));
      }),
    );
    if (post == null || author == null) return const SizedBox.shrink();
    final comments = ref.watch(v7StateProvider.select(
      (state) => state.visibleCommentCount(post.id),
    ));
    return RepaintBoundary(
      child: V7SurfaceCard(
        padding: EdgeInsets.zero,
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 8, 10),
            child: V7AuthorRow(
              user: author,
              subtitle: '${post.primaryPlaceName ?? author.location} · ${post.createdAtLabel}',
              onTap: () => context.go('/profile/${author.handle}'),
              trailing: V7PostMenu(post: post, author: author),
            ),
          ),
          if (post.media.isNotEmpty)
            AspectRatio(
              aspectRatio: 16 / 10,
              child: _V7PostMedia(
                post: post, index: _mediaIndex, onOpen: _openPost,
                onChanged: (index) => setState(() => _mediaIndex = index),
              ),
            ),
          V7PostActions(post: post, author: author, onComments: () => _openPost(_mediaIndex)),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 14),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              _V7PostCaption(post: post, author: author),
              _V7PostSource(post: post),
              _V7PostGuide(post: post),
              _V7PostReview(post: post),
              if (publication != null)
                V7TripAttachmentCard(
                  title: publication.title,
                  subtitle: publication.durationLabel,
                  coverAsset: publication.coverAsset,
                  ctaLabel: 'Xem lịch trình',
                  isRevoked: !canViewAttachment,
                  onTap: () => context.go('/publication/${publication.id}'),
                ),
              if (comments > 0)
                TextButton(
                  onPressed: () => _openPost(_mediaIndex),
                  child: Text('Xem tất cả $comments bình luận'),
                ),
            ]),
          ),
        ]),
      ),
    );
  }
}

/// The same detail and interaction controls back feed modals and standalone permalinks.
class V7PostDetailScreen extends ConsumerStatefulWidget {
  const V7PostDetailScreen({
    super.key,
    required this.postId,
    this.inFeed = false,
    this.initialMediaIndex = 0,
    this.initialCommentId,
  });

  final String postId;
  final bool inFeed;
  final int initialMediaIndex;
  final String? initialCommentId;

  @override
  ConsumerState<V7PostDetailScreen> createState() => _V7PostDetailScreenState();
}

class _V7PostDetailScreenState extends ConsumerState<V7PostDetailScreen> {
  late int _mediaIndex = widget.initialMediaIndex;
  String? _openedCommentId;
  final _desktopComposerFocus = FocusNode();

  @override
  void dispose() {
    _desktopComposerFocus.dispose();
    super.dispose();
  }

  void _close() {
    if (widget.inFeed && context.canPop()) {
      context.pop();
    } else {
      context.go('/community');
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.v7;
    final desktop = !v7UsesPhoneLayout(MediaQuery.sizeOf(context).width);
    final prototype = ref.watch(v7LiveProvider) == null;
    final (:post, :author, :visible, :canAppeal, :pending, :publication, :canViewAttachment,
        :commentCount) = ref.watch(v7StateProvider.select((state) {
      final post = state.postById(widget.postId);
      final author = post == null ? null : state.userById(post.authorId);
      final visible = post != null && author != null && state.canViewPost(post);
      final canAppeal = post != null && post.isTakenDown &&
          post.authorId == state.currentUserId && prototype;
      final publicationId = visible ? post.attachedPublicationId : null;
      final publication = publicationId == null ? null : state.publicationById(publicationId);
      return (
        post: post,
        author: author,
        visible: visible,
        canAppeal: canAppeal,
        pending: canAppeal && state.moderationItems.any((item) =>
            item.kind == 'appeal' && item.targetId == post.id && item.isPending),
        publication: publication,
        canViewAttachment: publication != null && state.canViewPublication(publication),
        commentCount: visible && !desktop ? state.visibleCommentCount(post.id) : 0,
      );
    }));
    Widget body;
    if (post == null || author == null || !visible) {
      body = Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: V7EmptyStateCard(
            icon: Icons.article_outlined,
            title: 'Bài viết không còn khả dụng',
            description: pending ? 'Khiếu nại của bạn đang chờ xử lý.'
                : canAppeal ? 'Bài viết của bạn đã bị gỡ. Bạn có thể gửi khiếu nại.'
                : 'Bài viết đã bị xoá hoặc bạn không còn quyền xem.',
            actionLabel: canAppeal && !pending ? 'Gửi khiếu nại' : 'Quay lại Cộng đồng',
            onAction: post != null && canAppeal && !pending
                ? () => showV7PostAppealDialog(context, ref, post) : _close,
          ),
        ),
      );
    } else {
      final authorRow = V7AuthorRow(
        user: author,
        subtitle: '${post.primaryPlaceName ?? author.location} · ${post.createdAtLabel}',
        onTap: () => context.go('/profile/${author.handle}'),
        trailing: V7PostMenu(post: post, author: author),
      );
      final caption = Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        _V7PostCaption(post: post, author: author),
        _V7PostSource(post: post),
        _V7PostGuide(post: post),
        _V7PostReview(post: post),
      ]);
      final media = post.media.isEmpty ? null : _V7PostMedia(
        post: post,
        index: _mediaIndex,
        onChanged: (index) => setState(() => _mediaIndex = index),
        onOpen: (current) => _showV7MediaViewer(context, post, current),
        openLabel: 'Xem ảnh lớn',
        videoOpenLabel: 'Phát video',
      );
      final attachment = publication == null ? null : V7TripAttachmentCard(
        title: publication.title,
        subtitle: publication.durationLabel,
        coverAsset: publication.coverAsset,
        ctaLabel: 'Mở lịch trình',
        isRevoked: !canViewAttachment,
        onTap: () => context.go('/publication/${publication.id}'),
      );
      final actions = V7PostActions(
        post: post,
        author: author,
        onComments: desktop ? _desktopComposerFocus.requestFocus : () => _openComments(post),
      );
      if (desktop) {
        body = Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(
              flex: 6,
              child: ColoredBox(color: c.surfaceSubtle, child: LayoutBuilder(
                builder: (context, box) => ListView(
                  children: [
                    if (media != null)
                      SizedBox(
                        height: (box.maxHeight - (attachment == null ? 0 : 100))
                            .clamp(220.0, box.maxWidth * .95),
                        child: media,
                      ),
                    if (attachment != null)
                      Padding(padding: const EdgeInsets.all(12), child: attachment),
                  ],
                ),
              )),
            ),
            VerticalDivider(width: 1, color: c.border),
            Expanded(
              flex: 4,
              child: _V7CommentPane(
                post: post,
                header: Padding(
                  padding: const EdgeInsets.fromLTRB(16, 12, 10, 8),
                  child: authorRow,
                ),
                caption: caption,
                actions: actions,
                composerFocus: _desktopComposerFocus,
                initialCommentId: widget.initialCommentId,
              ),
            ),
          ],
        );
      } else {
        _revealLinkedComment(post);
        body = Column(
          children: [
            Expanded(child: ListView(
              children: [
                Padding(padding: const EdgeInsets.fromLTRB(16, 10, 8, 10), child: authorRow),
                if (media != null) AspectRatio(aspectRatio: 1.12, child: media),
                Padding(padding: const EdgeInsets.all(16), child: caption),
                if (attachment != null)
                  Padding(padding: const EdgeInsets.symmetric(horizontal: 16), child: attachment),
                if (commentCount > 0)
                  ListTile(
                    title: Text('Xem tất cả $commentCount bình luận'),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () => _openComments(post),
                  ),
              ],
            )),
            Divider(height: 1, color: c.border),
            actions,
          ],
        );
      }
    }

    final surface = Material(
      color: c.surface,
      child: SafeArea(
        child: Column(children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 10),
            child: Row(children: [
              IconButton(
                tooltip: widget.inFeed ? 'Đóng bài viết' : 'Quay lại Cộng đồng',
                onPressed: _close,
                icon: Icon(widget.inFeed ? Icons.close_rounded : Icons.arrow_back_rounded),
              ),
              Expanded(child: Text('Bài viết',
                  style: Theme.of(context).textTheme.titleMedium)),
            ]),
          ),
          Divider(height: 1, color: c.border),
          Expanded(child: body),
        ]),
      ),
    );
    if (!desktop) return surface;
    return Center(
      child: Padding(
        padding: EdgeInsets.all(widget.inFeed ? 32 : 20),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 1200, maxHeight: 900),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(V7Radius.lg),
            child: widget.inFeed
                ? V7ModalSemantics(title: 'Bài viết', child: surface)
                : surface,
          ),
        ),
      ),
    );
  }

  void _revealLinkedComment(V7Post post) {
    final id = widget.initialCommentId;
    if (id == null || id == _openedCommentId) return;
    _openedCommentId = id;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || widget.initialCommentId != id ||
          !v7UsesPhoneLayout(MediaQuery.sizeOf(context).width) ||
          ModalRoute.of(context)?.isCurrent != true) {
        return;
      }
      final state = ref.read(v7StateProvider);
      final current = state.postById(post.id);
      if (current != null && state.canViewPost(current) &&
          state.visibleComments(current.id).any((comment) => comment.id == id)) {
        _openComments(current);
      }
    });
  }

  void _openComments(V7Post post) {
    showModalBottomSheet<void>(
      context: context,
      useRootNavigator: true,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      builder: (sheetContext) => Padding(
        padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(sheetContext).bottom),
        child: SizedBox(
          height: MediaQuery.sizeOf(sheetContext).height *
              (MediaQuery.viewInsetsOf(sheetContext).bottom == 0 ? .78 : .55),
          child: V7ModalSemantics(
            title: 'Bình luận',
            dismissOnWebEscape: true,
            child: _V7CommentPane(post: post, initialCommentId: widget.initialCommentId),
          ),
        ),
      ),
    );
  }
}

class _V7CommentPane extends ConsumerStatefulWidget {
  const _V7CommentPane({
    required this.post,
    this.header,
    this.caption,
    this.actions,
    this.composerFocus,
    this.initialCommentId,
  });

  final V7Post post;
  final Widget? header;
  final Widget? caption;
  final Widget? actions;
  final FocusNode? composerFocus;
  final String? initialCommentId;

  @override
  ConsumerState<_V7CommentPane> createState() => _V7CommentPaneState();
}

class _V7CommentPaneState extends ConsumerState<_V7CommentPane> {
  final _controller = TextEditingController();
  final _localFocus = FocusNode();
  FocusNode get _focus => widget.composerFocus ?? _localFocus;
  final _scroll = ScrollController();
  final _expanded = <String>{};
  late V7ViewSession _session;
  V7Comment? _replyTarget;
  bool _sending = false;

  @override
  void initState() {
    super.initState();
    _session = ref.read(v7ViewSessionProvider);
    _controller.text = _session.postDrafts[widget.post.id] ?? '';
    _controller.addListener(_preserveDraft);
  }

  void _preserveDraft() {
    if (_controller.text.isEmpty) {
      _session.postDrafts.remove(widget.post.id);
    } else {
      _session.postDrafts[widget.post.id] = _controller.text;
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    _localFocus.dispose();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final text = _controller.text.trim();
    if (text.isEmpty || _sending) return;
    final actor = ref.read(v7StateProvider).currentUserId;
    _sending = true;
    try {
      final signedIn = await V7ModalSemantics.showNested(
        context,
        () => ensureV7SignedIn(context, ref, actionLabel: 'bình luận'),
      );
      if (!signedIn || !mounted) return;
      final active = ref.read(v7StateProvider);
      if (actor != null && active.currentUserId != actor) return;
      final target = _replyTarget;
      final rootId = target?.parentCommentId ?? target?.id;
      final id = ref.read(v7StateProvider.notifier).addComment(
        postId: widget.post.id,
        body: text,
        parentCommentId: rootId,
        replyToCommentId: target?.id,
        showPending: true,
      );
      if (id == null) return;
      _controller.clear();
      setState(() {
        if (rootId != null) _expanded.add(rootId);
        _replyTarget = null;
      });
      if (rootId == null && _scroll.hasClients) _scroll.jumpTo(0);
    } finally {
      _sending = false;
    }
  }

  Future<void> _edit(V7Comment comment) async {
    final editor = TextEditingController(text: comment.body);
    final body = await V7ModalSemantics.showNested(
      context,
      () => showDialog<String>(
        context: context,
        builder: (dialogContext) => AlertDialog(
          title: const Text('Chỉnh sửa bình luận'),
          content: TextField(autofillHints: null, controller: editor, autofocus: true, maxLines: 3),
          actions: [
            TextButton(onPressed: () => Navigator.pop(dialogContext), child: const Text('Huỷ')),
            FilledButton(
              onPressed: () => Navigator.pop(dialogContext, editor.text),
              child: const Text('Lưu thay đổi'),
            ),
          ],
        ),
      ),
    );
    WidgetsBinding.instance.addPostFrameCallback((_) => editor.dispose());
    if (mounted && body != null) {
      ref.read(v7StateProvider.notifier).editComment(comment.id, body);
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(v7StateProvider);
    ref.listen(v7ViewSessionProvider, (_, next) {
      setState(() {
        _session = next;
        _controller.text = next.postDrafts[widget.post.id] ?? '';
        _replyTarget = null;
      });
    });
    final c = context.v7;
    final comments = state.visibleComments(widget.post.id);
    final roots = <V7Comment>[];
    final replies = <String, List<V7Comment>>{};
    for (final comment in comments) {
      final parent = comment.parentCommentId;
      if (parent == null) {
        roots.add(comment);
      } else {
        (replies[parent] ??= []).add(comment);
      }
    }
    final focusId = widget.initialCommentId;
    final focus = focusId == null ? null : comments.where((row) => row.id == focusId).firstOrNull;
    if (focus != null) {
      final rootId = focus.parentCommentId ?? focus.id;
      final position = roots.indexWhere((row) => row.id == rootId);
      if (position > 0) roots.insert(0, roots.removeAt(position));
    }
    final rows = <({V7Comment comment, bool isReply, int? toggleCount})>[];
    for (final root in roots) {
      rows.add((comment: root, isReply: false, toggleCount: null));
      final children = replies[root.id] ?? const <V7Comment>[];
      final linkedReply = focus?.parentCommentId == root.id ? focus : null;
      final showReplies = _expanded.contains(root.id) || linkedReply != null;
      if (showReplies) {
        if (linkedReply != null) {
          rows.add((comment: linkedReply, isReply: true, toggleCount: null));
        }
        for (final child in children) {
          if (child.id != linkedReply?.id) {
            rows.add((comment: child, isReply: true, toggleCount: null));
          }
        }
      }
      if (children.isNotEmpty && linkedReply == null) {
        rows.add((comment: root, isReply: false, toggleCount: children.length));
      }
    }
    final indexes = {
      for (final (index, row) in rows.indexed)
        (row.comment.id, row.toggleCount != null): index,
    };
    final replyName = _replyTarget == null ? null : state.userById(_replyTarget!.authorId)?.handle;
    return Column(
      children: [
        if (widget.header != null) widget.header!,
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 8, 8),
          child: Row(children: [
            Expanded(child: Text('Bình luận (${comments.length})',
                style: Theme.of(context).textTheme.titleMedium)),
            if (widget.header == null)
              IconButton(
                autofocus: true,
                tooltip: 'Đóng bình luận',
                onPressed: () => Navigator.of(context).pop(),
                icon: const Icon(Icons.close_rounded),
              ),
          ]),
        ),
        Divider(height: 1, color: c.border),
        Expanded(
          child: CustomScrollView(
            controller: _scroll,
            slivers: [
              if (widget.caption != null)
                SliverToBoxAdapter(child: Padding(
                  padding: const EdgeInsets.all(16), child: widget.caption!,
                )),
              if (roots.isEmpty)
                const SliverToBoxAdapter(child: Padding(
                  padding: EdgeInsets.all(16), child: Text('Hãy bắt đầu cuộc trò chuyện.'),
                )),
              SliverPadding(
                padding: const EdgeInsets.fromLTRB(14, 8, 10, 12),
                sliver: SliverList.builder(
                  itemCount: rows.length,
                  findChildIndexCallback: (key) => indexes[(key as ValueKey<(String, bool)>).value],
                  itemBuilder: (context, index) {
                    final (:comment, :isReply, :toggleCount) = rows[index];
                    if (toggleCount == null) {
                      return Padding(
                        key: ValueKey((comment.id, false)),
                        padding: EdgeInsets.only(left: isReply ? 26 : 0),
                        child: _commentRow(state, comment, focused: comment.id == focusId),
                      );
                    }
                    final open = _expanded.contains(comment.id);
                    final label = open ? 'Ẩn phản hồi' : 'Xem $toggleCount phản hồi';
                    final author = state.userById(comment.authorId)?.displayName;
                    return Padding(
                      key: ValueKey((comment.id, true)),
                      padding: const EdgeInsets.only(left: 32),
                      child: Align(
                        alignment: Alignment.centerLeft,
                        child: TextButton(
                          onPressed: () => setState(() {
                            if (open) {
                              _expanded.remove(comment.id);
                            } else {
                              _expanded.add(comment.id);
                            }
                          }),
                          child: Semantics(
                            label: author == null ? label : '$label của $author',
                            excludeSemantics: true,
                            child: Text(label),
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
            ],
          ),
        ),
        Divider(height: 1, color: c.border),
        if (widget.actions != null) widget.actions!,
        if (replyName != null)
          ListTile(
            dense: true,
            title: Text('Đang trả lời @$replyName'),
            trailing: IconButton(
              tooltip: 'Huỷ trả lời',
              onPressed: () => setState(() => _replyTarget = null),
              icon: const Icon(Icons.close_rounded),
            ),
          ),
        SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(12, 6, 12, 10),
            child: Row(children: [
              Expanded(child: TextField(
                autofillHints: null,
                controller: _controller,
                focusNode: _focus,
                maxLength: 2200,
                minLines: 1,
                maxLines: 3,
                textInputAction: TextInputAction.send,
                onSubmitted: (_) => _submit(),
                decoration: InputDecoration(
                  labelText: 'Viết bình luận',
                  counterText: '',
                  floatingLabelBehavior: MediaQuery.textScalerOf(context).scale(16) > 24
                      ? FloatingLabelBehavior.never
                      : FloatingLabelBehavior.auto,
                ),
              )),
              const SizedBox(width: 8),
              IconButton.filled(
                tooltip: 'Gửi bình luận',
                onPressed: _submit,
                icon: const Icon(Icons.send_rounded),
              ),
            ]),
          ),
        ),
      ],
    );
  }

  Widget _commentRow(V7AppState state, V7Comment comment, {required bool focused}) {
    final author = state.userById(comment.authorId);
    final actor = state.currentUserId;
    final c = context.v7;
    final own = actor == comment.authorId;
    final liked = comment.likedBy.contains(actor);
    final failed = comment.isFailed || comment.isPending;
    return ColoredBox(
      color: focused ? c.accentSoft : Colors.transparent,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 7),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          V7Avatar.user(author, size: 30),
          const SizedBox(width: 9),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Wrap(spacing: 7, crossAxisAlignment: WrapCrossAlignment.center, children: [
              InkWell(
                onTap: author == null ? null : () => context.go('/profile/${author.handle}'),
                child: Text(author?.displayName ?? 'Người dùng',
                    style: const TextStyle(fontWeight: FontWeight.w700)),
              ),
              if (comment.authorId == widget.post.authorId)
                Text('Tác giả', style: TextStyle(color: c.accentInk)),
              Text(comment.createdAtLabel, style: TextStyle(color: c.inkMuted, fontSize: 12)),
            ]),
            Text(comment.body),
            Wrap(spacing: 8, children: [
              if (!failed)
                TextButton(
                  onPressed: () {
                    setState(() => _replyTarget = comment);
                    _focus.requestFocus();
                  },
                  child: const Text('Trả lời'),
                ),
              if (own && comment.isFailed)
                TextButton(
                  onPressed: () => ref.read(v7StateProvider.notifier).retryComment(comment.id),
                  child: const Text('Gửi thất bại · Thử lại'),
                ),
            ]),
          ])),
          if (!failed)
            Column(children: [
              IconButton(
                tooltip: liked ? 'Bỏ thích bình luận' : 'Thích bình luận',
                icon: Icon(liked ? Icons.favorite_rounded : Icons.favorite_border_rounded,
                  size: 18, color: liked ? c.accentInk : c.inkSecondary),
                onPressed: () async {
                  if (await ensureV7SignedIn(context, ref, actionLabel: 'thích bình luận') && mounted) {
                    ref.read(v7StateProvider.notifier).toggleCommentLike(comment.id);
                  }
                },
              ),
              if (comment.likedBy.isNotEmpty) Text('${comment.likedBy.length}'),
            ]),
          if (actor != null)
            PopupMenuButton<String>(
              tooltip: 'Tuỳ chọn bình luận',
              onSelected: (value) async {
                if (value == 'edit') return _edit(comment);
                if (value == 'report') {
                  ref.read(v7StateProvider.notifier).reportComment(comment.id);
                  return;
                }
                final confirmed = await V7ModalSemantics.showNested(
                  context,
                  () => showV7ConfirmDialog(context,
                    title: 'Xoá bình luận?',
                    message: 'Bình luận và các phản hồi trong luồng sẽ bị xoá.',
                    confirmLabel: 'Xoá',
                  ),
                );
                if (confirmed && mounted) {
                  ref.read(v7StateProvider.notifier).deleteComment(comment.id);
                }
              },
              itemBuilder: (_) => own ? const [
                PopupMenuItem(value: 'edit', child: Text('Chỉnh sửa')),
                PopupMenuItem(value: 'delete', child: Text('Xoá')),
              ] : const [PopupMenuItem(value: 'report', child: Text('Báo cáo'))],
            ),
        ]),
      ),
    );
  }
}
