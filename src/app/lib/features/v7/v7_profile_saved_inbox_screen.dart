import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';

import '../social/media_repository.dart' show MediaFailure;
import '../social/media_selection.dart';
import 'v7_components.dart';
import 'v7_models.dart';
import 'v7_overlays.dart';
import 'v7_state.dart';
import 'v7_tokens.dart';

/// Profile Screen (/profile/:handle):
/// Own / Visitor / Public / Private / Requested / Blocked / 404.
/// Compact header (no blank placeholder cover), Posts / Trips / Guides tabs,
/// Edit Profile modal with Unsaved Changes Guard (BR-12).
class V7ProfileScreen extends ConsumerStatefulWidget {
  const V7ProfileScreen({super.key, required this.handle});

  final String handle;

  @override
  ConsumerState<V7ProfileScreen> createState() => _V7ProfileScreenState();
}

class _V7ProfileScreenState extends ConsumerState<V7ProfileScreen> {
  void _showConnections(String title, List<V7User> people) {
    showDialog<void>(
      context: context,
      builder: (dialog) => AlertDialog(
        title: Text(title),
        content: SizedBox(width: 360, child: SingleChildScrollView(child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (people.isEmpty) const Text('Chưa có người dùng nào.'),
            for (final user in people)
              ListTile(
                leading: V7Avatar.user(user),
                title: Text(user.displayName),
                subtitle: Text('@${user.handle}'),
                onTap: () {
                  Navigator.pop(dialog);
                  context.go('/profile/${user.handle}');
                },
              ),
          ],
        ))),
        actions: [TextButton(onPressed: () => Navigator.pop(dialog), child: const Text('Đóng'))],
      ),
    );
  }

  void _showFollowRequests() {
    showDialog<void>(
      context: context,
      builder: (dialog) => Consumer(builder: (context, ref, _) {
        ref.watch(v7StateProvider);
        final actions = ref.read(v7StateProvider.notifier);
        final people = actions.incomingFollowRequests();
        return AlertDialog(
          title: const Text('Yêu cầu theo dõi'),
          content: SizedBox(width: 380, child: SingleChildScrollView(child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (people.isEmpty) const Text('Bạn chưa có yêu cầu theo dõi.'),
              for (final user in people)
                ListTile(
                  title: Text(user.displayName),
                  trailing: Wrap(spacing: 4, children: [
                    IconButton(tooltip: 'Từ chối', icon: const Icon(Icons.close),
                      onPressed: () => actions.respondToFollowRequest(user.id, accept: false)),
                    IconButton(tooltip: 'Chấp nhận', icon: const Icon(Icons.check),
                      onPressed: () => actions.respondToFollowRequest(user.id, accept: true)),
                  ]),
                ),
            ],
          ))),
          actions: [TextButton(onPressed: () => Navigator.pop(dialog), child: const Text('Đóng'))],
        );
      }),
    );
  }
  int _tab = 0; // 0: Posts, 1: Public Snapshots, 2: Guides

  Future<void> _openEditProfileModal(BuildContext context, V7User user) async {
    final drafts = ref.read(v7ProfileEditDraftsProvider);
    final draft = drafts[user.id];
    final initial = draft ?? (
      name: user.displayName,
      bio: user.bio,
      location: user.location,
      isPrivate: user.isPrivate,
      avatar: user.avatarBytes,
    );
    var name = initial.name;
    var bio = initial.bio;
    var location = initial.location;
    var isPrivate = initial.isPrivate;
    var avatar = initial.avatar;
    var confirming = false;
    String? error;
    var selecting = false;
    final local = ref.read(v7LiveProvider) == null;
    await showDialog<void>(
      context: context,
      builder: (dialog) => StatefulBuilder(builder: (dialog, update) {
        Future<void> close() async {
          if (confirming) return;
          final current = (name: name, bio: bio, location: location, isPrivate: isPrivate, avatar: avatar);
          if (current != initial) {
            confirming = true;
            final choice = await confirmV7EditorExit(dialog, 'hồ sơ');
            confirming = false;
            if (!dialog.mounted || choice == V7EditorExit.keepEditing) return;
            if (choice == V7EditorExit.saveDraft &&
                ref.read(v7StateProvider).currentUserId == user.id) {
              drafts[user.id] = current;
            }
          }
          if (dialog.mounted) Navigator.of(dialog).pop();
        }

        return guardV7EditorClose(
          close: close,
          child: AlertDialog(
            title: const Text('Chỉnh sửa hồ sơ'),
            content: SizedBox(width: 430, child: SingleChildScrollView(child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              mainAxisSize: MainAxisSize.min,
              children: [
                Row(children: [
                  V7Avatar(assetPath: user.avatarAsset, localBytes: avatar,
                    fallbackInitial: user.displayName, size: 58),
                  const SizedBox(width: 10),
                  if (local)
                    Flexible(child: OutlinedButton(
                      onPressed: selecting ? null : () async {
                        update(() => selecting = true);
                        try {
                          final selected = await choosePhotos(1, imagesOnly: true);
                          if (dialog.mounted && selected.isNotEmpty) {
                            update(() {
                              avatar = selected.first.bytes;
                              error = null;
                            });
                          }
                        } on MediaFailure catch (failure) {
                          if (dialog.mounted) update(() => error = failure.message);
                        } finally {
                          if (dialog.mounted) update(() => selecting = false);
                        }
                      },
                      child: const Text('Chọn ảnh đại diện'),
                    )),
                ]),
                const SizedBox(height: 12),
                Text('@${user.handle}'),
                if (draft != null) const Text('Đã khôi phục bản nháp'),
                TextFormField(autofillHints: null, initialValue: name, onChanged: (value) => name = value,
                  maxLength: 60, decoration: const InputDecoration(labelText: 'Tên hiển thị')),
                TextFormField(autofillHints: null, initialValue: bio, onChanged: (value) => bio = value, maxLines: 3,
                  maxLength: 240, decoration: const InputDecoration(labelText: 'Giới thiệu')),
                TextFormField(autofillHints: null, initialValue: location, onChanged: (value) => location = value,
                  maxLength: 80, decoration: const InputDecoration(labelText: 'Khu vực')),
                SwitchListTile(
                  value: isPrivate, contentPadding: EdgeInsets.zero,
                  title: const Text('Tài khoản riêng tư'),
                  onChanged: (value) => update(() => isPrivate = value),
                ),
                if (error case final message?) Text(message, style: TextStyle(color: dialog.v7.danger)),
              ],
            ))),
            actions: [
              TextButton(onPressed: close, child: const Text('Huỷ')),
              FilledButton(
                onPressed: () {
                  if (name.trim().isEmpty) {
                    update(() => error = 'Nhập tên hiển thị.');
                    return;
                  }
                  if (ref.read(v7StateProvider).currentUserId != user.id) return;
                  ref.read(v7StateProvider.notifier).updateCurrentProfile(
                    displayName: name.trim(), bio: bio.trim(), location: location.trim(),
                    isPrivate: isPrivate, avatarBytes: avatar,
                  );
                  drafts.remove(user.id);
                  Navigator.of(dialog).pop();
                },
                child: const Text('Lưu hồ sơ'),
              ),
            ],
          ),
        );
      }),
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(v7StateProvider);
    final c = context.v7;
    final resolvedHandle = widget.handle == 'me'
        ? (state.currentUser?.handle ?? 'phuc')
        : widget.handle;
    final user = state.userByHandle(resolvedHandle);

    if (user == null) {
      return Center(
        child: V7EmptyStateCard(
          icon: Icons.person_off_outlined,
          title: 'Không tìm thấy tài khoản @$resolvedHandle',
          description: 'Tài khoản không tồn tại hoặc đã đổi tên người dùng.',
          actionLabel: 'Quay lại Cộng đồng',
          onAction: () => context.go('/community'),
        ),
      );
    }

    final isOwn = state.currentUserId == user.id;
    final isBlocked = state.blockedUserIds.contains(user.id);
    final hasBlock = state.hasBlockWith(user.id);
    final isFollowing = state.followingIds.contains(user.id);
    final isRequested = state.requestedFollowIds.contains(user.id);
    final canSeeContent = !hasBlock && (isOwn || !user.isPrivate || isFollowing);

    final userPosts = state.posts
        .where((p) => p.authorId == user.id &&
            (isOwn || p.audience != V7Audience.linkOnly) && state.canViewPost(p))
        .toList();
    final userPubs = state.publications
        .where((p) => p.authorId == user.id &&
            (isOwn || p.audience != V7Audience.linkOnly) && state.canViewPublication(p))
        .toList();
    final userGuides =
        state.guides.where((g) => g.authorId == user.id &&
            (isOwn || g.audience != V7Audience.linkOnly) && state.canViewGuide(g)).toList();
    final actions = ref.read(v7StateProvider.notifier);
    final followers = actions.followConnections(user.id, followers: true);
    final following = actions.followConnections(user.id, followers: false);
    final requests = isOwn ? actions.incomingFollowRequests() : const <V7User>[];

    final phone = v7UsesPhoneLayout(MediaQuery.sizeOf(context).width);
    final textScaler = MediaQuery.textScalerOf(context);
    final title = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          spacing: 10,
          runSpacing: 8,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            Text(
              user.displayName,
              style: Theme.of(context).textTheme.headlineMedium,
            ),
            if (user.isPrivate)
              const V7PillBadge(
                icon: Icons.lock_outline_rounded,
                label: 'Riêng tư',
              ),
          ],
        ),
        Text(
          phone || user.location.isEmpty
              ? '@${user.handle}'
              : '@${user.handle} · ${user.location}',
          style: Theme.of(context).textTheme.bodyMedium,
        ),
      ],
    );
    final stats = [
      _ProfileStat(
        stacked: phone,
        value: '${userPosts.length}',
        label: 'Bài viết',
      ),
      _ProfileStat(
        stacked: phone,
        value: '${followers.length}',
        label: 'Người theo dõi',
        onPressed: canSeeContent
            ? () => _showConnections('Người theo dõi', followers)
            : null,
      ),
      _ProfileStat(
        stacked: phone,
        value: '${following.length}',
        label: 'Đang theo dõi',
        onPressed: canSeeContent
            ? () => _showConnections('Đang theo dõi', following)
            : null,
      ),
      _ProfileStat(
        stacked: phone,
        value: '${userPubs.length}',
        label: 'Chuyến đi',
      ),
    ];
    final profileActions = Wrap(
      spacing: 8,
      runSpacing: 4,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        if (isOwn) ...[
          if (requests.isNotEmpty)
            OutlinedButton(
              onPressed: _showFollowRequests,
              child: Text('Yêu cầu theo dõi (${requests.length})'),
            ),
          FilledButton.tonal(
            onPressed: () => _openEditProfileModal(context, user),
            child: const Text('Chỉnh sửa hồ sơ'),
          ),
          if (ref.read(v7LiveProvider) == null)
            OutlinedButton(
              onPressed: () => showV7StoryArchive(context, ref),
              child: const Text('Kho Story'),
            ),
          OutlinedButton(
            onPressed: () => context.go('/settings'),
            child: const Text('Cài đặt'),
          ),
        ] else if (isBlocked) ...[
          FilledButton(
            onPressed: () =>
                ref.read(v7StateProvider.notifier).toggleBlockUser(user.id),
            child: const Text('Bỏ chặn'),
          ),
        ] else if (!hasBlock) ...[
          FilledButton(
            style: (isFollowing || isRequested)
                ? FilledButton.styleFrom(
                    backgroundColor: c.surfaceSubtle,
                    foregroundColor: c.inkPrimary,
                  )
                : null,
            onPressed: () async {
              if (!await ensureV7SignedIn(
                context,
                ref,
                actionLabel: 'theo dõi',
              )) {
                return;
              }
              ref.read(v7StateProvider.notifier).toggleFollow(user.id);
            },
            child: Text(
              isFollowing
                  ? 'Đang theo dõi'
                  : (isRequested ? 'Đã gửi yêu cầu' : 'Theo dõi'),
            ),
          ),
          OutlinedButton(
            onPressed: () async {
              if (!await ensureV7SignedIn(
                    context,
                    ref,
                    actionLabel: 'nhắn tin',
                  ) ||
                  !context.mounted) {
                return;
              }
              final id = ref
                  .read(v7StateProvider.notifier)
                  .openDirectConversation(user.id);
              if (id != null) {
                context.go(
                  Uri(
                    path: '/inbox',
                    queryParameters: {'conversation': id},
                  ).toString(),
                );
              }
            },
            child: const Text('Nhắn tin'),
          ),
          OutlinedButton(
            style: OutlinedButton.styleFrom(foregroundColor: c.danger),
            onPressed: () =>
                ref.read(v7StateProvider.notifier).toggleBlockUser(user.id),
            child: const Text('Chặn'),
          ),
        ],
        IconButton(
          tooltip: 'Sao chép liên kết hồ sơ',
          icon: const Icon(Icons.link_rounded),
          onPressed: () async {
            await Clipboard.setData(
              ClipboardData(
                text: Uri.base
                    .replace(fragment: '/profile/${user.handle}')
                    .toString(),
              ),
            );
            if (context.mounted) {
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(content: Text('Đã sao chép liên kết hồ sơ.')),
              );
            }
          },
        ),
      ],
    );
    final description = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (user.bio.isNotEmpty)
          Text(user.bio, style: Theme.of(context).textTheme.bodyLarge),
        if (phone && user.location.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 4),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Padding(
                  padding: EdgeInsets.only(top: 3, right: 4),
                  child: Icon(Icons.location_on_outlined, size: 15),
                ),
                Flexible(child: Text(user.location)),
              ],
            ),
          ),
      ],
    );
    final cover = phone
        ? userPosts
              .where(
                (post) =>
                    post.repostOfId == null &&
                    post.audience == V7Audience.public,
              )
              .expand((post) => post.media)
              .where(
                (media) =>
                    !media.isVideo &&
                    !media.isMissing &&
                    media.localBytes == null &&
                    media.assetPath.isNotEmpty,
              )
              .firstOrNull
        : null;
    final tabs = <({IconData icon, String label, String longLabel})>[
      (
        icon: Icons.grid_view_rounded,
        label: 'Bài viết',
        longLabel: 'Bài viết (${userPosts.length})',
      ),
      (
        icon: Icons.luggage_outlined,
        label: 'Chuyến đi',
        longLabel: 'Lịch trình công khai (${userPubs.length})',
      ),
      (
        icon: Icons.menu_book_outlined,
        label: 'Cẩm nang',
        longLabel: 'Cẩm nang (${userGuides.length})',
      ),
    ];

    return SingleChildScrollView(
      padding: phone
          ? const EdgeInsets.fromLTRB(0, 0, 0, 20)
          : const EdgeInsets.all(20),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 960),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (phone)
                Padding(
                  padding: const EdgeInsets.fromLTRB(12, 8, 12, 0),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      if (cover != null)
                        Semantics(
                          excludeSemantics: true,
                          child: V7MediaImage(
                            assetPath: cover.assetPath,
                            width: double.infinity,
                            height: 118,
                            borderRadius: BorderRadius.circular(16),
                          ),
                        ),
                      Padding(
                        padding: const EdgeInsets.fromLTRB(4, 12, 4, 0),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            LayoutBuilder(
                              builder: (context, constraints) {
                                final avatar = V7Avatar.user(user, size: 60);
                                if (constraints.maxWidth <
                                    textScaler.scale(220)) {
                                  return Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      avatar,
                                      const SizedBox(height: 8),
                                      title,
                                    ],
                                  );
                                }
                                return Row(
                                  children: [
                                    avatar,
                                    const SizedBox(width: 12),
                                    Expanded(child: title),
                                  ],
                                );
                              },
                            ),
                            const SizedBox(height: 10),
                            description,
                            const SizedBox(height: 12),
                            LayoutBuilder(
                              builder: (context, constraints) {
                                final columns =
                                    constraints.maxWidth < textScaler.scale(288)
                                    ? 2
                                    : 4;
                                return Wrap(
                                  runSpacing: 8,
                                  children: [
                                    for (final stat in stats)
                                      SizedBox(
                                        width: constraints.maxWidth / columns,
                                        child: stat,
                                      ),
                                  ],
                                );
                              },
                            ),
                            const SizedBox(height: 8),
                            profileActions,
                          ],
                        ),
                      ),
                    ],
                  ),
                )
              else
                V7SurfaceCard(
                  padding: const EdgeInsets.all(V7Space.xl),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      V7Avatar.user(user, size: 80),
                      const SizedBox(width: 20),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            title,
                            const SizedBox(height: 10),
                            description,
                            const SizedBox(height: 14),
                            Wrap(spacing: 20, runSpacing: 8, children: stats),
                            const SizedBox(height: 14),
                            profileActions,
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              const SizedBox(height: 18),
              if (isBlocked)
                V7EmptyStateCard(
                  icon: Icons.block_rounded,
                  title: 'Bạn đã chặn @${user.handle}',
                  description: 'Nội dung của tài khoản này đã được ẩn khỏi bảng tin và hồ sơ (BR-15).',
                )
              else if (hasBlock)
                const V7EmptyStateCard(
                  icon: Icons.lock_outline_rounded,
                  title: 'Nội dung hồ sơ không còn khả dụng',
                  description:
                      'Quyền xem hồ sơ và trò chuyện hiện không khả dụng.',
                )
              else if (!canSeeContent)
                V7EmptyStateCard(
                  icon: Icons.lock_outline_rounded,
                  title: 'Đây là tài khoản riêng tư',
                  description: isRequested
                      ? 'Yêu cầu theo dõi của bạn đang chờ @${user.handle} phê duyệt (BR-04).'
                      : 'Theo dõi @${user.handle} để xem bài viết, chuyến đi công khai và cẩm nang.',
                )
              else ...[
                if (phone)
                  DecoratedBox(
                    decoration: BoxDecoration(
                      border: Border.symmetric(
                        horizontal: BorderSide(color: c.border),
                      ),
                    ),
                    child: Row(
                      children: [
                        for (var index = 0; index < tabs.length; index++)
                          Expanded(
                            child: Semantics(
                              selected: _tab == index,
                              child: TextButton(
                                onPressed: () => setState(() => _tab = index),
                                style: TextButton.styleFrom(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 2,
                                    vertical: 8,
                                  ),
                                  shape: const RoundedRectangleBorder(),
                                  foregroundColor: _tab == index
                                      ? c.accentInk
                                      : c.inkPrimary,
                                ),
                                child: Column(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(tabs[index].icon, size: 18),
                                    const SizedBox(height: 3),
                                    Text(
                                      tabs[index].label,
                                      textAlign: TextAlign.center,
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        if (isOwn)
                          Expanded(
                            child: TextButton(
                              onPressed: () => context.go('/saved'),
                              style: TextButton.styleFrom(
                                padding: const EdgeInsets.symmetric(horizontal: 2, vertical: 8),
                                shape: const RoundedRectangleBorder(),
                                foregroundColor: c.inkPrimary,
                              ),
                              child: const Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(Icons.bookmark_border_rounded, size: 18),
                                  SizedBox(height: 3),
                                  Text('Đã lưu', textAlign: TextAlign.center),
                                ],
                              ),
                            ),
                          ),
                      ],
                    ),
                  )
                else
                  Wrap(
                    spacing: 8,
                    children: [
                      for (var index = 0; index < tabs.length; index++)
                        ChoiceChip(
                          label: Text(tabs[index].longLabel),
                          selected: _tab == index,
                          onSelected: (_) => setState(() => _tab = index),
                        ),
                    ],
                  ),
                SizedBox(height: phone ? 6 : 16),
                if (_tab == 0)
                  GridView.builder(
                    padding: phone
                        ? const EdgeInsets.symmetric(horizontal: 6)
                        : EdgeInsets.zero,
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    itemCount: userPosts.length,
                    gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                      crossAxisCount: 3,
                      crossAxisSpacing: phone ? 4 : 12,
                      mainAxisSpacing: phone ? 4 : 12,
                      childAspectRatio: 1,
                    ),
                    itemBuilder: (ctx, i) {
                      final post = userPosts[i];
                      final source = post.repostOfId == null
                          ? null
                          : state.postById(post.repostOfId!);
                      return _V7ProfilePostTile(
                        post: post,
                        preview: source ?? post,
                      );
                    },
                  )
                else if (_tab == 1)
                  Column(
                    children: userPubs.isEmpty
                        ? const [
                            V7EmptyStateCard(
                              icon: Icons.luggage_outlined,
                              title: 'Chưa có lịch trình xuất bản',
                              description: 'Các bản snapshot công khai sẽ hiển thị tại đây.',
                            ),
                          ]
                        : userPubs
                              .map(
                                (pub) => Padding(
                                  padding: const EdgeInsets.only(bottom: 12),
                                  child: V7TripAttachmentCard(
                                    title: pub.title,
                                    subtitle: pub.durationLabel,
                                    coverAsset: pub.coverAsset,
                                    ctaLabel: 'Mở Snapshot',
                                    onTap: () =>
                                        context.go('/publication/${pub.id}'),
                                  ),
                                ),
                              )
                              .toList(),
                  )
                else
                  Column(
                    children: userGuides.isEmpty
                        ? const [
                            V7EmptyStateCard(
                              icon: Icons.menu_book_outlined,
                              title: 'Chưa có cẩm nang nào',
                              description:
                                  'Cẩm nang du lịch sẽ hiển thị tại đây.',
                            ),
                          ]
                        : userGuides
                              .map(
                                (g) => Padding(
                                  padding: const EdgeInsets.only(bottom: 12),
                                  child: V7SurfaceCard(
                                    onTap: () => context.go('/guide/${g.id}'),
                                    child: ListTile(
                                      contentPadding: EdgeInsets.zero,
                                      leading: V7MediaImage(
                                        assetPath: g.coverAsset,
                                        width: 64,
                                        height: 52,
                                        borderRadius: BorderRadius.circular(8),
                                      ),
                                      title: Text(
                                        g.title,
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                      subtitle: Text(g.durationLabel),
                                    ),
                                  ),
                                ),
                              )
                              .toList(),
                  ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _V7ProfilePostTile extends StatelessWidget {
  const _V7ProfilePostTile({required this.post, required this.preview});

  final V7Post post;
  final V7Post preview;

  @override
  Widget build(BuildContext context) {
    final colors = context.v7;
    final media = preview.media.firstOrNull;
    final caption = preview.caption.trim();
    final title = caption.isNotEmpty ? caption : media?.placeName ?? 'Bài viết';
    final repost = post.repostOfId != null;
    final description = [
      repost ? 'Bài đăng lại' : 'Mở bài viết',
      title,
      if (media?.isVideo == true) 'Video',
      if (media?.isMissing == true) 'Ảnh chưa khả dụng',
    ].join(' · ');
    final place = preview.primaryPlaceName;
    final border = BorderRadius.circular(12);

    final Widget thumbnail;
    if (media == null) {
      thumbnail = ColoredBox(
        color: colors.surfaceSubtle,
        child: Align(
          alignment: Alignment.centerLeft,
          child: Padding(
            padding: const EdgeInsets.all(10),
            child: Text(title, maxLines: 2, overflow: TextOverflow.ellipsis),
          ),
        ),
      );
    } else if (media.isVideo) {
      thumbnail = const ColoredBox(
        color: Colors.black87,
        child: Center(child: Icon(Icons.play_circle_outline, color: Colors.white)),
      );
    } else if (media.localBytes case final bytes?) {
      thumbnail = Image.memory(
        bytes,
        fit: BoxFit.cover,
        errorBuilder: (_, _, _) => const V7MediaImage(assetPath: '', isMissing: true),
      );
    } else {
      thumbnail = V7MediaImage(assetPath: media.assetPath, isMissing: media.isMissing);
    }

    return Semantics(
      button: true,
      label: description,
      child: Material(
        borderRadius: border,
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => context.go('/post/${post.id}'),
          child: ExcludeSemantics(
            child: Stack(
              fit: StackFit.expand,
              children: [
                thumbnail,
                if (repost)
                  const Positioned(
                    top: 6,
                    right: 6,
                    child: Icon(Icons.repeat_rounded, color: Colors.white, shadows: [
                      Shadow(blurRadius: 5, color: Colors.black),
                    ]),
                  ),
                if (place != null && media != null)
                  Positioned(
                    left: 6,
                    bottom: 6,
                    right: 6,
                    child: Text(place,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.labelSmall?.copyWith(
                        color: Colors.white,
                        shadows: const [Shadow(blurRadius: 5, color: Colors.black)],
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _ProfileStat extends StatelessWidget {
  const _ProfileStat({
    required this.value,
    required this.label,
    required this.stacked,
    this.onPressed,
  });

  final String value;
  final String label;
  final VoidCallback? onPressed;
  final bool stacked;

  @override
  Widget build(BuildContext context) {
    final valueText = Text(
      value,
      style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
    );
    final labelText = Text(
      label,
      textAlign: stacked ? TextAlign.center : TextAlign.start,
      style: stacked
          ? Theme.of(context).textTheme.labelSmall
          : Theme.of(context).textTheme.bodyMedium,
    );
    final stat = stacked
        ? ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 44),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [valueText, labelText],
            ),
          )
        : Row(
            mainAxisSize: MainAxisSize.min,
            children: [valueText, const SizedBox(width: 4), labelText],
          );
    return onPressed == null
        ? stat
        : Semantics(
            button: true,
            child: InkWell(onTap: onPressed, child: stat),
          );
  }
}

/// Saved & Collections Screen (/saved):
/// Handles 50+ dense saved items, Collections CRUD, unavailable item state,
/// and Multi-select Places -> Create Trip (BR-18).
class V7SavedScreen extends ConsumerStatefulWidget {
  const V7SavedScreen({super.key});

  @override
  ConsumerState<V7SavedScreen> createState() => _V7SavedScreenState();
}

enum _CollectionAction { rename, delete }

class _V7SavedScreenState extends ConsumerState<V7SavedScreen> {
  static const _initialItemLimit = 12;

  String _selectedColId = 'all';
  final Set<String> _selectedPlaceIds = {};
  final TextEditingController _newColCtrl = TextEditingController();
  int _limit = _initialItemLimit;
  bool _creatingTrip = false;

  void _selectCollection(String id) => setState(() {
    _selectedColId = id;
    _limit = _initialItemLimit;
  });

  void _createCollection() {
    final id = ref.read(v7StateProvider.notifier).createCollection(_newColCtrl.text);
    if (id == null) return;
    _newColCtrl.clear();
    _selectCollection(id);
  }

  Future<void> _renameCollection(V7Collection collection) async {
    var name = collection.name;
    String? error;
    await showDialog<void>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (context, update) {
          void save() {
            if (!mounted || ref.read(v7StateProvider).currentUserId != collection.ownerId) {
              Navigator.of(dialogContext).pop();
              return;
            }
            if (name.trim().isEmpty) {
              update(() => error = 'Nhập tên bộ sưu tập.');
            } else if (ref.read(v7StateProvider.notifier).renameCollection(collection.id, name)) {
              Navigator.of(dialogContext).pop();
            } else {
              update(() => error = 'Chưa thể lưu tên. Hãy thử lại.');
            }
          }

          return AlertDialog(
            title: const Text('Đổi tên bộ sưu tập'),
            content: TextFormField(
              initialValue: collection.name,
              decoration: InputDecoration(labelText: 'Tên bộ sưu tập', errorText: error),
              onChanged: (value) {
                name = value;
                if (error != null) update(() => error = null);
              },
              onFieldSubmitted: (_) => save(),
            ),
            actions: [
              OutlinedButton(
                onPressed: () => Navigator.of(dialogContext).pop(),
                child: const Text('Huỷ'),
              ),
              FilledButton(onPressed: save, child: const Text('Lưu tên')),
            ],
          );
        },
      ),
    );
  }

  Future<void> _deleteCollection(V7Collection collection) async {
    final confirmed = await showV7ConfirmDialog(
      context,
      title: 'Xoá bộ sưu tập?',
      message: 'Xoá “${collection.name}” và các mục đã lưu trong bộ sưu tập này.',
      confirmLabel: 'Xoá bộ sưu tập',
    );
    if (!confirmed || !mounted ||
        ref.read(v7StateProvider).currentUserId != collection.ownerId) {
      return;
    }
    if (ref.read(v7StateProvider.notifier).deleteCollection(collection.id)) {
      _selectCollection('all');
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Chưa thể xoá bộ sưu tập. Hãy thử lại.')),
      );
    }
  }

  Future<void> _createTrip() async {
    if (_creatingTrip) return;
    final state = ref.read(v7StateProvider);
    final owner = state.currentUserId;
    if (owner == null) return;
    final available = state.savedItems.where((item) =>
        item.kind == V7SavedKind.place && state.canOpenSaved(item) &&
        state.myCollections.any((collection) => collection.id == item.collectionId))
        .map((item) => item.targetId).toSet();
    final places = _selectedPlaceIds.where(available.contains)
        .map(state.placeById).whereType<V7Place>().toList();
    if (places.isEmpty) return;

    setState(() => _creatingTrip = true);
    try {
      final tripId = await ref.read(v7StateProvider.notifier).createTrip(
        title: 'Hành trình từ Đã lưu (${places.length} điểm)',
        destination: places.first.region,
        initialPlaces: places,
      );
      if (tripId == null || !mounted ||
          ref.read(v7StateProvider).currentUserId != owner) {
        return;
      }
      setState(_selectedPlaceIds.clear);
      context.go('/trips/$tripId/planner');
    } finally {
      if (mounted) setState(() => _creatingTrip = false);
    }
  }

  @override
  void dispose() {
    _newColCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(v7StateProvider);
    final c = context.v7;
    final stackItemActions = MediaQuery.sizeOf(context).width < 520 &&
        MediaQuery.textScalerOf(context).scale(14) > 21;
    ref.listen(v7StateProvider.select((state) => state.currentUserId), (_, _) {
      setState(() {
        _selectedColId = 'all';
        _selectedPlaceIds.clear();
        _newColCtrl.clear();
        _limit = _initialItemLimit;
      });
    });
    final collections = state.myCollections.toList();
    final selectedCollection = collections.where((c) => c.id == _selectedColId).firstOrNull;
    final owned = collections.map((row) => row.id).toSet();
    final savedItems = state.savedItems.where((item) => owned.contains(item.collectionId)).toList();
    final available = {
      for (final item in savedItems)
        if (item.kind == V7SavedKind.place && state.canOpenSaved(item)) item.targetId,
    };
    _selectedPlaceIds.retainAll(available);
    final selectedPlaces = _selectedPlaceIds.map(state.placeById).whereType<V7Place>();
    final items = selectedCollection == null
        ? savedItems
        : savedItems
            .where((s) => s.collectionId == _selectedColId)
            .toList();

    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: V7Space.maxContentWidth),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Wrap(
                spacing: 12,
                runSpacing: 12,
                alignment: WrapAlignment.spaceBetween,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Đã lưu & Bộ sưu tập (${savedItems.length})',
                          style: Theme.of(context).textTheme.headlineMedium),
                      Text(
                        'Chọn các địa điểm đã lưu để tạo chuyến đi.',
                        style: Theme.of(context).textTheme.bodyMedium,
                      ),
                    ],
                  ),
                  if (_selectedPlaceIds.isNotEmpty)
                    FilledButton.icon(
                      icon: const Icon(Icons.luggage_rounded, size: 18),
                      label: Text(
                          'Tạo chuyến đi từ ${_selectedPlaceIds.length} địa điểm'),
                      onPressed: _creatingTrip ? null : _createTrip,
                    ),
                ],
              ),
              const SizedBox(height: 16),
              // Collections filter + inline create
              Wrap(
                spacing: 8,
                runSpacing: 8,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  ChoiceChip(
                    label: Text('Tất cả (${savedItems.length})'),
                    selected: selectedCollection == null,
                    onSelected: (_) => _selectCollection('all'),
                  ),
                  ...collections.map((col) {
                    final count = savedItems
                        .where((s) => s.collectionId == col.id)
                        .length;
                    return ChoiceChip(
                      label: Text('${col.name} ($count)', overflow: TextOverflow.ellipsis),
                      selected: _selectedColId == col.id,
                      onSelected: (_) => _selectCollection(col.id),
                    );
                  }),
                  if (selectedCollection != null)
                    PopupMenuButton<_CollectionAction>(
                      tooltip: 'Tuỳ chọn bộ sưu tập',
                      onSelected: (action) => switch (action) {
                        _CollectionAction.rename => _renameCollection(selectedCollection),
                        _CollectionAction.delete => _deleteCollection(selectedCollection),
                      },
                      itemBuilder: (context) => const [
                        PopupMenuItem(
                          value: _CollectionAction.rename,
                          child: Text('Đổi tên bộ sưu tập'),
                        ),
                        PopupMenuItem(
                          value: _CollectionAction.delete,
                          child: Text('Xoá bộ sưu tập'),
                        ),
                      ],
                    ),
                  SizedBox(
                    width: 210,
                    child: TextField(
                      autofillHints: null,
                      controller: _newColCtrl,
                      onSubmitted: (_) => _createCollection(),
                      decoration: InputDecoration(
                        hintText: '+ Tạo bộ sưu tập...',
                        contentPadding: const EdgeInsets.symmetric(
                            horizontal: 12, vertical: 4),
                        suffixIcon: IconButton(
                          tooltip: 'Tạo bộ sưu tập',
                          icon: const Icon(Icons.add_rounded, size: 18),
                          onPressed: _createCollection,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
              if (selectedPlaces.isNotEmpty) ...[
                const SizedBox(height: 12),
                Wrap(
                  spacing: 8,
                  runSpacing: 4,
                  children: [
                    for (final place in selectedPlaces)
                      ActionChip(
                        avatar: const Icon(Icons.close_rounded, size: 16),
                        label: Text('Bỏ chọn ${place.name}', maxLines: 1, overflow: TextOverflow.ellipsis),
                        onPressed: () => setState(() => _selectedPlaceIds.remove(place.id)),
                      ),
                  ],
                ),
              ],
              const SizedBox(height: 16),
              if (items.isEmpty)
                V7EmptyStateCard(
                  icon: Icons.bookmark_border_rounded,
                  title: selectedCollection == null ? 'Chưa có mục đã lưu' : 'Bộ sưu tập còn trống',
                  description: 'Các địa điểm và nội dung đã lưu sẽ xuất hiện tại đây.',
                ),
              ListView.separated(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: items.length.clamp(0, _limit),
                separatorBuilder: (_, _) => const SizedBox(height: 10),
                itemBuilder: (ctx, i) {
                  final item = items[i];
                  final available = state.canOpenSaved(item);
                  final title = available && item.kind == V7SavedKind.guide
                      ? state.guideById(item.targetId)?.title ?? item.title
                      : item.title;
                  final isPlace = item.kind == V7SavedKind.place && available;
                  final selected = _selectedPlaceIds.contains(item.targetId);

                  final action = available
                      ? TextButton(
                          onPressed: () {
                            final path = switch (item.kind) {
                              V7SavedKind.place => 'place',
                              V7SavedKind.post => 'post',
                              V7SavedKind.guide => 'guide',
                              V7SavedKind.publication => 'publication',
                            };
                            context.go('/$path/${item.targetId}');
                          },
                          child: const Text('Mở >'),
                        )
                      : ConstrainedBox(
                          constraints: const BoxConstraints(maxWidth: 110),
                          child: const V7PillBadge(label: 'Không khả dụng'),
                        );
                  final details = Row(
                    children: [
                      if (isPlace)
                        Semantics(
                          label: 'Chọn ${item.title}',
                          child: Checkbox(
                            value: selected,
                            onChanged: (v) => setState(() {
                              if (v == true) {
                                _selectedPlaceIds.add(item.targetId);
                              } else {
                                _selectedPlaceIds.remove(item.targetId);
                              }
                            }),
                          ),
                        ),
                      V7MediaImage(
                        assetPath: item.thumbnailAsset,
                        isMissing: !available,
                        width: 64,
                        height: 54,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              available ? title : 'Nội dung không còn khả dụng',
                              maxLines: stackItemActions ? null : 1,
                              overflow: stackItemActions ? null : TextOverflow.ellipsis,
                              style: TextStyle(
                                fontWeight: FontWeight.w700,
                                color: available ? c.inkPrimary : c.inkMuted,
                              ),
                            ),
                            if (available)
                              Text(item.subtitle,
                                  style: TextStyle(fontSize: 12.5, color: c.inkSecondary)),
                          ],
                        ),
                      ),
                      if (!stackItemActions) action,
                    ],
                  );
                  return V7SurfaceCard(
                    padding: const EdgeInsets.all(12),
                    color: available ? c.surface : c.surfaceSubtle,
                    child: stackItemActions
                        ? Column(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [details, action],
                          )
                        : details,
                  );
                },
              ),
              if (_limit < items.length)
                Padding(
                  padding: const EdgeInsets.only(top: 12),
                  child: OutlinedButton(
                    onPressed: () => setState(() => _limit += 24),
                    child: const Text('Xem thêm mục đã lưu'),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Inbox Split View Screen (/inbox):
/// 1-1 Direct, Message Requests (Accept), Trip Group Chat,
/// permission-aware attachments (BR-16), and Retry failed message (BR-14).
class V7InboxScreen extends ConsumerStatefulWidget {
  const V7InboxScreen({super.key, this.conversationId});

  final String? conversationId;

  @override
  ConsumerState<V7InboxScreen> createState() => _V7InboxScreenState();
}

class _V7InboxScreenState extends ConsumerState<V7InboxScreen> {
  final TextEditingController _msgCtrl = TextEditingController();

  @override
  void didUpdateWidget(covariant V7InboxScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.conversationId != widget.conversationId) _msgCtrl.clear();
  }

  @override
  void dispose() {
    _msgCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(v7StateProvider);
    ref.listen(v7StateProvider.select((s) => s.currentUserId), (_, _) {
      _msgCtrl.clear();
    });
    final c = context.v7;
    final width = MediaQuery.sizeOf(context).width;
    final isDesktop = !v7UsesPhoneLayout(width);
    final wrapConversationName = MediaQuery.textScalerOf(context).scale(14) > 21;

    if (state.isGuest) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: V7EmptyStateCard(
            icon: Icons.chat_bubble_outline_rounded,
            title: 'Đăng nhập để xem Tin nhắn',
            description:
                'Tin nhắn 1–1, tin nhắn chờ và nhóm chat chuyến đi chỉ dành cho tài khoản đã đăng nhập.',
            actionLabel: 'Đăng nhập (@phuc)',
            onAction: () =>
                ref.read(v7StateProvider.notifier).switchAccount('u_phuc'),
          ),
        ),
      );
    }

    final conversations = state.visibleConversations.toList();
    final activeConv = widget.conversationId == null
        ? (isDesktop ? conversations.firstOrNull : null)
        : conversations.where((cv) => cv.id == widget.conversationId).firstOrNull;
    final actor = state.currentUserId;

    V7User? conversationPartner(V7Conversation conversation) {
      if (conversation.kind == V7ConversationKind.tripGroup) return null;
      final other = conversation.participantIds
          .where((participant) => participant != actor).firstOrNull;
      return other == null ? null : state.userById(other);
    }

    List<V7Message> messagesFor(V7Conversation conversation) =>
        conversation.messages.where((message) => message.senderId == actor ||
            (!message.isPending && !message.isFailed)).toList();

    final threadList = V7SurfaceCard(
      padding: const EdgeInsets.all(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
            child: Text('Tin nhắn (${conversations.length})',
                style: Theme.of(context).textTheme.titleLarge),
          ),
          const Divider(height: 16),
          if (conversations.isEmpty)
            const Padding(
              padding: EdgeInsets.all(12),
              child: Text('Chưa có cuộc trò chuyện.'),
            ),
          ...conversations.map((conv) {
            final selected = conv.id == activeConv?.id;
            final partner = conversationPartner(conv);
            final title = partner?.displayName ?? conv.title;
            final messages = messagesFor(conv);
            return Padding(
              padding: const EdgeInsets.only(bottom: 6),
              child: ListTile(
                selected: selected,
                selectedTileColor: c.accentSoft,
                shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12)),
                leading: V7Avatar.user(
                  partner,
                  fallbackAsset: conv.avatarAsset,
                  fallbackInitial: conv.title,
                  size: 42,
                ),
                title: Text(title,
                    maxLines: wrapConversationName ? null : 1,
                    overflow: wrapConversationName ? null : TextOverflow.ellipsis,
                    style: const TextStyle(fontWeight: FontWeight.w700)),
                subtitle: Text(
                  messages.lastOrNull?.body ?? '',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                trailing: conv.unreadCount > 0
                    ? V7PillBadge(
                        label: '${conv.unreadCount}',
                        backgroundColor: c.accent,
                        textColor: Colors.white,
                      )
                    : null,
                onTap: () {
                  context.go(Uri(path: '/inbox', queryParameters: {
                    'conversation': conv.id,
                  }).toString());
                  ref
                      .read(v7StateProvider.notifier)
                      .markConversationRead(conv.id);
                },
              ),
            );
          }),
        ],
      ),
    );

    if (activeConv == null) {
      return SafeArea(
        child: Column(
          children: [
            if (!isDesktop)
              Align(
                alignment: Alignment.centerLeft,
                child: TextButton.icon(
                  icon: const Icon(Icons.arrow_back_rounded),
                  onPressed: () => context.go('/community'),
                  label: const Text('Cộng đồng'),
                ),
              ),
            if (widget.conversationId != null)
              const Text('Cuộc trò chuyện không khả dụng.'),
            Expanded(child: SingleChildScrollView(
              padding: const EdgeInsets.all(16), child: threadList,
            )),
          ],
        ),
      );
    }
    final activePartner = conversationPartner(activeConv);
    final activeTitle = activePartner?.displayName ?? activeConv.title;
    final messages = messagesFor(activeConv);
    final chatPane = V7SurfaceCard(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              if (!isDesktop)
                IconButton(
                  tooltip: 'Tất cả cuộc trò chuyện',
                  onPressed: () => context.go('/inbox'),
                  icon: const Icon(Icons.arrow_back_rounded),
                ),
              V7Avatar.user(
                activePartner,
                fallbackAsset: activeConv.avatarAsset,
                fallbackInitial: activeConv.title,
                size: 40,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(activeTitle,
                        style: Theme.of(context).textTheme.titleMedium),
                    Text(
                      activeConv.kind == V7ConversationKind.tripGroup
                          ? 'Nhóm chat chuyến đi · ${activeConv.participantIds.length} thành viên'
                          : (activeConv.kind == V7ConversationKind.request
                              ? 'Tin nhắn chờ'
                              : 'Trò chuyện trực tiếp'),
                      style: Theme.of(context).textTheme.bodyMedium,
                    ),
                  ],
                ),
              ),
              if (activeConv.tripId != null)
                TextButton(
                  onPressed: () => context.go('/trips/${activeConv.tripId}'),
                  child: const Text('Mở chuyến đi >'),
                ),
            ],
          ),
          const Divider(height: 20),
          if (!activeConv.requestAccepted)
            Container(
              padding: const EdgeInsets.all(12),
              margin: const EdgeInsets.only(bottom: 12),
              decoration: BoxDecoration(
                color: c.warningSoft,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Row(
                children: [
                  const Expanded(
                    child: Text(
                      'Tin nhắn chờ từ người chưa kết nối. Chấp nhận để tiếp tục trò chuyện.',
                    ),
                  ),
                  FilledButton(
                    onPressed: () => ref
                        .read(v7StateProvider.notifier)
                        .acceptMessageRequest(activeConv.id),
                    child: const Text('Chấp nhận'),
                  ),
                ],
              ),
            ),
          Expanded(
            child: ListView.builder(
              key: ValueKey(activeConv.id),
              reverse: true,
              itemCount: messages.length,
              itemBuilder: (ctx, i) {
                final m = messages[messages.length - 1 - i];
                final isMine = m.senderId == state.currentUserId;
                final sender = state.userById(m.senderId);
                final attachedTrip = m.attachedTripId != null
                    ? state.tripById(m.attachedTripId!)
                    : null;
                final attachedPub = m.attachedPublicationId != null
                    ? state.publicationById(m.attachedPublicationId!)
                    : null;
                final attachedPost = m.attachedPostId == null ? null
                    : state.postById(m.attachedPostId!);

                return Align(
                  alignment:
                      isMine ? Alignment.centerRight : Alignment.centerLeft,
                  child: Container(
                    constraints: const BoxConstraints(maxWidth: 480),
                    margin: const EdgeInsets.only(bottom: 12),
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: isMine ? c.accentSoft : c.surfaceSubtle,
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        if (!isMine && sender != null)
                          Text(sender.displayName,
                              style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                  color: c.accentInk)),
                        if (m.storyId != null)
                          Text('Phản hồi Story',
                              style: Theme.of(context).textTheme.labelSmall),
                        Text(m.body),
                        if (m.attachedPostId != null)
                          TextButton.icon(
                            icon: Icon(attachedPost != null && state.canViewPost(attachedPost)
                                ? Icons.article_outlined : Icons.lock_outline),
                            label: Text(attachedPost != null && state.canViewPost(attachedPost)
                                ? 'Mở bài viết' : 'Bài viết không còn khả dụng'),
                            onPressed: attachedPost != null && state.canViewPost(attachedPost)
                                ? () => context.go('/post/${attachedPost.id}') : null,
                          ),
                        if (attachedTrip != null) ...[
                          const SizedBox(height: 8),
                          V7TripAttachmentCard(
                            title: attachedTrip.title,
                            subtitle: attachedTrip.dateRangeLabel,
                            coverAsset: attachedTrip.coverAsset,
                            ctaLabel: 'Mở chuyến',
                            isRevoked: !state.canViewTrip(attachedTrip),
                            onTap: () =>
                                context.go('/trips/${attachedTrip.id}'),
                          ),
                        ],
                        if (attachedPub != null) ...[
                          const SizedBox(height: 8),
                          V7TripAttachmentCard(
                            title: attachedPub.title,
                            subtitle: attachedPub.durationLabel,
                            coverAsset: attachedPub.coverAsset,
                            ctaLabel: 'Xem Snapshot',
                            isRevoked: !state.canViewPublication(attachedPub),
                            onTap: () =>
                                context.go('/publication/${attachedPub.id}'),
                          ),
                        ],
                        const SizedBox(height: 4),
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(m.timeLabel,
                                style: TextStyle(
                                    fontSize: 11, color: c.inkMuted)),
                            if (m.isFailed) ...[
                              const SizedBox(width: 8),
                              InkWell(
                                onTap: () => ref
                                    .read(v7StateProvider.notifier)
                                    .retryMessage(activeConv.id, m.id),
                                child: Text('Thử lại',
                                    style: TextStyle(
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w700,
                                        color: c.danger)),
                              ),
                            ],
                          ],
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
          ),
          const Divider(height: 16),
          Row(
            children: [
              Expanded(
                child: TextField(
                  autofillHints: null,
                  controller: _msgCtrl,
                  enabled: activeConv.requestAccepted,
                  decoration: const InputDecoration(
                    hintText: 'Nhập tin nhắn...',
                  ),
                  onSubmitted: (_) => _send(activeConv.id),
                ),
              ),
              const SizedBox(width: 8),
              IconButton.filled(
                tooltip: 'Gửi tin nhắn',
                onPressed: activeConv.requestAccepted
                    ? () => _send(activeConv.id)
                    : null,
                icon: const Icon(Icons.send_rounded),
              ),
            ],
          ),
        ],
      ),
    );

    return Padding(
      padding: EdgeInsets.symmetric(
        horizontal: isDesktop ? 24 : 14,
        vertical: 16,
      ),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 1200),
          child: isDesktop
              ? Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    SizedBox(width: 340, child: Align(
                      alignment: Alignment.topCenter,
                      child: SingleChildScrollView(child: threadList),
                    )),
                    const SizedBox(width: 18),
                    Expanded(child: chatPane),
                  ],
                )
              : SafeArea(child: chatPane),
        ),
      ),
    );
  }

  void _send(String convId) {
    if (_msgCtrl.text.trim().isEmpty) return;
    ref
        .read(v7StateProvider.notifier)
        .sendMessage(conversationId: convId, body: _msgCtrl.text);
    _msgCtrl.clear();
  }
}
