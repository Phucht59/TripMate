import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'v7_components.dart';
import 'v7_fixtures.dart';
import 'v7_models.dart';
import 'v7_overlays.dart';
import 'v7_state.dart';
import 'v7_tokens.dart';

/// Today Desktop & Responsive Home Screen.
/// Strictly aligned with 00-today-approved-direction.png:
/// - Main Left Column (~70%): Editorial Hero Banner, 5 Quick Action Tiles,
///   "Gợi ý cho bạn" 4-column destination grid, "Cộng đồng đang chia sẻ" preview grid.
/// - Right Rail (~30%): Upcoming / Ongoing Trip card, Real Computed Checklist,
///   Honest Travel Context card (no fake weather), Follow Suggestions.
class V7TodayScreen extends ConsumerStatefulWidget {
  const V7TodayScreen({super.key});

  @override
  ConsumerState<V7TodayScreen> createState() => _V7TodayScreenState();
}

class _V7TodayScreenState extends ConsumerState<V7TodayScreen> {
  bool _travelModeFocus = false;

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(v7StateProvider);
    final isVi = state.isVietnamese;
    final width = MediaQuery.sizeOf(context).width;
    final isDesktop = width >= 1024;
    final isWide = width >= 1280;

    final visibleTrips =
        state.trips.where((t) => state.canViewTrip(t)).toList();
    final today = DateTime.now();
    final civilToday = DateTime.utc(today.year, today.month, today.day);
    int? dayOffset(V7Trip trip) {
      final start = trip.startDate;
      return start == null ? null :
          civilToday.difference(DateTime.utc(start.year, start.month, start.day)).inDays;
    }
    final upcoming = visibleTrips.where((trip) {
      final offset = dayOffset(trip);
      return trip.lifecycle == V7TripLifecycle.upcoming && (offset == null || offset < 0);
    }).toList()
      ..sort((first, second) => (first.startDate ?? DateTime(9999))
          .compareTo(second.startDate ?? DateTime(9999)));
    final upcomingTrip = upcoming.firstOrNull;
    final ongoingTrip = visibleTrips.where((trip) {
      final offset = dayOffset(trip);
      if (offset == null) return trip.lifecycle == V7TripLifecycle.ongoing;
      return (trip.lifecycle == V7TripLifecycle.ongoing || trip.lifecycle == V7TripLifecycle.upcoming) &&
          offset >= 0 && offset < trip.days.length;
    }).firstOrNull;
    final day = ongoingTrip?.days.skip(dayOffset(ongoingTrip) ?? 0).firstOrNull;

    final mainColumn = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (_travelModeFocus && ongoingTrip != null)
          _buildOngoingTravelModeHero(context, ongoingTrip, day, isVi)
        else
          _buildEditorialHero(context, state, ongoingTrip, isVi),
        const SizedBox(height: V7Space.lg),
        _buildQuickActionsRow(context, isVi, width),
        const SizedBox(height: V7Space.xxl),
        V7SectionHeader(
          title: v7T(isVi, 'Gợi ý cho bạn', 'Recommended for you'),
          subtitle: v7T(
            isVi,
            'Điểm đến, cẩm nang và chuyến đi phù hợp với sở thích của bạn.',
            'Destinations, guides, and itineraries tailored to your travel style.',
          ),
          actionLabel: v7T(isVi, 'Xem tất cả', 'See all'),
          onAction: () => context.go('/explore'),
        ),
        const SizedBox(height: V7Space.md),
        _buildRecommendationsGrid(context, state, isWide ? 4 : (isDesktop ? 3 : 2)),
        const SizedBox(height: V7Space.xxl),
        V7SectionHeader(
          title: v7T(isVi, 'Cộng đồng đang chia sẻ', 'Shared by the community'),
          subtitle: v7T(
            isVi,
            'Những khoảnh khắc, kinh nghiệm và hành trình mới nhất từ cộng đồng TripMate.',
            'Recent stories, field notes, and itineraries from TripMate travelers.',
          ),
          actionLabel: v7T(isVi, 'Xem thêm', 'Explore feed'),
          onAction: () => context.go('/community'),
        ),
        const SizedBox(height: V7Space.md),
        _buildCommunityPreviewGrid(context, state, isWide ? 4 : (isDesktop ? 3 : 2)),
      ],
    );

    final rightRail = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _buildUpcomingTripCard(context, state, upcomingTrip, ongoingTrip, isVi),
        const SizedBox(height: V7Space.md),
        if (upcomingTrip != null) ...[
          _buildChecklistCard(context, upcomingTrip, isVi),
          const SizedBox(height: V7Space.md),
        ],
        _buildHonestContextCard(context, isVi),
        const SizedBox(height: V7Space.md),
        _buildFollowSuggestionsCard(context, state, isVi),
      ],
    );

    return SingleChildScrollView(
      padding: EdgeInsets.symmetric(
        horizontal: isDesktop ? 24 : 16,
        vertical: 20,
      ),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: V7Space.maxContentWidth),
          child: isDesktop
              ? Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(child: mainColumn),
                    const SizedBox(width: 24),
                    SizedBox(width: isWide ? 344 : 300, child: rightRail),
                  ],
                )
              : Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    mainColumn,
                    const SizedBox(height: 24),
                    rightRail,
                  ],
                ),
        ),
      ),
    );
  }

  Widget _buildEditorialHero(
    BuildContext context,
    V7AppState state,
    V7Trip? ongoingTrip,
    bool isVi,
  ) {
    final c = context.v7;
    final greeting = state.currentUser != null
        ? v7T(
            isVi,
            'CHÀO MỪNG TRỞ LẠI, ${state.currentUser!.displayName.split(' ').first.toUpperCase()}',
            'WELCOME BACK, ${state.currentUser!.displayName.split(' ').first.toUpperCase()}',
          )
        : v7T(isVi, 'KHÁM PHÁ CÙNG TRIPMATE', 'DISCOVER WITH TRIPMATE');

    return ClipRRect(
      borderRadius: BorderRadius.circular(V7Radius.xl),
      child: SizedBox(
        width: double.infinity,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 268),
          child: Stack(
            children: [
              const Positioned.fill(
                child: V7MediaImage(
                  assetPath: V7Fixtures.imgHaLong,
                  semanticsLabel: 'Scenic travel landscape hero',
                ),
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
              padding: const EdgeInsets.all(28),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Wrap(
                    spacing: 12,
                    runSpacing: 8,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      Text(
                        greeting,
                        style: const TextStyle(
                          color: Colors.white70,
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          letterSpacing: 1.0,
                        ),
                      ),
                      if (ongoingTrip != null)
                        ActionChip(
                          avatar: const Icon(Icons.directions_walk_rounded,
                              size: 16, color: Colors.white),
                          label: Text(
                            v7T(isVi, 'Chế độ đang đi: ${ongoingTrip.title}',
                                'Travel Mode: ${ongoingTrip.title}'),
                            style: const TextStyle(
                                color: Colors.white, fontSize: 12),
                          ),
                          backgroundColor: Colors.black45,
                          side: const BorderSide(color: Colors.white38),
                          onPressed: () =>
                              setState(() => _travelModeFocus = true),
                        ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 460),
                    child: Text(
                      v7T(isVi, 'Cùng TripMate\nkhám phá thế giới',
                          'Explore the world\nwith TripMate'),
                      style: const TextStyle(
                        fontFamily: 'AfterglowSans',
                        color: Colors.white,
                        fontSize: 34,
                        height: 1.15,
                        fontWeight: FontWeight.w800,
                        letterSpacing: -0.6,
                      ),
                    ),
                  ),
                  const SizedBox(height: 10),
                  ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 440),
                    child: Text(
                      v7T(
                        isVi,
                        'Lên kế hoạch, khám phá điểm đến, chia sẻ hành trình và kết nối với cộng đồng yêu du lịch.',
                        'Plan day-by-day trips, discover places, and share real travel guides with your community.',
                      ),
                      style: const TextStyle(
                        color: Color(0xE6FFFFFF),
                        fontSize: 14.5,
                        height: 1.45,
                      ),
                    ),
                  ),
                  const SizedBox(height: 18),
                  Wrap(
                    spacing: 12,
                    runSpacing: 8,
                    children: [
                      FilledButton.icon(
                        icon: const Icon(Icons.add_rounded, size: 18),
                        label: Text(v7T(isVi, 'Tạo chuyến đi', 'Create trip')),
                        onPressed: () => context.go('/trips/new'),
                      ),
                      FilledButton.icon(
                        style: FilledButton.styleFrom(
                          backgroundColor: Colors.white,
                          foregroundColor: const Color(0xFF181615),
                        ),
                        icon: const Icon(Icons.explore_outlined, size: 18),
                        label: Text(v7T(isVi, 'Khám phá', 'Explore')),
                        onPressed: () => context.go('/explore'),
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
  }

  Widget _buildOngoingTravelModeHero(
      BuildContext context, V7Trip trip, V7TripDay? day, bool isVi) {
    final c = context.v7;
    final nextAct = day?.activities.firstOrNull;

    return V7SurfaceCard(
      padding: const EdgeInsets.all(V7Space.xl),
      color: c.surface,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              V7PillBadge(
                icon: Icons.directions_walk_rounded,
                label: v7T(isVi, 'CHẾ ĐỘ ĐANG ĐI (TRAVEL MODE)', 'ACTIVE TRAVEL MODE'),
                backgroundColor: c.successSoft,
                textColor: c.success,
              ),
              const Spacer(),
              TextButton(
                onPressed: () => setState(() => _travelModeFocus = false),
                child: Text(v7T(isVi, 'Về chế độ tổng quan', 'Back to overview')),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Text(trip.title, style: Theme.of(context).textTheme.headlineMedium),
          Text('${trip.dateRangeLabel} · ${trip.destination}',
              style: Theme.of(context).textTheme.bodyMedium),
          if (nextAct != null) ...[
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: c.surfaceSubtle,
                borderRadius: BorderRadius.circular(V7Radius.md),
                border: Border.all(color: c.border),
              ),
              child: Row(
                children: [
                  V7MediaImage(
                    assetPath: nextAct.thumbnailAsset ?? trip.coverAsset,
                    width: 64,
                    height: 54,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Tiếp theo · ${nextAct.timeRange}',
                            style: TextStyle(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w700,
                                color: c.accentInk)),
                        Text(nextAct.title,
                            style: Theme.of(context).textTheme.titleMedium),
                        Text(nextAct.subtitle,
                            style: Theme.of(context).textTheme.bodyMedium),
                      ],
                    ),
                  ),
                  FilledButton(
                    onPressed: () => context.go('/trips/${trip.id}/planner'),
                    child: const Text('Mở lịch hôm nay'),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildQuickActionsRow(
      BuildContext context, bool isVi, double viewportWidth) {
    final items = [
      (
        Icons.location_on_outlined,
        v7T(isVi, 'Tìm địa điểm', 'Find places'),
        () => context.go('/search?q='),
      ),
      (
        Icons.calendar_month_outlined,
        v7T(isVi, 'Lên lịch trình', 'Plan trip'),
        () => context.go('/trips/trip_danang/planner'),
      ),
      (
        Icons.menu_book_outlined,
        v7T(isVi, 'Xem cẩm nang', 'Read guides'),
        () {
          final guide = ref.read(v7StateProvider).discoverableGuides.firstOrNull;
          context.go(guide == null ? '/explore' : '/guide/${guide.id}');
        },
      ),
      (
        Icons.star_outline_rounded,
        v7T(isVi, 'Đọc đánh giá', 'Reviews'),
        () => context.go('/place/pl_hoian'),
      ),
      (
        Icons.groups_outlined,
        v7T(isVi, 'Khám phá cộng đồng', 'Community'),
        () => context.go('/community'),
      ),
    ];

    if (viewportWidth < 680) {
      final extraTextHeight = MediaQuery.textScalerOf(context).scale(13) - 13;
      return SizedBox(
        height: 86 + extraTextHeight.clamp(0, double.infinity),
        child: ListView.separated(
          scrollDirection: Axis.horizontal,
          itemCount: items.length,
          separatorBuilder: (_, _) => const SizedBox(width: 10),
          itemBuilder: (ctx, i) => SizedBox(
            width: 132,
            child: _QuickActionTile(
              icon: items[i].$1,
              label: items[i].$2,
              onTap: items[i].$3,
            ),
          ),
        ),
      );
    }

    return Row(
      children: [
        for (var i = 0; i < items.length; i++) ...[
          Expanded(
            child: _QuickActionTile(
              icon: items[i].$1,
              label: items[i].$2,
              onTap: items[i].$3,
            ),
          ),
          if (i < items.length - 1) const SizedBox(width: 12),
        ],
      ],
    );
  }

  Widget _buildRecommendationsGrid(
      BuildContext context, V7AppState state, int columns) {
    final picks = state.places
        .where((p) => !p.isMissingMedia)
        .take(4)
        .toList();

    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      itemCount: picks.length,
      gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: columns,
        crossAxisSpacing: 14,
        mainAxisSpacing: 14,
        childAspectRatio: 0.96,
      ),
      itemBuilder: (ctx, i) {
        final place = picks[i];
        final avg = state.placeAverageRating(place.id);
        final revCount = state.placeReviewCount(place.id);
        final isSaved = state.isSaved(V7SavedKind.place, place.id);

        return V7SurfaceCard(
          padding: EdgeInsets.zero,
          onTap: () => context.go('/place/${place.id}'),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    V7MediaImage(assetPath: place.coverAsset),
                    Positioned(
                      top: 8,
                      right: 8,
                      child: Material(
                        color: Colors.black38,
                        shape: const CircleBorder(),
                        child: InkWell(
                          customBorder: const CircleBorder(),
                          onTap: () => showV7SaveToCollectionModal(
                            context,
                            ref,
                            kind: V7SavedKind.place,
                            targetId: place.id,
                            title: place.name,
                            subtitle: '${place.region} · ${place.category}',
                            thumbnailAsset: place.coverAsset,
                          ),
                          child: Padding(
                            padding: const EdgeInsets.all(6),
                            child: Icon(
                              isSaved
                                  ? Icons.favorite_rounded
                                  : Icons.favorite_border_rounded,
                              size: 18,
                              color: isSaved ? ctx.v7.accent : Colors.white,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.all(12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      place.name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(ctx).textTheme.titleMedium,
                    ),
                    const SizedBox(height: 4),
                    Row(
                      children: [
                        if (revCount > 0) ...[
                          const Icon(Icons.star_rounded,
                              size: 14, color: Color(0xFFE59A1D)),
                          const SizedBox(width: 3),
                        ],
                        Expanded(
                          child: Text(
                            revCount > 0
                                ? '${avg.toStringAsFixed(1)} ($revCount) · ${place.category}'
                                : place.category,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                                fontSize: 12.5, color: ctx.v7.inkSecondary),
                          ),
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
    );
  }

  Widget _buildCommunityPreviewGrid(
      BuildContext context, V7AppState state, int columns) {
    final visiblePosts = state.posts
        .where((p) => p.audience != V7Audience.linkOnly && state.canViewPost(p))
        .take(4)
        .toList();

    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      itemCount: visiblePosts.length,
      gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: columns,
        crossAxisSpacing: 14,
        mainAxisSpacing: 14,
        childAspectRatio: 0.92,
      ),
      itemBuilder: (ctx, i) {
        final post = visiblePosts[i];
        final author = state.userById(post.authorId);
        final media = post.media.isNotEmpty ? post.media.first : null;
        return V7SurfaceCard(
          padding: EdgeInsets.zero,
          onTap: () => context.go('/post/${post.id}'),
          child: Stack(
            fit: StackFit.expand,
            children: [
              V7MediaImage(
                assetPath: media?.assetPath ?? '',
                isMissing: media?.isMissing ?? true,
              ),
              Container(
                decoration: const BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      Color(0xAA181615),
                      Colors.transparent,
                      Color(0xBB181615)
                    ],
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                  ),
                ),
              ),
              Positioned(
                top: 10,
                left: 10,
                right: 10,
                child: Row(
                  children: [
                    if (author != null)
                      V7Avatar.user(author, size: 28),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            author?.handle ?? '',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 12.5,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          Text(
                            post.primaryPlaceName ?? post.createdAtLabel,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: Colors.white70,
                              fontSize: 11,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              Positioned(
                left: 10,
                right: 10,
                bottom: 10,
                child: Text(
                  post.caption,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 12.5,
                    height: 1.35,
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildUpcomingTripCard(
    BuildContext context,
    V7AppState state,
    V7Trip? upcomingTrip,
    V7Trip? ongoingTrip,
    bool isVi,
  ) {
    final c = context.v7;
    return V7SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: 8,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Icon(Icons.event_note_rounded, size: 18, color: c.accent),
              Text(
                v7T(isVi, 'Chuyến đi sắp tới', 'Upcoming trip'),
                style: Theme.of(context).textTheme.titleMedium,
              ),
              TextButton(
                onPressed: () => context.go('/trips'),
                child: Text(v7T(isVi, 'Xem tất cả >', 'See all >')),
              ),
            ],
          ),
          const SizedBox(height: 10),
          if (upcomingTrip == null)
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  state.isGuest
                      ? 'Đăng nhập để xem hoặc tạo chuyến đi cá nhân.'
                      : 'Bạn chưa có chuyến đi sắp tới nào.',
                  style: Theme.of(context).textTheme.bodyMedium,
                ),
                const SizedBox(height: 10),
                FilledButton(
                  onPressed: () => context.go('/trips/new'),
                  child: const Text('Lên kế hoạch đầu tiên'),
                ),
              ],
            )
          else
            InkWell(
              onTap: () => context.go('/trips/${upcomingTrip.id}'),
              borderRadius: BorderRadius.circular(V7Radius.md),
              child: Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: c.surfaceSubtle,
                  borderRadius: BorderRadius.circular(V7Radius.md),
                ),
                child: Row(
                  children: [
                    V7MediaImage(
                      assetPath: upcomingTrip.coverAsset,
                      width: 62,
                      height: 56,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            upcomingTrip.title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontWeight: FontWeight.w700,
                              fontSize: 14.5,
                            ),
                          ),
                          Text(
                            '${upcomingTrip.days.length} ngày · ${upcomingTrip.totalActivities} hoạt động',
                            style: TextStyle(
                                fontSize: 12.5, color: c.inkSecondary),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            upcomingTrip.dateRangeLabel,
                            style: TextStyle(
                                fontSize: 12, color: c.inkMuted),
                          ),
                        ],
                      ),
                    ),
                    Icon(Icons.chevron_right_rounded, color: c.inkSecondary),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }

  /// Checklist card strictly computing progress from actual checked state (BR-09).
  Widget _buildChecklistCard(BuildContext context, V7Trip trip, bool isVi) {
    final c = context.v7;
    final done = trip.checkedChecklistCount;
    final total = trip.checklist.length;
    final progress = total == 0 ? 0.0 : done / total;

    return V7SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.fact_check_outlined, size: 18, color: c.accent),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  v7T(isVi, 'Chuẩn bị cho chuyến đi', 'Trip preparation'),
                  style: Theme.of(context).textTheme.titleMedium,
                ),
              ),
              Text(
                '$done/$total',
                style: TextStyle(
                  fontSize: 13.5,
                  fontWeight: FontWeight.w700,
                  color: c.accentInk,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          ClipRRect(
            borderRadius: BorderRadius.circular(99),
            child: LinearProgressIndicator(
              value: progress,
              minHeight: 6,
              backgroundColor: c.surfaceSubtle,
              color: c.accent,
            ),
          ),
          const SizedBox(height: 10),
          ...trip.checklist.map((item) => InkWell(
                onTap: () => ref
                    .read(v7StateProvider.notifier)
                    .toggleChecklistItem(trip.id, item.id),
                borderRadius: BorderRadius.circular(8),
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 6),
                  child: Row(
                    children: [
                      Icon(
                        item.done
                            ? Icons.check_circle_rounded
                            : Icons.radio_button_unchecked_rounded,
                        size: 20,
                        color: item.done ? c.accent : c.inkMuted,
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          item.label,
                          style: TextStyle(
                            fontSize: 13.5,
                            decoration:
                                item.done ? TextDecoration.lineThrough : null,
                            color: item.done ? c.inkSecondary : c.inkPrimary,
                          ),
                        ),
                      ),
                      Icon(Icons.chevron_right_rounded,
                          size: 16, color: c.inkMuted),
                    ],
                  ),
                ),
              )),
        ],
      ),
    );
  }

  /// Honest fallback instead of fabricated live weather (BR-13).
  Widget _buildHonestContextCard(BuildContext context, bool isVi) {
    final c = context.v7;
    return V7SurfaceCard(
      color: c.surfaceSubtle,
      padding: const EdgeInsets.all(14),
      child: Row(
        children: [
          Icon(Icons.cloud_off_outlined, color: c.inkSecondary, size: 22),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  v7T(isVi, 'Thời tiết điểm đến (Chưa kết nối nguồn trực tiếp)',
                      'Destination weather (No live feed connected)'),
                  style: const TextStyle(
                      fontSize: 13, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 2),
                Text(
                  v7T(
                    isVi,
                    'Dự báo hiện chưa khả dụng.',
                    'Weather forecasts are currently unavailable.',
                  ),
                  style: TextStyle(fontSize: 12, color: c.inkSecondary),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildFollowSuggestionsCard(
      BuildContext context, V7AppState state, bool isVi) {
    final c = context.v7;
    final suggestions = state.users
        .where((u) =>
            !u.isModerator &&
            u.id != state.currentUserId &&
            !state.hasBlockWith(u.id))
        .take(3)
        .toList();

    return V7SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: 8,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Icon(Icons.people_outline_rounded, size: 18, color: c.accent),
              Text(
                v7T(isVi, 'Gợi ý theo dõi', 'Suggested travelers'),
                style: Theme.of(context).textTheme.titleMedium,
              ),
              TextButton(
                onPressed: () => context.go('/community'),
                child: Text(v7T(isVi, 'Xem thêm >', 'More >')),
              ),
            ],
          ),
          const SizedBox(height: 8),
          ...suggestions.map((u) {
            final isFollowing = state.followingIds.contains(u.id);
            final isRequested = state.requestedFollowIds.contains(u.id);
            return Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: V7AuthorRow(
                user: u,
                subtitle: u.isPrivate ? '@${u.handle} · Riêng tư' : u.location,
                onTap: () => context.go('/profile/${u.handle}'),
                trailing: FilledButton(
                  style: FilledButton.styleFrom(
                    backgroundColor:
                        (isFollowing || isRequested) ? c.surfaceSubtle : c.accent,
                    foregroundColor:
                        (isFollowing || isRequested) ? c.inkPrimary : Colors.white,
                    minimumSize: const Size(0, 34),
                    padding: const EdgeInsets.symmetric(horizontal: 14),
                  ),
                  onPressed: () async {
                    if (!await ensureV7SignedIn(context, ref,
                        actionLabel: 'theo dõi người dùng')) {
                      return;
                    }
                    ref.read(v7StateProvider.notifier).toggleFollow(u.id);
                  },
                  child: Text(
                    isFollowing
                        ? 'Đang theo dõi'
                        : (isRequested ? 'Đã yêu cầu' : 'Theo dõi'),
                    style: const TextStyle(fontSize: 12.5),
                  ),
                ),
              ),
            );
          }),
        ],
      ),
    );
  }
}

class _QuickActionTile extends StatelessWidget {
  const _QuickActionTile({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.v7;
    return V7SurfaceCard(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 14),
      onTap: onTap,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, color: c.accent, size: 22),
          const SizedBox(height: 8),
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w600,
              color: c.inkPrimary,
            ),
          ),
        ],
      ),
    );
  }
}
