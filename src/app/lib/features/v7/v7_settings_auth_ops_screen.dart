import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'v7_account_data.dart';
import 'v7_components.dart';
import 'v7_fixtures.dart';
import 'v7_models.dart';
import 'v7_overlays.dart';
import 'v7_state.dart';
import 'v7_tokens.dart';

/// Auth & Onboarding Screen (/auth):
/// Sign-in, Register, Verification, Recovery, Onboarding, Guest Entry.
class V7AuthScreen extends ConsumerStatefulWidget {
  const V7AuthScreen({super.key});

  @override
  ConsumerState<V7AuthScreen> createState() => _V7AuthScreenState();
}

class _V7AuthScreenState extends ConsumerState<V7AuthScreen> {
  String _mode = 'signin'; // signin | register | verify | recovery | onboarding
  final TextEditingController _emailCtrl =
      TextEditingController(text: 'phuc@tripmate.local');
  final TextEditingController _passCtrl = TextEditingController();

  @override
  void dispose() {
    _emailCtrl.dispose();
    _passCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.v7;
    return SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 460),
          child: V7SurfaceCard(
            padding: const EdgeInsets.all(V7Space.xl),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const V7BrandMark(),
                const SizedBox(height: 16),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    ('signin', 'Đăng nhập'),
                    ('register', 'Đăng ký'),
                    ('verify', 'Xác minh'),
                    ('recovery', 'Khôi phục'),
                    ('onboarding', 'Khởi đầu'),
                  ]
                      .map((m) => ChoiceChip(
                            label: Text(m.$2,
                                style: const TextStyle(fontSize: 12)),
                            selected: _mode == m.$1,
                            onSelected: (_) => setState(() => _mode = m.$1),
                          ))
                      .toList(),
                ),
                const SizedBox(height: 16),
                if (_mode == 'signin' || _mode == 'register') ...[
                  Text(
                    _mode == 'signin'
                        ? 'Chào mừng trở lại TripMate'
                        : 'Tạo tài khoản TripMate',
                    style: Theme.of(context).textTheme.headlineMedium,
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _emailCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Email hoặc tên người dùng',
                    ),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _passCtrl,
                    obscureText: true,
                    decoration: const InputDecoration(
                      labelText: 'Mật khẩu',
                    ),
                  ),
                  const SizedBox(height: 16),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton(
                      onPressed: () {
                        ref
                            .read(v7StateProvider.notifier)
                            .switchAccount('u_phuc');
                        context.go('/community');
                      },
                      child: Text(
                          _mode == 'signin' ? 'Đăng nhập (@phuc)' : 'Đăng ký'),
                    ),
                  ),
                ] else if (_mode == 'verify') ...[
                  Text('Xác minh tài khoản',
                      style: Theme.of(context).textTheme.headlineMedium),
                  const SizedBox(height: 8),
                  const Text(
                      'Nhập mã OTP 6 chữ số đã gửi tới email của bạn (giao diện prototype cục bộ, không gửi email thật).'),
                  const SizedBox(height: 12),
                  const TextField(
                    decoration: InputDecoration(labelText: 'Mã xác minh OTP'),
                  ),
                  const SizedBox(height: 14),
                  FilledButton(
                    onPressed: () => setState(() => _mode = 'onboarding'),
                    child: const Text('Xác nhận mã'),
                  ),
                ] else if (_mode == 'recovery') ...[
                  Text('Khôi phục mật khẩu',
                      style: Theme.of(context).textTheme.headlineMedium),
                  const SizedBox(height: 8),
                  TextField(
                    controller: _emailCtrl,
                    decoration:
                        const InputDecoration(labelText: 'Email tài khoản'),
                  ),
                  const SizedBox(height: 14),
                  FilledButton(
                    onPressed: () => ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(
                          content: Text(
                              'Đã mô phỏng gửi liên kết khôi phục (cục bộ).')),
                    ),
                    child: const Text('Gửi liên kết khôi phục'),
                  ),
                ] else ...[
                  Text('Chọn sở thích du lịch của bạn',
                      style: Theme.of(context).textTheme.headlineMedium),
                  const SizedBox(height: 10),
                  const Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      V7PillBadge(label: 'Phố cổ & Văn hoá'),
                      V7PillBadge(label: 'Biển & Đảo'),
                      V7PillBadge(label: 'Cao nguyên'),
                      V7PillBadge(label: 'Ẩm thực địa phương'),
                    ],
                  ),
                  const SizedBox(height: 16),
                  FilledButton(
                    onPressed: () => context.go('/community'),
                    child: const Text('Hoàn tất & vào TripMate'),
                  ),
                ],
                const Divider(height: 28),
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton(
                    onPressed: () {
                      ref.read(v7StateProvider.notifier).switchAccount(null);
                      context.go('/community');
                    },
                    child: Text('Tiếp tục với chế độ Khách (Guest)',
                        style: TextStyle(color: c.inkSecondary)),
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

/// Settings Screen (/settings):
/// Account, Privacy, Language (VI/EN), Theme (Light/Dark/System),
/// Accessibility (Reduced Motion), Simulation toggles, Data Export/Delete.
class V7SettingsScreen extends ConsumerWidget {
  const V7SettingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(v7StateProvider);
    final live = ref.watch(v7LiveProvider);
    final stackChoices = MediaQuery.sizeOf(context).width < 600 ||
        MediaQuery.textScalerOf(context).scale(16) > 24;

    Widget choice({required String label, required Widget control, String? caption}) {
      if (!stackChoices) {
        return ListTile(
          contentPadding: EdgeInsets.zero,
          title: Text(label),
          subtitle: caption == null ? null : Text(caption),
          trailing: control,
        );
      }
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: Theme.of(context).textTheme.titleSmall),
          if (caption != null) Text(caption),
          const SizedBox(height: 8),
          control,
        ],
      );
    }

    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 820),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Cài đặt & Trải nghiệm',
                  style: Theme.of(context).textTheme.headlineMedium),
              const SizedBox(height: 16),
              V7SurfaceCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Giao diện & Ngôn ngữ',
                        style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 12),
                    choice(
                      label: 'Chế độ màu (Light / Dark)',
                      caption: 'Chọn bảng màu sáng hoặc tối.',
                      control: SegmentedButton<ThemeMode>(
                        segments: const [
                          ButtonSegment(
                              value: ThemeMode.light, label: Text('Sáng')),
                          ButtonSegment(
                              value: ThemeMode.dark, label: Text('Tối')),
                        ],
                        selected: {
                          state.themeMode == ThemeMode.dark
                              ? ThemeMode.dark
                              : ThemeMode.light
                        },
                        onSelectionChanged: (set) => ref
                            .read(v7StateProvider.notifier)
                            .setThemeMode(set.first),
                      ),
                    ),
                    const Divider(),
                    choice(
                      label: 'Ngôn ngữ hiển thị (VI / EN)',
                      control: SegmentedButton<bool>(
                        direction: stackChoices ? Axis.vertical : Axis.horizontal,
                        segments: const [
                          ButtonSegment(value: true, label: Text('Tiếng Việt')),
                          ButtonSegment(value: false, label: Text('English')),
                        ],
                        selected: {state.isVietnamese},
                        onSelectionChanged: (set) => ref
                            .read(v7StateProvider.notifier)
                            .setLanguage(set.first),
                      ),
                    ),
                    const Divider(),
                    SwitchListTile(
                      contentPadding: EdgeInsets.zero,
                      title: const Text('Giảm chuyển động (Reduced Motion)'),
                      subtitle: const Text(
                          'Tắt hoạt ảnh chuyển cảnh và hiệu ứng nảy theo chuẩn WCAG 2.2'),
                      value: state.reducedMotion,
                      onChanged: (v) => ref
                          .read(v7StateProvider.notifier)
                          .setReducedMotion(v),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              if (live == null && const bool.fromEnvironment('TRIPMATE_V71_QA'))
              V7SurfaceCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Mô phỏng kiểm thử trạng thái (Prototype QA)',
                        style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 6),
                    SwitchListTile(
                      contentPadding: EdgeInsets.zero,
                      title: const Text('Mô phỏng ngoại tuyến (Offline Mode)'),
                      subtitle: const Text(
                          'Hiển thị thanh trạng thái ngoại tuyến và chặn gửi mới'),
                      value: state.simulateOffline,
                      onChanged: (v) => ref
                          .read(v7StateProvider.notifier)
                          .setSimulateOffline(v),
                    ),
                    SwitchListTile(
                      contentPadding: EdgeInsets.zero,
                      title: const Text('Mô phỏng lỗi gửi (Retry test)'),
                      subtitle: const Text(
                          'Bình luận, tin nhắn và lưu bộ sưu tập sẽ báo lỗi kèm nút Thử lại (BR-14)'),
                      value: state.simulateMutationError,
                      onChanged: (v) => ref
                          .read(v7StateProvider.notifier)
                          .setSimulateMutationError(v),
                    ),
                    choice(
                      label: 'Tài khoản thử nghiệm',
                      caption: 'Đổi vai trò để kiểm tra quyền và dữ liệu riêng.',
                      control: DropdownButton<String>(
                        value: state.currentUserId ?? '',
                        isExpanded: stackChoices,
                        items: [
                          const DropdownMenuItem(value: '', child: Text('Khách')),
                          for (final user in state.users)
                            DropdownMenuItem(value: user.id, child: Text('@${user.handle}')),
                        ],
                        onChanged: (id) {
                          if (id == null) return;
                          ref.read(v7StateProvider.notifier).switchAccount(id.isEmpty ? null : id);
                        },
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              V7SurfaceCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Dữ liệu & Tài khoản',
                        style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 10),
                    if (live != null)
                      V7AccountData(repository: live, vi: state.isVietnamese)
                    else
                      const V7LocalAccountData(),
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

/// Role-Gated Operations & Moderation Screen (/ops — BR-17).
class V7OperationsScreen extends ConsumerWidget {
  const V7OperationsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(v7StateProvider);

    if (state.currentUser?.isModerator != true) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: const V7EmptyStateCard(
            icon: Icons.admin_panel_settings_outlined,
            title: 'Khu vực giới hạn quyền Điều phối (Moderator)',
            description:
                'Chỉ tài khoản có vai trò Moderator mới truy cập được hàng đợi kiểm duyệt, gỡ nội dung và khiếu nại (BR-17).',
          ),
        ),
      );
    }

    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 960),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('Operations & Moderation Queue',
                  style: Theme.of(context).textTheme.headlineMedium),
              const SizedBox(height: 6),
              Text(
                'Xử lý báo cáo bài viết, bình luận, khiếu nại và hiệu chỉnh danh mục địa điểm.',
                style: Theme.of(context).textTheme.bodyMedium,
              ),
              const SizedBox(height: 16),
              for (final item in state.moderationItems)
                Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: _ModerationCard(item: item, place: state.placeById(item.targetId)),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ModerationCard extends ConsumerWidget {
  const _ModerationCard({required this.item, required this.place});

  final V7ModerationItem item;
  final V7Place? place;

  Future<void> _decide(BuildContext context, WidgetRef ref, V7ModerationStatus status) async {
    if (status == V7ModerationStatus.approved) {
      final appeal = item.kind == 'appeal';
      final confirmed = await showV7ConfirmDialog(
        context,
        title: appeal ? 'Chấp nhận khiếu nại?' : 'Duyệt hiệu chỉnh?',
        message: appeal
            ? 'Khôi phục bài viết với quyền xem ban đầu.'
            : 'Áp dụng các trường đề xuất vào thông tin địa điểm.',
        confirmLabel: appeal ? 'Khôi phục bài viết' : 'Áp dụng hiệu chỉnh',
        isDestructive: false,
      );
      if (!confirmed || !context.mounted) return;
    }
    if (!ref.read(v7StateProvider.notifier).resolveModeration(item.id, status)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Chưa thể lưu quyết định. Hãy thử lại.')),
      );
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.v7;
    final appeal = item.kind == 'appeal';
    final correction = item.correction;
    final status = switch (item.status) {
      V7ModerationStatus.open => 'Chờ xử lý',
      V7ModerationStatus.takedownApplied => 'Đã gỡ nội dung',
      V7ModerationStatus.appealPending => 'Chờ xét khiếu nại',
      V7ModerationStatus.resolved => 'Đã xử lý',
      V7ModerationStatus.approved => 'Đã chấp nhận',
      V7ModerationStatus.rejected => 'Đã từ chối',
    };
    return V7SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: 8,
            runSpacing: 4,
            children: [
              V7PillBadge(
                label: switch (item.kind) {
                  'appeal' => 'Khiếu nại',
                  'catalog_correction' => 'Hiệu chỉnh địa điểm',
                  'comment_report' => 'Báo cáo bình luận',
                  _ => 'Báo cáo bài viết',
                },
                backgroundColor: c.accentSoft,
                textColor: c.accentInk,
              ),
              V7PillBadge(label: status),
            ],
          ),
          const SizedBox(height: 8),
          Text(item.targetTitle, style: Theme.of(context).textTheme.titleMedium),
          Text('Lý do: ${item.reason} · @${item.reporterHandle}'),
          if (correction != null) ...[
            const SizedBox(height: 8),
            if (correction.openingHours case final hours?)
              Text('Giờ mở cửa đề xuất: $hours'),
            if (correction.priceHint case final price?)
              Text('Chi phí đề xuất: $price'),
            if (item.isPending && place != null && correction.openingHours != null)
              Text('Giờ mở cửa hiện tại: ${place!.openingHours.isEmpty ? 'Chưa có thông tin' : place!.openingHours}'),
            if (item.isPending && place != null && correction.priceHint != null)
              Text('Chi phí hiện tại: ${place!.priceHint}'),
          ],
          if (item.isPending) ...[
            const SizedBox(height: 12),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                OutlinedButton(
                  onPressed: () => _decide(context, ref, item.isContentReport
                      ? V7ModerationStatus.resolved : V7ModerationStatus.rejected),
                  child: Text(item.isContentReport ? 'Đánh dấu đã xử lý'
                      : appeal ? 'Từ chối khiếu nại' : 'Từ chối hiệu chỉnh'),
                ),
                if (item.isContentReport)
                  FilledButton(
                    style: FilledButton.styleFrom(backgroundColor: c.danger),
                    onPressed: () => _decide(context, ref, V7ModerationStatus.takedownApplied),
                    child: Text(item.kind == 'comment_report' ? 'Gỡ bình luận' : 'Gỡ bài (Takedown)'),
                  )
                else
                  FilledButton(
                    onPressed: () => _decide(context, ref, V7ModerationStatus.approved),
                    child: Text(appeal ? 'Chấp nhận khiếu nại' : 'Duyệt hiệu chỉnh'),
                  ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

/// Design System Component Gallery (/gallery — Step 4 deliverable).
class V7GalleryScreen extends ConsumerWidget {
  const V7GalleryScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.v7;
    final state = ref.watch(v7StateProvider);
    final swatches = [
      ('Canvas', c.canvas),
      ('Surface', c.surface),
      ('Subtle', c.surfaceSubtle),
      ('Accent', c.accent),
      ('Accent Soft', c.accentSoft),
      ('Ink Primary', c.inkPrimary),
      ('Ink Secondary', c.inkSecondary),
      ('Success', c.success),
      ('Warning', c.warning),
      ('Danger', c.danger),
    ];

    return SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 1080),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('TripMate V7 Design System Gallery',
                            style: Theme.of(context).textTheme.displaySmall),
                        const SizedBox(height: 4),
                        Text(
                          '70% Apple Travel aesthetic + 30% Social First ergonomics. Light & Dark AA verified.',
                          style: Theme.of(context).textTheme.bodyMedium,
                        ),
                      ],
                    ),
                  ),
                  FilledButton.tonalIcon(
                    icon: Icon(c.isDark
                        ? Icons.light_mode_outlined
                        : Icons.dark_mode_outlined),
                    label: Text(c.isDark ? 'Chuyển Light' : 'Chuyển Dark'),
                    onPressed: () => ref
                        .read(v7StateProvider.notifier)
                        .setThemeMode(
                            c.isDark ? ThemeMode.light : ThemeMode.dark),
                  ),
                ],
              ),
              const SizedBox(height: 24),
              Text('Color Tokens',
                  style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: 12),
              Wrap(
                spacing: 12,
                runSpacing: 12,
                children: swatches
                    .map((s) => V7SurfaceCard(
                          padding: const EdgeInsets.all(10),
                          child: SizedBox(
                            width: 112,
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Container(
                                  height: 44,
                                  decoration: BoxDecoration(
                                    color: s.$2,
                                    borderRadius: BorderRadius.circular(8),
                                    border: Border.all(color: c.border),
                                  ),
                                ),
                                const SizedBox(height: 8),
                                Text(s.$1,
                                    style: const TextStyle(
                                        fontWeight: FontWeight.w700,
                                        fontSize: 12.5)),
                              ],
                            ),
                          ),
                        ))
                    .toList(),
              ),
              const SizedBox(height: 24),
              Text('Typography Scale (AfterglowSans — Full Vietnamese)',
                  style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: 12),
              V7SurfaceCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Display Title 34 — Cùng TripMate khám phá thế giới',
                        style: Theme.of(context).textTheme.displaySmall),
                    const SizedBox(height: 8),
                    Text('Page Title 26 — Đà Nẵng – Hội An 3 ngày 2 đêm',
                        style: Theme.of(context).textTheme.headlineMedium),
                    const SizedBox(height: 8),
                    Text('Section Title 20 — Gợi ý cho bạn & Cộng đồng chia sẻ',
                        style: Theme.of(context).textTheme.titleLarge),
                    const SizedBox(height: 8),
                    Text('Card Title 16 — Phố cổ Hội An · Văn hoá & Ẩm thực',
                        style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 8),
                    Text(
                        'Body 15 — Văn bản chuẩn hỗ trợ đầy đủ dấu tiếng Việt và mở rộng 200% không tràn khung.',
                        style: Theme.of(context).textTheme.bodyLarge),
                  ],
                ),
              ),
              const SizedBox(height: 24),
              Text('Reusable Component Contracts',
                  style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: 12),
              V7SurfaceCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    V7AuthorRow(
                      user: state.users.first,
                      subtitle: 'AuthorIdentity contract · TP. Hồ Chí Minh',
                      trailing: const V7PillBadge(label: 'Owner'),
                    ),
                    const SizedBox(height: 12),
                    Wrap(
                      spacing: 10,
                      runSpacing: 10,
                      children: [
                        V7LocationTagChip(
                            label: 'Phố cổ Hội An', onTap: () {}),
                        V7LocationTagChip(
                            label: 'Dark Overlay Tag',
                            darkOverlay: true,
                            onTap: () {}),
                        FilledButton(
                            onPressed: () {}, child: const Text('Primary CTA')),
                        OutlinedButton(
                            onPressed: () {},
                            child: const Text('Secondary Action')),
                      ],
                    ),
                    const SizedBox(height: 14),
                    V7TripAttachmentCard(
                      title: 'Đà Nẵng – Hội An 3 ngày 2 đêm',
                      subtitle: 'TripAttachment contract · 8 điểm dừng',
                      coverAsset: V7Fixtures.imgChinatown,
                      ctaLabel: 'Dùng lịch trình',
                      onTap: () => context.go('/publication/pub_hoian_3n2d'),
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
