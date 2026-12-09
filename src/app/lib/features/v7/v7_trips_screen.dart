import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'v7_components.dart';
import 'v7_coordinate_map.dart';
import 'v7_fixtures.dart';
import 'v7_models.dart';
import 'v7_overlays.dart';
import 'v7_state.dart';
import 'v7_tokens.dart';

/// Trips List Screen (/trips — 02-trips-and-planner.png #1).
class V7TripsListScreen extends ConsumerStatefulWidget {
  const V7TripsListScreen({super.key});

  @override
  ConsumerState<V7TripsListScreen> createState() => _V7TripsListScreenState();
}

class _V7TripsListScreenState extends ConsumerState<V7TripsListScreen> {
  String _filter = 'all'; // all | upcoming | ongoing | draft | completed

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(v7StateProvider);
    final c = context.v7;
    final width = MediaQuery.sizeOf(context).width;
    final isDesktop = !v7UsesPhoneLayout(width);
    final largeText = MediaQuery.textScalerOf(context).scale(16) > 24;
    final cols = largeText ? 2 : (width >= 1280 ? 4 : 3);

    final myTrips = state.trips.where((t) => state.canViewTrip(t)).toList();
    final filtered = _filter == 'all'
        ? myTrips
        : myTrips.where((t) => t.lifecycle.name == _filter).toList();

    final upcomingCount =
        myTrips.where((t) => t.lifecycle == V7TripLifecycle.upcoming).length;
    final draftCount =
        myTrips.where((t) => t.lifecycle == V7TripLifecycle.draft).length;
    final doneCount =
        myTrips.where((t) => t.lifecycle == V7TripLifecycle.completed).length;

    return SingleChildScrollView(
      padding: EdgeInsets.symmetric(
        horizontal: isDesktop ? 24 : 16,
        vertical: 20,
      ),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: V7Space.maxContentWidth),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (!isDesktop)
                Row(
                  children: [
                    Expanded(child: Text('Chuyến đi',
                        style: Theme.of(context).textTheme.headlineSmall)),
                    IconButton.filled(
                      tooltip: 'Tạo hành trình',
                      onPressed: () => context.go('/trips/new'),
                      icon: const Icon(Icons.add_rounded),
                    ),
                  ],
                )
              else
              LayoutBuilder(
                builder: (ctx, box) {
                  final wide = box.maxWidth >= 880;
                  final hero = ClipRRect(
                    borderRadius: BorderRadius.circular(V7Radius.xl),
                    child: SizedBox(
                      width: double.infinity,
                      child: ConstrainedBox(
                        constraints: const BoxConstraints(minHeight: 196),
                        child: Stack(
                        children: [
                          const Positioned.fill(
                            child: V7MediaImage(assetPath: V7Fixtures.imgSonTra),
                          ),
                          Positioned.fill(
                            child: DecoratedBox(
                              decoration: BoxDecoration(
                                gradient: LinearGradient(
                                  colors: [c.heroScrimStart, c.heroScrimEnd],
                                  begin: Alignment.centerLeft,
                                  end: Alignment.centerRight,
                                ),
                              ),
                            ),
                          ),
                          Padding(
                            padding: const EdgeInsets.all(24),
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              crossAxisAlignment: CrossAxisAlignment.start,
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                const Text(
                                  'Chuyến đi của tôi',
                                  style: TextStyle(
                                    color: Colors.white,
                                    fontSize: 28,
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                                const SizedBox(height: 6),
                                const Text(
                                  'Lên kế hoạch theo ngày, cộng tác nhóm và xuất bản bản công khai an toàn.',
                                  style: TextStyle(
                                      color: Colors.white70, fontSize: 14),
                                ),
                                const SizedBox(height: 14),
                                Wrap(
                                  spacing: 10,
                                  children: [
                                    FilledButton.icon(
                                      icon: const Icon(Icons.add_rounded,
                                          size: 18),
                                      label: const Text('Tạo hành trình'),
                                      onPressed: () => context.go('/trips/new'),
                                    ),
                                    FilledButton.icon(
                                      style: FilledButton.styleFrom(
                                        backgroundColor: Colors.white,
                                        foregroundColor:
                                            const Color(0xFF181615),
                                      ),
                                      icon: const Icon(Icons.menu_book_outlined,
                                          size: 18),
                                      label: const Text('Tham khảo lịch trình'),
                                      onPressed: () =>
                                          context.go('/publication/pub_hoian_3n2d'),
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
                  );

                  final statsCard = V7SurfaceCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Tổng quan chuyến đi',
                            style: Theme.of(context).textTheme.titleMedium),
                        const SizedBox(height: 14),
                        Wrap(
                          spacing: 18,
                          runSpacing: 10,
                          children: [
                            _StatCol(
                                count: '$upcomingCount', label: 'Sắp tới'),
                            _StatCol(count: '$draftCount', label: 'Bản nháp'),
                            _StatCol(count: '$doneCount', label: 'Hoàn thành'),
                          ],
                        ),
                      ],
                    ),
                  );

                  if (wide) {
                    return Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(flex: 7, child: hero),
                        const SizedBox(width: 18),
                        Expanded(flex: 3, child: statsCard),
                      ],
                    );
                  }
                  return Column(
                    children: [
                      hero,
                      const SizedBox(height: 14),
                      statsCard,
                    ],
                  );
                },
              ),
              const SizedBox(height: 20),
              // Filter Chips
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  ('all', 'Tất cả (${myTrips.length})'),
                  ('upcoming', 'Sắp tới ($upcomingCount)'),
                  ('ongoing', 'Đang đi'),
                  ('draft', 'Bản nháp ($draftCount)'),
                  ('completed', 'Đã hoàn thành ($doneCount)'),
                ]
                    .map((item) => ChoiceChip(
                          label: Text(item.$2),
                          selected: _filter == item.$1,
                          onSelected: (_) =>
                              setState(() => _filter = item.$1),
                        ))
                    .toList(),
              ),
              const SizedBox(height: 16),
              if (state.isGuest)
                V7EmptyStateCard(
                  icon: Icons.lock_outline_rounded,
                  title: 'Đăng nhập để quản lý chuyến đi riêng tư',
                  description:
                      'Chế độ Khách chỉ xem được các bản snapshot công khai. Đăng nhập để tạo hoặc cộng tác lịch trình.',
                  actionLabel: 'Đăng nhập (@phuc)',
                  onAction: () => ref
                      .read(v7StateProvider.notifier)
                      .switchAccount('u_phuc'),
                )
              else if (filtered.isEmpty)
                V7EmptyStateCard(
                  icon: Icons.luggage_outlined,
                  title: 'Chưa có chuyến đi nào trong mục này',
                  description:
                      'Tạo chuyến đi mới hoặc sao chép từ một cẩm nang cộng đồng.',
                  actionLabel: 'Tạo chuyến đi mới',
                  onAction: () => context.go('/trips/new'),
                )
              else if (!isDesktop)
                for (final trip in filtered)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: V7SurfaceCard(
                      padding: EdgeInsets.zero,
                      onTap: () => context.go('/trips/${trip.id}'),
                      child: Stack(
                        children: [
                          Positioned.fill(child: V7MediaImage(assetPath: trip.coverAsset)),
                          const Positioned.fill(
                            child: DecoratedBox(decoration: BoxDecoration(
                              gradient: LinearGradient(
                                begin: Alignment.topCenter,
                                end: Alignment.bottomCenter,
                                colors: [Color(0x18000000), Color(0xDB181615)],
                              ),
                            )),
                          ),
                          ConstrainedBox(
                            constraints: const BoxConstraints(minHeight: 230),
                            child: SizedBox(
                              width: double.infinity,
                              child: Padding(
                                padding: const EdgeInsets.all(14),
                                child: Column(
                                  mainAxisSize: MainAxisSize.min,
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  children: [
                                    V7PillBadge(
                                      label: _lifecycleLabel(trip.lifecycle),
                                      backgroundColor: Colors.black54,
                                      textColor: Colors.white,
                                    ),
                                    const SizedBox(height: 36),
                                    Column(
                                      mainAxisSize: MainAxisSize.min,
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(trip.title,
                                          style: Theme.of(context).textTheme.titleLarge?.copyWith(
                                            color: Colors.white, fontWeight: FontWeight.w800,
                                          ),
                                        ),
                                        const SizedBox(height: 4),
                                        Text(trip.dateRangeLabel,
                                          style: const TextStyle(color: Colors.white)),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  )
              else
                GridView.builder(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  itemCount: filtered.length,
                  gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: cols,
                    crossAxisSpacing: 16,
                    mainAxisSpacing: 16,
                    mainAxisExtent: largeText ? 360 : null,
                    childAspectRatio: 0.96,
                  ),
                  itemBuilder: (ctx, i) {
                    final trip = filtered[i];
                    return V7SurfaceCard(
                      padding: EdgeInsets.zero,
                      onTap: () => context.go('/trips/${trip.id}'),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            child: Stack(
                              fit: StackFit.expand,
                              children: [
                                V7MediaImage(assetPath: trip.coverAsset),
                                Positioned(
                                  top: 10,
                                  left: 10,
                                  child: V7PillBadge(
                                    label: _lifecycleLabel(trip.lifecycle),
                                    backgroundColor: Colors.black54,
                                    textColor: Colors.white,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Padding(
                            padding: const EdgeInsets.all(14),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  trip.title,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: Theme.of(ctx).textTheme.titleMedium,
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  '${trip.dateRangeLabel} · ${trip.days.length} ngày · ${trip.totalActivities} hoạt động',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                      fontSize: 12.5,
                                      color: ctx.v7.inkSecondary),
                                ),
                                const SizedBox(height: 10),
                                Wrap(
                                  spacing: 10,
                                  crossAxisAlignment: WrapCrossAlignment.center,
                                  children: [
                                    Text(
                                      '${trip.activeMembers.length} thành viên',
                                      style: TextStyle(
                                          fontSize: 12, color: ctx.v7.inkMuted),
                                    ),
                                    TextButton(
                                      onPressed: () => context
                                          .go('/trips/${trip.id}/planner'),
                                      child: const Text('Mở Planner >'),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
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

  String _lifecycleLabel(V7TripLifecycle l) {
    switch (l) {
      case V7TripLifecycle.draft:
        return 'Bản nháp';
      case V7TripLifecycle.upcoming:
        return 'Sắp tới';
      case V7TripLifecycle.ongoing:
        return 'Đang đi (Travel Mode)';
      case V7TripLifecycle.completed:
        return 'Đã hoàn thành';
      case V7TripLifecycle.archived:
        return 'Lưu trữ';
    }
  }
}

class _StatCol extends StatelessWidget {
  const _StatCol({required this.count, required this.label});

  final String count;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(count, style: Theme.of(context).textTheme.headlineMedium),
        const SizedBox(height: 2),
        Text(label, style: Theme.of(context).textTheme.bodyMedium),
      ],
    );
  }
}

/// 5-Step Create Trip Wizard (/trips/new — 02-trips-and-planner.png #2).
class V7CreateTripWizardScreen extends ConsumerStatefulWidget {
  const V7CreateTripWizardScreen({super.key});

  @override
  ConsumerState<V7CreateTripWizardScreen> createState() =>
      _V7CreateTripWizardScreenState();
}

class _V7CreateTripWizardScreenState extends ConsumerState<V7CreateTripWizardScreen> {
  static const _steps = ['Điểm đến', 'Thời gian', 'Đồng hành', 'Phong cách', 'Hoàn tất'];
  final _destination = TextEditingController();
  final _title = TextEditingController();
  final _styles = <String>{};
  int _step = 0;
  int _days = 1;
  DateTime? _startDate;
  String? _companion;
  bool _restored = false;
  bool _creating = false;

  V7TripCreationDraft get _draft => (
    destination: _destination.text,
    title: _title.text,
    startDate: _startDate,
    days: _days,
    companion: _companion,
    styles: _styles.toList(),
    step: _step,
  );

  bool get _validDestination {
    final value = _destination.text.trim();
    return value.isNotEmpty && value.length <= 48;
  }

  @override
  void initState() {
    super.initState();
    if (ref.read(v7LiveProvider) == null) {
      _loadDraft(ref.read(v7StateProvider).currentUserId);
    }
  }

  void _loadDraft(String? accountId) {
    final saved = ref.read(v7TripCreationDraftsProvider)[accountId];
    _destination.text = saved?.destination ?? '';
    _title.text = saved?.title ?? '';
    _step = saved?.step ?? 0;
    _days = saved?.days ?? 1;
    _startDate = saved?.startDate;
    _companion = saved?.companion;
    _styles
      ..clear()
      ..addAll(saved?.styles ?? const []);
    _restored = saved != null;
  }

  void _change(VoidCallback update) {
    setState(update);
    if (ref.read(v7LiveProvider) != null) return;
    final accountId = ref.read(v7StateProvider).currentUserId;
    if (accountId != null) {
      ref.read(v7TripCreationDraftsProvider)[accountId] = _draft;
    }
  }

  Future<void> _cancel() async {
    final accountId = ref.read(v7StateProvider).currentUserId;
    final drafts = ref.read(v7TripCreationDraftsProvider);
    if (accountId != null && drafts.containsKey(accountId)) {
      final choice = await confirmV7EditorExit(context, 'chuyến đi này');
      if (!mounted || ref.read(v7StateProvider).currentUserId != accountId ||
          choice == V7EditorExit.keepEditing) {
        return;
      }
      if (choice == V7EditorExit.discard) drafts.remove(accountId);
    }
    if (mounted) context.go('/trips');
  }

  Future<void> _pickDate() async {
    final accountId = ref.read(v7StateProvider).currentUserId;
    final value = await showDatePicker(
      context: context,
      initialDate: _startDate ?? DateTime.now(),
      firstDate: DateTime(2020),
      lastDate: DateTime(2099, 12, 31),
    );
    if (mounted && value != null && ref.read(v7StateProvider).currentUserId == accountId) {
      _change(() => _startDate = value);
    }
  }

  Future<void> _create(bool live) async {
    if (_creating || !_validDestination) return;
    if (!await ensureV7SignedIn(context, ref, actionLabel: 'tạo chuyến đi mới') || !mounted) return;
    final accountId = ref.read(v7StateProvider).currentUserId;
    if (accountId == null) return;
    final drafts = ref.read(v7TripCreationDraftsProvider);
    final draft = _draft;
    setState(() => _creating = true);
    try {
      final id = await ref.read(v7StateProvider.notifier).createTrip(
        title: draft.title,
        destination: draft.destination,
        daysCount: draft.days,
        startDate: draft.startDate,
        companion: draft.companion,
        travelStyles: draft.styles,
      );
      if (id == null) return;
      if (!live) drafts.remove(accountId);
      if (mounted && ref.read(v7StateProvider).currentUserId == accountId) {
        context.go(live ? '/trips/$id' : '/trips/$id/planner');
      }
    } finally {
      if (mounted) setState(() => _creating = false);
    }
  }

  @override
  void dispose() {
    _destination.dispose();
    _title.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colors = context.v7;
    final live = ref.watch(v7LiveProvider) != null;
    final accountId = ref.watch(v7StateProvider.select((state) => state.currentUserId));
    final compact = MediaQuery.sizeOf(context).width < 680 ||
        MediaQuery.textScalerOf(context).scale(14) > 21;
    if (!live) {
      ref.listen(v7StateProvider.select((state) => state.currentUserId), (_, next) {
        setState(() => _loadDraft(next));
      });
      if (accountId == null) {
        return Center(
          child: V7EmptyStateCard(
            icon: Icons.luggage_outlined,
            title: 'Đăng nhập để tạo chuyến đi',
            description: 'Bản nháp sẽ lưu theo tài khoản của bạn.',
            actionLabel: 'Đăng nhập',
            onAction: () => ensureV7SignedIn(context, ref, actionLabel: 'tạo chuyến đi mới'),
          ),
        );
      }
    }

    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 820),
          child: V7SurfaceCard(
            padding: const EdgeInsets.all(V7Space.xl),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    IconButton(
                      tooltip: 'Huỷ tạo chuyến đi',
                      onPressed: _creating ? null : _cancel,
                      icon: const Icon(Icons.close_rounded),
                    ),
                    Expanded(
                      child: Text(compact ? 'Tạo chuyến đi' : 'Tạo hành trình mới (Bước ${_step + 1}/${_steps.length})',
                        style: Theme.of(context).textTheme.titleLarge),
                    ),
                  ],
                ),
                if (_restored)
                  Text('Đã khôi phục bản nháp', style: Theme.of(context).textTheme.bodyMedium),
                const SizedBox(height: 14),
                if (compact) ...[
                  Text('Bước ${_step + 1}/${_steps.length}'),
                  const SizedBox(height: 6),
                  LinearProgressIndicator(
                    value: (_step + 1) / _steps.length,
                    semanticsLabel: 'Tiến độ tạo chuyến',
                  ),
                ] else
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      for (var index = 0; index < _steps.length; index++)
                        V7PillBadge(
                          label: '${index + 1}. ${_steps[index]}',
                          backgroundColor: index == _step ? colors.accent
                              : index < _step ? colors.accentSoft : colors.surfaceSubtle,
                          textColor: index == _step ? Colors.white
                              : index < _step ? colors.accentInk : colors.inkSecondary,
                        ),
                    ],
                  ),
                const Divider(height: 28),
                if (_step == 0) ...[
                  Text('Bạn muốn đi đâu?', style: Theme.of(context).textTheme.headlineMedium),
                  const SizedBox(height: 12),
                  TextField(
                    autofillHints: null,
                    controller: _destination,
                    maxLength: 48,
                    onChanged: (_) => _change(() {}),
                    decoration: const InputDecoration(
                      labelText: 'Điểm đến chính',
                      prefixIcon: Icon(Icons.location_on_outlined),
                    ),
                  ),
                  if (!live)
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        for (final city in ['Đà Nẵng – Hội An', 'Đà Lạt', 'Vịnh Hạ Long', 'Sapa', 'Singapore'])
                          ActionChip(label: Text(city), onPressed: () => _change(() => _destination.text = city)),
                      ],
                    ),
                ] else if (_step == 1) ...[
                  Text('Chọn thời gian dự kiến', style: Theme.of(context).textTheme.headlineMedium),
                  const SizedBox(height: 12),
                  Text(v7TripDateRangeLabel(_startDate, _days)),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      OutlinedButton.icon(
                        onPressed: _pickDate,
                        icon: const Icon(Icons.calendar_today_outlined),
                        label: Text(_startDate == null ? 'Chọn ngày khởi hành' : 'Đổi ngày khởi hành'),
                      ),
                      if (_startDate != null)
                        TextButton(
                          onPressed: () => _change(() {
                            _startDate = null;
                            if (live) _days = 1;
                          }),
                          child: const Text('Để ngày chưa xác định'),
                        ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  Wrap(
                    spacing: 4,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      const Text('Số ngày lịch trình'),
                      IconButton(
                        tooltip: 'Giảm số ngày',
                        onPressed: _days > 1 ? () => _change(() => _days--) : null,
                        icon: const Icon(Icons.remove_circle_outline),
                      ),
                      Text('$_days ngày'),
                      IconButton(
                        tooltip: 'Tăng số ngày',
                        onPressed: _days < (live ? 7 : 14) && (!live || _startDate != null)
                            ? () => _change(() => _days++) : null,
                        icon: const Icon(Icons.add_circle_outline),
                      ),
                    ],
                  ),
                ] else if (_step == 2) ...[
                  Text('Bạn đi cùng ai? (tuỳ chọn)', style: Theme.of(context).textTheme.headlineMedium),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 10,
                    runSpacing: 8,
                    children: [
                      for (final option in ['Đi một mình', 'Cặp đôi', 'Gia đình', 'Nhóm bạn (3–4 người)'])
                        ChoiceChip(
                          label: Text(option),
                          selected: _companion == option,
                          onSelected: (selected) => _change(() => _companion = selected ? option : null),
                        ),
                    ],
                  ),
                ] else if (_step == 3) ...[
                  Text('Phong cách & sở thích (tuỳ chọn)', style: Theme.of(context).textTheme.headlineMedium),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 10,
                    runSpacing: 8,
                    children: [
                      for (final style in ['Ẩm thực', 'Văn hoá', 'Thiên nhiên', 'Chụp ảnh', 'Nghỉ dưỡng', 'Trekking'])
                        FilterChip(
                          label: Text(style),
                          selected: _styles.contains(style),
                          onSelected: (selected) => _change(() {
                            if (selected) {
                              _styles.add(style);
                            } else {
                              _styles.remove(style);
                            }
                          }),
                        ),
                    ],
                  ),
                ] else ...[
                  Text('Xác nhận & đặt tên chuyến đi', style: Theme.of(context).textTheme.headlineMedium),
                  const SizedBox(height: 12),
                  TextField(
                    autofillHints: null,
                    controller: _title,
                    maxLength: 80,
                    onChanged: (_) => _change(() {}),
                    decoration: const InputDecoration(labelText: 'Tên chuyến đi (tuỳ chọn)'),
                  ),
                  const SizedBox(height: 14),
                  V7SurfaceCard(
                    color: colors.surfaceSubtle,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Điểm đến: ${_destination.text.trim()}'),
                        Text('Thời gian: ${v7TripDateRangeLabel(_startDate, _days)} ($_days ngày)'),
                        if (_companion != null) Text('Đồng hành: $_companion'),
                        if (_styles.isNotEmpty) Text('Phong cách: ${_styles.join(', ')}'),
                      ],
                    ),
                  ),
                ],
                const SizedBox(height: 24),
                Wrap(
                  alignment: WrapAlignment.end,
                  spacing: 10,
                  runSpacing: 8,
                  children: [
                    if (_step > 0)
                      OutlinedButton(
                        onPressed: _creating ? null : () => _change(() => _step--),
                        child: const Text('Quay lại'),
                      )
                    else
                      OutlinedButton(onPressed: _cancel, child: const Text('Huỷ')),
                    FilledButton(
                      onPressed: _creating || !_validDestination ? null
                          : _step < _steps.length - 1 ? () => _change(() => _step++) : () => _create(live),
                      child: Text(_step < _steps.length - 1 ? 'Tiếp tục →'
                          : live ? 'Tạo chuyến đi' : 'Tạo & mở Day Planner'),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Trip Detail Screen (/trips/:tripId — 02-trips-and-planner.png #3).
class V7TripDetailScreen extends ConsumerStatefulWidget {
  const V7TripDetailScreen({super.key, required this.tripId});

  final String tripId;

  @override
  ConsumerState<V7TripDetailScreen> createState() => _V7TripDetailScreenState();
}

class _V7TripDetailScreenState extends ConsumerState<V7TripDetailScreen> {
  int _tab = 0; // 0: Lịch trình, 1: Chi phí, 2: Thành viên, 3: Ghi chú & Tài liệu
  int _selectedDayIndex = 0;

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(v7StateProvider);
    final c = context.v7;
    final trip = state.tripById(widget.tripId);

    if (trip == null || !state.canViewTrip(trip)) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: V7EmptyStateCard(
            icon: Icons.lock_person_outlined,
            title: 'Bạn không có quyền xem chuyến đi này',
            description:
                'Chuyến đi ở chế độ riêng tư hoặc quyền thành viên của bạn đã bị thu hồi (BR-08).',
            actionLabel: 'Quay lại Chuyến đi',
            onAction: () => context.go('/trips'),
          ),
        ),
      );
    }

    final isOwner = ref.watch(v7LiveProvider) == null && trip.ownerId == state.currentUserId;
    final live = ref.watch(v7LiveProvider) != null;
    final canEdit = state.canEditTrip(trip) && trip.lifecycle != V7TripLifecycle.archived;
    final safeDayIdx = _selectedDayIndex.clamp(0, trip.days.length - 1);
    final currentDay = trip.days[safeDayIdx];
    final copiedVersion = int.tryParse(trip.copiedFromSourceVersion ?? '');
    final sourceId = trip.copiedFromSourceId;
    final sourceGuide = sourceId == null ? null : state.guideById(sourceId);

    return SingleChildScrollView(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 20),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 1200),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Cover Hero
              ClipRRect(
                borderRadius: BorderRadius.circular(V7Radius.xl),
                child: SizedBox(
                  height: 210,
                  width: double.infinity,
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      V7MediaImage(assetPath: trip.coverAsset),
                      Container(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            colors: [c.heroScrimStart, c.heroScrimEnd],
                            begin: Alignment.bottomLeft,
                            end: Alignment.topRight,
                          ),
                        ),
                      ),
                      Padding(
                        padding: const EdgeInsets.all(24),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisAlignment: MainAxisAlignment.end,
                          children: [
                            const SizedBox(height: 6),
                            Text(
                              trip.title,
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 30,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              '${trip.dateRangeLabel} · ${trip.days.length} ngày · ${trip.activeMembers.length} thành viên',
                              style: const TextStyle(color: Colors.white70),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              if (trip.copiedFromSourceTitle case final sourceTitle?) ...[
                const SizedBox(height: 12),
                Wrap(
                  spacing: 10,
                  runSpacing: 8,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Text(copiedVersion == null
                        ? 'Bản sao độc lập từ "$sourceTitle"'
                        : 'Bản sao độc lập từ "$sourceTitle" · Phiên bản $copiedVersion'),
                    if (sourceGuide != null && state.canViewGuide(sourceGuide))
                      TextButton(
                        onPressed: () => context.go('/guide/${sourceGuide.id}'),
                        child: const Text('Mở cẩm nang nguồn'),
                      ),
                  ],
                ),
              ],
              const SizedBox(height: 14),
              // Actions row
              Wrap(
                spacing: 10,
                runSpacing: 10,
                children: [
                  FilledButton.icon(
                    icon: const Icon(Icons.edit_calendar_rounded, size: 18),
                    label: Text(canEdit ? 'Mở Day Planner' : 'Xem Day Planner'),
                    onPressed: () => context.go('/trips/${trip.id}/planner'),
                  ),
                  if (isOwner)
                    OutlinedButton.icon(
                      icon: const Icon(Icons.publish_rounded, size: 18),
                      label: const Text('Xuất bản công khai (Snapshot)'),
                      onPressed: () =>
                          showV7PublishTripModal(context, ref, trip),
                    ),
                  if (!live)
                    OutlinedButton.icon(
                    icon: const Icon(Icons.group_add_outlined, size: 18),
                    label: Text('Đồng hành (${trip.activeMembers.length})'),
                    onPressed: () =>
                        showV7InviteCollaboratorsModal(context, ref, trip.id),
                  ),
                ],
              ),
              if (trip.companion != null || trip.travelStyles.isNotEmpty) ...[
                const SizedBox(height: 16),
                Wrap(
                  spacing: 12,
                  runSpacing: 6,
                  children: [
                    if (trip.companion != null) V7PillBadge(label: 'Dự định đi cùng: ${trip.companion}'),
                    if (trip.travelStyles.isNotEmpty) V7PillBadge(label: 'Sở thích: ${trip.travelStyles.join(', ')}'),
                  ],
                ),
              ],
              const SizedBox(height: 16),
              // Tabs
              Wrap(
                spacing: 8,
                children: [
                  ChoiceChip(
                    label: const Text('Lịch trình'),
                    selected: _tab == 0,
                    onSelected: (_) => setState(() => _tab = 0),
                  ),
                  ChoiceChip(
                    label: const Text('Chi phí dự kiến'),
                    selected: _tab == 1,
                    onSelected: (_) => setState(() => _tab = 1),
                  ),
                  ChoiceChip(
                    label: Text('Thành viên (${trip.activeMembers.length})'),
                    selected: _tab == 2,
                    onSelected: (_) => setState(() => _tab = 2),
                  ),
                  ChoiceChip(
                    label: const Text('Ghi chú & Tài liệu riêng tư'),
                    selected: _tab == 3,
                    onSelected: (_) => setState(() => _tab = 3),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              if (_tab == 0)
                V7SurfaceCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      SizedBox(
                        height: 44,
                        child: ListView.separated(
                          scrollDirection: Axis.horizontal,
                          itemCount: trip.days.length,
                          separatorBuilder: (_, _) => const SizedBox(width: 8),
                          itemBuilder: (ctx, idx) => ChoiceChip(
                            label: Text(
                                'Ngày ${trip.days[idx].dayNumber} · ${trip.days[idx].dateLabel}'),
                            selected: idx == safeDayIdx,
                            onSelected: (_) =>
                                setState(() => _selectedDayIndex = idx),
                          ),
                        ),
                      ),
                      const Divider(height: 24),
                      Text(
                        'Ngày ${currentDay.dayNumber} — ${currentDay.title}',
                        style: Theme.of(context).textTheme.titleLarge,
                      ),
                      const SizedBox(height: 12),
                      if (currentDay.activities.isEmpty)
                        const Text('Chưa có hoạt động nào cho ngày này.')
                      else
                        ...currentDay.activities.map((a) => Padding(
                              padding: const EdgeInsets.only(bottom: 10),
                              child: Container(
                                padding: const EdgeInsets.all(12),
                                decoration: BoxDecoration(
                                  color: c.surfaceSubtle,
                                  borderRadius:
                                      BorderRadius.circular(V7Radius.md),
                                ),
                                child: Row(
                                  children: [
                                    V7PillBadge(label: a.timeRange),
                                    const SizedBox(width: 12),
                                    if (a.thumbnailAsset != null) ...[
                                      V7MediaImage(
                                        assetPath: a.thumbnailAsset!,
                                        width: 48,
                                        height: 42,
                                        borderRadius: BorderRadius.circular(8),
                                      ),
                                      const SizedBox(width: 12),
                                    ],
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          Text(a.title,
                                              style: const TextStyle(
                                                  fontWeight: FontWeight.w700)),
                                          Text(a.subtitle,
                                              style: TextStyle(
                                                  fontSize: 12.5,
                                                  color: c.inkSecondary)),
                                        ],
                                      ),
                                    ),
                                    if (a.placeId != null)
                                      TextButton(
                                        onPressed: () =>
                                            context.go('/place/${a.placeId}'),
                                        child: const Text('Xem địa điểm'),
                                      ),
                                  ],
                                ),
                              ),
                            )),
                    ],
                  ),
                )
              else if (_tab == 1)
                V7SurfaceCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Tổng chi phí dự kiến: ${_formatVnd(trip.totalEstimatedCostVnd)}',
                        style: Theme.of(context).textTheme.titleLarge,
                      ),
                      const SizedBox(height: 6),
                      Text(
                        trip.privateBudgetNote.isEmpty
                            ? 'Chi phí được tính tổng tự động từ các hoạt động trong hành trình.'
                            : trip.privateBudgetNote,
                        style: Theme.of(context).textTheme.bodyMedium,
                      ),
                    ],
                  ),
                )
              else if (_tab == 2)
                V7SurfaceCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      ...trip.activeMembers.map((m) {
                        final user = state.userById(m.userId);
                        return ListTile(
                          contentPadding: EdgeInsets.zero,
                          leading: V7Avatar.user(user, fallbackInitial: 'U'),
                          title: Text(user?.displayName ?? m.userId),
                          subtitle: Text('@${user?.handle ?? ''}'),
                          trailing:
                              V7PillBadge(label: m.role.name.toUpperCase()),
                        );
                      }),
                    ],
                  ),
                )
              else
                V7SurfaceCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      V7PillBadge(
                        icon: Icons.lock_outline_rounded,
                        label: 'CHỈ THÀNH VIÊN THẤY (ĐƯỢC LỌC KHI XUẤT BẢN)',
                        backgroundColor: c.warningSoft,
                        textColor: c.warning,
                      ),
                      const SizedBox(height: 12),
                      Text('Tài liệu riêng tư (${trip.privateDocuments.length})',
                          style: Theme.of(context).textTheme.titleMedium),
                      const SizedBox(height: 8),
                      if (trip.privateDocuments.isEmpty)
                        const Text('Chưa có tài liệu riêng tư nào.')
                      else
                        ...trip.privateDocuments.map((doc) => ListTile(
                              dense: true,
                              contentPadding: EdgeInsets.zero,
                              leading: const Icon(Icons.description_outlined),
                              title: Text(doc),
                            )),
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

/// 3-Column Desktop Day Planner (/trips/:tripId/planner — 02-trips-and-planner.png #4).
/// Supports 14-day/42-item trips, keyboard up/down reorder, add/delete activity, and one-click Undo (BR-10).
class V7DayPlannerScreen extends ConsumerStatefulWidget {
  const V7DayPlannerScreen({super.key, required this.tripId, this.initialDayNumber});

  final String tripId;
  final int? initialDayNumber;

  @override
  ConsumerState<V7DayPlannerScreen> createState() => _V7DayPlannerScreenState();
}

class _V7DayPlannerScreenState extends ConsumerState<V7DayPlannerScreen> {
  int _selectedDayIdx = 0;
  bool _showDayMap = false;

  @override
  void initState() {
    super.initState();
    _selectInitialDay();
  }

  @override
  void didUpdateWidget(covariant V7DayPlannerScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.initialDayNumber != oldWidget.initialDayNumber) _selectInitialDay();
  }

  void _selectInitialDay() {
    final dayNumber = widget.initialDayNumber;
    final trip = ref.read(v7StateProvider).tripById(widget.tripId);
    final index = trip?.days.indexWhere((day) => day.dayNumber == dayNumber) ?? -1;
    _selectedDayIdx = index < 0 ? 0 : index;
  }

  Future<void> _editDates(V7Trip trip) async {
    final a = DateTime.now();
    final today = DateTime(a.year, a.month, a.day);
    final picked = await showDatePicker(
      context: context,
      initialDate: trip.startDate ?? today,
      firstDate: DateTime(2000),
      lastDate: DateTime(2100),
      helpText: 'Ngày khởi hành',
    );
    if (picked != null && mounted) {
      ref.read(v7StateProvider.notifier).updateTripStart(trip.id, picked);
    }
  }

  Future<void> _editActivity(V7Trip trip, V7TripDay day, V7TripActivity activity) async {
    var title = activity.title;
    var dayNumber = day.dayNumber;
    var note = activity.privateNote;
    var cost = activity.estimatedCostVnd.toString();
    var times = activity.timeRange;
    String? error;
    await showDialog<void>(
      context: context,
      builder: (dialog) => StatefulBuilder(builder: (context, refresh) {
        return AlertDialog(
          title: const Text('Chỉnh sửa hoạt động'),
          content: SizedBox(width: 430, child: SingleChildScrollView(child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextFormField(initialValue: title, onChanged: (value) => title = value,
                decoration: const InputDecoration(labelText: 'Tên hoạt động')),
              const SizedBox(height: 10),
              DropdownButtonFormField<int>(
                initialValue: dayNumber, isExpanded: true,
                decoration: const InputDecoration(labelText: 'Ngày trong hành trình'),
                items: [
                  for (final row in trip.days)
                    DropdownMenuItem(value: row.dayNumber, child: Text('Ngày ${row.dayNumber} · ${row.dateLabel}')),
                ],
                onChanged: (value) => dayNumber = value ?? day.dayNumber,
              ),
              const SizedBox(height: 10),
              TextFormField(initialValue: times, onChanged: (value) => times = value,
                decoration: const InputDecoration(labelText: 'Khung giờ', hintText: '09:00 – 10:30')),
              const SizedBox(height: 10),
              TextFormField(initialValue: cost, onChanged: (value) => cost = value,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Chi phí dự kiến (đ)')),
              const SizedBox(height: 10),
              TextFormField(initialValue: note, onChanged: (value) => note = value,
                maxLines: 2, decoration: const InputDecoration(labelText: 'Ghi chú riêng tư')),
              if (error case final message?)
                Padding(padding: const EdgeInsets.only(top: 12),
                  child: Text(message, style: TextStyle(color: context.v7.danger))),
            ],
          ))),
          actions: [
            TextButton(onPressed: () => Navigator.pop(dialog), child: const Text('Huỷ')),
            FilledButton(onPressed: () {
              final value = int.tryParse(cost.trim());
              if (value == null || value < 0) {
                refresh(() => error = 'Nhập mức chi phí từ 0 đồng.');
                return;
              }
              final result = ref.read(v7StateProvider.notifier).editPlannerActivity(
                tripId: trip.id, fromDay: day.dayNumber, toDay: dayNumber,
                activity: activity.copyWith(title: title.trim(), timeRange: times.trim(),
                  privateNote: note.trim(), estimatedCostVnd: value),
              );
              if (result != null) {
                refresh(() => error = result);
              } else {
                Navigator.pop(dialog);
                final index = trip.days.indexWhere((item) => item.dayNumber == dayNumber);
                if (mounted && index >= 0) setState(() => _selectedDayIdx = index);
              }
            }, child: const Text('Lưu hoạt động')),
          ],
        );
      }),
    );
  }

  void _openAddActivityDialog(BuildContext context, V7Trip trip, int dayNum) {
    final live = ref.read(v7LiveProvider) != null;
    final titleCtrl = TextEditingController();
    final timeCtrl = TextEditingController(text: '16:00 – 17:30');
    String cat = 'Tham quan';

    showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setState) => Dialog(
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(V7Radius.xl),
          ),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 440),
            child: Padding(
              padding: const EdgeInsets.all(V7Space.xl),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Thêm hoạt động cho Ngày $dayNum',
                      style: Theme.of(ctx).textTheme.titleLarge),
                  const SizedBox(height: 12),
                  TextField(
                    autofillHints: null,
                    controller: titleCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Tên hoạt động',
                      hintText: 'VD: Cà phê chiều ngắm hoàng hôn',
                    ),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    autofillHints: null,
                    controller: timeCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Khung giờ',
                    ),
                  ),
                  if (!live) const SizedBox(height: 10),
                  if (!live) DropdownButtonFormField<String>(
                    initialValue: cat,
                    items: const [
                      DropdownMenuItem(value: 'Tham quan', child: Text('Tham quan')),
                      DropdownMenuItem(value: 'Ẩm thực', child: Text('Ẩm thực')),
                      DropdownMenuItem(value: 'Di chuyển', child: Text('Di chuyển')),
                      DropdownMenuItem(value: 'Trải nghiệm', child: Text('Trải nghiệm')),
                    ],
                    onChanged: (v) {
                      if (v != null) setState(() => cat = v);
                    },
                  ),
                  const SizedBox(height: 16),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      OutlinedButton(
                        onPressed: () => Navigator.of(ctx).pop(),
                        child: const Text('Huỷ'),
                      ),
                      const SizedBox(width: 8),
                      FilledButton(
                        onPressed: () {
                          if (titleCtrl.text.trim().isEmpty) return;
                          ref
                              .read(v7StateProvider.notifier)
                              .addCustomActivityToTrip(
                                tripId: trip.id,
                                dayNumber: dayNum,
                                title: titleCtrl.text,
                                timeRange: timeCtrl.text,
                                category: cat,
                              );
                          Navigator.of(ctx).pop();
                        },
                        child: const Text('Thêm'),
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
    final trip = state.tripById(widget.tripId);

    if (trip == null || !state.canViewTrip(trip)) {
      return Center(
        child: V7EmptyStateCard(
          icon: Icons.lock_outline_rounded,
          title: 'Không thể mở Day Planner',
          description: 'Bạn không có quyền truy cập lịch trình này.',
          actionLabel: 'Về Chuyến đi',
          onAction: () => context.go('/trips'),
        ),
      );
    }

    final canEdit = state.canEditTrip(trip) && trip.lifecycle != V7TripLifecycle.archived;
    final local = ref.watch(v7LiveProvider) == null;
    final isOwner = local && trip.ownerId == state.currentUserId;
    if (trip.days.isEmpty) {
      return Center(child: V7EmptyStateCard(
        icon: Icons.event_available_outlined,
        title: 'Chưa có ngày trong lịch trình',
        description: 'Thêm ngày đầu tiên để sắp xếp các hoạt động.',
        actionLabel: local && canEdit ? 'Thêm ngày' : 'Quay lại chuyến đi',
        onAction: () => local && canEdit
            ? ref.read(v7StateProvider.notifier).appendPlannerDay(trip.id)
            : context.go('/trips/${trip.id}'),
      ));
    }
    final safeIdx = _selectedDayIdx.clamp(0, trip.days.length - 1);
    final day = trip.days[safeIdx];
    final width = MediaQuery.sizeOf(context).width;
    final isDesktop = !v7UsesPhoneLayout(width);
    Widget? dayMap;
    if (_showDayMap) {
      final stops = <String, V7MapStop>{};
      var matchingActivities = 0;
      for (final activity in day.activities) {
        final placeId = activity.placeId;
        final place = placeId == null ? null : state.placeById(placeId);
        if (place != null && place.hasCoordinates) {
          matchingActivities++;
          stops.putIfAbsent(place.id, () => (place: place, label: activity.title));
        }
      }
      dayMap = V7CoordinateMap(
        key: ValueKey((trip.id, day.dayNumber)),
        title: 'Bản đồ ngày ${day.dayNumber}',
        stops: stops.values.toList(),
        emptyMessage: 'Ngày này chưa có hoạt động gắn địa điểm có tọa độ.',
        coverageLabel: '$matchingActivities/${day.activities.length} hoạt động có tọa độ',
        isVietnamese: state.isVietnamese,
      );
    }

    final leftRail = V7SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Tổng quan kế hoạch',
              style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 10),
          Text('${trip.days.length} ngày · ${trip.totalActivities} hoạt động',
              style: Theme.of(context).textTheme.bodyMedium),
          Text('Dự trù: ${_formatVnd(trip.totalEstimatedCostVnd)}',
              style: TextStyle(
                  fontWeight: FontWeight.w700, color: c.accentInk)),
          const Divider(height: 22),
          Text('Danh sách ngày (${trip.days.length})',
              style: Theme.of(context).textTheme.labelLarge),
          const SizedBox(height: 8),
          ConstrainedBox(
            constraints: const BoxConstraints(maxHeight: 380),
            child: ListView.builder(
              shrinkWrap: true,
              itemCount: trip.days.length,
              itemBuilder: (ctx, i) {
                final d = trip.days[i];
                final selected = i == safeIdx;
                return Padding(
                  padding: const EdgeInsets.only(bottom: 4),
                  child: ListTile(
                    dense: true,
                    selected: selected,
                    selectedTileColor: c.accentSoft,
                    shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10)),
                    title: Text('Ngày ${d.dayNumber}',
                        style: TextStyle(
                            fontWeight: FontWeight.w700,
                            color: selected ? c.accentInk : c.inkPrimary)),
                    subtitle: Text('${d.activities.length} hoạt động',
                        style: const TextStyle(fontSize: 12)),
                    onTap: () => setState(() => _selectedDayIdx = i),
                  ),
                );
              },
            ),
          ),
          if (local && canEdit)
            TextButton.icon(
              onPressed: () {
                ref.read(v7StateProvider.notifier).appendPlannerDay(trip.id);
                setState(() => _selectedDayIdx = trip.days.length);
              },
              icon: const Icon(Icons.add_rounded), label: const Text('Thêm ngày'),
            ),
        ],
      ),
    );

    final centerTimeline = V7SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: 14,
            runSpacing: 8,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Ngày ${day.dayNumber}: ${day.title}',
                        style: Theme.of(context).textTheme.titleLarge),
                    Text(day.dateLabel,
                        style: Theme.of(context).textTheme.bodyMedium),
                  ],
              ),
              if (canEdit)
                FilledButton.icon(
                  icon: const Icon(Icons.add_rounded, size: 18),
                  label: const Text('Thêm hoạt động'),
                  onPressed: () =>
                      _openAddActivityDialog(context, trip, day.dayNumber),
                ),
            ],
          ),
          const Divider(height: 24),
          if (day.activities.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 20),
              child: Text('Chưa có hoạt động nào trong ngày này.'),
            )
          else
            ...day.activities.asMap().entries.map((entry) {
              final i = entry.key;
              final act = entry.value;
              final row = Padding(
                key: ValueKey(act.id),
                padding: const EdgeInsets.only(bottom: 10),
                child: Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: c.surfaceSubtle,
                    borderRadius: BorderRadius.circular(V7Radius.md),
                    border: Border.all(color: c.border),
                  ),
                  child: Row(
                    children: [
                      if (local && canEdit && isDesktop) ...[
                        Draggable<String>(
                          data: act.id,
                          dragAnchorStrategy: pointerDragAnchorStrategy,
                          feedback: Material(
                            color: c.surface,
                            borderRadius: BorderRadius.circular(V7Radius.md),
                            elevation: 4,
                            child: Padding(
                              padding: const EdgeInsets.all(12),
                              child: Text(act.title, style: TextStyle(color: c.inkPrimary)),
                            ),
                          ),
                          child: Semantics(
                            label: 'Kéo để sắp xếp ${act.title}',
                            child: MouseRegion(
                              cursor: SystemMouseCursors.grab,
                              child: Padding(
                                padding: const EdgeInsets.symmetric(vertical: 10),
                                child: Icon(Icons.drag_indicator_rounded, color: c.inkMuted),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 4),
                      ],
                      if (isDesktop) ...[
                        V7PillBadge(label: act.timeRange.isEmpty ? 'Chưa hẹn giờ' : act.timeRange),
                        const SizedBox(width: 10),
                      ],
                      if (act.thumbnailAsset?.isNotEmpty == true &&
                          (isDesktop || MediaQuery.textScalerOf(context).scale(16) <= 20)) ...[
                        V7MediaImage(
                          assetPath: act.thumbnailAsset!,
                          width: 48,
                          height: 44,
                          borderRadius: BorderRadius.circular(8),
                        ),
                        const SizedBox(width: 10),
                      ],
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            if (!isDesktop)
                              V7PillBadge(label: act.timeRange.isEmpty ? 'Chưa hẹn giờ' : act.timeRange),
                            Text(act.title,
                                style: const TextStyle(
                                    fontWeight: FontWeight.w700)),
                            Text(
                              '${act.subtitle}${act.estimatedCostVnd > 0 ? ' · ${_formatVnd(act.estimatedCostVnd)}' : ''}',
                              style: TextStyle(
                                  fontSize: 12.5, color: c.inkSecondary),
                            ),
                          ],
                        ),
                      ),
                      if (local && canEdit)
                        PopupMenuButton<String>(
                          tooltip: 'Tuỳ chọn hoạt động: ${act.title}',
                          onSelected: (choice) {
                            final actions = ref.read(v7StateProvider.notifier);
                            switch (choice) {
                              case 'edit':
                                _editActivity(trip, day, act);
                              case 'up':
                                actions.reorderActivity(tripId: trip.id, dayNumber: day.dayNumber,
                                  oldIndex: i, newIndex: i - 1);
                              case 'down':
                                actions.reorderActivity(tripId: trip.id, dayNumber: day.dayNumber,
                                  oldIndex: i, newIndex: i + 1);
                              case 'remove':
                                actions.removeActivity(tripId: trip.id, dayNumber: day.dayNumber,
                                  activityId: act.id);
                            }
                          },
                          itemBuilder: (_) => [
                            const PopupMenuItem(value: 'edit', child: Text('Chỉnh sửa hoặc đổi ngày')),
                            PopupMenuItem(value: 'up', enabled: i > 0, child: const Text('Di chuyển lên')),
                            PopupMenuItem(value: 'down', enabled: i + 1 < day.activities.length,
                              child: const Text('Di chuyển xuống')),
                            const PopupMenuItem(value: 'remove', child: Text('Xoá hoạt động')),
                          ],
                        )
                      else if (canEdit) ...[
                        IconButton(
                          tooltip: 'Di chuyển lên',
                          icon: const Icon(Icons.arrow_upward_rounded, size: 18),
                          onPressed: i > 0
                              ? () => ref
                                  .read(v7StateProvider.notifier)
                                  .reorderActivity(
                                    tripId: trip.id,
                                    dayNumber: day.dayNumber,
                                    oldIndex: i,
                                    newIndex: i - 1,
                                  )
                              : null,
                        ),
                        IconButton(
                          tooltip: 'Di chuyển xuống',
                          icon:
                              const Icon(Icons.arrow_downward_rounded, size: 18),
                          onPressed: i < day.activities.length - 1
                              ? () => ref
                                  .read(v7StateProvider.notifier)
                                  .reorderActivity(
                                    tripId: trip.id,
                                    dayNumber: day.dayNumber,
                                    oldIndex: i,
                                    newIndex: i + 1,
                                  )
                              : null,
                        ),
                        IconButton(
                          tooltip: 'Xoá hoạt động',
                          icon: Icon(Icons.delete_outline_rounded,
                              size: 18, color: c.danger),
                          onPressed: () => ref
                              .read(v7StateProvider.notifier)
                              .removeActivity(
                                tripId: trip.id,
                                dayNumber: day.dayNumber,
                                activityId: act.id,
                              ),
                        ),
                      ],
                    ],
                  ),
                ),
              );
              if (!local || !canEdit || !isDesktop) return row;
              return DragTarget<String>(
                key: ValueKey(act.id),
                onWillAcceptWithDetails: (details) => details.data != act.id,
                onAcceptWithDetails: (details) {
                  final current = ref.read(v7StateProvider).tripById(trip.id);
                  final currentDay = current?.days.where((item) => item.dayNumber == day.dayNumber).firstOrNull;
                  if (currentDay == null) return;
                  final oldIndex = currentDay.activities.indexWhere((item) => item.id == details.data);
                  final newIndex = currentDay.activities.indexWhere((item) => item.id == act.id);
                  if (oldIndex < 0 || newIndex < 0 || oldIndex == newIndex) return;
                  ref.read(v7StateProvider.notifier).reorderActivity(
                    tripId: trip.id, dayNumber: day.dayNumber, oldIndex: oldIndex, newIndex: newIndex,
                  );
                },
                builder: (context, candidates, rejected) => DecoratedBox(
                  position: DecorationPosition.foreground,
                  decoration: BoxDecoration(
                    border: Border(top: BorderSide(
                      width: 2, color: candidates.isEmpty ? Colors.transparent : c.accent,
                    )),
                  ),
                  child: row,
                ),
              );
            }),
        ],
      ),
    );

    final rightRail = Column(
      children: [
        if (isDesktop && dayMap != null) ...[
          dayMap,
          const SizedBox(height: 14),
        ],
        V7SurfaceCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Chi phí dự kiến',
                  style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 6),
              Text(_formatVnd(trip.totalEstimatedCostVnd),
                  style: Theme.of(context)
                      .textTheme
                      .headlineMedium
                      ?.copyWith(color: c.accentInk)),
              const SizedBox(height: 6),
              Text(
                'Tự động tổng hợp từ ${trip.totalActivities} hoạt động.',
                style: TextStyle(fontSize: 12.5, color: c.inkSecondary),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        V7SurfaceCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Ghi chú riêng tư Ngày ${day.dayNumber}',
                  style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 8),
              Text(
                day.privateDayNote.isEmpty
                    ? 'Không có ghi chú riêng tư cho ngày này.'
                    : day.privateDayNote,
                style: Theme.of(context).textTheme.bodyMedium,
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
          constraints: const BoxConstraints(maxWidth: V7Space.maxContentWidth),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Planner Top Bar
              Wrap(
                spacing: 10,
                runSpacing: 10,
                alignment: WrapAlignment.spaceBetween,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      IconButton(
                        onPressed: () => context.go('/trips/${trip.id}'),
                        icon: const Icon(Icons.arrow_back_rounded),
                      ),
                      Flexible(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('Lập kế hoạch: ${trip.title}',
                                style: Theme.of(context).textTheme.titleLarge),
                            Text(
                              '${trip.dateRangeLabel} · ${canEdit ? 'Quyền chỉnh sửa' : 'Chế độ chỉ xem (Viewer)'}',
                              style: Theme.of(context).textTheme.bodyMedium,
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      OutlinedButton.icon(
                        onPressed: () => setState(() => _showDayMap = !_showDayMap),
                        icon: Icon(_showDayMap ? Icons.map_rounded : Icons.map_outlined, size: 18),
                        label: Text(_showDayMap ? 'Ẩn bản đồ ngày' : 'Bản đồ ngày'),
                      ),
                      if (canEdit && state.lastUndo != null &&
                          state.lastUndo!.tripId == trip.id)
                        OutlinedButton.icon(
                          icon: const Icon(Icons.undo_rounded, size: 18),
                          label: const Text('Hoàn tác'),
                          onPressed: () => ref
                              .read(v7StateProvider.notifier)
                              .undoLastPlannerChange(),
                        ),
                  if (isOwner && trip.lifecycle != V7TripLifecycle.completed &&
                      trip.lifecycle != V7TripLifecycle.archived)
                    PopupMenuButton<String>(
                      tooltip: 'Ngày chuyến đi',
                      icon: const Icon(Icons.calendar_month_outlined),
                      onSelected: (value) {
                        if (value == 'pick') {
                          _editDates(trip);
                        } else {
                          ref.read(v7StateProvider.notifier).updateTripStart(trip.id, null);
                        }
                      },
                      itemBuilder: (_) => const [
                        PopupMenuItem(value: 'pick', child: Text('Đổi ngày khởi hành')),
                        PopupMenuItem(value: 'clear', child: Text('Để chuyến đi chưa có ngày')),
                      ],
                    ),
                  if (isOwner)
                        FilledButton.icon(
                          icon: const Icon(Icons.publish_rounded, size: 18),
                          label: const Text('Chia sẻ / Xuất bản'),
                          onPressed: () =>
                              showV7PublishTripModal(context, ref, trip),
                        ),
                    ],
                  ),
                ],
              ),
              const SizedBox(height: 16),
              isDesktop
                  ? Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        SizedBox(width: 240, child: leftRail),
                        const SizedBox(width: 18),
                        Expanded(child: centerTimeline),
                        const SizedBox(width: 18),
                        SizedBox(width: 290, child: rightRail),
                      ],
                    )
                  : Column(
                      children: [
                        SingleChildScrollView(
                          scrollDirection: Axis.horizontal,
                          child: Row(
                            children: [
                              for (final (i, item) in trip.days.indexed)
                                Padding(
                                  padding: const EdgeInsets.only(right: 8),
                                  child: OutlinedButton(
                                    style: OutlinedButton.styleFrom(
                                      backgroundColor: i == safeIdx ? c.accentSoft : c.surface,
                                      foregroundColor: i == safeIdx ? c.accentInk : c.inkPrimary,
                                    ),
                                    onPressed: () => setState(() => _selectedDayIdx = i),
                                    child: Column(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Text('Ngày ${item.dayNumber}'),
                                        Text('${item.activities.length} hoạt động',
                                            style: Theme.of(context).textTheme.labelSmall),
                                      ],
                                    ),
                                  ),
                                ),
                              if (local && canEdit)
                                TextButton.icon(
                                  onPressed: () {
                                    ref.read(v7StateProvider.notifier).appendPlannerDay(trip.id);
                                    setState(() => _selectedDayIdx = trip.days.length);
                                  },
                                  icon: const Icon(Icons.add_rounded),
                                  label: const Text('Thêm ngày'),
                                ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 14),
                        if (dayMap != null) ...[
                          dayMap,
                          const SizedBox(height: 14),
                        ],
                        centerTimeline,
                        const SizedBox(height: 14),
                        rightRail,
                      ],
                    ),
            ],
          ),
        ),
      ),
    );
  }
}

class V7TripInvitationScreen extends ConsumerStatefulWidget {
  const V7TripInvitationScreen({super.key, required this.tripId});

  final String tripId;

  @override
  ConsumerState<V7TripInvitationScreen> createState() => _V7TripInvitationScreenState();
}

class _V7TripInvitationScreenState extends ConsumerState<V7TripInvitationScreen> {
  bool _failed = false;

  void _respond(bool accept) {
    if (ref.read(v7StateProvider.notifier).respondToTripInvite(widget.tripId, accept: accept)) {
      context.go(accept ? '/trips/${widget.tripId}/planner' : '/trips');
    } else {
      setState(() => _failed = true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(v7StateProvider);
    final trip = state.tripById(widget.tripId);
    final membership = trip?.members.where((row) => row.userId == state.currentUserId).firstOrNull;
    final available = trip != null && membership != null && !membership.revoked;
    return ListView(
      padding: const EdgeInsets.all(24),
      children: [
        Center(child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 520),
          child: V7SurfaceCard(child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Lời mời tham gia chuyến đi', style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: 12),
              if (!available)
                const Text('Lời mời không còn khả dụng cho tài khoản này.')
              else ...[
                Text(trip.title, style: Theme.of(context).textTheme.titleMedium),
                Text(membership.role == V7MemberRole.editor
                    ? 'Sau khi chấp nhận, bạn có thể chỉnh sửa lịch trình.'
                    : 'Sau khi chấp nhận, bạn có thể xem lịch trình.'),
                if (_failed) const Text('Chưa cập nhật được lời mời. Vui lòng thử lại.'),
              ],
              const SizedBox(height: 16),
              Wrap(spacing: 8, runSpacing: 8, children: [
                if (available && !membership.accepted) ...[
                  TextButton(onPressed: () => _respond(false), child: const Text('Từ chối')),
                  FilledButton(onPressed: () => _respond(true), child: const Text('Chấp nhận lời mời')),
                ] else if (available)
                  FilledButton(onPressed: () => context.go('/trips/${trip.id}'), child: const Text('Mở chuyến đi'))
                else
                  TextButton(onPressed: () => context.go('/trips'), child: const Text('Quay lại Chuyến đi')),
              ]),
            ],
          )),
        )),
      ],
    );
  }
}

/// Public Sanitized Trip Snapshot (/publication/:pubId — BR-05, BR-06, BR-08).
class V7PublicationScreen extends ConsumerWidget {
  const V7PublicationScreen({super.key, required this.pubId});

  final String pubId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(v7StateProvider);
    final c = context.v7;
    final pub = state.publicationById(pubId);

    if (pub == null || !state.canViewPublication(pub)) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: V7EmptyStateCard(
            icon: Icons.link_off_rounded,
            title: 'Bản xuất bản đã bị thu hồi hoặc không tồn tại',
            description:
                'Tác giả đã dừng chia sẻ bản snapshot này (BR-08). Các bản sao độc lập bạn đã tạo trước đó vẫn thuộc quyền sở hữu của bạn.',
            actionLabel: 'Khám phá hành trình khác',
            onAction: () => context.go('/explore'),
          ),
        ),
      );
    }

    final author = state.userById(pub.authorId);
    final isAuthor = state.currentUserId == pub.authorId;
    final stackActivityTime = v7UsesPhoneLayout(MediaQuery.sizeOf(context).width);

    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 960),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(V7Radius.xl),
                child: SizedBox(
                  width: double.infinity,
                  child: Stack(
                    children: [
                      Positioned.fill(child: V7MediaImage(assetPath: pub.coverAsset)),
                      Positioned.fill(
                        child: DecoratedBox(
                          decoration: BoxDecoration(
                            gradient: LinearGradient(
                              colors: [c.heroScrimStart, c.heroScrimEnd],
                              begin: Alignment.bottomLeft,
                              end: Alignment.topRight,
                            ),
                          ),
                        ),
                      ),
                      ConstrainedBox(
                        constraints: const BoxConstraints(minHeight: 230),
                        child: Padding(
                          padding: const EdgeInsets.all(24),
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisAlignment: MainAxisAlignment.end,
                            children: [
                              V7PillBadge(
                                icon: Icons.verified_user_outlined,
                                label: switch (pub.audience) {
                                  V7Audience.public => 'SNAPSHOT CÔNG KHAI ĐÃ LỌC DỮ LIỆU RIÊNG TƯ',
                                  V7Audience.linkOnly => 'SNAPSHOT CHỈ DÀNH CHO NGƯỜI CÓ LIÊN KẾT',
                                  _ => 'SNAPSHOT ĐÃ LỌC DỮ LIỆU RIÊNG TƯ',
                                },
                                backgroundColor: Colors.black54,
                                textColor: Colors.white,
                              ),
                              const SizedBox(height: 8),
                              Text(
                                pub.title,
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 28,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              Text(
                                '${pub.durationLabel} · ${pub.publishedAtLabel} · ${pub.copiesCount} lượt dùng mẫu',
                                style: const TextStyle(color: Colors.white70),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 16),
              V7SurfaceCard(
                child: Wrap(
                  spacing: 12,
                  runSpacing: 12,
                  alignment: WrapAlignment.spaceBetween,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    if (author != null)
                      SizedBox(
                        width: 280,
                        child: V7AuthorRow(
                          user: author,
                          subtitle: 'Tác giả bản snapshot',
                          onTap: () => context.go('/profile/${author.handle}'),
                        ),
                      ),
                    Wrap(
                      spacing: 10,
                      children: [
                        if (isAuthor)
                          OutlinedButton.icon(
                            style: OutlinedButton.styleFrom(
                                foregroundColor: c.danger),
                            icon: const Icon(Icons.unpublished_outlined),
                            label: const Text('Thu hồi bản xuất bản'),
                            onPressed: () => ref
                                .read(v7StateProvider.notifier)
                                .revokePublication(pub.id),
                          ),
                        if (pub.allowCopy)
                          FilledButton.icon(
                            icon: const Icon(Icons.copy_all_rounded),
                            label: const Text('Dùng lịch trình này (Bản sao độc lập)'),
                            onPressed: () => showV7CopyItineraryModal(
                              context,
                              ref,
                              sourceTitle: pub.title,
                              days: pub.sanitizedDays,
                              onConfirmCopy: (days, places, destination) => ref
                                  .read(v7StateProvider.notifier)
                                  .copyPublicationToNewTrip(
                                    pubId: pub.id,
                                    selectedDayNumbers: days,
                                    selectedPlaceIds: places,
                                    appendTo: destination,
                                  ),
                            ),
                          ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              Text(pub.summary, style: Theme.of(context).textTheme.bodyLarge),
              const SizedBox(height: 16),
              ...pub.sanitizedDays.map((day) => Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: V7SurfaceCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('Ngày ${day.dayNumber}: ${day.title}',
                              style: Theme.of(context).textTheme.titleMedium),
                          const SizedBox(height: 10),
                          for (final activity in day.activities)
                            if (stackActivityTime)
                              Padding(
                                padding: const EdgeInsets.symmetric(vertical: 8),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    if (activity.timeRange.isNotEmpty)
                                      V7PillBadge(label: activity.timeRange),
                                    Text(activity.title, style: const TextStyle(fontWeight: FontWeight.w600)),
                                    if (activity.subtitle.isNotEmpty) Text(activity.subtitle),
                                  ],
                                ),
                              )
                            else
                              ListTile(
                                dense: true,
                                contentPadding: EdgeInsets.zero,
                                leading: V7PillBadge(label: activity.timeRange),
                                title: Text(activity.title, style: const TextStyle(fontWeight: FontWeight.w600)),
                                subtitle: Text(activity.subtitle),
                              ),
                        ],
                      ),
                    ),
                  )),
            ],
          ),
        ),
      ),
    );
  }
}

String _formatVnd(int amount) {
  final str = amount.toString();
  final buf = StringBuffer();
  for (var i = 0; i < str.length; i++) {
    final pos = str.length - i;
    buf.write(str[i]);
    if (pos > 1 && pos % 3 == 1) buf.write('.');
  }
  return '$bufđ';
}
