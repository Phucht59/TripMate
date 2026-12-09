part of 'v7_community_screen.dart';

class V7PostActions extends ConsumerWidget {
  const V7PostActions({
    super.key,
    required this.post,
    required this.author,
    this.onComments,
  });

  final V7Post post;
  final V7User author;
  final VoidCallback? onComments;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final (liked, saved, comments) = ref.watch(
      v7StateProvider.select(
        (state) => (
          post.likedBy.contains(state.currentUserId),
          state.isSaved(V7SavedKind.post, post.id),
          state.visibleCommentCount(post.id),
        ),
      ),
    );
    final c = context.v7;
    final count = Theme.of(context).textTheme.labelMedium;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 8),
      child: Row(
        children: [
          IconButton(
            tooltip: liked ? 'Bỏ thích bài viết' : 'Thích bài viết',
            color: liked ? c.accentInk : c.inkPrimary,
            icon: Icon(
              liked ? Icons.favorite_rounded : Icons.favorite_border_rounded,
            ),
            onPressed: () async {
              if (await ensureV7SignedIn(
                    context,
                    ref,
                    actionLabel: 'thích bài viết',
                  ) &&
                  context.mounted) {
                ref.read(v7StateProvider.notifier).toggleLikePost(post.id);
              }
            },
          ),
          Text('${post.likeCount}', style: count),
          IconButton(
            tooltip: 'Bình luận',
            icon: const Icon(Icons.mode_comment_outlined),
            onPressed: onComments,
          ),
          Text('$comments', style: count),
          IconButton(
            tooltip: 'Chia sẻ',
            onPressed: () => showV7SharePostModal(context, ref, post),
            icon: const Icon(Icons.send_outlined),
          ),
          const Spacer(),
          IconButton(
            tooltip: saved ? 'Bỏ lưu bài viết' : 'Lưu vào bộ sưu tập',
            onPressed: () => saved
                ? ref.read(v7StateProvider.notifier).removeSavedPost(post.id)
                : _save(context, ref, post, author),
            icon: Icon(
              saved ? Icons.bookmark_rounded : Icons.bookmark_border_rounded,
              color: saved ? c.accentInk : c.inkPrimary,
            ),
          ),
        ],
      ),
    );
  }
}

Future<void> _save(
  BuildContext context,
  WidgetRef ref,
  V7Post post,
  V7User author,
) => showV7SaveToCollectionModal(
  context,
  ref,
  kind: V7SavedKind.post,
  targetId: post.id,
  title: post.caption,
  subtitle: 'Bài viết bởi @${author.handle}',
  thumbnailAsset: post.media.firstOrNull?.assetPath ?? '',
);

class V7PostMenu extends ConsumerWidget {
  const V7PostMenu({super.key, required this.post, required this.author});
  final V7Post post;
  final V7User author;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final (own, following, requested, guest, prototype) = ref.watch(
      v7StateProvider.select(
        (state) => (
          state.currentUserId == author.id,
          state.followingIds.contains(author.id),
          state.requestedFollowIds.contains(author.id),
          state.isGuest,
          ref.read(v7LiveProvider) == null,
        ),
      ),
    );
    return PopupMenuButton<String>(
      tooltip: 'Tuỳ chọn bài viết',
      onSelected: (value) async {
        final actions = ref.read(v7StateProvider.notifier);
        switch (value) {
          case 'pin':
            actions.togglePinPost(post.id);
          case 'save':
            await _save(context, ref, post, author);
          case 'share':
            await showV7SharePostModal(context, ref, post);
          case 'follow':
            if (await ensureV7SignedIn(
                  context,
                  ref,
                  actionLabel: 'theo dõi tác giả',
                ) &&
                context.mounted) {
              actions.toggleFollow(author.id);
            }
          case 'delete':
            if (await showV7ConfirmDialog(
                  context,
                  title: 'Xoá bài viết?',
                  message:
                      'Bài viết và đường dẫn chia sẻ sẽ không còn khả dụng.',
                  confirmLabel: 'Xoá bài viết',
                ) &&
                context.mounted) {
              actions.deletePost(post.id);
            }
          case 'block':
            actions.toggleBlockUser(author.id);
          case 'report':
            actions.reportPost(post.id);
        }
      },
      itemBuilder: (_) => [
        if (own && prototype)
          PopupMenuItem(
            value: 'pin',
            child: Text(post.isPinned ? 'Bỏ ghim' : 'Ghim bài viết'),
          ),
        if (!own)
          PopupMenuItem(
            value: 'follow',
            child: Text(
              following
                  ? 'Bỏ theo dõi tác giả'
                  : requested
                  ? 'Huỷ yêu cầu theo dõi'
                  : 'Theo dõi tác giả',
            ),
          ),
        const PopupMenuItem(value: 'share', child: Text('Chia sẻ bài viết')),
        const PopupMenuItem(value: 'save', child: Text('Lưu vào bộ sưu tập')),
        if (own) const PopupMenuItem(value: 'delete', child: Text('Xoá bài viết')),
        if (!own && prototype && !guest) ...[
          const PopupMenuItem(value: 'report', child: Text('Báo cáo bài viết')),
          const PopupMenuItem(
            value: 'block',
            child: Text('Chặn tài khoản này'),
          ),
        ],
      ],
    );
  }
}

class _V7PostCaption extends StatelessWidget {
  const _V7PostCaption({required this.post, required this.author});
  final V7Post post;
  final V7User author;

  @override
  Widget build(BuildContext context) {
    final c = context.v7;
    final mentions = <String>{
      ...post.taggedUserHandles,
      ...RegExp(r'@([a-zA-Z0-9_.]+)')
          .allMatches(post.caption)
          .map((match) => match[1]!),
    };
    return Column(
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
        if (post.hashtags.isNotEmpty || mentions.isNotEmpty)
          Wrap(
            spacing: 12,
            runSpacing: 4,
            children: [
              for (final tag in post.hashtags)
                InkWell(
                  onTap: () => context.go(
                    Uri(
                      path: '/search',
                      queryParameters: {'q': tag},
                    ).toString(),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 6),
                    child: Text(
                      tag,
                      style: TextStyle(
                        color: c.accentInk,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ),
              for (final handle in mentions)
                InkWell(
                  onTap: () =>
                      context.go('/profile/${Uri.encodeComponent(handle)}'),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 6),
                    child: Text(
                      '@$handle',
                      style: TextStyle(
                        color: c.accentInk,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ),
            ],
          ),
      ],
    );
  }
}

class _V7PostMedia extends StatelessWidget {
  const _V7PostMedia({
    required this.post,
    required this.index,
    required this.onChanged,
    this.onOpen,
    this.contain = false,
    this.openLabel = 'Mở bài viết',
    this.videoOpenLabel,
  });
  final V7Post post;
  final int index;
  final ValueChanged<int> onChanged;
  final ValueChanged<int>? onOpen;
  final bool contain;
  final String openLabel;
  final String? videoOpenLabel;

  @override
  Widget build(BuildContext context) {
    final i = index.clamp(0, post.media.length - 1);
    final current = post.media[i];
    final multi = post.media.length > 1;
    return Stack(
      fit: StackFit.expand,
      children: [
        Semantics(
          button: onOpen != null,
          label: onOpen == null ? null : (current.isVideo ? videoOpenLabel ?? openLabel : openLabel),
          child: InkWell(
            onTap: onOpen == null ? null : () => onOpen!(i),
            child: _draftMedia(
              current,
              play: contain,
              fit: contain ? BoxFit.contain : BoxFit.cover,
            ),
          ),
        ),
        if (multi)
          Positioned(
            top: 12,
            right: 12,
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: Colors.black54,
                borderRadius: BorderRadius.circular(20),
              ),
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 4,
                ),
                child: Text(
                  '${i + 1}/${post.media.length}',
                  style: const TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ),
          ),
        if (current.placeId != null && current.placeName != null)
          Positioned(
            left: 12,
            right: 12,
            bottom: 12,
            child: Align(
              alignment: Alignment.centerLeft,
              child: V7LocationTagChip(
                label: current.placeName!,
                darkOverlay: true,
                onTap: () => context.go('/place/${current.placeId}'),
              ),
            ),
          ),
        if (i > 0)
          Positioned(
            left: 6,
            top: 0,
            bottom: 0,
            child: Center(
              child: _carouselButton(
                'Ảnh trước',
                Icons.chevron_left_rounded,
                i - 1,
              ),
            ),
          ),
        if (i < post.media.length - 1)
          Positioned(
            right: 6,
            top: 0,
            bottom: 0,
            child: Center(
              child: _carouselButton(
                'Ảnh tiếp theo',
                Icons.chevron_right_rounded,
                i + 1,
              ),
            ),
          ),
      ],
    );
  }

  Widget _carouselButton(String title, IconData icon, int target) =>
      IconButton.filled(
        tooltip: title,
        style: IconButton.styleFrom(
          backgroundColor: Colors.black54,
          foregroundColor: Colors.white,
        ),
        icon: Icon(icon),
        onPressed: () => onChanged(target),
      );
}

Future<void> _showV7MediaViewer(BuildContext context, V7Post post, int index) {
  var active = index;
  return showDialog<void>(
    context: context,
    builder: (context) => StatefulBuilder(
      builder: (context, update) => Dialog(
        backgroundColor: Colors.black,
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 1100, maxHeight: 800),
          child: Column(
            children: [
              Align(
                alignment: Alignment.centerRight,
                child: IconButton(
                  tooltip: 'Đóng trình xem',
                  color: Colors.white,
                  onPressed: () => Navigator.of(context).pop(),
                  icon: const Icon(Icons.close_rounded),
                ),
              ),
              Expanded(
                child: _V7PostMedia(
                  post: post,
                  index: active,
                  contain: true,
                  onChanged: (value) => update(() => active = value),
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

class _V7PostSource extends ConsumerWidget {
  const _V7PostSource({required this.post});
  final V7Post post;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final id = post.repostOfId;
    if (id == null) return const SizedBox.shrink();
    final source = ref.watch(
      v7StateProvider.select((state) => state.postById(id)),
    );
    final author = ref.watch(
      v7StateProvider.select(
        (state) => source == null ? null : state.userById(source.authorId),
      ),
    );
    return ListTile(
      contentPadding: EdgeInsets.zero,
      leading: const Icon(Icons.repeat_rounded),
      title: Text(
        author == null
            ? 'Bài viết gốc'
            : 'Bài viết gốc của ${author.displayName}',
      ),
      subtitle: source == null
          ? null
          : Text(source.caption, maxLines: 2, overflow: TextOverflow.ellipsis),
      onTap: () => context.go('/post/$id'),
    );
  }
}

class _V7PostGuide extends ConsumerWidget {
  const _V7PostGuide({required this.post});
  final V7Post post;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final id = post.attachedGuideId;
    if (id == null) return const SizedBox.shrink();
    final guide = ref.watch(
      v7StateProvider.select((state) {
        final guide = state.guideById(id);
        return guide != null && state.canViewGuide(guide) ? guide : null;
      }),
    );
    return ListTile(
      contentPadding: EdgeInsets.zero,
      leading: const Icon(Icons.menu_book_outlined),
      title: Text(guide?.title ?? 'Cẩm nang không còn khả dụng'),
      subtitle: guide == null ? null : Text(guide.durationLabel),
      onTap: guide == null ? null : () => context.go('/guide/$id'),
    );
  }
}

class _V7PostReview extends ConsumerWidget {
  const _V7PostReview({required this.post});
  final V7Post post;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final id = post.reviewId;
    if (id == null) return const SizedBox.shrink();
    final review = ref.watch(
      v7StateProvider.select(
        (state) => state.reviews.where((row) => row.id == id).firstOrNull,
      ),
    );
    if (review == null) return const SizedBox.shrink();
    return ListTile(
      contentPadding: EdgeInsets.zero,
      leading: const Icon(Icons.star_outline_rounded),
      title: Text(
        '${review.rating}/5 · ${post.primaryPlaceName ?? 'Đánh giá địa điểm'}',
      ),
      subtitle: Text(review.body),
      onTap: () => context.go('/place/${review.placeId}'),
    );
  }
}
