import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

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
  final _createAnchor = GlobalKey();
  final _notificationsAnchor = GlobalKey();
  final _accountAnchor = GlobalKey();
  PageStorageBucket _pageStorage = PageStorageBucket();
  late final _desktopTab = ValueNotifier(_desktopTabIndex(widget.location));
  late final _desktopTopNav = ValueListenableBuilder<int>(
    valueListenable: _desktopTab,
    builder: (_, activeIndex, _) => Consumer(
      builder: (context, ref, _) {
        ref.watch(v7StateProvider.select((state) => (
          state.currentUser,
          state.isVietnamese,
          state.unreadInboxCount,
          state.unreadNotificationsCount,
        )));
        return _buildDesktopTopNav(
          context,
          ref.read(v7StateProvider),
          MediaQuery.sizeOf(context).width,
          activeIndex,
        );
      },
    ),
  );

  @override
  void didUpdateWidget(V7Shell oldWidget) {
    super.didUpdateWidget(oldWidget);
    _desktopTab.value = _desktopTabIndex(widget.location);
  }

  @override
  void dispose() {
    _desktopTab.dispose();
    _searchCtrl.dispose();
    super.dispose();
  }

  int _desktopTabIndex(String loc) {
    if (loc.startsWith('/explore') ||
        loc.startsWith('/search') ||
        loc.startsWith('/place') ||
        loc.startsWith('/guide')) {
      return 1;
    }
    if (loc.startsWith('/trips') || loc.startsWith('/publication')) return 2;
    if (loc.startsWith('/community') ||
        loc.startsWith('/post') ||
        loc.startsWith('/compose')) {
      return 3;
    }
    if (loc.startsWith('/saved')) return 4;
    return loc.startsWith('/today') ? 0 : -1;
  }

  int _mobileTabIndex(String loc) {
    if (loc.startsWith('/explore') ||
        loc.startsWith('/search') ||
        loc.startsWith('/place') ||
        loc.startsWith('/guide')) {
      return 1;
    }
    if (loc.startsWith('/trips') ||
        loc.startsWith('/publication') ||
        loc.startsWith('/today')) {
      return 2;
    }
    if (loc.startsWith('/saved')) return 3;
    if (loc.startsWith('/profile') ||
        loc.startsWith('/settings') ||
        loc.startsWith('/ops')) {
      return 4;
    }
    return 0; // Community
  }

  EdgeInsets? _utilityInsets(BuildContext context, GlobalKey anchor) {
    final size = MediaQuery.sizeOf(context);
    final box = anchor.currentContext?.findRenderObject();
    if (v7UsesPhoneLayout(size.width) || box is! RenderBox || !box.hasSize) return null;
    final bottomRight = box.localToGlobal(box.size.bottomRight(Offset.zero));
    return EdgeInsets.fromLTRB(
      12, bottomRight.dy + 8, (size.width - bottomRight.dx).clamp(12, size.width - 12), 12,
    );
  }

  void _openCreateMenu(BuildContext context) {
    final insets = _utilityInsets(context, _createAnchor);
    showDialog<void>(
      context: context,
      barrierColor: insets == null ? null : Colors.transparent,
      builder: (ctx) => Dialog(
        alignment: insets == null ? Alignment.center : Alignment.topRight,
        insetPadding: insets,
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

  void _openNotificationsDialog(BuildContext context) {
    final insets = _utilityInsets(context, _notificationsAnchor);
    showDialog<void>(
      context: context,
      barrierColor: insets == null ? null : Colors.transparent,
      builder: (ctx) => Consumer(
        builder: (ctx, ref, _) {
          final state = ref.watch(v7StateProvider);
          return Dialog(
            alignment: insets == null ? Alignment.center : Alignment.topRight,
            insetPadding: insets,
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
  }

  void _openAccountMenu(BuildContext context) {
    final state = ref.read(v7StateProvider);
    final insets = _utilityInsets(context, _accountAnchor);
    showDialog<void>(
      context: context,
      barrierColor: insets == null ? null : Colors.transparent,
      builder: (ctx) => Dialog(
        alignment: insets == null ? Alignment.center : Alignment.topRight,
        insetPadding: insets,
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
    );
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

    return Scaffold(
      backgroundColor: c.canvas,
      body: Column(
        children: [
          if (!immersive)
            if (phone)
              _buildMobileTopBar(context, state)
            else
              behindPost(_desktopTopNav),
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
            key: const ValueKey('tripmate-route-content'),
            child: Center(
              child: ConstrainedBox(
                constraints: BoxConstraints(
                  maxWidth: phone ? v7PhoneContentWidth : double.infinity,
                ),
                child: SizedBox.expand(
                  child: ClipRect(
                    child: PageStorage(bucket: _pageStorage, child: widget.child),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
      bottomNavigationBar: phone && !immersive
          ? _buildMobileBottomNav(context, state)
          : null,
    );
  }

  /// Desktop Top Navigation strictly matching 00-today-approved-direction.png:
  /// Logo | Today | Explore | Trips | Community | Saved | Search | + | Inbox | Bell | Avatar
  Widget _buildDesktopTopNav(
      BuildContext context, V7AppState state, double width, int activeIdx) {
    final c = context.v7;
    final compactSearch = width < 1180;
    final isVi = state.isVietnamese;

    final tabs = [
      (Icons.home_outlined, Icons.home_rounded, v7T(isVi, 'Today', 'Today'), '/today'),
      (Icons.explore_outlined, Icons.explore_rounded, v7T(isVi, 'Explore', 'Explore'), '/explore'),
      (Icons.luggage_outlined, Icons.luggage_rounded, v7T(isVi, 'Trips', 'Trips'), '/trips'),
      (Icons.people_outline_rounded, Icons.people_rounded, v7T(isVi, 'Community', 'Community'), '/community'),
      (Icons.bookmark_border_rounded, Icons.bookmark_rounded, v7T(isVi, 'Saved', 'Saved'), '/saved'),
    ];

    return Container(
      height: 66,
      decoration: BoxDecoration(
        color: c.surface,
        border: Border(bottom: BorderSide(color: c.border)),
      ),
      alignment: Alignment.center,
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: V7Space.maxContentWidth),
        child: Padding(
          padding: EdgeInsets.symmetric(horizontal: width < 1180 ? 14 : 24),
          child: Row(
            children: [
              InkWell(
                onTap: () => context.go('/today'),
                borderRadius: BorderRadius.circular(10),
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 4),
                  child: V7BrandMark(compact: width < 1120),
                ),
              ),
              SizedBox(width: width < 1180 ? 10 : 20),
              // Primary horizontal navigation tabs
              Flexible(
                child: SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      for (var i = 0; i < tabs.length; i++)
                        Padding(
                          padding: const EdgeInsets.only(right: 4),
                          child: _TopNavPill(
                            icon: activeIdx == i ? tabs[i].$2 : tabs[i].$1,
                            label: tabs[i].$3,
                            active: activeIdx == i,
                            onTap: () => context.go(tabs[i].$4),
                          ),
                        ),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: 12),
              // Reserve search space so the tab row can use all remaining width.
              SizedBox(
                width: compactSearch ? 180 : 250,
                height: 40,
                child: InkWell(
                  onTap: () => _openQuickSearchPopover(context),
                  borderRadius: BorderRadius.circular(V7Radius.pill),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    decoration: BoxDecoration(
                      color: c.surfaceSubtle,
                      borderRadius: BorderRadius.circular(V7Radius.pill),
                      border: Border.all(color: c.border),
                    ),
                    child: Row(
                      children: [
                        Icon(Icons.search_rounded,
                            size: 18, color: c.inkSecondary),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            v7T(isVi, 'Tìm địa điểm, chuyến đi, cẩm nang...',
                                'Search places, trips, guides...'),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style:
                                TextStyle(fontSize: 13, color: c.inkMuted),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              // Create (+) button
              Tooltip(
                key: _createAnchor,
                message: 'Tạo mới',
                child: InkWell(
                  onTap: () => _openCreateMenu(context),
                  borderRadius: BorderRadius.circular(999),
                  child: Container(
                    width: 38,
                    height: 38,
                    decoration: BoxDecoration(
                      color: c.accent,
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(Icons.add_rounded,
                        color: Colors.white, size: 22),
                  ),
                ),
              ),
              const SizedBox(width: 4),
              // Inbox utility icon
              _BadgeIconButton(
                tooltip: 'Tin nhắn (Inbox)',
                icon: Icons.chat_bubble_outline_rounded,
                badgeCount: state.unreadInboxCount,
                onTap: () => context.go('/inbox'),
              ),
              // Notifications bell
              _BadgeIconButton(
                key: _notificationsAnchor,
                tooltip: 'Thông báo',
                icon: Icons.notifications_none_rounded,
                badgeCount: state.unreadNotificationsCount,
                onTap: () => _openNotificationsDialog(context),
              ),
              const SizedBox(width: 6),
              // Account Avatar
              Tooltip(
                key: _accountAnchor,
                message: state.currentUser != null
                    ? '${state.currentUser!.displayName} (@${state.currentUser!.handle})'
                    : 'Khách (Guest)',
                child: InkWell(
                  onTap: () => _openAccountMenu(context),
                  borderRadius: BorderRadius.circular(999),
                  child: Semantics(
                    label: 'Tài khoản @${state.currentUser?.handle ?? 'guest'}',
                    button: true,
                    excludeSemantics: true,
                    child: V7Avatar.user(
                      state.currentUser,
                      fallbackInitial: 'G',
                      size: 36,
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildMobileTopBar(BuildContext context, V7AppState state) {
    final c = context.v7;
    final isFeed = widget.location.startsWith('/community');
    final compactBrand = MediaQuery.textScalerOf(context).scale(19) > 28;
    return SafeArea(
      bottom: false,
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: c.surface,
          border: Border(bottom: BorderSide(color: c.border)),
        ),
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: v7PhoneContentWidth),
            child: SizedBox(
              height: 56,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 8),
                child: Row(
                  children: [
                    IconButton(
                      tooltip: 'Tài khoản @${state.currentUser?.handle ?? 'guest'}',
                      onPressed: () => _openAccountMenu(context),
                      icon: V7Avatar.user(state.currentUser, fallbackInitial: 'G', size: 30),
                    ),
                    Expanded(
                      child: Align(
                        alignment: Alignment.centerLeft,
                        child: isFeed && !compactBrand
                            ? Text('TripMate',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: Theme.of(context).textTheme.titleLarge?.copyWith(
                                  color: c.accentInk,
                                  fontWeight: FontWeight.w800,
                                ))
                            : IconButton(
                                tooltip: 'Today',
                                onPressed: () => context.go('/today'),
                                icon: const V7BrandMark(compact: true),
                              ),
                      ),
                    ),
                    if (!isFeed)
                      IconButton(
                        tooltip: 'Tìm kiếm',
                        visualDensity: VisualDensity.compact,
                        icon: const Icon(Icons.search_rounded),
                        onPressed: () => _openQuickSearchPopover(context),
                      ),
                    IconButton(
                      tooltip: 'Tạo mới',
                      icon: Icon(Icons.add_box_rounded, color: c.accent),
                      onPressed: () => _openCreateMenu(context),
                    ),
                    _BadgeIconButton(
                      tooltip: 'Thông báo',
                      icon: Icons.notifications_none_rounded,
                      badgeCount: state.unreadNotificationsCount,
                      onTap: () => _openNotificationsDialog(context),
                    ),
                    _BadgeIconButton(
                      tooltip: 'Tin nhắn',
                      icon: Icons.send_outlined,
                      badgeCount: state.unreadInboxCount,
                      onTap: () => context.go('/inbox'),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  /// Mobile Bottom Navigation in exact V7 spec order:
  /// Community · Explore · Trips · Saved · Profile (Saved is NEVER replaced by +)
  Widget _buildMobileBottomNav(BuildContext context, V7AppState state) {
    final c = context.v7;
    final idx = _mobileTabIndex(widget.location);
    return ColoredBox(
      color: c.surface,
      child: Align(
        heightFactor: 1,
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: v7PhoneContentWidth),
          child: NavigationBar(
      selectedIndex: idx,
      backgroundColor: c.surface,
      indicatorColor: c.accentSoft,
      height: 64 + (MediaQuery.textScalerOf(context).scale(16) - 16).clamp(0, 36) * 2,
      onDestinationSelected: (i) {
        switch (i) {
          case 0:
            context.go('/community');
            break;
          case 1:
            context.go('/explore');
            break;
          case 2:
            context.go('/trips');
            break;
          case 3:
            context.go('/saved');
            break;
          case 4:
            final handle = state.currentUser?.handle ?? 'phuc';
            context.go('/profile/$handle');
            break;
        }
      },
      destinations: const [
        NavigationDestination(
          icon: Icon(Icons.home_outlined),
          selectedIcon: Icon(Icons.home_rounded),
          label: 'Cộng đồng',
        ),
        NavigationDestination(
          icon: Icon(Icons.explore_outlined),
          selectedIcon: Icon(Icons.explore_rounded),
          label: 'Khám phá',
        ),
        NavigationDestination(
          icon: Icon(Icons.luggage_outlined),
          selectedIcon: Icon(Icons.luggage_rounded),
          label: 'Chuyến đi',
        ),
        NavigationDestination(
          icon: Icon(Icons.bookmark_border_rounded),
          selectedIcon: Icon(Icons.bookmark_rounded),
          label: 'Đã lưu',
        ),
        NavigationDestination(
          icon: Icon(Icons.person_outline_rounded),
          selectedIcon: Icon(Icons.person_rounded),
          label: 'Hồ sơ',
        ),
      ],
          ),
        ),
      ),
    );
  }
}

class _TopNavPill extends StatelessWidget {
  const _TopNavPill({
    required this.icon,
    required this.label,
    required this.active,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final bool active;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.v7;
    return Material(
      color: active ? c.accentSoft : Colors.transparent,
      borderRadius: BorderRadius.circular(V7Radius.pill),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(V7Radius.pill),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                icon,
                size: 18,
                color: active ? c.accentInk : c.inkSecondary,
              ),
              const SizedBox(width: 6),
              Text(
                label,
                style: TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                  color: active ? c.accentInk : c.inkPrimary,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _BadgeIconButton extends StatelessWidget {
  const _BadgeIconButton({
    super.key,
    required this.tooltip,
    required this.icon,
    required this.badgeCount,
    required this.onTap,
  });

  final String tooltip;
  final IconData icon;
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
            visualDensity: VisualDensity.compact,
            onPressed: onTap,
            icon: Icon(icon, color: c.inkPrimary, size: 22),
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
                  style: const TextStyle(
                    color: Colors.white,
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
