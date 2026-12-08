import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'v7_components.dart';
import 'v7_fixtures.dart';
import 'v7_models.dart';
import 'v7_overlays.dart';
import 'v7_state.dart';
import 'v7_tokens.dart';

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
  int _feedTab = 0; // 0: For You, 1: Following

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(v7StateProvider);
    final c = context.v7;
    final width = MediaQuery.sizeOf(context).width;
    final isDesktop = width >= 1024;

    final allVisiblePosts = state.posts
        .where((p) =>
            !p.isTakenDown && !state.blockedUserIds.contains(p.authorId))
        .toList();

    final posts = _feedTab == 0
        ? allVisiblePosts
        : allVisiblePosts
            .where((p) =>
                p.authorId == state.currentUserId ||
                state.followingIds.contains(p.authorId))
            .toList();

    final feedColumn = Column(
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
              selected: _feedTab == 0,
              onSelected: (_) => setState(() => _feedTab = 0),
            ),
            ChoiceChip(
              label: const Text('Đang theo dõi'),
              selected: _feedTab == 1,
              onSelected: (_) => setState(() => _feedTab = 1),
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
            onAction: () => setState(() => _feedTab = 0),
          )
        else
          ...posts.map(
            (post) => Padding(
              padding: const EdgeInsets.only(bottom: V7Space.lg),
              child: _V7FeedPostCard(post: post),
            ),
          ),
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
                      !state.blockedUserIds.contains(u.id))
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

    return SingleChildScrollView(
      padding: EdgeInsets.symmetric(
        horizontal: isDesktop ? 24 : 16,
        vertical: 18,
      ),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 1120),
          child: isDesktop
              ? Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(flex: 7, child: feedColumn),
                    const SizedBox(width: 24),
                    SizedBox(width: 330, child: rightRail),
                  ],
                )
              : feedColumn,
        ),
      ),
    );
  }

  Widget _buildStoryTray(BuildContext context, V7AppState state) {
    final c = context.v7;
    return V7SurfaceCard(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      child: SizedBox(
        height: 92,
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
                .where((s) => !state.blockedUserIds.contains(s.authorId))
                .map((story) {
              final author = state.userById(story.authorId);
              final viewed = state.currentUserId != null &&
                  story.viewedBy.contains(state.currentUserId);
              return Padding(
                padding: const EdgeInsets.only(right: 14),
                child: InkWell(
                  onTap: () => showV7StoryViewerModal(context, ref, story),
                  borderRadius: BorderRadius.circular(12),
                  child: SizedBox(
                    width: 68,
                    child: Column(
                      children: [
                        V7Avatar(
                          assetPath: author?.avatarAsset ?? story.mediaAsset,
                          fallbackInitial: author?.displayName ?? 'T',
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
                  ),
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
  const _V7FeedPostCard({required this.post});

  final V7Post post;

  @override
  ConsumerState<_V7FeedPostCard> createState() => _V7FeedPostCardState();
}

class _V7FeedPostCardState extends ConsumerState<_V7FeedPostCard> {
  int _mediaIndex = 0;

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(v7StateProvider);
    final c = context.v7;
    final post = widget.post;
    final author = state.userById(post.authorId);
    if (author == null) return const SizedBox.shrink();

    final isOwn = state.currentUserId == post.authorId;
    final isLiked = state.currentUserId != null &&
        post.likedBy.contains(state.currentUserId);
    final isSaved = state.isSaved(V7SavedKind.post, post.id);
    final commentCount =
        state.comments.where((cm) => cm.postId == post.id).length;
    final currentMedia =
        post.media.isNotEmpty ? post.media[_mediaIndex.clamp(0, post.media.length - 1)] : null;
    final attachedPub = post.attachedPublicationId != null
        ? state.publicationById(post.attachedPublicationId!)
        : null;

    return V7SurfaceCard(
      padding: EdgeInsets.zero,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header (NO Follow button by default in feed per D2)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 8, 10),
            child: V7AuthorRow(
              user: author,
              subtitle:
                  '${post.primaryPlaceName ?? author.location} · ${post.createdAtLabel}',
              onTap: () => context.go('/profile/${author.handle}'),
              trailing: PopupMenuButton<String>(
                tooltip: 'Tuỳ chọn bài viết',
                onSelected: (val) async {
                  if (val == 'pin') {
                    ref.read(v7StateProvider.notifier).togglePinPost(post.id);
                  } else if (val == 'save') {
                    showV7SaveToCollectionModal(
                      context,
                      ref,
                      kind: V7SavedKind.post,
                      targetId: post.id,
                      title: post.caption,
                      subtitle: 'Bài viết bởi @${author.handle}',
                      thumbnailAsset: currentMedia?.assetPath ?? '',
                    );
                  } else if (val == 'delete') {
                    final ok = await showV7ConfirmDialog(
                      context,
                      title: 'Xoá bài viết?',
                      message:
                          'Bài viết sẽ bị xoá khỏi bảng tin và không thể khôi phục.',
                      confirmLabel: 'Xoá bài viết',
                    );
                    if (ok) {
                      ref.read(v7StateProvider.notifier).deletePost(post.id);
                    }
                  } else if (val == 'block') {
                    ref.read(v7StateProvider.notifier).toggleBlockUser(author.id);
                  }
                },
                itemBuilder: (ctx) => [
                  if (isOwn)
                    PopupMenuItem(
                      value: 'pin',
                      child: Text(post.isPinned ? 'Bỏ ghim' : 'Ghim bài viết'),
                    ),
                  const PopupMenuItem(
                    value: 'save',
                    child: Text('Lưu vào bộ sưu tập'),
                  ),
                  if (isOwn)
                    const PopupMenuItem(
                      value: 'delete',
                      child: Text('Xoá bài viết'),
                    )
                  else
                    const PopupMenuItem(
                      value: 'block',
                      child: Text('Chặn tài khoản này'),
                    ),
                ],
              ),
            ),
          ),

          // Media Carousel with clickable per-photo Place tag
          if (currentMedia != null)
            AspectRatio(
              aspectRatio: 16 / 10,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  GestureDetector(
                    onTap: () => context.go('/post/${post.id}'),
                    child: V7MediaImage(
                      assetPath: currentMedia.assetPath,
                      isMissing: currentMedia.isMissing,
                    ),
                  ),
                  if (post.media.length > 1)
                    Positioned(
                      top: 12,
                      right: 12,
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: Colors.black54,
                          borderRadius: BorderRadius.circular(99),
                        ),
                        child: Text(
                          '${_mediaIndex + 1}/${post.media.length}',
                          style: const TextStyle(
                              color: Colors.white,
                              fontSize: 12,
                              fontWeight: FontWeight.w600),
                        ),
                      ),
                    ),
                  if (currentMedia.placeId != null &&
                      currentMedia.placeName != null)
                    Positioned(
                      left: 12,
                      bottom: 12,
                      child: V7LocationTagChip(
                        label: currentMedia.placeName!,
                        darkOverlay: true,
                        onTap: () => context.go('/place/${currentMedia.placeId}'),
                      ),
                    ),
                  if (post.media.length > 1 && _mediaIndex > 0)
                    Positioned(
                      left: 8,
                      top: 0,
                      bottom: 0,
                      child: Center(
                        child: IconButton.filled(
                          style: IconButton.styleFrom(
                              backgroundColor: Colors.black45),
                          icon: const Icon(Icons.chevron_left_rounded,
                              color: Colors.white),
                          onPressed: () => setState(() => _mediaIndex--),
                        ),
                      ),
                    ),
                  if (post.media.length > 1 &&
                      _mediaIndex < post.media.length - 1)
                    Positioned(
                      right: 8,
                      top: 0,
                      bottom: 0,
                      child: Center(
                        child: IconButton.filled(
                          style: IconButton.styleFrom(
                              backgroundColor: Colors.black45),
                          icon: const Icon(Icons.chevron_right_rounded,
                              color: Colors.white),
                          onPressed: () => setState(() => _mediaIndex++),
                        ),
                      ),
                    ),
                ],
              ),
            ),

          // Instagram-ergonomic Action Bar
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 8, 12, 4),
            child: Row(
              children: [
                IconButton(
                  tooltip: 'Thích',
                  onPressed: () async {
                    if (!await ensureV7SignedIn(context, ref,
                        actionLabel: 'thích bài viết')) {
                      return;
                    }
                    ref.read(v7StateProvider.notifier).toggleLikePost(post.id);
                  },
                  icon: Icon(
                    isLiked
                        ? Icons.favorite_rounded
                        : Icons.favorite_border_rounded,
                    color: isLiked ? c.accent : c.inkPrimary,
                  ),
                ),
                Text('${post.likedBy.length}',
                    style: const TextStyle(fontWeight: FontWeight.w600)),
                const SizedBox(width: 10),
                IconButton(
                  tooltip: 'Bình luận',
                  onPressed: () => context.go('/post/${post.id}'),
                  icon: const Icon(Icons.mode_comment_outlined),
                ),
                Text('$commentCount',
                    style: const TextStyle(fontWeight: FontWeight.w600)),
                const SizedBox(width: 10),
                IconButton(
                  tooltip: 'Chia sẻ',
                  onPressed: () => showV7SharePostModal(context, ref, post),
                  icon: const Icon(Icons.send_outlined),
                ),
                Text('${post.sharesCount}',
                    style: const TextStyle(fontWeight: FontWeight.w600)),
                const Spacer(),
                IconButton(
                  tooltip: 'Lưu vào bộ sưu tập',
                  onPressed: () => showV7SaveToCollectionModal(
                    context,
                    ref,
                    kind: V7SavedKind.post,
                    targetId: post.id,
                    title: post.caption,
                    subtitle: 'Bài viết bởi @${author.handle}',
                    thumbnailAsset: currentMedia?.assetPath ?? '',
                  ),
                  icon: Icon(
                    isSaved
                        ? Icons.bookmark_rounded
                        : Icons.bookmark_border_rounded,
                    color: isSaved ? c.accent : c.inkPrimary,
                  ),
                ),
              ],
            ),
          ),

          // Caption + Hashtags + Attached Trip Snapshot
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text.rich(
                  TextSpan(
                    children: [
                      TextSpan(
                        text: '${author.displayName} ',
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                      TextSpan(text: post.caption),
                    ],
                  ),
                  style: Theme.of(context).textTheme.bodyLarge,
                ),
                if (post.hashtags.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: post.hashtags
                        .map((h) => V7PillBadge(
                              label: h,
                              backgroundColor: c.accentSoft,
                              textColor: c.accentInk,
                            ))
                        .toList(),
                  ),
                ],
                if (attachedPub != null) ...[
                  const SizedBox(height: 12),
                  V7TripAttachmentCard(
                    title: attachedPub.title,
                    subtitle: attachedPub.durationLabel,
                    coverAsset: attachedPub.coverAsset,
                    ctaLabel: 'Xem lịch trình',
                    isRevoked: attachedPub.isRevoked,
                    onTap: () => context.go('/publication/${attachedPub.id}'),
                  ),
                ],
                if (commentCount > 0) ...[
                  const SizedBox(height: 8),
                  InkWell(
                    onTap: () => context.go('/post/${post.id}'),
                    child: Text(
                      'Xem tất cả $commentCount bình luận',
                      style: TextStyle(
                        fontSize: 13.5,
                        fontWeight: FontWeight.w600,
                        color: c.inkSecondary,
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Post Detail Split View (/post/:postId):
/// Left: Large carousel with clickable per-photo Place Tag + Trip attachment.
/// Right: Threaded Comments (handles 100+ comments cleanly) + Reply + Retry failed comment.
class V7PostDetailScreen extends ConsumerStatefulWidget {
  const V7PostDetailScreen({super.key, required this.postId});

  final String postId;

  @override
  ConsumerState<V7PostDetailScreen> createState() => _V7PostDetailScreenState();
}

class _V7PostDetailScreenState extends ConsumerState<V7PostDetailScreen> {
  int _mediaIdx = 0;
  int _visibleComments = 20;
  String? _replyToCommentId;
  String? _replyToName;
  final TextEditingController _commentCtrl = TextEditingController();

  @override
  void dispose() {
    _commentCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(v7StateProvider);
    final c = context.v7;
    final post = state.postById(widget.postId);

    if (post == null || post.isTakenDown) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: V7EmptyStateCard(
            icon: Icons.article_outlined,
            title: 'Bài viết không còn khả dụng',
            description:
                'Bài viết này đã bị xoá, thu hồi quyền xem hoặc tạm ẩn bởi kiểm duyệt.',
            actionLabel: 'Quay lại Cộng đồng',
            onAction: () => context.go('/community'),
          ),
        ),
      );
    }

    final author = state.userById(post.authorId)!;
    final allComments =
        state.comments.where((cm) => cm.postId == post.id).toList();
    final topLevel =
        allComments.where((cm) => cm.parentCommentId == null).toList();
    final width = MediaQuery.sizeOf(context).width;
    final isDesktop = width >= 1024;
    final currentMedia =
        post.media.isNotEmpty ? post.media[_mediaIdx.clamp(0, post.media.length - 1)] : null;
    final pub = post.attachedPublicationId != null
        ? state.publicationById(post.attachedPublicationId!)
        : null;

    final leftPane = V7SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          V7AuthorRow(
            user: author,
            subtitle:
                '${post.primaryPlaceName ?? author.location} · ${post.createdAtLabel}',
            onTap: () => context.go('/profile/${author.handle}'),
            trailing: state.currentUserId != author.id
                ? FilledButton.tonal(
                    onPressed: () async {
                      if (!await ensureV7SignedIn(context, ref,
                          actionLabel: 'theo dõi tác giả')) {
                        return;
                      }
                      ref.read(v7StateProvider.notifier).toggleFollow(author.id);
                    },
                    child: Text(
                      state.followingIds.contains(author.id)
                          ? 'Đang theo dõi'
                          : 'Theo dõi',
                    ),
                  )
                : null,
          ),
          const SizedBox(height: 12),
          Text(post.caption, style: Theme.of(context).textTheme.bodyLarge),
          const SizedBox(height: 12),
          if (currentMedia != null)
            AspectRatio(
              aspectRatio: 16 / 10,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  V7MediaImage(
                    assetPath: currentMedia.assetPath,
                    isMissing: currentMedia.isMissing,
                    borderRadius: BorderRadius.circular(V7Radius.md),
                  ),
                  if (currentMedia.placeId != null &&
                      currentMedia.placeName != null)
                    Positioned(
                      left: 12,
                      bottom: 12,
                      child: V7LocationTagChip(
                        label: '${currentMedia.placeName!} · Xem địa điểm',
                        darkOverlay: true,
                        onTap: () =>
                            context.go('/place/${currentMedia.placeId}'),
                      ),
                    ),
                ],
              ),
            ),
          if (post.media.length > 1) ...[
            const SizedBox(height: 10),
            SizedBox(
              height: 56,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: post.media.length,
                separatorBuilder: (_, _) => const SizedBox(width: 8),
                itemBuilder: (ctx, i) => InkWell(
                  onTap: () => setState(() => _mediaIdx = i),
                  child: Container(
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(
                        color: i == _mediaIdx ? c.accent : c.border,
                        width: 2,
                      ),
                    ),
                    child: V7MediaImage(
                      assetPath: post.media[i].assetPath,
                      width: 72,
                      height: 52,
                      borderRadius: BorderRadius.circular(6),
                    ),
                  ),
                ),
              ),
            ),
          ],
          if (pub != null) ...[
            const SizedBox(height: 14),
            V7TripAttachmentCard(
              title: pub.title,
              subtitle: pub.durationLabel,
              coverAsset: pub.coverAsset,
              ctaLabel: 'Mở lịch trình',
              isRevoked: pub.isRevoked,
              onTap: () => context.go('/publication/${pub.id}'),
            ),
          ],
        ],
      ),
    );

    final commentsPane = V7SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Text('Bình luận (${allComments.length})',
                  style: Theme.of(context).textTheme.titleMedium),
              const Spacer(),
              if (state.simulateMutationError)
                V7PillBadge(
                  label: 'Mô phỏng lỗi gửi',
                  backgroundColor: c.dangerSoft,
                  textColor: c.danger,
                ),
            ],
          ),
          const Divider(height: 20),
          ...topLevel.take(_visibleComments).map((cm) {
            final cmAuthor = state.userById(cm.authorId);
            final replies = allComments
                .where((r) => r.parentCommentId == cm.id)
                .toList();
            return Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _CommentRow(
                    comment: cm,
                    author: cmAuthor,
                    isPostAuthor: cm.authorId == post.authorId,
                    onReply: () => setState(() {
                      _replyToCommentId = cm.id;
                      _replyToName = cmAuthor?.displayName ?? '';
                    }),
                    onRetry: () => ref
                        .read(v7StateProvider.notifier)
                        .retryComment(cm.id),
                  ),
                  if (replies.isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(left: 36, top: 8),
                      child: Column(
                        children: replies
                            .map((r) => Padding(
                                  padding: const EdgeInsets.only(bottom: 8),
                                  child: _CommentRow(
                                    comment: r,
                                    author: state.userById(r.authorId),
                                    isPostAuthor: r.authorId == post.authorId,
                                    onReply: () => setState(() {
                                      _replyToCommentId = cm.id;
                                      _replyToName =
                                          state.userById(r.authorId)?.displayName;
                                    }),
                                    onRetry: () => ref
                                        .read(v7StateProvider.notifier)
                                        .retryComment(r.id),
                                  ),
                                ))
                            .toList(),
                      ),
                    ),
                ],
              ),
            );
          }),
          if (topLevel.length > _visibleComments)
            TextButton(
              onPressed: () => setState(() => _visibleComments += 30),
              child: Text(
                  'Xem thêm bình luận (${topLevel.length - _visibleComments} còn lại)'),
            ),
          const Divider(height: 18),
          if (_replyToCommentId != null)
            Padding(
              padding: const EdgeInsets.only(bottom: 6),
              child: Row(
                children: [
                  Text('Đang trả lời $_replyToName',
                      style: TextStyle(fontSize: 12, color: c.accentInk)),
                  const Spacer(),
                  InkWell(
                    onTap: () => setState(() {
                      _replyToCommentId = null;
                      _replyToName = null;
                    }),
                    child: const Icon(Icons.close_rounded, size: 16),
                  ),
                ],
              ),
            ),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _commentCtrl,
                  decoration: const InputDecoration(
                    hintText: 'Viết bình luận...',
                  ),
                ),
              ),
              const SizedBox(width: 8),
              IconButton.filled(
                tooltip: 'Gửi bình luận',
                onPressed: () async {
                  if (!await ensureV7SignedIn(context, ref,
                      actionLabel: 'bình luận')) {
                    return;
                  }
                  if (_commentCtrl.text.trim().isEmpty) return;
                  ref.read(v7StateProvider.notifier).addComment(
                        postId: post.id,
                        body: _commentCtrl.text,
                        parentCommentId: _replyToCommentId,
                      );
                  _commentCtrl.clear();
                  setState(() {
                    _replyToCommentId = null;
                    _replyToName = null;
                  });
                },
                icon: const Icon(Icons.send_rounded),
              ),
            ],
          ),
        ],
      ),
    );

    return SingleChildScrollView(
      padding: EdgeInsets.symmetric(
        horizontal: isDesktop ? 24 : 16,
        vertical: 18,
      ),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 1240),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              TextButton.icon(
                icon: const Icon(Icons.arrow_back_rounded),
                label: const Text('Quay lại Cộng đồng'),
                onPressed: () => context.go('/community'),
              ),
              const SizedBox(height: 8),
              isDesktop
                  ? Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(flex: 6, child: leftPane),
                        const SizedBox(width: 20),
                        Expanded(flex: 4, child: commentsPane),
                      ],
                    )
                  : Column(
                      children: [
                        leftPane,
                        const SizedBox(height: 16),
                        commentsPane,
                      ],
                    ),
            ],
          ),
        ),
      ),
    );
  }
}

class _CommentRow extends StatelessWidget {
  const _CommentRow({
    required this.comment,
    required this.author,
    required this.isPostAuthor,
    required this.onReply,
    required this.onRetry,
  });

  final V7Comment comment;
  final V7User? author;
  final bool isPostAuthor;
  final VoidCallback onReply;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final c = context.v7;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        V7Avatar(
          assetPath: author?.avatarAsset ?? '',
          fallbackInitial: author?.displayName ?? 'U',
          size: 30,
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Wrap(
                spacing: 6,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  Text(
                    author?.displayName ?? 'Người dùng',
                    style: const TextStyle(
                        fontWeight: FontWeight.w700, fontSize: 13.5),
                  ),
                  if (isPostAuthor)
                    V7PillBadge(
                      label: 'Tác giả',
                      backgroundColor: c.accentSoft,
                      textColor: c.accentInk,
                    ),
                  Text(comment.createdAtLabel,
                      style: TextStyle(fontSize: 11.5, color: c.inkMuted)),
                ],
              ),
              const SizedBox(height: 2),
              Text(comment.body, style: const TextStyle(fontSize: 13.5)),
              const SizedBox(height: 4),
              Row(
                children: [
                  InkWell(
                    onTap: onReply,
                    child: Text('Trả lời',
                        style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: c.inkSecondary)),
                  ),
                  if (comment.isFailed) ...[
                    const SizedBox(width: 12),
                    InkWell(
                      onTap: onRetry,
                      child: Text('Gửi thất bại · Thử lại',
                          style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: c.danger)),
                    ),
                  ],
                ],
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// Post Composer (/compose) with per-photo Place tag, optional Trip attachment,
/// multi-draft recovery, and Unsaved Changes guard (BR-12).
class V7ComposeScreen extends ConsumerStatefulWidget {
  const V7ComposeScreen({super.key});

  @override
  ConsumerState<V7ComposeScreen> createState() => _V7ComposeScreenState();
}

class _V7ComposeScreenState extends ConsumerState<V7ComposeScreen> {
  final TextEditingController _captionCtrl = TextEditingController();
  String _selectedAsset = V7Fixtures.imgChinatown;
  String? _selectedPlaceId = 'pl_hoian';
  String? _attachedPubId;
  V7Audience _audience = V7Audience.public;

  @override
  void dispose() {
    _captionCtrl.dispose();
    super.dispose();
  }

  Future<void> _handleBack() async {
    if (_captionCtrl.text.trim().isNotEmpty) {
      final discard = await showV7ConfirmDialog(
        context,
        title: 'Bạn có thay đổi chưa lưu',
        message:
            'Bản viết của bạn chưa được đăng. Bạn muốn huỷ bỏ hay ở lại lưu nháp?',
        confirmLabel: 'Rời đi & huỷ',
        cancelLabel: 'Ở lại',
      );
      if (!discard || !mounted) return;
    }
    context.go('/community');
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(v7StateProvider);
    final c = context.v7;
    final drafts = state.currentUserDrafts;

    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 760),
          child: V7SurfaceCard(
            padding: const EdgeInsets.all(V7Space.xl),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    IconButton(
                      onPressed: _handleBack,
                      icon: const Icon(Icons.arrow_back_rounded),
                    ),
                    Expanded(
                      child: Text('Đăng bài viết mới',
                          style: Theme.of(context).textTheme.titleLarge),
                    ),
                    OutlinedButton(
                      onPressed: () {
                        if (_captionCtrl.text.trim().isEmpty) return;
                        ref.read(v7StateProvider.notifier).saveDraft(
                              caption: _captionCtrl.text,
                              placeId: _selectedPlaceId,
                            );
                      },
                      child: const Text('Lưu nháp'),
                    ),
                    const SizedBox(width: 8),
                    FilledButton(
                      onPressed: () async {
                        if (!await ensureV7SignedIn(context, ref,
                            actionLabel: 'đăng bài viết')) {
                          return;
                        }
                        if (_captionCtrl.text.trim().isEmpty) {
                          if (!context.mounted) return;
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(
                                content: Text('Vui lòng nhập nội dung bài viết.')),
                          );
                          return;
                        }
                        final place = _selectedPlaceId != null
                            ? state.placeById(_selectedPlaceId!)
                            : null;
                        final postId =
                            ref.read(v7StateProvider.notifier).createPost(
                                  caption: _captionCtrl.text,
                                  primaryPlaceId: _selectedPlaceId,
                                  attachedPublicationId: _attachedPubId,
                                  audience: _audience,
                                  media: [
                                    V7PostMedia(
                                      assetPath: _selectedAsset,
                                      placeId: place?.id,
                                      placeName: place?.name,
                                    ),
                                  ],
                                );
                        if (postId != null && context.mounted) {
                          context.go('/post/$postId');
                        }
                      },
                      child: const Text('Đăng bài'),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                if (drafts.isNotEmpty) ...[
                  Text('Bản nháp của tài khoản hiện tại (${drafts.length})',
                      style: Theme.of(context).textTheme.labelLarge),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 8,
                    runSpacing: 6,
                    children: drafts
                        .map((d) => ActionChip(
                              avatar: const Icon(Icons.drafts_outlined, size: 16),
                              label: Text(
                                '${d.caption.substring(0, d.caption.length.clamp(0, 28))}... (${d.updatedAtLabel})',
                                style: const TextStyle(fontSize: 12),
                              ),
                              onPressed: () => setState(() {
                                _captionCtrl.text = d.caption;
                                _selectedPlaceId = d.placeId;
                              }),
                            ))
                        .toList(),
                  ),
                  const SizedBox(height: 16),
                ],
                TextField(
                  controller: _captionCtrl,
                  maxLines: 4,
                  decoration: const InputDecoration(
                    hintText:
                        'Chia sẻ trải nghiệm, góc chụp, thời điểm đẹp và mẹo hữu ích cho cộng đồng...',
                  ),
                ),
                const SizedBox(height: 16),
                Text('Chọn ảnh & gắn thẻ địa điểm trên ảnh',
                    style: Theme.of(context).textTheme.labelLarge),
                const SizedBox(height: 8),
                SizedBox(
                  height: 88,
                  child: ListView(
                    scrollDirection: Axis.horizontal,
                    children: [
                      V7Fixtures.imgChinatown,
                      V7Fixtures.imgTerrace,
                      V7Fixtures.imgHarbor,
                      V7Fixtures.imgSingapore,
                      V7Fixtures.imgBay,
                      V7Fixtures.imgEvening,
                    ].map((asset) {
                      final active = asset == _selectedAsset;
                      return Padding(
                        padding: const EdgeInsets.only(right: 10),
                        child: InkWell(
                          onTap: () => setState(() => _selectedAsset = asset),
                          child: Container(
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(10),
                              border: Border.all(
                                color: active ? c.accent : Colors.transparent,
                                width: 2.5,
                              ),
                            ),
                            child: V7MediaImage(
                              assetPath: asset,
                              width: 108,
                              height: 84,
                              borderRadius: BorderRadius.circular(8),
                            ),
                          ),
                        ),
                      );
                    }).toList(),
                  ),
                ),
                const SizedBox(height: 16),
                DropdownButtonFormField<String?>(
                  initialValue: _selectedPlaceId,
                  decoration: const InputDecoration(
                    labelText: 'Gắn thẻ địa điểm (hiển thị trên ảnh)',
                    prefixIcon: Icon(Icons.location_on_outlined),
                  ),
                  items: [
                    const DropdownMenuItem<String?>(
                      value: null,
                      child: Text('Không gắn địa điểm'),
                    ),
                    ...state.places.map((p) => DropdownMenuItem<String?>(
                          value: p.id,
                          child: Text('${p.name} (${p.region})'),
                        )),
                  ],
                  onChanged: (v) => setState(() => _selectedPlaceId = v),
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String?>(
                  initialValue: _attachedPubId,
                  decoration: const InputDecoration(
                    labelText: 'Đính kèm lịch trình công khai (tuỳ chọn)',
                    prefixIcon: Icon(Icons.luggage_outlined),
                  ),
                  items: [
                    const DropdownMenuItem<String?>(
                      value: null,
                      child: Text('Không đính kèm'),
                    ),
                    ...state.publications
                        .where((p) => !p.isRevoked)
                        .map((p) => DropdownMenuItem<String?>(
                              value: p.id,
                              child: Text('${p.title} (${p.durationLabel})'),
                            )),
                  ],
                  onChanged: (v) => setState(() => _attachedPubId = v),
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<V7Audience>(
                  initialValue: _audience,
                  decoration: const InputDecoration(
                    labelText: 'Quyền riêng tư',
                    prefixIcon: Icon(Icons.lock_outline_rounded),
                  ),
                  items: const [
                    DropdownMenuItem(
                        value: V7Audience.public, child: Text('Công khai')),
                    DropdownMenuItem(
                        value: V7Audience.followers,
                        child: Text('Chỉ người theo dõi')),
                    DropdownMenuItem(
                        value: V7Audience.privateOnly,
                        child: Text('Chỉ mình tôi')),
                  ],
                  onChanged: (v) {
                    if (v != null) setState(() => _audience = v);
                  },
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
