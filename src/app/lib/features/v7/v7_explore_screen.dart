import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'v7_components.dart';
import 'v7_coordinate_map.dart';
import 'v7_fixtures.dart';
import 'v7_models.dart';
import 'v7_overlays.dart';
import 'v7_search_text.dart';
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
    final isDesktop = !v7UsesPhoneLayout(width);
    final largeText = MediaQuery.textScalerOf(context).scale(16) > 24;
    final cols = width >= 1280 ? 4 : (isDesktop ? 3 : (largeText ? 1 : 2));
    final guides = state.discoverableGuides.toList();
    final featuredGuide = guides.firstOrNull;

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
                      Positioned.fill(
                        child: V7MediaImage(assetPath: isDesktop ? V7Fixtures.imgHaLong : V7Fixtures.imgDaLat),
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
                            Text(
                              isDesktop ? 'KHÁM PHÁ CÙNG TRIPMATE' : 'Khám phá',
                              style: const TextStyle(
                                color: Colors.white70,
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                letterSpacing: 1,
                              ),
                            ),
                            const SizedBox(height: 8),
                            Text(
                              isDesktop ? 'Khám phá những điểm đến tuyệt vời' : 'Đà Lạt',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 30,
                                fontWeight: FontWeight.w800,
                                height: 1.15,
                              ),
                            ),
                            if (!isDesktop) ...[
                              const SizedBox(height: 8),
                              const Text('Hồ, đồi chè và những chuyến đi chậm',
                                  style: TextStyle(color: Colors.white)),
                            ],
                            const SizedBox(height: 14),
                            Wrap(
                              spacing: 10,
                              runSpacing: 8,
                              children: [
                                FilledButton.icon(
                                  icon: const Icon(Icons.search_rounded, size: 18),
                                  label: const Text('Tìm kiếm nâng cao'),
                                  onPressed: () => context.go('/search?q='),
                                ),
                                if (featuredGuide != null) FilledButton.icon(
                                  style: FilledButton.styleFrom(
                                    backgroundColor: Colors.white,
                                    foregroundColor: const Color(0xFF181615),
                                  ),
                                  icon: const Icon(Icons.menu_book_outlined,
                                      size: 18),
                                  label: const Text('Đọc cẩm nang nổi bật'),
                                  onPressed: () =>
                                      context.go('/guide/${featuredGuide.id}'),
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
              if (guides.isEmpty)
                const V7EmptyStateCard(
                  icon: Icons.menu_book_outlined,
                  title: 'Chưa có cẩm nang phù hợp',
                  description: 'Bạn có thể tiếp tục khám phá các địa điểm được gợi ý.',
                )
              else largeText
                  ? Column(
                      children: [
                        for (final guide in guides)
                          Padding(
                            padding: const EdgeInsets.only(bottom: 16),
                            child: V7SurfaceCard(
                              onTap: () => context.go('/guide/${guide.id}'),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  V7MediaImage(
                                    assetPath: guide.coverAsset,
                                    width: double.infinity,
                                    height: 150,
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  const SizedBox(height: 12),
                                  Text(guide.title, style: Theme.of(context).textTheme.titleMedium),
                                  Text('${guide.durationLabel} · ${guide.updatedAtLabel}'),
                                ],
                              ),
                            ),
                          ),
                      ],
                    )
                  : GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: guides.length,
                gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: isDesktop ? 2 : 1,
                  crossAxisSpacing: 16,
                  mainAxisSpacing: 16,
                  childAspectRatio: isDesktop ? 2.6 : 1.9,
                ),
                itemBuilder: (ctx, i) {
                  final g = guides[i];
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
  final _searchableFields = Expando<List<String>>();
  String _entityFilter = 'all'; // all | place | guide | trip | post
  String _categoryFilter = 'all';
  bool _showMapPreview = false;
  bool _sortByName = false;
  int _limit = 12;

  @override
  void initState() {
    super.initState();
    _ctrl = TextEditingController();
    _restoreSearch();
  }

  @override
  void didUpdateWidget(covariant V7SearchScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.initialQuery != widget.initialQuery) _restoreSearch();
  }

  void _restoreSearch() {
    final session = ref.read(v7ViewSessionProvider);
    final values = session.searchViews[widget.initialQuery];
    _ctrl.text = values?.$1 ?? widget.initialQuery;
    _entityFilter = values?.$2 ?? 'all';
    _categoryFilter = values?.$3 ?? 'all';
    _sortByName = values?.$4 ?? false;
    _limit = 12;
  }

  void _alterSearch(VoidCallback apply) {
    setState(() {
      apply();
      ref.read(v7ViewSessionProvider).searchViews[widget.initialQuery] =
          (_ctrl.text, _entityFilter, _categoryFilter, _sortByName);
    });
  }

  void _commitSearch(String value) {
    final query = value.trim();
    if (query.isEmpty) return;
    final history = ref.read(v7ViewSessionProvider).queryHistory;
    history.remove(query);
    history.insert(0, query);
    if (history.length > 8) history.removeLast();
    _alterSearch(() {});
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(v7StateProvider);
    ref.listen(v7ViewSessionProvider, (_, _) => setState(_restoreSearch));
    final width = MediaQuery.sizeOf(context).width;
    final isDesktop = !v7UsesPhoneLayout(width);
    final q = normalizeV7Search(_ctrl.text);
    bool matches(Object record, List<String> Function() fields) {
      final normalized = _searchableFields[record] ??= [
        for (final field in fields()) normalizeV7Search(field),
      ];
      return normalized.any((field) => field.contains(q));
    }

    final matchedPlaces = state.places.where((p) {
      final matchesQ = q.isEmpty ||
          matches(p, () => [p.name, p.region, p.country]);
      final matchesCat =
          _categoryFilter == 'all' || p.category == _categoryFilter;
      return matchesQ && matchesCat;
    }).toList();

    final matchedGuides = state.discoverableGuides
        .where((g) =>
            (q.isEmpty ||
            matches(g, () => [g.title, g.destination])))
        .toList();

    final matchedPosts = state.posts
        .where((p) =>
            p.audience != V7Audience.linkOnly && state.canViewPost(p) &&
            (q.isEmpty || matches(p, () => [p.caption, ?p.primaryPlaceName])))
        .toList();

    final matchedPubs = state.publications
        .where((p) =>
            p.audience != V7Audience.linkOnly && state.canViewPublication(p) &&
            (q.isEmpty || matches(p, () => [p.title, p.destination])))
        .toList();
    final matchedPeople = q.isEmpty ? const <V7User>[] : state.users.where((user) =>
      !user.isModerator && !state.hasBlockWith(user.id) &&
      matches(user, () => ['${user.displayName} @${user.handle}']),
    ).toList();
    if (_sortByName) {
      matchedPlaces.sort((a, b) => a.name.compareTo(b.name));
      matchedGuides.sort((a, b) => a.title.compareTo(b.title));
      matchedPubs.sort((a, b) => a.title.compareTo(b.title));
      if (matchedPeople.isNotEmpty) matchedPeople.sort((a, b) => a.displayName.compareTo(b.displayName));
    }
    final types = [
      ('all', 'Tất cả', matchedPlaces.length + matchedGuides.length + matchedPosts.length +
          matchedPubs.length + matchedPeople.length),
      ('place', 'Địa điểm', matchedPlaces.length),
      ('guide', 'Cẩm nang', matchedGuides.length),
      ('trip', 'Lịch trình', matchedPubs.length),
      ('post', 'Bài viết', matchedPosts.length),
      ('person', 'Người dùng', matchedPeople.length),
    ];
    final currentCount = types.firstWhere((type) => type.$1 == _entityFilter).$3;
    final showPlaceMapControl = _entityFilter == 'all' || _entityFilter == 'place';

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
              if (v != null) _alterSearch(() => _entityFilter = v);
            },
            child: Column(
              children: [
                for (final item in types)
                  RadioListTile<String>(
                    dense: true,
                    contentPadding: EdgeInsets.zero,
                    value: item.$1,
                    title: Text('${item.$2} (${item.$3})', style: const TextStyle(fontSize: 13.5)),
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
                      onSelected: (_) => _alterSearch(() => _categoryFilter = cat),
                    ))
                .toList(),
          ),
        ],
      ),
    );

    final resultRows = <Widget Function()>[
        () => Row(
          children: [
            Expanded(
              child: TextField(
                controller: _ctrl,
                decoration: InputDecoration(
                  prefixIcon: const Icon(Icons.search_rounded),
                  labelText: 'Tìm kiếm',
                  hintText: 'Tìm địa điểm, cẩm nang, lịch trình, bài viết...',
                  suffixIcon: _ctrl.text.isNotEmpty
                      ? IconButton(
                          icon: const Icon(Icons.clear_rounded),
                          tooltip: 'Xoá từ khoá',
                          onPressed: () {
                            _ctrl.clear();
                            _alterSearch(() => _limit = 12);
                          },
                        )
                      : null,
                ),
                onChanged: (_) => _alterSearch(() => _limit = 12),
                onSubmitted: _commitSearch,
              ),
            ),
            if (showPlaceMapControl) ...[
              const SizedBox(width: 10),
              IconButton.outlined(
                icon: Icon(_showMapPreview ? Icons.list_rounded : Icons.map_outlined),
                tooltip: _showMapPreview ? 'Ẩn bản đồ địa điểm' : 'Bản đồ địa điểm',
                onPressed: () => setState(() => _showMapPreview = !_showMapPreview),
              ),
            ],
          ],
        ),
        () => const SizedBox(height: 8),
        if (q.isEmpty && ref.read(v7ViewSessionProvider).queryHistory.isNotEmpty)
          () => Wrap(spacing: 6, children: [
            for (final term in ref.read(v7ViewSessionProvider).queryHistory)
              ActionChip(label: Text(term), onPressed: () {
                _ctrl.text = term;
                _commitSearch(term);
              }),
          ]),
        () => Wrap(spacing: 6, runSpacing: 4, crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            if (!isDesktop)
              for (final type in types)
                ChoiceChip(label: Text(type.$2), selected: type.$1 == _entityFilter,
                  onSelected: (_) => _alterSearch(() => _entityFilter = type.$1)),
            FilterChip(
              label: const Text('Xếp theo tên'),
              selected: _sortByName,
              onSelected: (value) => _alterSearch(() => _sortByName = value),
            ),
          ]),
        () => const SizedBox(height: 16),
        if (_showMapPreview && showPlaceMapControl) ...[
          () => V7CoordinateMap(
            title: 'Bản đồ địa điểm',
            stops: [
              for (final place in matchedPlaces)
                if (place.hasCoordinates) (place: place, label: place.name),
            ],
            emptyMessage: 'Kết quả hiện tại chưa có địa điểm có tọa độ.',
            isVietnamese: state.isVietnamese,
          ),
          () => const SizedBox(height: 16),
        ],
        if ((_entityFilter == 'all' || _entityFilter == 'place') &&
            matchedPlaces.isNotEmpty) ...[
          () => Text('Địa điểm (${matchedPlaces.length})',
              style: Theme.of(context).textTheme.titleLarge),
          () => const SizedBox(height: 10),
          for (final p in matchedPlaces.take(_limit)) () => Padding(
                key: ValueKey(('place', p.id)),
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
                            TextButton(
                              onPressed: () => context.go('/place/${p.id}'),
                              style: TextButton.styleFrom(padding: EdgeInsets.zero,
                                alignment: Alignment.centerLeft),
                              child: Text(p.name, style: Theme.of(context).textTheme.titleMedium),
                            ),
                            Text('${p.region}, ${p.country} · ${p.category}',
                                style: Theme.of(context).textTheme.bodyMedium),
                          ],
                        ),
                      ),
                      if (isDesktop) FilledButton.tonal(
                        onPressed: () => showV7AddToTripModal(context, ref, p),
                        child: const Text('Thêm vào chuyến'),
                      ),
                    ],
                  ),
                ),
              ),
          () => const SizedBox(height: 16),
        ],
        if ((_entityFilter == 'all' || _entityFilter == 'guide') &&
            matchedGuides.isNotEmpty) ...[
          () => Text('Cẩm nang (${matchedGuides.length})',
              style: Theme.of(context).textTheme.titleLarge),
          () => const SizedBox(height: 10),
          for (final g in matchedGuides.take(_limit)) () => Padding(
                key: ValueKey(('guide', g.id)),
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
              ),
        ],
        if ((_entityFilter == 'all' || _entityFilter == 'post') &&
            matchedPosts.isNotEmpty) ...[
          () => const SizedBox(height: 16),
          () => Text('Bài viết cộng đồng (${matchedPosts.length})',
              style: Theme.of(context).textTheme.titleLarge),
          () => const SizedBox(height: 10),
          for (final post in matchedPosts.take(_limit)) () => Padding(
                key: ValueKey(('post', post.id)),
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
              ),
        ],
        if ((_entityFilter == 'all' || _entityFilter == 'trip') && matchedPubs.isNotEmpty) ...[
          () => const SizedBox(height: 16),
          () => Text('Lịch trình công khai (${matchedPubs.length})', style: Theme.of(context).textTheme.titleLarge),
          for (final trip in matchedPubs.take(_limit))
            () => ListTile(
              key: ValueKey(('trip', trip.id)),
              leading: const Icon(Icons.luggage_outlined),
              title: Text(trip.title),
              subtitle: Text(trip.durationLabel),
              onTap: () => context.go('/publication/${trip.id}'),
            ),
        ],
        if ((_entityFilter == 'all' || _entityFilter == 'person') && matchedPeople.isNotEmpty) ...[
          () => const SizedBox(height: 16),
          () => Text('Người dùng (${matchedPeople.length})', style: Theme.of(context).textTheme.titleLarge),
          for (final person in matchedPeople.take(_limit))
            () => ListTile(
              key: ValueKey(('person', person.id)),
              leading: V7Avatar.user(person),
              title: Text(person.displayName),
              subtitle: Text('@${person.handle}'),
              onTap: () => context.go('/profile/${person.handle}'),
            ),
        ],
        if ((_entityFilter == 'all' && types.skip(1).any((type) => type.$3 > _limit)) ||
            (_entityFilter != 'all' && currentCount > _limit))
          () => Align(
            alignment: Alignment.centerLeft,
            child: TextButton(onPressed: () => setState(() => _limit += 12), child: const Text('Xem thêm kết quả')),
          ),
        if (currentCount == 0)
          () => V7EmptyStateCard(
            icon: Icons.search_off_rounded,
            title: 'Không tìm thấy kết quả phù hợp',
            description: 'Hãy thử từ khoá khác hoặc xoá bộ lọc hiện tại.',
            actionLabel: 'Xoá bộ lọc',
            onAction: () {
              _ctrl.clear();
              _alterSearch(() {
                _entityFilter = 'all';
                _categoryFilter = 'all';
              });
            },
          ),
    ];
    final results = SliverList.builder(
      itemCount: resultRows.length,
      itemBuilder: (_, index) => resultRows[index](),
    );

    return Padding(
      padding: EdgeInsets.symmetric(horizontal: isDesktop ? 24 : 16),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: V7Space.maxContentWidth),
          child: CustomScrollView(
            slivers: [
              const SliverToBoxAdapter(child: SizedBox(height: 20)),
              if (isDesktop)
                SliverCrossAxisGroup(slivers: [
                  SliverConstrainedCrossAxis(
                    maxExtent: 270,
                    sliver: SliverToBoxAdapter(child: filterRail),
                  ),
                  const SliverConstrainedCrossAxis(
                    maxExtent: 24,
                    sliver: SliverToBoxAdapter(child: SizedBox.shrink()),
                  ),
                  results,
                ])
              else ...[
                results,
                const SliverToBoxAdapter(child: SizedBox(height: 16)),
                SliverToBoxAdapter(child: filterRail),
              ],
              const SliverToBoxAdapter(child: SizedBox(height: 20)),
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
            p.audience != V7Audience.linkOnly && state.canViewPost(p) &&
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
                  if (place.openingHours.isNotEmpty)
                    _FactCard(
                      icon: Icons.access_time_rounded,
                      label: 'Giờ mở cửa',
                      value: place.openingHours,
                    ),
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
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  ChoiceChip(
                    label: const Text('Tổng quan'),
                    selected: _tab == 0,
                    onSelected: (_) => setState(() => _tab = 0),
                  ),
                  ChoiceChip(
                    label: Text('Đánh giá (${reviews.length})'),
                    selected: _tab == 1,
                    onSelected: (_) => setState(() => _tab = 1),
                  ),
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
                      if (ref.read(v7LiveProvider) == null) ...[
                        const SizedBox(height: 12),
                        TextButton.icon(
                          icon: const Icon(Icons.edit_note_rounded),
                          label: const Text('Đề xuất hiệu chỉnh'),
                          onPressed: () => showV7CatalogCorrectionDialog(context, ref, place),
                        ),
                      ],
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
                                if (state.currentUserId == rev.authorId &&
                                    ref.read(v7LiveProvider) == null)
                                  Wrap(spacing: 8, children: [
                                    TextButton(
                                      onPressed: () => showV7ReviewEditorModal(context, ref, place),
                                      child: const Text('Sửa đánh giá'),
                                    ),
                                    TextButton(
                                      onPressed: () {
                                        final id = ref.read(v7StateProvider.notifier).shareReview(rev.id);
                                        if (id != null) context.go('/post/$id');
                                      },
                                      child: const Text('Chia sẻ đánh giá'),
                                    ),
                                    TextButton(
                                      onPressed: () async {
                                        if (await showV7ConfirmDialog(context,
                                            title: 'Xoá đánh giá?',
                                            message: 'Bài chia sẻ đánh giá cũng sẽ không còn khả dụng.',
                                            confirmLabel: 'Xoá đánh giá') && mounted) {
                                          ref.read(v7StateProvider.notifier).deleteReview(rev.id);
                                        }
                                      },
                                      child: const Text('Xoá đánh giá'),
                                    ),
                                  ]),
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
          Flexible(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label, style: TextStyle(fontSize: 11.5, color: c.inkMuted)),
                Text(value,
                    style: const TextStyle(
                        fontSize: 13.5, fontWeight: FontWeight.w700)),
              ],
            ),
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
  final _proposalFieldKey = GlobalKey();
  final _proposalFocus = FocusNode();
  bool _showGuideMap = false;
  String? _proposalError;

  @override
  void initState() {
    super.initState();
    _proposalFocus.addListener(() {
      if (!_proposalFocus.hasFocus) return;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted || !_proposalFocus.hasFocus) return;
        final field = _proposalFieldKey.currentContext?.findRenderObject();
        field?.showOnScreen(rect: field.paintBounds.inflate(16));
      });
    });
  }

  @override
  void didUpdateWidget(covariant V7LivingGuideScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.guideId != widget.guideId) {
      _proposalCtrl.clear();
      _proposalError = null;
      _showGuideMap = false;
    }
  }

  @override
  void dispose() {
    _proposalFocus.dispose();
    _proposalCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(v7StateProvider);
    ref.listen(v7StateProvider.select((state) => state.currentUserId), (_, _) {
      _proposalCtrl.clear();
      _proposalError = null;
    });
    final c = context.v7;
    final guide = state.guideById(widget.guideId);

    if (guide == null || !state.canViewGuide(guide)) {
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
    final proposals = guide.proposals.where((prop) =>
        isAuthor || prop.authorId == state.currentUserId);
    final mapStops = !_showGuideMap ? const <V7MapStop>[] : [
      for (final id in {
        for (final day in guide.days)
          for (final activity in day.activities)
            ?activity.placeId,
        ...guide.linkedPlaceIds,
      })
        if (state.placeById(id) case final place? when place.hasCoordinates)
          (place: place, label: place.name),
    ];

    return SingleChildScrollView(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 20),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 960),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(V7Radius.xl),
                child: Stack(
                  children: [
                    Positioned.fill(child: V7MediaImage(assetPath: guide.coverAsset)),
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
                      constraints: const BoxConstraints(minHeight: 260),
                      child: SizedBox(
                        width: double.infinity,
                        child: Padding(
                          padding: const EdgeInsets.all(24),
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisAlignment: MainAxisAlignment.end,
                            children: [
                              V7PillBadge(
                                label: 'CẨM NANG · ${guide.durationLabel}',
                                backgroundColor: Colors.black45,
                                textColor: Colors.white,
                              ),
                              const SizedBox(height: 10),
                              Semantics(
                                header: true,
                                child: Text(
                                  guide.title,
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 28,
                                    fontWeight: FontWeight.w800,
                                    height: 1.18,
                                  ),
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
                      ),
                    ),
                  ],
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
                        Text('Phiên bản ${guide.revision} · Bản sao lịch trình dùng được độc lập',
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
                            onConfirmCopy: (days, places, destination) => ref
                                .read(v7StateProvider.notifier)
                                .copyGuideToNewTrip(
                                  guideId: guide.id,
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
              Wrap(
                spacing: 12,
                runSpacing: 8,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  Text('Lịch trình gợi ý', style: Theme.of(context).textTheme.titleLarge),
                  if (isAuthor && guide.days.any((day) => day.activities.isNotEmpty))
                    OutlinedButton.icon(
                      onPressed: () => showDialog<void>(
                        context: context,
                        builder: (_) => _GuideActivityNoteDialog(guide: guide),
                      ),
                      icon: const Icon(Icons.edit_outlined, size: 18),
                      label: const Text('Sửa ghi chú lịch trình'),
                    ),
                  OutlinedButton.icon(
                    onPressed: () => setState(() => _showGuideMap = !_showGuideMap),
                    icon: const Icon(Icons.map_outlined, size: 18),
                    label: Text(_showGuideMap ? 'Ẩn bản đồ cẩm nang' : 'Bản đồ cẩm nang'),
                  ),
                ],
              ),
              if (_showGuideMap) ...[
                const SizedBox(height: 10),
                V7CoordinateMap(
                  title: 'Địa điểm trong cẩm nang',
                  stops: mapStops,
                  emptyMessage: 'Cẩm nang chưa có địa điểm có tọa độ.',
                  isVietnamese: state.isVietnamese,
                ),
              ],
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
              if (guide.changes.isNotEmpty) ...[
                V7SurfaceCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Lịch sử cập nhật', style: Theme.of(context).textTheme.titleMedium),
                      const SizedBox(height: 8),
                      for (final change in guide.changes)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 12),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text('Phiên bản ${change.revision} · ${change.activityTitle}',
                                  style: Theme.of(context).textTheme.titleSmall),
                              Text(change.note),
                            ],
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(height: 18),
              ],
              V7SurfaceCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(isAuthor ? 'Đề xuất cập nhật cẩm nang (${proposals.length})' : 'Góp ý cho tác giả',
                        style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 8),
                    if (isAuthor && proposals.isEmpty) const Text('Chưa có đề xuất.'),
                    ...proposals.map((prop) {
                      final propAuthor = state.userById(prop.authorId);
                      final status = switch (prop.status) {
                        'approved' => 'Đã áp dụng',
                        'rejected' => 'Đã từ chối',
                        _ => 'Chờ xem xét',
                      };
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 12),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(prop.summary),
                            Text('@${propAuthor?.handle ?? 'user'} · ${prop.createdAtLabel} · $status'),
                            if (isAuthor && prop.status == 'pending')
                              Wrap(
                                spacing: 8,
                                runSpacing: 8,
                                children: [
                                  TextButton(
                                    onPressed: () {
                                      final rejected = ref.read(v7StateProvider.notifier)
                                          .rejectGuideProposal(guideId: guide.id, proposalId: prop.id);
                                      setState(() => _proposalError = rejected
                                          ? null : 'Chưa thể từ chối đề xuất. Hãy thử lại.');
                                    },
                                    child: const Text('Từ chối'),
                                  ),
                                  FilledButton(
                                    onPressed: () => showDialog<void>(
                                      context: context,
                                      builder: (_) => _GuideActivityNoteDialog(guide: guide, proposal: prop),
                                    ),
                                    child: const Text('Áp dụng đề xuất'),
                                  ),
                                ],
                              ),
                          ],
                        ),
                      );
                    }),
                    if (!isAuthor) ...[
                      TextField(
                        key: _proposalFieldKey,
                        autofillHints: null,
                        controller: _proposalCtrl,
                        focusNode: _proposalFocus,
                        maxLength: 400,
                        maxLines: 3,
                        decoration: const InputDecoration(labelText: 'Nội dung góp ý'),
                      ),
                      const SizedBox(height: 8),
                      FilledButton(
                          onPressed: () async {
                            if (_proposalCtrl.text.trim().isEmpty) {
                              setState(() => _proposalError = 'Nhập nội dung góp ý.');
                              return;
                            }
                            if (!await ensureV7SignedIn(context, ref,
                                actionLabel: 'gửi đề xuất chỉnh sửa') || !mounted) {
                              return;
                            }
                            final submitted = ref.read(v7StateProvider.notifier)
                                .submitGuideProposal(guideId: guide.id, summary: _proposalCtrl.text);
                            if (submitted) _proposalCtrl.clear();
                            setState(() => _proposalError = submitted
                                ? null : 'Chưa gửi được góp ý. Hãy thử lại.');
                          },
                          child: const Text('Gửi đề xuất'),
                      ),
                    ],
                    if (_proposalError case final error?)
                      Semantics(liveRegion: true, child: Text(error)),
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

class _GuideActivityNoteDialog extends ConsumerStatefulWidget {
  const _GuideActivityNoteDialog({required this.guide, this.proposal});

  final V7LivingGuide guide;
  final V7GuideProposal? proposal;

  @override
  ConsumerState<_GuideActivityNoteDialog> createState() => _GuideActivityNoteDialogState();
}

class _GuideActivityNoteDialogState extends ConsumerState<_GuideActivityNoteDialog> {
  final _note = TextEditingController();
  int? _selection;
  String? _error;

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final guide = widget.guide;
    final proposal = widget.proposal;
    final activities = [
      for (final day in guide.days)
        for (final activity in day.activities)
          (day: day.dayNumber, activity: activity),
    ];
    final selected = _selection == null ? null : activities[_selection!];

    return AlertDialog(
      scrollable: true,
      titleTextStyle: Theme.of(context).textTheme.titleLarge,
      title: Text(proposal == null ? 'Sửa ghi chú lịch trình' : 'Áp dụng đề xuất'),
      content: SizedBox(
        width: 460,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (proposal != null) ...[
              Text(proposal.summary),
              const SizedBox(height: 16),
            ],
            const Text('Hoạt động cần cập nhật'),
            const SizedBox(height: 4),
            DropdownButton<int>(
              isExpanded: true,
              itemHeight: null,
              value: _selection,
              hint: const Text('Chọn hoạt động'),
              selectedItemBuilder: (_) => List.generate(
                activities.length, (_) => const Text('Đổi hoạt động'),
              ),
              items: [
                for (final (index, stop) in activities.indexed)
                  DropdownMenuItem(
                    value: index,
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 8),
                      child: Text('Ngày ${stop.day} · ${stop.activity.title}'),
                    ),
                  ),
              ],
              onChanged: activities.isEmpty ? null : (index) {
                if (index == null) return;
                setState(() {
                  _selection = index;
                  _note.text = activities[index].activity.subtitle;
                  _error = null;
                });
              },
            ),
            if (selected != null) ...[
              Text('Ngày ${selected.day} · ${selected.activity.title}',
                  style: Theme.of(context).textTheme.titleSmall),
              const SizedBox(height: 12),
              TextField(
                autofillHints: null,
                controller: _note,
                maxLength: 400,
                maxLines: 3,
                decoration: const InputDecoration(labelText: 'Ghi chú công khai'),
              ),
            ],
            if (_error case final error?)
              Semantics(liveRegion: true, child: Text(error)),
          ],
        ),
      ),
      actions: [
        TextButton(onPressed: () => Navigator.of(context).pop(), child: const Text('Huỷ')),
        FilledButton(
          onPressed: selected == null ? null : () {
            final note = _note.text.trim();
            if (note.isEmpty || note == selected.activity.subtitle.trim()) {
              setState(() => _error = 'Nhập ghi chú mới để xuất bản.');
              return;
            }
            final published = ref.read(v7StateProvider.notifier).publishGuideActivityNote(
              guideId: guide.id,
              expectedRevision: guide.revision,
              dayNumber: selected.day,
              activityId: selected.activity.id,
              note: note,
              proposalId: proposal?.id,
            );
            if (published) {
              Navigator.of(context).pop();
            } else {
              setState(() => _error = 'Chưa xuất bản được. Kiểm tra lại kết nối hoặc phiên bản cẩm nang.');
            }
          },
          child: const Text('Xuất bản cập nhật'),
        ),
      ],
    );
  }
}
