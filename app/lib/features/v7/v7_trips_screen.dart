import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'v7_components.dart';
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
    final isDesktop = width >= 1024;
    final cols = width >= 1280 ? 4 : (isDesktop ? 3 : (width >= 680 ? 2 : 1));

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
              // Hero + Summary Stats row (02-trips-and-planner.png #1)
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
                            child: V7MediaImage(assetPath: V7Fixtures.imgHarbor),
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
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceAround,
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
              else
                GridView.builder(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  itemCount: filtered.length,
                  gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: cols,
                    crossAxisSpacing: 16,
                    mainAxisSpacing: 16,
                    childAspectRatio: cols == 1 ? 1.55 : 0.96,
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
                                Row(
                                  children: [
                                    Text(
                                      '${trip.activeMembers.length} thành viên',
                                      style: TextStyle(
                                          fontSize: 12, color: ctx.v7.inkMuted),
                                    ),
                                    const Spacer(),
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

class _V7CreateTripWizardScreenState
    extends ConsumerState<V7CreateTripWizardScreen> {
  int _step = 0; // 0..4
  final TextEditingController _destCtrl = TextEditingController(text: 'Đà Nẵng – Hội An');
  final TextEditingController _titleCtrl = TextEditingController();
  final TextEditingController _dateCtrl =
      TextEditingController(text: '20 – 22 Thg 12, 2026');
  int _daysCount = 3;
  String _companions = 'Nhóm bạn (3–4 người)';
  final Set<String> _styles = {'Ẩm thực', 'Văn hoá'};

  @override
  void dispose() {
    _destCtrl.dispose();
    _titleCtrl.dispose();
    _dateCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.v7;
    final steps = [
      'Điểm đến',
      'Thời gian',
      'Đồng hành',
      'Phong cách',
      'Hoàn tất',
    ];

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
                      onPressed: () => context.go('/trips'),
                      icon: const Icon(Icons.arrow_back_rounded),
                    ),
                    Text('Tạo hành trình mới (Bước ${_step + 1}/5)',
                        style: Theme.of(context).textTheme.titleLarge),
                  ],
                ),
                const SizedBox(height: 14),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: List.generate(steps.length, (i) {
                    final active = i == _step;
                    final done = i < _step;
                    return V7PillBadge(
                      label: '${i + 1}. ${steps[i]}',
                      backgroundColor: active
                          ? c.accent
                          : (done ? c.accentSoft : c.surfaceSubtle),
                      textColor: active
                          ? Colors.white
                          : (done ? c.accentInk : c.inkSecondary),
                    );
                  }),
                ),
                const Divider(height: 28),
                if (_step == 0) ...[
                  Text('Bạn muốn đi đâu?',
                      style: Theme.of(context).textTheme.headlineMedium),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _destCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Điểm đến chính',
                      prefixIcon: Icon(Icons.location_on_outlined),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      'Đà Nẵng – Hội An',
                      'Đà Lạt',
                      'Vịnh Hạ Long',
                      'Sapa',
                      'Singapore',
                    ]
                        .map((city) => ActionChip(
                              label: Text(city),
                              onPressed: () =>
                                  setState(() => _destCtrl.text = city),
                            ))
                        .toList(),
                  ),
                ] else if (_step == 1) ...[
                  Text('Chọn thời gian dự kiến',
                      style: Theme.of(context).textTheme.headlineMedium),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _dateCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Khoảng ngày đi',
                      prefixIcon: Icon(Icons.calendar_today_outlined),
                    ),
                  ),
                  const SizedBox(height: 14),
                  Row(
                    children: [
                      const Text('Số ngày lịch trình: ',
                          style: TextStyle(fontWeight: FontWeight.w600)),
                      IconButton(
                        onPressed: _daysCount > 1
                            ? () => setState(() => _daysCount--)
                            : null,
                        icon: const Icon(Icons.remove_circle_outline),
                      ),
                      Text('$_daysCount ngày',
                          style: const TextStyle(
                              fontWeight: FontWeight.w700, fontSize: 16)),
                      IconButton(
                        onPressed: _daysCount < 14
                            ? () => setState(() => _daysCount++)
                            : null,
                        icon: const Icon(Icons.add_circle_outline),
                      ),
                    ],
                  ),
                ] else if (_step == 2) ...[
                  Text('Bạn đi cùng ai?',
                      style: Theme.of(context).textTheme.headlineMedium),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 10,
                    runSpacing: 10,
                    children: [
                      'Đi một mình',
                      'Cặp đôi',
                      'Gia đình',
                      'Nhóm bạn (3–4 người)',
                    ]
                        .map((opt) => ChoiceChip(
                              label: Text(opt),
                              selected: _companions == opt,
                              onSelected: (_) =>
                                  setState(() => _companions = opt),
                            ))
                        .toList(),
                  ),
                ] else if (_step == 3) ...[
                  Text('Phong cách & sở thích',
                      style: Theme.of(context).textTheme.headlineMedium),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 10,
                    runSpacing: 10,
                    children: [
                      'Ẩm thực',
                      'Văn hoá',
                      'Thiên nhiên',
                      'Chụp ảnh',
                      'Nghỉ dưỡng',
                      'Trekking',
                    ]
                        .map((st) => FilterChip(
                              label: Text(st),
                              selected: _styles.contains(st),
                              onSelected: (v) => setState(() =>
                                  v ? _styles.add(st) : _styles.remove(st)),
                            ))
                        .toList(),
                  ),
                ] else ...[
                  Text('Xác nhận & đặt tên chuyến đi',
                      style: Theme.of(context).textTheme.headlineMedium),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _titleCtrl,
                    decoration: InputDecoration(
                      labelText: 'Tên chuyến đi (tuỳ chọn)',
                      hintText: 'VD: ${_destCtrl.text} $_daysCount ngày',
                    ),
                  ),
                  const SizedBox(height: 14),
                  V7SurfaceCard(
                    color: c.surfaceSubtle,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Điểm đến: ${_destCtrl.text}'),
                        Text('Thời gian: ${_dateCtrl.text} ($_daysCount ngày)'),
                        Text('Đồng hành: $_companions'),
                        Text('Phong cách: ${_styles.join(', ')}'),
                      ],
                    ),
                  ),
                ],
                const SizedBox(height: 24),
                Row(
                  children: [
                    if (_step > 0)
                      OutlinedButton(
                        onPressed: () => setState(() => _step--),
                        child: const Text('Quay lại'),
                      )
                    else
                      OutlinedButton(
                        onPressed: () => context.go('/trips'),
                        child: const Text('Huỷ'),
                      ),
                    const Spacer(),
                    FilledButton(
                      onPressed: () async {
                        if (_step < 4) {
                          setState(() => _step++);
                          return;
                        }
                        if (!await ensureV7SignedIn(context, ref,
                            actionLabel: 'tạo chuyến đi mới')) {
                          return;
                        }
                        final id = ref.read(v7StateProvider.notifier).createTrip(
                              title: _titleCtrl.text.trim().isEmpty
                                  ? '${_destCtrl.text} $_daysCount ngày'
                                  : _titleCtrl.text,
                              destination: _destCtrl.text,
                              dateRangeLabel: _dateCtrl.text,
                              daysCount: _daysCount,
                            );
                        if (id != null && context.mounted) {
                          context.go('/trips/$id/planner');
                        }
                      },
                      child: Text(
                          _step < 4 ? 'Tiếp tục →' : 'Tạo & mở Day Planner'),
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

    final isOwner = trip.ownerId == state.currentUserId;
    final canEdit = state.canEditTrip(trip);
    final safeDayIdx = _selectedDayIndex.clamp(0, trip.days.length - 1);
    final currentDay = trip.days[safeDayIdx];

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
                            if (trip.copiedFromSourceTitle != null)
                              V7PillBadge(
                                label:
                                    'Bản sao độc lập từ "${trip.copiedFromSourceTitle}"',
                                backgroundColor: Colors.black54,
                                textColor: Colors.white,
                              ),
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
                  OutlinedButton.icon(
                    icon: const Icon(Icons.group_add_outlined, size: 18),
                    label: Text('Đồng hành (${trip.activeMembers.length})'),
                    onPressed: () =>
                        showV7InviteCollaboratorsModal(context, ref, trip.id),
                  ),
                ],
              ),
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
                          leading: V7Avatar(
                            assetPath: user?.avatarAsset ?? '',
                            fallbackInitial: user?.displayName ?? 'U',
                            size: 38,
                          ),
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
  const V7DayPlannerScreen({super.key, required this.tripId});

  final String tripId;

  @override
  ConsumerState<V7DayPlannerScreen> createState() => _V7DayPlannerScreenState();
}

class _V7DayPlannerScreenState extends ConsumerState<V7DayPlannerScreen> {
  int _selectedDayIdx = 0;

  void _openAddActivityDialog(BuildContext context, V7Trip trip, int dayNum) {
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
                    controller: titleCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Tên hoạt động',
                      hintText: 'VD: Cà phê chiều ngắm hoàng hôn',
                    ),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: timeCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Khung giờ',
                    ),
                  ),
                  const SizedBox(height: 10),
                  DropdownButtonFormField<String>(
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
                                estimatedCostVnd: 150000,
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

    final canEdit = state.canEditTrip(trip);
    final isOwner = trip.ownerId == state.currentUserId;
    final safeIdx = _selectedDayIdx.clamp(0, trip.days.length - 1);
    final day = trip.days[safeIdx];
    final width = MediaQuery.sizeOf(context).width;
    final isDesktop = width >= 1024;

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
        ],
      ),
    );

    final centerTimeline = V7SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Ngày ${day.dayNumber}: ${day.title}',
                        style: Theme.of(context).textTheme.titleLarge),
                    Text(day.dateLabel,
                        style: Theme.of(context).textTheme.bodyMedium),
                  ],
                ),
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
              return Padding(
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
                      V7PillBadge(label: act.timeRange),
                      const SizedBox(width: 10),
                      if (act.thumbnailAsset != null) ...[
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
                      if (canEdit) ...[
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
            }),
        ],
      ),
    );

    final rightRail = Column(
      children: [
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
                      Column(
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
                    ],
                  ),
                  Wrap(
                    spacing: 8,
                    children: [
                      if (state.lastUndo != null &&
                          state.lastUndo!.tripId == trip.id)
                        OutlinedButton.icon(
                          icon: const Icon(Icons.undo_rounded, size: 18),
                          label: const Text('Hoàn tác'),
                          onPressed: () => ref
                              .read(v7StateProvider.notifier)
                              .undoLastPlannerChange(),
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
                        leftRail,
                        const SizedBox(height: 14),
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

/// Public Sanitized Trip Snapshot (/publication/:pubId — BR-05, BR-06, BR-08).
class V7PublicationScreen extends ConsumerWidget {
  const V7PublicationScreen({super.key, required this.pubId});

  final String pubId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(v7StateProvider);
    final c = context.v7;
    final pub = state.publicationById(pubId);

    if (pub == null || pub.isRevoked) {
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
                  height: 230,
                  width: double.infinity,
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      V7MediaImage(assetPath: pub.coverAsset),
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
                            V7PillBadge(
                              icon: Icons.verified_user_outlined,
                              label: 'SNAPSHOT CÔNG KHAI ĐÃ LỌC DỮ LIỆU RIÊNG TƯ',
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
                              onConfirmCopy: (days) => ref
                                  .read(v7StateProvider.notifier)
                                  .copyPublicationToNewTrip(
                                    pubId: pub.id,
                                    selectedDayNumbers: days,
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
                          ...day.activities.map((a) => ListTile(
                                dense: true,
                                contentPadding: EdgeInsets.zero,
                                leading: V7PillBadge(label: a.timeRange),
                                title: Text(a.title,
                                    style: const TextStyle(
                                        fontWeight: FontWeight.w600)),
                                subtitle: Text(a.subtitle),
                              )),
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
