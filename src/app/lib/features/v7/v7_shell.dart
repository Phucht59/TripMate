import 'dart:async';
import 'dart:ui' as ui;

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:flutter_svg/flutter_svg.dart';

import 'v7_components.dart';
import 'v7_models.dart' show V7Place;
import 'v7_overlays.dart';
import 'v7_search_text.dart';
import 'v7_state.dart';
import 'v7_tokens.dart';

class V7Shell extends ConsumerStatefulWidget {
  const V7Shell({
    super.key,
    required this.location,
    required this.child,
  });

  final String location;
  final Widget child;

  @override
  ConsumerState<V7Shell> createState() => _V7ShellState();
}

class _V7ShellState extends ConsumerState<V7Shell> {
  final TextEditingController _searchCtrl = TextEditingController();
  PageStorageBucket _pageStorage = PageStorageBucket();
  bool _sidebarCollapsed = false;
  bool _notificationsOpen = false;

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  int _activeTab(Uri uri) {
    final path = uri.path;
    if (path.startsWith('/community') ||
        path.startsWith('/post') ||
        path == '/compose') {
      return 0;
    }
    if (path.startsWith('/today')) return 1;
    if (path.startsWith('/explore') ||
        path.startsWith('/search') ||
        path.startsWith('/place') ||
        path.startsWith('/guide')) {
      return 2;
    }
    if (path.startsWith('/trips') || path.startsWith('/publication')) return 3;
    if (path.startsWith('/saved')) return 4;
    if (path.startsWith('/inbox')) return 5;
    if (path.startsWith('/profile')) return 8;
    return path.startsWith('/settings') ? 9 : -1;
  }

  void _openCreateMenu(BuildContext context) {
    showDialog<void>(
      context: context,
      builder: (ctx) => Dialog(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(V7Radius.xl),
        ),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 380),
          child: Padding(
            padding: const EdgeInsets.all(V7Space.lg),
            child: SingleChildScrollView(child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text('Tạo mới',
                          style: Theme.of(ctx).textTheme.titleLarge),
                    ),
                    IconButton(
                      tooltip: 'Đóng',
                      onPressed: () => Navigator.of(ctx).pop(),
                      icon: const Icon(Icons.close_rounded),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                _CreateActionTile(
                  icon: Icons.add_location_alt_outlined,
                  title: 'Tạo chuyến đi mới',
                  subtitle: 'Lên kế hoạch theo ngày và mời bạn đồng hành',
                  highlight: true,
                  onTap: () {
                    Navigator.of(ctx).pop();
                    context.go('/trips/new');
                  },
                ),
                const SizedBox(height: 8),
                if (ref.read(v7LiveProvider) == null) ...[
                _CreateActionTile(
                  icon: Icons.edit_note_rounded,
                  title: 'Viết bài chia sẻ',
                  subtitle: 'Đăng ảnh nhiều địa điểm và đính kèm lịch trình',
                  onTap: () {
                    Navigator.of(ctx).pop();
                    context.go('/compose');
                  },
                ),
                const SizedBox(height: 8),
                _CreateActionTile(
                  icon: Icons.auto_awesome_outlined,
                  title: 'Tạo Story 24h',
                  subtitle: 'Chia sẻ khoảnh khắc ngắn trong chuyến đi',
                  onTap: () {
                    Navigator.of(ctx).pop();
                    showV7StoryComposerModal(context, ref);
                  },
                ),
                const SizedBox(height: 8),
                _CreateActionTile(
                  icon: Icons.menu_book_outlined,
                  title: 'Mở cẩm nang (Living Guide)',
                  subtitle: 'Đọc, đề xuất chỉnh sửa hoặc sao chép lịch trình',
                  onTap: () {
                    Navigator.of(ctx).pop();
                    final guide = ref.read(v7StateProvider).discoverableGuides.firstOrNull;
                    context.go(guide == null ? '/explore' : '/guide/${guide.id}');
                  },
                ),
                ],
              ],
            )),
          ),
        ),
      ),
    );
  }

  Future<void> _openNotificationsDialog(BuildContext context) async {
    if (_notificationsOpen) return;
    setState(() => _notificationsOpen = true);
    try {
      await showDialog<void>(
      context: context,
      builder: (ctx) => Consumer(
        builder: (ctx, ref, _) {
          final state = ref.watch(v7StateProvider);
          final compact = v7UsesPhoneLayout(MediaQuery.sizeOf(ctx).width);
          return Dialog(
            alignment: compact ? Alignment.center : Alignment.centerRight,
            insetPadding: const EdgeInsets.all(16),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(V7Radius.xl),
            ),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Padding(
                padding: const EdgeInsets.all(V7Space.lg),
                child: SingleChildScrollView(child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text('Thông báo',
                              style: Theme.of(ctx).textTheme.titleLarge),
                        ),
                        if (!state.isGuest)
                          TextButton(
                            onPressed: () => ref
                                .read(v7StateProvider.notifier)
                                .markAllNotificationsRead(),
                            child: const Text('Đánh dấu đã đọc'),
                          ),
                        IconButton(
                          tooltip: 'Đóng thông báo',
                          onPressed: () => Navigator.of(ctx).pop(),
                          icon: const Icon(Icons.close_rounded),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    if (state.isGuest)
                      const Padding(
                        padding: EdgeInsets.symmetric(vertical: 16),
                        child: Text(
                            'Đăng nhập để xem thông báo chuyến đi và tương tác cộng đồng.'),
                      )
                    else if (state.visibleNotifications.isEmpty)
                      const Padding(
                        padding: EdgeInsets.all(12),
                        child: Text('Bạn chưa có thông báo.'),
                      )
                    else
                      ...state.visibleNotifications.map((n) => ListTile(
                            contentPadding:
                                const EdgeInsets.symmetric(horizontal: 4),
                            leading: V7Avatar.user(
                              n.actorId == null ? null : state.userById(n.actorId!),
                              fallbackAsset: n.actorAvatar,
                              fallbackInitial: n.actorName,
                            ),
                            title: Text.rich(
                              TextSpan(
                                children: [
                                  TextSpan(
                                    text: '${n.actorName} ',
                                    style: const TextStyle(
                                        fontWeight: FontWeight.w700),
                                  ),
                                  TextSpan(text: n.message),
                                ],
                              ),
                              style: const TextStyle(fontSize: 13.5),
                            ),
                            subtitle: Text(n.timeLabel,
                                style: const TextStyle(fontSize: 12)),
                            trailing: n.isRead
                                ? null
                                : Container(
                                    width: 8,
                                    height: 8,
                                    decoration: BoxDecoration(
                                      color: ctx.v7.accent,
                                      shape: BoxShape.circle,
                                    ),
                                  ),
                            onTap: () {
                              ref.read(v7StateProvider.notifier).markNotificationRead(n.id);
                              Navigator.of(ctx).pop();
                              context.go(n.targetRoute);
                            },
                          )),
                  ],
                )),
              ),
            ),
          );
        },
      ),
      );
    } finally {
      if (mounted) setState(() => _notificationsOpen = false);
    }
  }

  void _openAccountMenu(BuildContext context) {
    final state = ref.read(v7StateProvider);
    showDialog<void>(
      context: context,
      builder: (ctx) => Dialog(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(V7Radius.xl),
        ),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 400),
          child: Padding(
            padding: const EdgeInsets.all(V7Space.lg),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      V7Avatar.user(
                        state.currentUser,
                        fallbackInitial: 'G',
                        size: 42,
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              state.currentUser?.displayName ?? 'Khách (Guest)',
                              style: Theme.of(ctx).textTheme.titleMedium,
                            ),
                            Text(
                              state.currentUser != null
                                  ? '@${state.currentUser!.handle}'
                                  : 'Chế độ xem công khai',
                              style: Theme.of(ctx).textTheme.bodyMedium,
                            ),
                          ],
                        ),
                      ),
                      IconButton(
                        tooltip: 'Đóng menu tài khoản',
                        onPressed: () => Navigator.of(ctx).pop(),
                        icon: const Icon(Icons.close_rounded),
                      ),
                    ],
                  ),
                  const Divider(height: 20),
                  ListTile(
                    leading: const _NavigationIcon(asset: 'search'),
                    title: const Text('Tìm kiếm'),
                    onTap: () {
                      Navigator.of(ctx).pop();
                      _openQuickSearchPopover(context);
                    },
                  ),
                  if (!state.isGuest)
                    ListTile(
                      dense: true,
                      leading: const Icon(Icons.person_outline_rounded),
                      title: const Text('Hồ sơ của tôi'),
                      onTap: () {
                        Navigator.of(ctx).pop();
                        context.go('/profile/${state.currentUser!.handle}');
                      },
                    ),
                  ListTile(
                    dense: true,
                    leading: const Icon(Icons.chat_bubble_outline_rounded),
                    title: const Text('Tin nhắn (Inbox)'),
                    trailing: state.unreadInboxCount > 0
                        ? V7PillBadge(
                            label: '${state.unreadInboxCount}',
                            backgroundColor: ctx.v7.accentSoft,
                            textColor: ctx.v7.accentInk,
                          )
                        : null,
                    onTap: () {
                      Navigator.of(ctx).pop();
                      context.go('/inbox');
                    },
                  ),
                  ListTile(
                    dense: true,
                    leading: const Icon(Icons.settings_outlined),
                    title: const Text('Cài đặt & Giao diện'),
                    onTap: () {
                      Navigator.of(ctx).pop();
                      context.go('/settings');
                    },
                  ),
                  if (ref.read(v7LiveProvider) != null) ...[
                    ListTile(
                      dense: true,
                      leading: const Icon(Icons.refresh_rounded),
                      title: const Text('Đồng bộ dữ liệu'),
                      onTap: () {
                        Navigator.of(ctx).pop();
                        unawaited(ref.read(v7StateProvider.notifier).refreshLive());
                      },
                    ),
                    ListTile(
                      dense: true,
                      leading: const Icon(Icons.logout_rounded),
                      title: const Text('Đăng xuất'),
                      onTap: () {
                        Navigator.of(ctx).pop();
                        final signOut = ref.read(v7SignOutProvider);
                        if (signOut != null) unawaited(signOut());
                      },
                    ),
                  ] else ...[
                  ListTile(
                    dense: true,
                    leading: const Icon(Icons.palette_outlined),
                    title: const Text('Thư viện Design System (Gallery)'),
                    onTap: () {
                      Navigator.of(ctx).pop();
                      context.go('/gallery');
                    },
                  ),
                  if (state.currentUser?.isModerator == true)
                    ListTile(
                      dense: true,
                      leading: Icon(Icons.shield_outlined, color: ctx.v7.accent),
                      title: const Text('Hàng đợi Kiểm duyệt (Ops)'),
                      onTap: () {
                        Navigator.of(ctx).pop();
                        context.go('/ops');
                      },
                    ),
                  ListTile(
                    dense: true,
                    leading: const Icon(Icons.login_rounded),
                    title: Text(state.isGuest
                        ? 'Đăng nhập / Đăng ký'
                        : 'Màn hình Xác thực (Auth)'),
                    onTap: () {
                      Navigator.of(ctx).pop();
                      context.go('/auth');
                    },
                  ),
                  if (const bool.fromEnvironment('TRIPMATE_V71_QA')) ...[
                  const Divider(height: 20),
                  Text(
                    'Chuyển tài khoản kiểm thử quyền (BR-03)',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: ctx.v7.inkSecondary,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      _RoleChip(
                        label: 'Owner (@phuc)',
                        selected: state.currentUserId == 'u_phuc',
                        onTap: () {
                          ref
                              .read(v7StateProvider.notifier)
                              .switchAccount('u_phuc');
                          Navigator.of(ctx).pop();
                        },
                      ),
                      _RoleChip(
                        label: 'Editor (@minhduc)',
                        selected: state.currentUserId == 'u_minhduc',
                        onTap: () {
                          ref
                              .read(v7StateProvider.notifier)
                              .switchAccount('u_minhduc');
                          Navigator.of(ctx).pop();
                        },
                      ),
                      _RoleChip(
                        label: 'Viewer (@thu.ha)',
                        selected: state.currentUserId == 'u_thuha',
                        onTap: () {
                          ref
                              .read(v7StateProvider.notifier)
                              .switchAccount('u_thuha');
                          Navigator.of(ctx).pop();
                        },
                      ),
                      _RoleChip(
                        label: 'Visitor (@lananh)',
                        selected: state.currentUserId == 'u_lananh',
                        onTap: () {
                          ref
                              .read(v7StateProvider.notifier)
                              .switchAccount('u_lananh');
                          Navigator.of(ctx).pop();
                        },
                      ),
                      _RoleChip(
                        label: 'Moderator',
                        selected: state.currentUserId == 'u_mod',
                        onTap: () {
                          ref
                              .read(v7StateProvider.notifier)
                              .switchAccount('u_mod');
                          Navigator.of(ctx).pop();
                        },
                      ),
                      _RoleChip(
                        label: 'Guest',
                        selected: state.isGuest,
                        onTap: () {
                          ref.read(v7StateProvider.notifier).switchAccount(null);
                          Navigator.of(ctx).pop();
                        },
                      ),
                    ],
                  ),
                  ],
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  void _openQuickSearchPopover(BuildContext context) {
    final ctrl = TextEditingController(text: _searchCtrl.text);
    final placeTerms = Expando<List<String>>();
    showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setState) {
          final state = ref.read(v7StateProvider);
          final q = normalizeV7Search(ctrl.text);
          bool matches(V7Place place) {
            final terms = placeTerms[place] ??= [
              normalizeV7Search(place.name),
              normalizeV7Search(place.region),
              normalizeV7Search(place.country),
            ];
            return terms.any((term) => term.contains(q));
          }
          final matchedPlaces = state.places
              .where((place) => q.isEmpty || matches(place))
              .take(4)
              .toList();

          return Dialog(
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(V7Radius.xl),
            ),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 480),
              child: Padding(
                padding: const EdgeInsets.all(V7Space.lg),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    TextField(
                      autofillHints: null,
                      controller: ctrl,
                      autofocus: true,
                      decoration: InputDecoration(
                        prefixIcon: const Icon(Icons.search_rounded),
                        hintText: 'Tìm địa điểm, chuyến đi, cẩm nang...',
                        suffixIcon: IconButton(
                          tooltip: 'Tìm tất cả',
                          icon: const Icon(Icons.arrow_forward_rounded),
                          onPressed: () {
                            final query = ctrl.text.trim();
                            _searchCtrl.text = query;
                            Navigator.of(ctx).pop();
                            context.go('/search?q=${Uri.encodeComponent(query)}');
                          },
                        ),
                      ),
                      onChanged: (_) => setState(() {}),
                      onSubmitted: (val) {
                        _searchCtrl.text = val.trim();
                        Navigator.of(ctx).pop();
                        context.go(
                            '/search?q=${Uri.encodeComponent(val.trim())}');
                      },
                    ),
                    const SizedBox(height: 12),
                    Text('Gợi ý nhanh',
                        style: Theme.of(ctx).textTheme.labelSmall),
                    const SizedBox(height: 6),
                    if (matchedPlaces.isEmpty)
                      const Text('Chưa có địa điểm phù hợp.'),
                    ...matchedPlaces.map((p) => ListTile(
                          dense: true,
                          contentPadding: EdgeInsets.zero,
                          leading: V7MediaImage(
                            assetPath: p.coverAsset,
                            isMissing: p.isMissingMedia,
                            width: 40,
                            height: 40,
                            borderRadius: BorderRadius.circular(8),
                          ),
                          title: Text(p.name,
                              style:
                                  const TextStyle(fontWeight: FontWeight.w600)),
                          subtitle: Text('${p.region}, ${p.country}'),
                          onTap: () {
                            Navigator.of(ctx).pop();
                            context.go('/place/${p.id}');
                          },
                        )),
                    const SizedBox(height: 8),
                    Align(
                      alignment: Alignment.centerRight,
                      child: TextButton(
                        onPressed: () {
                          final query = ctrl.text.trim();
                          Navigator.of(ctx).pop();
                          context
                              .go('/search?q=${Uri.encodeComponent(query)}');
                        },
                        child: const Text('Xem tất cả kết quả >'),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    ).whenComplete(ctrl.dispose);
  }

  @override
  Widget build(BuildContext context) {
    final c = context.v7;
    ref.watch(v7StateProvider.select((s) => (
      s.currentUser,
      s.isVietnamese,
      s.unreadInboxCount,
      s.unreadNotificationsCount,
      s.simulateOffline,
      s.simulateMutationError,
    )));
    ref.listen(v7StateProvider.select((s) => s.currentUserId), (_, _) {
      _searchCtrl.clear();
      setState(() => _pageStorage = PageStorageBucket());
    });
    final state = ref.read(v7StateProvider);
    final width = MediaQuery.sizeOf(context).width;
    final phone = v7UsesPhoneLayout(width);

    ref.listen(
      v7StateProvider.select((s) => (s.currentUserId, s.toastMessage)),
      (previous, next) {
        final (userId, message) = next;
        final messenger = ScaffoldMessenger.of(context);
        if (previous?.$1 != userId) {
          messenger.clearSnackBars();
          messenger.removeCurrentSnackBar();
        }
        if (message != null && message.isNotEmpty) {
          messenger.showSnackBar(
            SnackBar(
              content: Text(message),
              behavior: SnackBarBehavior.floating,
              duration: const Duration(seconds: 3),
            ),
          );
          Future.microtask(() {
            if (!mounted) return;
            final state = ref.read(v7StateProvider);
            if (state.currentUserId == userId && state.toastMessage == message) {
              ref.read(v7StateProvider.notifier).clearToast();
            }
          });
        }
      },
    );

    final feedPostOpen = widget.location.startsWith('/community/post/');
    final immersive = phone &&
        (widget.location.startsWith('/post/') ||
            feedPostOpen ||
            widget.location.startsWith('/inbox') ||
            widget.location.startsWith('/compose'));

    Widget behindPost(Widget child) => Stack(
      children: [
        ExcludeFocus(
          excluding: feedPostOpen,
          child: ExcludeSemantics(excluding: feedPostOpen, child: child),
        ),
        if (feedPostOpen)
          Positioned.fill(
            child: GestureDetector(
              excludeFromSemantics: true,
              onTap: () => context.pop(),
              child: const ColoredBox(color: Colors.black54),
            ),
          ),
      ],
    );

    final uri = Uri.parse(widget.location);
    final activeTab = _activeTab(uri);
    final focusLayout = activeTab == 5 ||
        uri.path.endsWith('/planner') ||
        uri.path.endsWith('/expenses') ||
        uri.queryParameters['tab'] == 'expenses';
    final collapsed = _sidebarCollapsed ||
        _notificationsOpen ||
        focusLayout ||
        width < TripMateTokens.sidebarExpandedBreakpoint;
    final mobileNav = phone && !immersive;
    final safeBottom = MediaQuery.paddingOf(context).bottom;

    return Scaffold(
      backgroundColor: c.canvas,
      body: Row(
        children: [
          if (!phone)
            SizedBox(
              key: const ValueKey('tripmate-desktop-navigation'),
              height: double.infinity,
              child: behindPost(_buildSidebar(context, state, collapsed, activeTab)),
            ),
          Expanded(
            key: const ValueKey('tripmate-route-content'),
            child: Column(
              children: [
                if (mobileNav) _buildMobileTopBar(context, state),
          if (state.simulateOffline || state.simulateMutationError)
            behindPost(Container(
              width: double.infinity,
              color: state.simulateOffline ? c.warningSoft : c.dangerSoft,
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(
                    state.simulateOffline
                        ? Icons.wifi_off_rounded
                        : Icons.error_outline_rounded,
                    size: 16,
                    color: state.simulateOffline ? c.warning : c.danger,
                  ),
                  const SizedBox(width: 8),
                  Flexible(
                    child: Text(
                      state.simulateOffline
                          ? 'Đang mô phỏng ngoại tuyến — hiển thị dữ liệu cục bộ, tác vụ gửi mới sẽ chờ kết nối.'
                          : 'Đang mô phỏng lỗi thao tác (Retry test) — gửi bình luận/tin nhắn sẽ hiện nút Thử lại.',
                      style: TextStyle(
                        fontSize: 12.5,
                        fontWeight: FontWeight.w600,
                        color: state.simulateOffline ? c.warning : c.danger,
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  TextButton(
                    onPressed: () {
                      ref
                          .read(v7StateProvider.notifier)
                          .setSimulateOffline(false);
                      ref
                          .read(v7StateProvider.notifier)
                          .setSimulateMutationError(false);
                    },
                    child: const Text('Tắt mô phỏng'),
                  ),
                ],
              ),
            )),

                Expanded(
                  key: const ValueKey('tripmate-route-stack'),
                  child: Stack(
                    children: [
                      Positioned.fill(
                        bottom: mobileNav ? 96 + safeBottom : 0,
                        child: Center(
                          child: ConstrainedBox(
                            constraints: BoxConstraints(
                              maxWidth: phone ? v7PhoneContentWidth : double.infinity,
                            ),
                            child: SizedBox.expand(
                              child: ClipRect(
                                child: PageStorage(
                                  bucket: _pageStorage,
                                  child: widget.child,
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                      if (mobileNav)
                        Positioned(
                          left: 8,
                          right: 8,
                          bottom: 12 + safeBottom,
                          child: _buildMobileBottomNav(context, activeTab),
                        ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  static const _tabs = [
    ('Cộng đồng', 'community', '/community'),
    ('Hôm nay', 'home', '/today'),
    ('Khám phá', 'explore', '/explore'),
    ('Chuyến đi', 'journey', '/trips'),
    ('Đã lưu', 'bookmark', '/saved'),
  ];

  Widget _buildSidebar(
    BuildContext context,
    V7AppState state,
    bool collapsed,
    int activeTab,
  ) {
    final c = context.v7;
    final compactContext = activeTab == 5 ||
        Uri.parse(widget.location).path.endsWith('/planner') ||
        Uri.parse(widget.location).path.endsWith('/expenses') ||
        Uri.parse(widget.location).queryParameters['tab'] == 'expenses' ||
        _notificationsOpen ||
        MediaQuery.sizeOf(context).width < TripMateTokens.sidebarExpandedBreakpoint;
    return AnimatedContainer(
      key: const ValueKey('tripmate-sidebar'),
      duration: V7Motion.overlay(context),
      curve: V7Motion.standard,
      width: collapsed
          ? TripMateTokens.sidebarCollapsedWidth
          : TripMateTokens.sidebarExpandedWidth,
      decoration: BoxDecoration(
        color: c.sidebar,
        border: Border(right: BorderSide(color: c.border)),
      ),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final compact = constraints.maxWidth < 208;
          Widget item(int index, String label, Widget icon, VoidCallback onTap, {int badge = 0}) {
            return _SidebarItem(
              label: label,
              icon: icon,
              compact: compact,
              selected: index == activeTab,
              badge: badge,
              onTap: onTap,
            );
          }

          return SafeArea(
            right: false,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(10, 12, 10, 12),
              children: [
                if (!compact)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: Row(
                      children: [
                        Expanded(
                          child: TextButton(
                            onPressed: () => context.go('/community'),
                            child: const V7BrandMark(),
                          ),
                        ),
                        IconButton(
                          tooltip: 'Thu gọn điều hướng',
                          onPressed: () => setState(() => _sidebarCollapsed = true),
                          icon: const Icon(Icons.menu_open_rounded),
                        ),
                      ],
                    ),
                  )
                else ...[
                  IconButton(
                    tooltip: 'TripMate',
                    onPressed: () => context.go('/community'),
                    icon: const V7BrandMark(compact: true),
                  ),
                  IconButton(
                    tooltip: 'Mở rộng điều hướng',
                    onPressed: compactContext
                        ? null
                        : () => setState(() => _sidebarCollapsed = false),
                    icon: const Icon(Icons.menu_rounded),
                  ),
                  const SizedBox(height: 8),
                ],
                for (final (index, (label, asset, route)) in _tabs.indexed)
                  item(index, label, _NavigationIcon(asset: asset, selected: index == activeTab),
                      () => context.go(route)),
                item(5, 'Tin nhắn', const _NavigationIcon(asset: 'message'),
                    () => context.go('/inbox'), badge: state.unreadInboxCount),
                item(6, 'Thông báo', const Icon(Icons.notifications_none_rounded, size: 22),
                    () => _openNotificationsDialog(context), badge: state.unreadNotificationsCount),
                item(7, 'Tạo', const _NavigationIcon(asset: 'compose'),
                    () => _openCreateMenu(context)),
                item(8, 'Hồ sơ', const Icon(Icons.account_circle_outlined, size: 22),
                    () => context.go('/profile/me')),
                item(9, 'Xem thêm', const Icon(Icons.more_horiz_rounded, size: 22),
                    () => _openAccountMenu(context)),
              ],
            ),
          );
        },
      ),
    );
  }

  Widget _buildMobileTopBar(BuildContext context, V7AppState state) {
    final c = context.v7;
    return ColoredBox(
      color: c.sidebar,
      child: SafeArea(
        bottom: false,
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: v7PhoneContentWidth),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              child: Row(
                children: [
                  Expanded(
                    child: Align(
                      alignment: Alignment.centerLeft,
                      child: TextButton(
                        onPressed: () => context.go('/community'),
                        child: V7BrandMark(
                          compact: MediaQuery.textScalerOf(context).scale(19) > 28,
                        ),
                      ),
                    ),
                  ),
                  IconButton(
                    tooltip: 'Tạo mới',
                    icon: const _NavigationIcon(asset: 'compose'),
                    onPressed: () => _openCreateMenu(context),
                  ),
                  _BadgeIconButton(
                    tooltip: 'Tin nhắn',
                    icon: const _NavigationIcon(asset: 'message'),
                    badgeCount: state.unreadInboxCount,
                    onTap: () => context.go('/inbox'),
                  ),
                  _BadgeIconButton(
                    tooltip: 'Thông báo',
                    icon: const Icon(Icons.notifications_none_rounded, size: 22),
                    badgeCount: state.unreadNotificationsCount,
                    onTap: () => _openNotificationsDialog(context),
                  ),
                  IconButton(
                    tooltip: 'Tài khoản @${state.currentUser?.handle ?? 'guest'}',
                    onPressed: () => _openAccountMenu(context),
                    icon: V7Avatar.user(state.currentUser, fallbackInitial: 'G', size: 28),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildMobileBottomNav(BuildContext context, int activeTab) {
    final c = context.v7;
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 440),
        child: _NavigationGlass(
          blur: true,
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 4),
            child: Row(
              children: [
                for (final (index, (label, asset, route)) in _tabs.indexed)
                  Expanded(
                    child: Semantics(
                      selected: index == activeTab,
                      button: true,
                      child: Material(
                        type: MaterialType.transparency,
                        child: InkWell(
                          borderRadius: BorderRadius.circular(30),
                          onTap: () => context.go(route),
                          child: ConstrainedBox(
                            constraints: const BoxConstraints(minHeight: 44),
                            child: Padding(
                              padding: const EdgeInsets.symmetric(horizontal: 2, vertical: 4),
                              child: Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  _NavigationIcon(asset: asset, selected: index == activeTab),
                                  const SizedBox(height: 2),
                                  Text(
                                    label,
                                    textAlign: TextAlign.center,
                                    style: TextStyle(
                                      fontSize: 10,
                                      height: 1.05,
                                      fontWeight: index == activeTab ? FontWeight.w700 : FontWeight.w500,
                                      color: index == activeTab ? c.accentInk : c.inkPrimary,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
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

class _NavigationGlass extends StatelessWidget {
  const _NavigationGlass({required this.child, this.blur = false});

  final Widget child;
  final bool blur;

  @override
  Widget build(BuildContext context) {
    final c = context.v7;
    final effects = !MediaQuery.disableAnimationsOf(context) &&
        !MediaQuery.highContrastOf(context);
    final radius = BorderRadius.circular(V7Radius.pill);
    final surface = DecoratedBox(
      decoration: BoxDecoration(
        color: effects ? c.glassFill : c.glassFillStrong,
        borderRadius: radius,
        border: Border.all(color: c.glassSpecularRim),
      ),
      child: child,
    );
    if (!blur || !effects) return surface;
    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: radius,
        border: Border.all(color: c.border),
        boxShadow: c.cardShadow,
      ),
      child: ClipRRect(
        borderRadius: radius,
        child: BackdropFilter(
          filter: ui.ImageFilter.blur(
            sigmaX: TripMateTokens.glassBlurSigma,
            sigmaY: TripMateTokens.glassBlurSigma,
          ),
          child: surface,
        ),
      ),
    );
  }
}

class _NavigationIcon extends StatelessWidget {
  const _NavigationIcon({required this.asset, this.selected = false});

  final String asset;
  final bool selected;

  @override
  Widget build(BuildContext context) {
    final path = selected ? 'selected/$asset' : asset;
    final c = context.v7;
    return SvgPicture.asset(
      'assets/afterglow/icons/$path.svg',
      width: 22,
      height: 22,
      excludeFromSemantics: true,
      colorFilter: ColorFilter.mode(
        selected ? c.accentInk : c.inkSecondary,
        BlendMode.srcIn,
      ),
    );
  }
}

class _SidebarItem extends StatelessWidget {
  const _SidebarItem({
    required this.label,
    required this.icon,
    required this.compact,
    required this.selected,
    required this.badge,
    required this.onTap,
  });

  final String label;
  final Widget icon;
  final bool compact;
  final bool selected;
  final int badge;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.v7;
    final foreground = selected ? c.accentInk : c.inkPrimary;
    final tile = Material(
      color: selected ? c.accentSoft : Colors.transparent,
      borderRadius: BorderRadius.circular(V7Radius.pill),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(V7Radius.pill),
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 44),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
            child: Row(
              mainAxisAlignment: compact ? MainAxisAlignment.center : MainAxisAlignment.start,
              children: [
                if (badge > 0)
                  Badge(backgroundColor: c.accent, child: icon)
                else
                  icon,
                if (!compact) ...[
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(label, style: TextStyle(color: foreground, fontWeight:
                        selected ? FontWeight.w700 : FontWeight.w500)),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
    return Tooltip(
      message: badge > 0 ? '$label ($badge)' : label,
      waitDuration: const Duration(milliseconds: 200),
      excludeFromSemantics: true,
      child: Semantics(
        label: badge > 0 ? '$label ($badge)' : label,
        selected: selected,
        child: selected ? _NavigationGlass(child: tile) : tile,
      ),
    );
  }
}

class _BadgeIconButton extends StatelessWidget {
  const _BadgeIconButton({
    required this.tooltip,
    required this.icon,
    required this.badgeCount,
    required this.onTap,
  });

  final String tooltip;
  final Widget icon;
  final int badgeCount;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.v7;
    return Stack(
        clipBehavior: Clip.none,
        children: [
          IconButton(
            tooltip: tooltip,
            onPressed: onTap,
            icon: icon,
          ),
          if (badgeCount > 0)
            Positioned(
              right: 6,
              top: 6,
              child: ExcludeSemantics(child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                decoration: BoxDecoration(
                  color: c.accent,
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  badgeCount > 9 ? '9+' : '$badgeCount',
                  style: TextStyle(
                    color: c.onAccent,
                    fontSize: 10,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              )),
            ),
        ],
    );
  }
}

class _CreateActionTile extends StatelessWidget {
  const _CreateActionTile({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
    this.highlight = false,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;
  final bool highlight;

  @override
  Widget build(BuildContext context) {
    final c = context.v7;
    return Material(
      color: highlight ? c.accentSoft : c.surfaceSubtle,
      borderRadius: BorderRadius.circular(V7Radius.md),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(V7Radius.md),
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Row(
            children: [
              Icon(icon, color: highlight ? c.accentInk : c.inkPrimary),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: TextStyle(
                        fontWeight: FontWeight.w700,
                        color: highlight ? c.accentInk : c.inkPrimary,
                      ),
                    ),
                    Text(
                      subtitle,
                      style: TextStyle(fontSize: 12.5, color: c.inkSecondary),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _RoleChip extends StatelessWidget {
  const _RoleChip({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return ChoiceChip(
      label: Text(label, style: const TextStyle(fontSize: 12)),
      selected: selected,
      onSelected: (_) => onTap(),
    );
  }
}
