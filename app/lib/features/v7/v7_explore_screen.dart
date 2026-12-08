import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'v7_components.dart';
import 'v7_fixtures.dart';
import 'v7_models.dart';
import 'v7_overlays.dart';
import 'v7_state.dart';
import 'v7_tokens.dart';

/// Explore Landing Screen (03-explore-search-place.png #1 & #4).
class V7ExploreScreen extends ConsumerWidget {
  const V7ExploreScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(v7StateProvider);
    final c = context.v7;
    final width = MediaQuery.sizeOf(context).width;
    final isDesktop = width >= 1024;
    final cols = width >= 1280 ? 4 : (isDesktop ? 3 : 2);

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
              // Explore Hero
              ClipRRect(
                borderRadius: BorderRadius.circular(V7Radius.xl),
                child: SizedBox(
                  width: double.infinity,
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(minHeight: 220),
                    child: Stack(
                    children: [
                      const Positioned.fill(
                        child: V7MediaImage(assetPath: V7Fixtures.imgBay),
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
                            const Text(
                              'KHÁM PHÁ CÙNG TRIPMATE',
                              style: TextStyle(
                                color: Colors.white70,
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                letterSpacing: 1,
                              ),
                            ),
                            const SizedBox(height: 8),
                            const Text(
                              'Khám phá những điểm đến tuyệt vời',
                              style: TextStyle(
                                color: Colors.white,
                                fontSize: 30,
                                fontWeight: FontWeight.w800,
                                height: 1.15,
                              ),
                            ),
                            const SizedBox(height: 14),
                            Wrap(
                              spacing: 10,
                              children: [
                                FilledButton.icon(
                                  icon: const Icon(Icons.search_rounded, size: 18),
                                  label: const Text('Tìm kiếm nâng cao'),
                                  onPressed: () => context.go('/search?q='),
                                ),
                                FilledButton.icon(
                                  style: FilledButton.styleFrom(
                                    backgroundColor: Colors.white,
                                    foregroundColor: const Color(0xFF181615),
                                  ),
                                  icon: const Icon(Icons.menu_book_outlined,
                                      size: 18),
                                  label: const Text('Đọc cẩm nang nổi bật'),
                                  onPressed: () =>
                                      context.go('/guide/gd_dalat_3n2d'),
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
              ),
              const SizedBox(height: 24),
              V7SectionHeader(
                title: 'Điểm đến nổi bật',
                subtitle: 'Được cộng đồng đánh giá và lưu nhiều nhất.',
                actionLabel: 'Tìm tất cả',
                onAction: () => context.go('/search?q='),
              ),
              const SizedBox(height: 14),
              GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: state.places.length,
                gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: cols,
                  crossAxisSpacing: 14,
                  mainAxisSpacing: 14,
                  childAspectRatio: 0.94,
                ),
                itemBuilder: (ctx, i) {
                  final place = state.places[i];
                  final avg = state.placeAverageRating(place.id);
                  final count = state.placeReviewCount(place.id);
                  return V7SurfaceCard(
                    padding: EdgeInsets.zero,
                    onTap: () => context.go('/place/${place.id}'),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: V7MediaImage(
                            assetPath: place.coverAsset,
                            isMissing: place.isMissingMedia,
                            width: double.infinity,
                          ),
                        ),
                        Padding(
                          padding: const EdgeInsets.all(12),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(place.name,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: Theme.of(ctx).textTheme.titleMedium),
                              const SizedBox(height: 4),
                              Text(
                                count > 0
                                    ? '★ ${avg.toStringAsFixed(1)} ($count) · ${place.region}'
                                    : '${place.category} · ${place.region}',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                    fontSize: 12.5, color: ctx.v7.inkSecondary),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  );
                },
              ),
              const SizedBox(height: 28),
              V7SectionHeader(
                title: 'Cẩm nang du lịch (Living Guides)',
                subtitle: 'Kinh nghiệm tự túc có thể sao chép toàn bộ hoặc từng ngày.',
              ),
              const SizedBox(height: 14),
              GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: state.guides.length,
                gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: isDesktop ? 2 : 1,
                  crossAxisSpacing: 16,
                  mainAxisSpacing: 16,
                  childAspectRatio: isDesktop ? 2.6 : 1.9,
                ),
                itemBuilder: (ctx, i) {
                  final g = state.guides[i];
                  final author = state.userById(g.authorId);
                  return V7SurfaceCard(
                    padding: const EdgeInsets.all(14),
                    onTap: () => context.go('/guide/${g.id}'),
                    child: Row(
                      children: [
                        V7MediaImage(
                          assetPath: g.coverAsset,
                          width: 148,
                          height: double.infinity,
                          borderRadius: BorderRadius.circular(12),
                        ),
                        const SizedBox(width: 16),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              V7PillBadge(
                                label: g.durationLabel,
                                backgroundColor: c.accentSoft,
                                textColor: c.accentInk,
                              ),
                              const SizedBox(height: 8),
                              Text(g.title,
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                  style: Theme.of(ctx).textTheme.titleMedium),
                              const SizedBox(height: 6),
                              Text(
                                'Bởi ${author?.displayName ?? 'TripMate'} · ${g.updatedAtLabel}',
                                style: TextStyle(
                                    fontSize: 12.5, color: c.inkSecondary),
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
}

/// Full Multi-Entity Search Screen (03-explore-search-place.png #2 & #5)
/// Local filter sidebar on Desktop + entity tabs + interactive Map preview toggle.
class V7SearchScreen extends ConsumerStatefulWidget {
  const V7SearchScreen({super.key, this.initialQuery = ''});

  final String initialQuery;

  @override
  ConsumerState<V7SearchScreen> createState() => _V7SearchScreenState();
}

class _V7SearchScreenState extends ConsumerState<V7SearchScreen> {
  late final TextEditingController _ctrl;
  String _entityFilter = 'all'; // all | place | guide | trip | post
  String _categoryFilter = 'all';
  bool _showMapPreview = false;

  @override
  void initState() {
    super.initState();
    _ctrl = TextEditingController(text: widget.initialQuery);
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(v7StateProvider);
    final c = context.v7;
    final width = MediaQuery.sizeOf(context).width;
    final isDesktop = width >= 1024;
    final q = _ctrl.text.trim().toLowerCase();

    final matchedPlaces = state.places.where((p) {
      final matchesQ = q.isEmpty ||
          p.name.toLowerCase().contains(q) ||
          p.region.toLowerCase().contains(q) ||
          p.country.toLowerCase().contains(q);
      final matchesCat =
          _categoryFilter == 'all' || p.category == _categoryFilter;
      return matchesQ && matchesCat;
    }).toList();

    final matchedGuides = state.guides
        .where((g) =>
            q.isEmpty ||
            g.title.toLowerCase().contains(q) ||
            g.destination.toLowerCase().contains(q))
        .toList();

    final matchedPosts = state.posts
        .where((p) =>
            !p.isTakenDown &&
            (q.isEmpty ||
                p.caption.toLowerCase().contains(q) ||
                (p.primaryPlaceName?.toLowerCase().contains(q) ?? false)))
        .toList();

    final matchedPubs = state.publications
        .where((p) =>
            !p.isRevoked &&
            (q.isEmpty ||
                p.title.toLowerCase().contains(q) ||
                p.destination.toLowerCase().contains(q)))
        .toList();

    final filterRail = V7SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Bộ lọc kết quả',
              style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 12),
          const Text('Loại nội dung',
              style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
          const SizedBox(height: 6),
          RadioGroup<String>(
            groupValue: _entityFilter,
            onChanged: (v) {
              if (v != null) setState(() => _entityFilter = v);
            },
            child: Column(
              children: [
                for (final item in [
                  ('all', 'Tất cả'),
                  ('place', 'Địa điểm (${matchedPlaces.length})'),
                  ('guide', 'Cẩm nang (${matchedGuides.length})'),
                  ('trip', 'Lịch trình (${matchedPubs.length})'),
                  ('post', 'Bài viết (${matchedPosts.length})'),
                ])
                  RadioListTile<String>(
                    dense: true,
                    contentPadding: EdgeInsets.zero,
                    value: item.$1,
                    title: Text(item.$2, style: const TextStyle(fontSize: 13.5)),
                  ),
              ],
            ),
          ),
          const Divider(height: 18),
          const Text('Chủ đề địa điểm',
              style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
          const SizedBox(height: 6),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: ['all', 'Văn hoá', 'Thiên nhiên', 'Biển & nghỉ dưỡng', 'Trekking']
                .map((cat) => ChoiceChip(
                      label: Text(cat == 'all' ? 'Tất cả' : cat,
                          style: const TextStyle(fontSize: 12)),
                      selected: _categoryFilter == cat,
                      onSelected: (_) => setState(() => _categoryFilter = cat),
                    ))
                .toList(),
          ),
        ],
      ),
    );

    final resultsColumn = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _ctrl,
                decoration: InputDecoration(
                  prefixIcon: const Icon(Icons.search_rounded),
                  hintText: 'Tìm địa điểm, cẩm nang, lịch trình, bài viết...',
                  suffixIcon: _ctrl.text.isNotEmpty
                      ? IconButton(
                          icon: const Icon(Icons.clear_rounded),
                          onPressed: () {
                            _ctrl.clear();
                            setState(() {});
                          },
                        )
                      : null,
                ),
                onChanged: (_) => setState(() {}),
              ),
            ),
            const SizedBox(width: 10),
            OutlinedButton.icon(
              icon: Icon(_showMapPreview
                  ? Icons.list_rounded
                  : Icons.map_outlined),
              label: Text(_showMapPreview ? 'Danh sách' : 'Xem bản đồ'),
              onPressed: () =>
                  setState(() => _showMapPreview = !_showMapPreview),
            ),
          ],
        ),
        const SizedBox(height: 16),
        if (_showMapPreview) ...[
          V7SurfaceCard(
            color: c.surfaceSubtle,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Icon(Icons.map_rounded, color: c.accent),
                    const SizedBox(width: 8),
                    Text('Chế độ xem Bản đồ (Tọa độ điểm đến)',
                        style: Theme.of(context).textTheme.titleMedium),
                  ],
                ),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: matchedPlaces
                      .map((p) => ActionChip(
                            avatar: const Icon(Icons.location_on_rounded,
                                size: 16),
                            label: Text(
                                '${p.name} (${p.lat.toStringAsFixed(2)}, ${p.lng.toStringAsFixed(2)})'),
                            onPressed: () => context.go('/place/${p.id}'),
                          ))
                      .toList(),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
        ],
        if ((_entityFilter == 'all' || _entityFilter == 'place') &&
            matchedPlaces.isNotEmpty) ...[
          Text('Địa điểm (${matchedPlaces.length})',
              style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 10),
          ...matchedPlaces.map((p) => Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: V7SurfaceCard(
                  padding: const EdgeInsets.all(12),
                  onTap: () => context.go('/place/${p.id}'),
                  child: Row(
                    children: [
                      V7MediaImage(
                        assetPath: p.coverAsset,
                        isMissing: p.isMissingMedia,
                        width: 84,
                        height: 64,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(p.name,
                                style: Theme.of(context).textTheme.titleMedium),
                            Text('${p.region}, ${p.country} · ${p.category}',
                                style: Theme.of(context).textTheme.bodyMedium),
                          ],
                        ),
                      ),
                      FilledButton.tonal(
                        onPressed: () => showV7AddToTripModal(context, ref, p),
                        child: const Text('Thêm vào chuyến'),
                      ),
                    ],
                  ),
                ),
              )),
          const SizedBox(height: 16),
        ],
        if ((_entityFilter == 'all' || _entityFilter == 'guide') &&
            matchedGuides.isNotEmpty) ...[
          Text('Cẩm nang (${matchedGuides.length})',
              style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 10),
          ...matchedGuides.map((g) => Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: V7SurfaceCard(
                  padding: const EdgeInsets.all(12),
                  onTap: () => context.go('/guide/${g.id}'),
                  child: ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: V7MediaImage(
                      assetPath: g.coverAsset,
                      width: 68,
                      height: 54,
                      borderRadius: BorderRadius.circular(8),
                    ),
                    title: Text(g.title,
                        style: const TextStyle(fontWeight: FontWeight.w700)),
                    subtitle: Text('${g.durationLabel} · ${g.updatedAtLabel}'),
                    trailing: const Icon(Icons.chevron_right_rounded),
                  ),
                ),
              )),
        ],
        if ((_entityFilter == 'all' || _entityFilter == 'post') &&
            matchedPosts.isNotEmpty) ...[
          const SizedBox(height: 16),
          Text('Bài viết cộng đồng (${matchedPosts.length})',
              style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 10),
          ...matchedPosts.map((post) => Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: V7SurfaceCard(
                  padding: const EdgeInsets.all(12),
                  onTap: () => context.go('/post/${post.id}'),
                  child: ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: V7MediaImage(
                      assetPath:
                          post.media.isNotEmpty ? post.media.first.assetPath : '',
                      isMissing:
                          post.media.isEmpty || post.media.first.isMissing,
                      width: 64,
                      height: 54,
                      borderRadius: BorderRadius.circular(8),
                    ),
                    title: Text(post.caption,
                        maxLines: 2, overflow: TextOverflow.ellipsis),
                    subtitle: Text(
                        '${post.primaryPlaceName ?? ''} · ${post.createdAtLabel}'),
                  ),
                ),
              )),
        ],
        if (matchedPlaces.isEmpty &&
            matchedGuides.isEmpty &&
            matchedPosts.isEmpty)
          V7EmptyStateCard(
            icon: Icons.search_off_rounded,
            title: 'Không tìm thấy kết quả phù hợp',
            description: 'Hãy thử từ khoá khác hoặc xoá bộ lọc hiện tại.',
            actionLabel: 'Xoá bộ lọc',
            onAction: () {
              _ctrl.clear();
              setState(() {
                _entityFilter = 'all';
                _categoryFilter = 'all';
              });
            },
          ),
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
                    SizedBox(width: 270, child: filterRail),
                    const SizedBox(width: 24),
                    Expanded(child: resultsColumn),
                  ],
                )
              : Column(
                  children: [
                    resultsColumn,
                    const SizedBox(height: 16),
                    filterRail,
                  ],
                ),
        ),
      ),
    );
  }
}

/// Place Detail Screen (/place/:placeId — 03-explore-search-place.png #3).
class V7PlaceDetailScreen extends ConsumerStatefulWidget {
  const V7PlaceDetailScreen({super.key, required this.placeId});

  final String placeId;

  @override
  ConsumerState<V7PlaceDetailScreen> createState() =>
      _V7PlaceDetailScreenState();
}

class _V7PlaceDetailScreenState extends ConsumerState<V7PlaceDetailScreen> {
  int _tab = 0; // 0: Overview, 1: Reviews, 2: Posts

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(v7StateProvider);
    final c = context.v7;
    final place = state.placeById(widget.placeId);

    if (place == null) {
      return Center(
        child: V7EmptyStateCard(
          icon: Icons.location_off_outlined,
          title: 'Không tìm thấy địa điểm',
          description: 'Địa điểm không tồn tại hoặc đã bị gỡ khỏi danh mục.',
          actionLabel: 'Về Khám phá',
          onAction: () => context.go('/explore'),
        ),
      );
    }

    final reviews =
        state.reviews.where((r) => r.placeId == place.id).toList();
    final relatedPosts = state.posts
        .where((p) =>
            !p.isTakenDown &&
            (p.primaryPlaceId == place.id ||
                p.media.any((m) => m.placeId == place.id)))
        .toList();
    final avg = state.placeAverageRating(place.id);
    final isSaved = state.isSaved(V7SavedKind.place, place.id);

    return SingleChildScrollView(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 20),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 1120),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              TextButton.icon(
                icon: const Icon(Icons.arrow_back_rounded),
                label: const Text('Quay lại Khám phá'),
                onPressed: () => context.go('/explore'),
              ),
              const SizedBox(height: 8),
              // Gallery Hero
              ClipRRect(
                borderRadius: BorderRadius.circular(V7Radius.xl),
                child: SizedBox(
                  height: 300,
                  width: double.infinity,
                  child: V7MediaImage(
                    assetPath: place.coverAsset,
                    isMissing: place.isMissingMedia,
                  ),
                ),
              ),
              const SizedBox(height: 18),
              // Header + Primary CTAs
              Wrap(
                spacing: 12,
                runSpacing: 12,
                alignment: WrapAlignment.spaceBetween,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(place.name,
                          style: Theme.of(context).textTheme.headlineMedium),
                      const SizedBox(height: 4),
                      Text(
                        '${place.region}, ${place.country} · ${reviews.isEmpty ? 'Chưa có đánh giá' : '★ ${avg.toStringAsFixed(1)} (${reviews.length} đánh giá)'}',
                        style: Theme.of(context).textTheme.bodyMedium,
                      ),
                    ],
                  ),
                  Wrap(
                    spacing: 10,
                    children: [
                      OutlinedButton.icon(
                        icon: Icon(
                          isSaved
                              ? Icons.bookmark_rounded
                              : Icons.bookmark_border_rounded,
                        ),
                        label: Text(isSaved ? 'Đã lưu' : 'Lưu'),
                        onPressed: () => showV7SaveToCollectionModal(
                          context,
                          ref,
                          kind: V7SavedKind.place,
                          targetId: place.id,
                          title: place.name,
                          subtitle: '${place.region} · ${place.category}',
                          thumbnailAsset: place.coverAsset,
                        ),
                      ),
                      OutlinedButton.icon(
                        icon: const Icon(Icons.rate_review_outlined),
                        label: const Text('Viết đánh giá'),
                        onPressed: () =>
                            showV7ReviewEditorModal(context, ref, place),
                      ),
                      FilledButton.icon(
                        icon: const Icon(Icons.add_rounded),
                        label: const Text('Thêm vào chuyến đi'),
                        onPressed: () =>
                            showV7AddToTripModal(context, ref, place),
                      ),
                    ],
                  ),
                ],
              ),
              const SizedBox(height: 18),
              // Quick Facts Strip
              Wrap(
                spacing: 12,
                runSpacing: 12,
                children: [
                  _FactCard(
                      icon: Icons.schedule_rounded,
                      label: 'Thời gian tham quan',
                      value: place.visitDuration),
                  _FactCard(
                      icon: Icons.payments_outlined,
                      label: 'Chi phí tham khảo',
                      value: place.priceHint),
                  _FactCard(
                      icon: Icons.groups_outlined,
                      label: 'Phù hợp với',
                      value: place.suitableFor),
                  _FactCard(
                      icon: Icons.wb_sunny_outlined,
                      label: 'Mùa đẹp nhất',
                      value: place.bestSeason),
                ],
              ),
              const SizedBox(height: 20),
              // Tabs
              Row(
                children: [
                  ChoiceChip(
                    label: const Text('Tổng quan'),
                    selected: _tab == 0,
                    onSelected: (_) => setState(() => _tab = 0),
                  ),
                  const SizedBox(width: 8),
                  ChoiceChip(
                    label: Text('Đánh giá (${reviews.length})'),
                    selected: _tab == 1,
                    onSelected: (_) => setState(() => _tab = 1),
                  ),
                  const SizedBox(width: 8),
                  ChoiceChip(
                    label: Text('Bài viết cộng đồng (${relatedPosts.length})'),
                    selected: _tab == 2,
                    onSelected: (_) => setState(() => _tab = 2),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              if (_tab == 0)
                V7SurfaceCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Giới thiệu',
                          style: Theme.of(context).textTheme.titleMedium),
                      const SizedBox(height: 8),
                      Text(place.summary,
                          style: Theme.of(context).textTheme.bodyLarge),
                      const SizedBox(height: 12),
                      Wrap(
                        spacing: 8,
                        children: place.tags
                            .map((t) => V7PillBadge(
                                  label: t,
                                  backgroundColor: c.accentSoft,
                                  textColor: c.accentInk,
                                ))
                            .toList(),
                      ),
                    ],
                  ),
                )
              else if (_tab == 1)
                Column(
                  children: [
                    if (reviews.isEmpty)
                      V7EmptyStateCard(
                        icon: Icons.star_border_rounded,
                        title: 'Chưa có đánh giá nào',
                        description:
                            'Hãy là người đầu tiên chia sẻ trải nghiệm thực tế cho địa điểm này.',
                        actionLabel: 'Viết đánh giá đầu tiên',
                        onAction: () =>
                            showV7ReviewEditorModal(context, ref, place),
                      )
                    else
                      ...reviews.map((rev) {
                        final author = state.userById(rev.authorId);
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 12),
                          child: V7SurfaceCard(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                if (author != null)
                                  V7AuthorRow(
                                    user: author,
                                    subtitle: rev.createdAtLabel,
                                    onTap: () =>
                                        context.go('/profile/${author.handle}'),
                                    trailing: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: List.generate(
                                        5,
                                        (idx) => Icon(
                                          idx < rev.rating
                                              ? Icons.star_rounded
                                              : Icons.star_outline_rounded,
                                          size: 16,
                                          color: const Color(0xFFE59A1D),
                                        ),
                                      ),
                                    ),
                                  ),
                                const SizedBox(height: 10),
                                Text(rev.body,
                                    style:
                                        Theme.of(context).textTheme.bodyLarge),
                              ],
                            ),
                          ),
                        );
                      }),
                  ],
                )
              else
                Column(
                  children: relatedPosts.isEmpty
                      ? [
                          const V7EmptyStateCard(
                            icon: Icons.photo_library_outlined,
                            title: 'Chưa có bài viết gắn địa điểm này',
                            description:
                                'Bạn có thể đăng bài và gắn thẻ địa điểm này từ trình soạn thảo.',
                          ),
                        ]
                      : relatedPosts
                          .map((p) => Padding(
                                padding: const EdgeInsets.only(bottom: 10),
                                child: V7SurfaceCard(
                                  onTap: () => context.go('/post/${p.id}'),
                                  child: ListTile(
                                    contentPadding: EdgeInsets.zero,
                                    leading: V7MediaImage(
                                      assetPath: p.media.isNotEmpty
                                          ? p.media.first.assetPath
                                          : '',
                                      isMissing: p.media.isEmpty ||
                                          p.media.first.isMissing,
                                      width: 64,
                                      height: 54,
                                      borderRadius: BorderRadius.circular(8),
                                    ),
                                    title: Text(p.caption,
                                        maxLines: 2,
                                        overflow: TextOverflow.ellipsis),
                                    subtitle: Text(p.createdAtLabel),
                                  ),
                                ),
                              ))
                          .toList(),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _FactCard extends StatelessWidget {
  const _FactCard({
    required this.icon,
    required this.label,
    required this.value,
  });

  final IconData icon;
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final c = context.v7;
    return V7SurfaceCard(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 20, color: c.accent),
          const SizedBox(width: 10),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(label, style: TextStyle(fontSize: 11.5, color: c.inkMuted)),
              Text(value,
                  style: const TextStyle(
                      fontSize: 13.5, fontWeight: FontWeight.w700)),
            ],
          ),
        ],
      ),
    );
  }
}

/// Living Guide Screen (/guide/:guideId):
/// Editorial reader + Independent Full/Partial Copy + Proposed Edits review.
class V7LivingGuideScreen extends ConsumerStatefulWidget {
  const V7LivingGuideScreen({super.key, required this.guideId});

  final String guideId;

  @override
  ConsumerState<V7LivingGuideScreen> createState() =>
      _V7LivingGuideScreenState();
}

class _V7LivingGuideScreenState extends ConsumerState<V7LivingGuideScreen> {
  final TextEditingController _proposalCtrl = TextEditingController();

  @override
  void dispose() {
    _proposalCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(v7StateProvider);
    final c = context.v7;
    final guide = state.guideById(widget.guideId);

    if (guide == null) {
      return Center(
        child: V7EmptyStateCard(
          icon: Icons.menu_book_outlined,
          title: 'Không tìm thấy cẩm nang',
          description: 'Cẩm nang có thể đã bị gỡ hoặc đổi đường dẫn.',
          actionLabel: 'Về Khám phá',
          onAction: () => context.go('/explore'),
        ),
      );
    }

    final author = state.userById(guide.authorId);
    final isAuthor = state.currentUserId == guide.authorId;

    return SingleChildScrollView(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 20),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 960),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Editorial Hero
              ClipRRect(
                borderRadius: BorderRadius.circular(V7Radius.xl),
                child: SizedBox(
                  height: 260,
                  width: double.infinity,
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      V7MediaImage(assetPath: guide.coverAsset),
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
                              label: 'CẨM NANG · ${guide.durationLabel}',
                              backgroundColor: Colors.black45,
                              textColor: Colors.white,
                            ),
                            const SizedBox(height: 10),
                            Text(
                              guide.title,
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 28,
                                fontWeight: FontWeight.w800,
                                height: 1.18,
                              ),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              'Bởi ${author?.displayName ?? 'TripMate'} · ${guide.updatedAtLabel}',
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
              // Copy & Save action bar
              V7SurfaceCard(
                child: Wrap(
                  spacing: 12,
                  runSpacing: 12,
                  alignment: WrapAlignment.spaceBetween,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Dùng cẩm nang này cho chuyến đi của bạn',
                            style: Theme.of(context).textTheme.titleMedium),
                        Text('Chọn toàn bộ hoặc từng ngày — bản sao độc lập (BR-06, BR-07).',
                            style: Theme.of(context).textTheme.bodyMedium),
                      ],
                    ),
                    Wrap(
                      spacing: 10,
                      children: [
                        OutlinedButton.icon(
                          icon: const Icon(Icons.bookmark_border_rounded),
                          label: const Text('Lưu cẩm nang'),
                          onPressed: () => showV7SaveToCollectionModal(
                            context,
                            ref,
                            kind: V7SavedKind.guide,
                            targetId: guide.id,
                            title: guide.title,
                            subtitle: guide.durationLabel,
                            thumbnailAsset: guide.coverAsset,
                          ),
                        ),
                        FilledButton.icon(
                          icon: const Icon(Icons.copy_all_rounded),
                          label: const Text('Dùng lịch trình này'),
                          onPressed: () => showV7CopyItineraryModal(
                            context,
                            ref,
                            sourceTitle: guide.title,
                            days: guide.days,
                            onConfirmCopy: (days) => ref
                                .read(v7StateProvider.notifier)
                                .copyGuideToNewTrip(
                                  guideId: guide.id,
                                  selectedDayNumbers: days,
                                ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 18),
              V7SurfaceCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Vì sao nên đi?',
                        style: Theme.of(context).textTheme.titleLarge),
                    const SizedBox(height: 8),
                    Text(guide.whyGo,
                        style: Theme.of(context).textTheme.bodyLarge),
                    const SizedBox(height: 16),
                    Text('Mẹo thực tế',
                        style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 8),
                    ...guide.tips.map((tip) => Padding(
                          padding: const EdgeInsets.only(bottom: 6),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Icon(Icons.check_circle_outline_rounded,
                                  size: 18, color: c.accent),
                              const SizedBox(width: 8),
                              Expanded(child: Text(tip)),
                            ],
                          ),
                        )),
                  ],
                ),
              ),
              const SizedBox(height: 18),
              Text('Lịch trình gợi ý',
                  style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: 10),
              ...guide.days.map((day) => Padding(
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
                                trailing: a.placeId != null
                                    ? TextButton(
                                        onPressed: () =>
                                            context.go('/place/${a.placeId}'),
                                        child: const Text('Địa điểm'),
                                      )
                                    : null,
                              )),
                        ],
                      ),
                    ),
                  )),
              const SizedBox(height: 18),
              // Community Proposed Edits section
              V7SurfaceCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Đề xuất cập nhật cẩm nang (${guide.proposals.length})',
                        style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 8),
                    ...guide.proposals.map((prop) {
                      final propAuthor = state.userById(prop.authorId);
                      return ListTile(
                        contentPadding: EdgeInsets.zero,
                        title: Text(prop.summary),
                        subtitle: Text(
                            'Bởi @${propAuthor?.handle ?? 'user'} · ${prop.createdAtLabel} · Trạng thái: ${prop.status}'),
                        trailing: isAuthor && prop.status == 'pending'
                            ? Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  TextButton(
                                    onPressed: () => ref
                                        .read(v7StateProvider.notifier)
                                        .reviewGuideProposal(
                                          guideId: guide.id,
                                          proposalId: prop.id,
                                          approve: false,
                                        ),
                                    child: const Text('Từ chối'),
                                  ),
                                  FilledButton(
                                    onPressed: () => ref
                                        .read(v7StateProvider.notifier)
                                        .reviewGuideProposal(
                                          guideId: guide.id,
                                          proposalId: prop.id,
                                          approve: true,
                                        ),
                                    child: const Text('Duyệt'),
                                  ),
                                ],
                              )
                            : V7PillBadge(label: prop.status.toUpperCase()),
                      );
                    }),
                    const Divider(height: 20),
                    Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: _proposalCtrl,
                            decoration: const InputDecoration(
                              hintText: 'Đề xuất cập nhật giờ mở cửa, địa điểm mới...',
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        FilledButton(
                          onPressed: () async {
                            if (!await ensureV7SignedIn(context, ref,
                                actionLabel: 'gửi đề xuất chỉnh sửa')) {
                              return;
                            }
                            if (_proposalCtrl.text.trim().isEmpty) return;
                            ref
                                .read(v7StateProvider.notifier)
                                .submitGuideProposal(
                                  guideId: guide.id,
                                  summary: _proposalCtrl.text,
                                );
                            _proposalCtrl.clear();
                          },
                          child: const Text('Gửi đề xuất'),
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
}
