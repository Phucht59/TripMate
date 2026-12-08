import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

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
  int _tab = 0; // 0: Posts, 1: Public Snapshots, 2: Guides

  void _openEditProfileModal(BuildContext context, V7User user) {
    final nameCtrl = TextEditingController(text: user.displayName);
    final bioCtrl = TextEditingController(text: user.bio);
    final locCtrl = TextEditingController(text: user.location);
    bool isPrivate = user.isPrivate;

    showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setState) => Dialog(
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(V7Radius.xl),
          ),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 460),
            child: Padding(
              padding: const EdgeInsets.all(V7Space.xl),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Chỉnh sửa hồ sơ',
                      style: Theme.of(ctx).textTheme.titleLarge),
                  const SizedBox(height: 14),
                  TextField(
                    controller: nameCtrl,
                    decoration: const InputDecoration(labelText: 'Tên hiển thị'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: bioCtrl,
                    maxLines: 3,
                    decoration: const InputDecoration(labelText: 'Giới thiệu'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: locCtrl,
                    decoration: const InputDecoration(labelText: 'Khu vực'),
                  ),
                  const SizedBox(height: 8),
                  SwitchListTile(
                    value: isPrivate,
                    contentPadding: EdgeInsets.zero,
                    title: const Text('Tài khoản riêng tư (BR-04)'),
                    subtitle: const Text(
                        'Chỉ người theo dõi được duyệt mới thấy bài viết'),
                    onChanged: (v) => setState(() => isPrivate = v),
                  ),
                  const SizedBox(height: 14),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      OutlinedButton(
                        onPressed: () async {
                          final dirty = nameCtrl.text != user.displayName ||
                              bioCtrl.text != user.bio ||
                              locCtrl.text != user.location ||
                              isPrivate != user.isPrivate;
                          if (dirty) {
                            final leave = await showV7ConfirmDialog(
                              ctx,
                              title: 'Bỏ các thay đổi chưa lưu?',
                              message:
                                  'Thông tin hồ sơ bạn vừa chỉnh sửa sẽ không được lưu.',
                              confirmLabel: 'Bỏ thay đổi',
                            );
                            if (!leave) return;
                          }
                          if (ctx.mounted) Navigator.of(ctx).pop();
                        },
                        child: const Text('Huỷ'),
                      ),
                      const SizedBox(width: 8),
                      FilledButton(
                        onPressed: () {
                          ref
                              .read(v7StateProvider.notifier)
                              .updateCurrentProfile(
                                displayName: nameCtrl.text,
                                bio: bioCtrl.text,
                                location: locCtrl.text,
                                isPrivate: isPrivate,
                              );
                          Navigator.of(ctx).pop();
                        },
                        child: const Text('Lưu hồ sơ'),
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
    final isFollowing = state.followingIds.contains(user.id);
    final isRequested = state.requestedFollowIds.contains(user.id);
    final canSeeContent = isOwn || !user.isPrivate || isFollowing;

    final userPosts = state.posts
        .where((p) => p.authorId == user.id && !p.isTakenDown)
        .toList();
    final userPubs = state.publications
        .where((p) => p.authorId == user.id && !p.isRevoked)
        .toList();
    final userGuides =
        state.guides.where((g) => g.authorId == user.id).toList();

    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 960),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Compact Profile Header (Instagram-inspired, no blank placeholder cover)
              V7SurfaceCard(
                padding: const EdgeInsets.all(V7Space.xl),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        V7Avatar(
                          assetPath: user.avatarAsset,
                          fallbackInitial: user.displayName,
                          size: 80,
                        ),
                        const SizedBox(width: 20),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Wrap(
                                spacing: 10,
                                runSpacing: 8,
                                crossAxisAlignment: WrapCrossAlignment.center,
                                children: [
                                  Text(user.displayName,
                                      style: Theme.of(context)
                                          .textTheme
                                          .headlineMedium),
                                  if (user.isPrivate)
                                    const V7PillBadge(
                                      icon: Icons.lock_outline_rounded,
                                      label: 'Riêng tư',
                                    ),
                                ],
                              ),
                              Text('@${user.handle} · ${user.location}',
                                  style:
                                      Theme.of(context).textTheme.bodyMedium),
                              const SizedBox(height: 10),
                              Text(user.bio,
                                  style: Theme.of(context).textTheme.bodyLarge),
                              const SizedBox(height: 14),
                              Wrap(
                                spacing: 20,
                                runSpacing: 8,
                                children: [
                                  _ProfileStat(
                                      value: '${userPosts.length}',
                                      label: 'Bài viết'),
                                  _ProfileStat(
                                      value: '${user.followersCount}',
                                      label: 'Người theo dõi'),
                                  _ProfileStat(
                                      value: '${user.followingCount}',
                                      label: 'Đang theo dõi'),
                                  _ProfileStat(
                                      value: '${user.tripsCount}',
                                      label: 'Chuyến đi'),
                                ],
                              ),
                              const SizedBox(height: 14),
                              Wrap(
                                spacing: 10,
                                runSpacing: 8,
                                children: [
                                  if (isOwn) ...[
                                    FilledButton.tonal(
                                      onPressed: () =>
                                          _openEditProfileModal(context, user),
                                      child: const Text('Chỉnh sửa hồ sơ'),
                                    ),
                                    OutlinedButton(
                                      onPressed: () => context.go('/settings'),
                                      child: const Text('Cài đặt'),
                                    ),
                                  ] else if (isBlocked) ...[
                                    FilledButton(
                                      onPressed: () => ref
                                          .read(v7StateProvider.notifier)
                                          .toggleBlockUser(user.id),
                                      child: const Text('Bỏ chặn'),
                                    ),
                                  ] else ...[
                                    FilledButton(
                                      style: (isFollowing || isRequested)
                                          ? FilledButton.styleFrom(
                                              backgroundColor: c.surfaceSubtle,
                                              foregroundColor: c.inkPrimary,
                                            )
                                          : null,
                                      onPressed: () async {
                                        if (!await ensureV7SignedIn(
                                            context, ref,
                                            actionLabel: 'theo dõi')) {
                                          return;
                                        }
                                        ref
                                            .read(v7StateProvider.notifier)
                                            .toggleFollow(user.id);
                                      },
                                      child: Text(isFollowing
                                          ? 'Đang theo dõi'
                                          : (isRequested
                                              ? 'Đã gửi yêu cầu'
                                              : 'Theo dõi')),
                                    ),
                                    OutlinedButton(
                                      onPressed: () => context.go('/inbox'),
                                      child: const Text('Nhắn tin'),
                                    ),
                                    OutlinedButton(
                                      style: OutlinedButton.styleFrom(
                                          foregroundColor: c.danger),
                                      onPressed: () => ref
                                          .read(v7StateProvider.notifier)
                                          .toggleBlockUser(user.id),
                                      child: const Text('Chặn'),
                                    ),
                                  ],
                                ],
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 18),
              if (isBlocked)
                V7EmptyStateCard(
                  icon: Icons.block_rounded,
                  title: 'Bạn đã chặn @${user.handle}',
                  description:
                      'Nội dung của tài khoản này đã được ẩn khỏi bảng tin và hồ sơ (BR-15).',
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
                Wrap(
                  spacing: 8,
                  children: [
                    ChoiceChip(
                      label: Text('Bài viết (${userPosts.length})'),
                      selected: _tab == 0,
                      onSelected: (_) => setState(() => _tab = 0),
                    ),
                    ChoiceChip(
                      label: Text('Lịch trình công khai (${userPubs.length})'),
                      selected: _tab == 1,
                      onSelected: (_) => setState(() => _tab = 1),
                    ),
                    ChoiceChip(
                      label: Text('Cẩm nang (${userGuides.length})'),
                      selected: _tab == 2,
                      onSelected: (_) => setState(() => _tab = 2),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                if (_tab == 0)
                  GridView.builder(
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    itemCount: userPosts.length,
                    gridDelegate:
                        const SliverGridDelegateWithFixedCrossAxisCount(
                      crossAxisCount: 3,
                      crossAxisSpacing: 12,
                      mainAxisSpacing: 12,
                      childAspectRatio: 1,
                    ),
                    itemBuilder: (ctx, i) {
                      final p = userPosts[i];
                      final m = p.media.isNotEmpty ? p.media.first : null;
                      return InkWell(
                        onTap: () => context.go('/post/${p.id}'),
                        child: Stack(
                          fit: StackFit.expand,
                          children: [
                            V7MediaImage(
                              assetPath: m?.assetPath ?? '',
                              isMissing: m?.isMissing ?? true,
                              borderRadius: BorderRadius.circular(12),
                            ),
                            if (p.primaryPlaceName != null)
                              Positioned(
                                left: 8,
                                bottom: 8,
                                right: 8,
                                child: V7PillBadge(
                                  icon: Icons.location_on_rounded,
                                  label: p.primaryPlaceName!,
                                  backgroundColor: Colors.black54,
                                  textColor: Colors.white,
                                ),
                              ),
                          ],
                        ),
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
                              description:
                                  'Các bản snapshot công khai sẽ hiển thị tại đây.',
                            ),
                          ]
                        : userPubs
                            .map((pub) => Padding(
                                  padding: const EdgeInsets.only(bottom: 12),
                                  child: V7TripAttachmentCard(
                                    title: pub.title,
                                    subtitle: pub.durationLabel,
                                    coverAsset: pub.coverAsset,
                                    ctaLabel: 'Mở Snapshot',
                                    onTap: () =>
                                        context.go('/publication/${pub.id}'),
                                  ),
                                ))
                            .toList(),
                  )
                else
                  Column(
                    children: userGuides.isEmpty
                        ? const [
                            V7EmptyStateCard(
                              icon: Icons.menu_book_outlined,
                              title: 'Chưa có cẩm nang nào',
                              description: 'Cẩm nang du lịch sẽ hiển thị tại đây.',
                            ),
                          ]
                        : userGuides
                            .map((g) => Padding(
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
                                      title: Text(g.title,
                                          style: const TextStyle(
                                              fontWeight: FontWeight.w700)),
                                      subtitle: Text(g.durationLabel),
                                    ),
                                  ),
                                ))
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

class _ProfileStat extends StatelessWidget {
  const _ProfileStat({required this.value, required this.label});

  final String value;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(value,
            style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
        const SizedBox(width: 4),
        Text(label, style: Theme.of(context).textTheme.bodyMedium),
      ],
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

class _V7SavedScreenState extends ConsumerState<V7SavedScreen> {
  String _selectedColId = 'all';
  final Set<String> _selectedPlaceIds = {};
  final TextEditingController _newColCtrl = TextEditingController();

  @override
  void dispose() {
    _newColCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(v7StateProvider);
    final c = context.v7;
    final items = _selectedColId == 'all'
        ? state.savedItems
        : state.savedItems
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
                      Text('Đã lưu & Bộ sưu tập (${state.savedItems.length})',
                          style: Theme.of(context).textTheme.headlineMedium),
                      Text(
                        'Chọn nhiều địa điểm đã lưu để tạo nhanh một chuyến đi mới (BR-18).',
                        style: Theme.of(context).textTheme.bodyMedium,
                      ),
                    ],
                  ),
                  if (_selectedPlaceIds.isNotEmpty)
                    FilledButton.icon(
                      icon: const Icon(Icons.luggage_rounded, size: 18),
                      label: Text(
                          'Tạo chuyến đi từ ${_selectedPlaceIds.length} địa điểm'),
                      onPressed: () async {
                        if (!await ensureV7SignedIn(context, ref,
                            actionLabel: 'tạo chuyến đi từ mục đã lưu')) {
                          return;
                        }
                        final places = _selectedPlaceIds
                            .map((id) => state.placeById(id))
                            .whereType<V7Place>()
                            .toList();
                        final tripId =
                            ref.read(v7StateProvider.notifier).createTrip(
                                  title:
                                      'Hành trình từ Đã lưu (${places.length} điểm)',
                                  destination: places.isNotEmpty
                                      ? places.first.region
                                      : 'Việt Nam',
                                  dateRangeLabel: 'Chưa chọn ngày',
                                  initialPlaces: places,
                                );
                        setState(() => _selectedPlaceIds.clear());
                        if (tripId != null && context.mounted) {
                          context.go('/trips/$tripId/planner');
                        }
                      },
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
                    label: Text('Tất cả (${state.savedItems.length})'),
                    selected: _selectedColId == 'all',
                    onSelected: (_) => setState(() => _selectedColId = 'all'),
                  ),
                  ...state.collections.map((col) {
                    final count = state.savedItems
                        .where((s) => s.collectionId == col.id)
                        .length;
                    return ChoiceChip(
                      label: Text('${col.name} ($count)'),
                      selected: _selectedColId == col.id,
                      onSelected: (_) =>
                          setState(() => _selectedColId = col.id),
                    );
                  }),
                  SizedBox(
                    width: 210,
                    height: 38,
                    child: TextField(
                      controller: _newColCtrl,
                      decoration: InputDecoration(
                        hintText: '+ Tạo bộ sưu tập...',
                        contentPadding: const EdgeInsets.symmetric(
                            horizontal: 12, vertical: 4),
                        suffixIcon: IconButton(
                          icon: const Icon(Icons.add_rounded, size: 18),
                          onPressed: () {
                            if (_newColCtrl.text.trim().isEmpty) return;
                            ref
                                .read(v7StateProvider.notifier)
                                .createCollection(_newColCtrl.text);
                            _newColCtrl.clear();
                          },
                        ),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              ListView.separated(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: items.length,
                separatorBuilder: (_, _) => const SizedBox(height: 10),
                itemBuilder: (ctx, i) {
                  final item = items[i];
                  final isPlace = item.kind == V7SavedKind.place &&
                      !item.isUnavailable;
                  final selected = _selectedPlaceIds.contains(item.targetId);

                  return V7SurfaceCard(
                    padding: const EdgeInsets.all(12),
                    color: item.isUnavailable ? c.surfaceSubtle : c.surface,
                    child: Row(
                      children: [
                        if (isPlace)
                          Checkbox(
                            value: selected,
                            onChanged: (v) => setState(() {
                              if (v == true) {
                                _selectedPlaceIds.add(item.targetId);
                              } else {
                                _selectedPlaceIds.remove(item.targetId);
                              }
                            }),
                          ),
                        V7MediaImage(
                          assetPath: item.thumbnailAsset,
                          isMissing: item.isUnavailable,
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
                                item.title,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  fontWeight: FontWeight.w700,
                                  color: item.isUnavailable
                                      ? c.inkMuted
                                      : c.inkPrimary,
                                ),
                              ),
                              Text(item.subtitle,
                                  style: TextStyle(
                                      fontSize: 12.5, color: c.inkSecondary)),
                            ],
                          ),
                        ),
                        if (!item.isUnavailable)
                          TextButton(
                            onPressed: () {
                              switch (item.kind) {
                                case V7SavedKind.place:
                                  context.go('/place/${item.targetId}');
                                  break;
                                case V7SavedKind.post:
                                  context.go('/post/${item.targetId}');
                                  break;
                                case V7SavedKind.guide:
                                  context.go('/guide/${item.targetId}');
                                  break;
                                case V7SavedKind.publication:
                                  context.go('/publication/${item.targetId}');
                                  break;
                              }
                            },
                            child: const Text('Mở >'),
                          )
                        else
                          const V7PillBadge(label: 'Không khả dụng'),
                      ],
                    ),
                  );
                },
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
  const V7InboxScreen({super.key});

  @override
  ConsumerState<V7InboxScreen> createState() => _V7InboxScreenState();
}

class _V7InboxScreenState extends ConsumerState<V7InboxScreen> {
  String _activeConvId = 'conv_trip_danang';
  final TextEditingController _msgCtrl = TextEditingController();

  @override
  void dispose() {
    _msgCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(v7StateProvider);
    final c = context.v7;
    final width = MediaQuery.sizeOf(context).width;
    final isDesktop = width >= 900;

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

    final activeConv = state.conversations.firstWhere(
      (cv) => cv.id == _activeConvId,
      orElse: () => state.conversations.first,
    );

    final threadList = V7SurfaceCard(
      padding: const EdgeInsets.all(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
            child: Text('Tin nhắn (${state.conversations.length})',
                style: Theme.of(context).textTheme.titleLarge),
          ),
          const Divider(height: 16),
          ...state.conversations.map((conv) {
            final selected = conv.id == activeConv.id;
            return Padding(
              padding: const EdgeInsets.only(bottom: 6),
              child: ListTile(
                selected: selected,
                selectedTileColor: c.accentSoft,
                shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12)),
                leading: V7Avatar(
                  assetPath: conv.avatarAsset,
                  fallbackInitial: conv.title,
                  size: 42,
                ),
                title: Text(conv.title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontWeight: FontWeight.w700)),
                subtitle: Text(
                  conv.messages.isNotEmpty ? conv.messages.last.body : '',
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
                  setState(() => _activeConvId = conv.id);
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

    final chatPane = V7SurfaceCard(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              V7Avatar(
                assetPath: activeConv.avatarAsset,
                fallbackInitial: activeConv.title,
                size: 40,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(activeConv.title,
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
              itemCount: activeConv.messages.length,
              itemBuilder: (ctx, i) {
                final m = activeConv.messages[i];
                final isMine = m.senderId == state.currentUserId;
                final sender = state.userById(m.senderId);
                final attachedTrip = m.attachedTripId != null
                    ? state.tripById(m.attachedTripId!)
                    : null;
                final attachedPub = m.attachedPublicationId != null
                    ? state.publicationById(m.attachedPublicationId!)
                    : null;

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
                        Text(m.body),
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
                            isRevoked: attachedPub.isRevoked,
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
                  children: [
                    SizedBox(width: 340, child: threadList),
                    const SizedBox(width: 18),
                    Expanded(child: chatPane),
                  ],
                )
              : Column(
                  children: [
                    SizedBox(height: 220, child: SingleChildScrollView(child: threadList)),
                    const SizedBox(height: 12),
                    Expanded(child: chatPane),
                  ],
                ),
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
