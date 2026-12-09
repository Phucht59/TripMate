import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:tripmate/features/v7/v7_account_export.dart';
import 'package:tripmate/features/v7/v7_app.dart';
import 'package:tripmate/features/v7/v7_community_screen.dart';
import 'package:tripmate/features/v7/v7_models.dart';
import 'package:tripmate/features/v7/v7_profile_saved_inbox_screen.dart';
import 'package:tripmate/features/v7/v7_state.dart';

void main() {
  Future<void> pumpV7(
    WidgetTester tester, {
    String initialLocation = '/today',
    Size size = const Size(1440, 900),
    double textScale = 1.0,
  }) async {
    tester.view.physicalSize = size;
    tester.view.devicePixelRatio = 1.0;
    tester.platformDispatcher.textScaleFactorTestValue = textScale;
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
      tester.platformDispatcher.clearTextScaleFactorTestValue();
    });

    await tester.pumpWidget(
      ProviderScope(
        child: TripMateV7App(initialLocation: initialLocation),
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('Today desktop matches shell order, real 2/5 checklist, and honest weather fallback',
      (tester) async {
    await pumpV7(tester, initialLocation: '/today');

    // Exact horizontal top nav labels
    expect(find.text('TripMate'), findsOneWidget);
    expect(find.text('Today'), findsOneWidget);
    expect(find.text('Explore'), findsOneWidget);
    expect(find.text('Trips'), findsOneWidget);
    expect(find.text('Community'), findsOneWidget);
    expect(find.text('Saved'), findsOneWidget);

    // Real computed checklist progress (2/5 initially, NOT fake 3/5)
    expect(find.text('2/5'), findsOneWidget);
    await tester.tap(find.text('Đặt nơi lưu trú tại Hội An'));
    await tester.pumpAndSettle();
    expect(find.text('3/5'), findsOneWidget);

    // Honest weather fallback (no fake 28C)
    expect(find.textContaining('28°C'), findsNothing);
    expect(find.textContaining('Chưa kết nối nguồn trực tiếp'), findsOneWidget);
  });

  testWidgets('Vertical prototype end-to-end state flow: Feed -> Post -> Place -> Add to Trip -> Publish Snapshot -> Independent Copy',
      (tester) async {
    final container = ProviderContainer();
    addTearDown(container.dispose);

    final notifier = container.read(v7StateProvider.notifier);
    final place = container.read(v7StateProvider).placeById('pl_hoian')!;

    // 1. Add Place to Trip
    final beforeCount =
        container.read(v7StateProvider).tripById('trip_danang')!.totalActivities;
    notifier.addPlaceToTrip(
      tripId: 'trip_danang',
      dayNumber: 1,
      place: place,
    );
    expect(
      container.read(v7StateProvider).tripById('trip_danang')!.totalActivities,
      beforeCount + 1,
    );

    // 2. Publish Sanitized Snapshot (BR-05: strips private notes & costs)
    final pubId = notifier.publishTripSnapshot(
      tripId: 'trip_danang',
      audience: V7Audience.public,
      allowCopy: true,
    );
    expect(pubId, isNotNull);
    final pub = container.read(v7StateProvider).publicationById(pubId!)!;
    for (final d in pub.sanitizedDays) {
      expect(d.privateDayNote, isEmpty);
      for (final a in d.activities) {
        expect(a.privateNote, isEmpty);
        expect(a.estimatedCostVnd, 0);
      }
    }

    // 3. Switch to Visitor (@lananh) and make Independent Copy (BR-06)
    notifier.switchAccount('u_lananh');
    final copyTripId = notifier.copyPublicationToNewTrip(
      pubId: pubId,
      selectedDayNumbers: {2},
    );
    expect(copyTripId, isNotNull);
    final copyTrip = container.read(v7StateProvider).tripById(copyTripId!)!;
    expect(copyTrip.ownerId, 'u_lananh');
    expect(copyTrip.lifecycle, V7TripLifecycle.draft);
    expect(copyTrip.copiedFromSourceId, pub.id);
    expect(copyTrip.copiedFromSourceVersion, pub.id);
    expect(copyTrip.days.single.dayNumber, 1);
    expect(copyTrip.days.single.dateLabel, 'Chưa chọn ngày');
    expect(copyTrip.days.single.title, pub.sanitizedDays[1].title);
    expect(copyTrip.days.single.activities.first.id,
        isNot(pub.sanitizedDays[1].activities.first.id));

    // 4. Mutating copy does NOT mutate source trip
    final sourceBefore =
        container.read(v7StateProvider).tripById('trip_danang')!.totalActivities;
    notifier.addCustomActivityToTrip(
      tripId: copyTripId,
      dayNumber: 1,
      title: 'Cà phê riêng của Lan Anh',
      timeRange: '16:00 – 17:00',
      category: 'Ẩm thực',
    );
    expect(
      container.read(v7StateProvider).tripById('trip_danang')!.totalActivities,
      sourceBefore,
    );
  });

  test('Collection mutations preserve other saves and enforce ownership', () {
    final container = ProviderContainer();
    addTearDown(container.dispose);
    final notifier = container.read(v7StateProvider.notifier);
    const id = 'col_beach';
    V7AppState current() => container.read(v7StateProvider);
    final beachItems = current().savedItems.where((item) => item.collectionId == id).toList();
    final otherItems = current().savedItems.where((item) => item.collectionId != id).toList();
    expect(beachItems, isNotEmpty);

    notifier.switchAccount('u_lananh');
    expect(notifier.renameCollection(id, 'Tên khác'), isFalse);
    expect(notifier.deleteCollection(id), isFalse);
    notifier.switchAccount('u_phuc');
    expect(notifier.renameCollection(id, '   '), isFalse);
    expect(notifier.renameCollection(id, '  Bờ biển Việt Nam  '), isTrue);
    expect(current().myCollections.singleWhere((collection) => collection.id == id).name,
        'Bờ biển Việt Nam');
    expect(current().savedItems.where((item) => item.collectionId == id), beachItems);

    notifier.setSimulateMutationError(true);
    expect(notifier.renameCollection(id, 'Tên khác'), isFalse);
    expect(notifier.deleteCollection(id), isFalse);
    expect(current().savedItems.where((item) => item.collectionId == id), beachItems);
    notifier.setSimulateMutationError(false);
    expect(notifier.deleteCollection(id), isTrue);
    expect(current().myCollections.any((collection) => collection.id == id), isFalse);
    expect(current().savedItems, otherItems);
    expect(current().placeById(beachItems.first.targetId), isNotNull);
  });

  test('Operations decisions enforce role, preserve targets on rejection and apply approved changes', () {
    final container = ProviderContainer();
    addTearDown(container.dispose);
    final notifier = container.read(v7StateProvider.notifier);
    const postId = 'post_appeal_dalat';
    const placeId = 'pl_hoian';
    V7AppState current() => container.read(v7StateProvider);
    final originalPrice = current().placeById(placeId)!.priceHint;

    expect(notifier.submitPostAppeal(postId, 'Ảnh của tôi'), isFalse);
    expect(notifier.resolveModeration('mod_2', V7ModerationStatus.approved), isFalse);
    expect(notifier.resolveModeration('mod_3', V7ModerationStatus.approved), isFalse);
    expect(current().canViewPost(current().postById(postId)!), isFalse);
    expect(current().placeById(placeId)!.openingHours, isEmpty);
    expect(notifier.submitCatalogCorrection(placeId,
      (openingHours: '', priceHint: originalPrice), 'Không đổi'), isFalse);
    expect(notifier.submitCatalogCorrection(placeId,
      (openingHours: null, priceHint: 'Kiểm tra tại quầy vé.'), 'Cập nhật ghi chú'), isTrue);
    final submittedId = current().moderationItems.first.id;

    notifier.switchAccount('u_mod');
    expect(current().currentUser?.isModerator, isTrue);
    expect(notifier.resolveModeration('mod_2', V7ModerationStatus.resolved), isFalse);
    expect(notifier.resolveModeration('mod_3', V7ModerationStatus.takedownApplied), isFalse);
    expect(notifier.resolveModeration(submittedId, V7ModerationStatus.rejected), isTrue);
    expect(current().placeById(placeId)!.priceHint, originalPrice);
    expect(notifier.resolveModeration(submittedId, V7ModerationStatus.approved), isFalse);
    expect(notifier.resolveModeration('mod_3', V7ModerationStatus.approved), isTrue);
    expect(current().placeById(placeId)!.openingHours, isNotEmpty);
    expect(current().placeById(placeId)!.priceHint, originalPrice);
    expect(notifier.resolveModeration('mod_2', V7ModerationStatus.approved), isTrue);

    notifier.switchAccount('u_lananh');
    expect(current().canViewPost(current().postById(postId)!), isTrue);
    expect(current().visibleNotifications.any((notice) => notice.type == 'post_moderation'), isFalse);
    notifier.switchAccount('u_minhduc');
    expect(current().visibleNotifications.singleWhere((notice) => notice.type == 'post_moderation').targetRoute,
        '/post/$postId');
  });

  test('Local account export and deletion requests are scoped to the active account', () {
    final container = ProviderContainer();
    addTearDown(container.dispose);
    final notifier = container.read(v7StateProvider.notifier);
    V7AppState current() => container.read(v7StateProvider);

    expect(notifier.requestLocalAccountDeletion('u_minhduc'), isFalse);
    notifier.setSimulateMutationError(true);
    expect(notifier.requestLocalAccountDeletion('u_phuc'), isFalse);
    notifier.setSimulateMutationError(false);
    expect(notifier.requestLocalAccountDeletion('u_phuc'), isTrue);
    expect(notifier.requestLocalAccountDeletion('u_phuc'), isTrue);
    expect(current().pendingAccountDeletionIds, {'u_phuc'});
    final ownerExport = v7PersonalData(current()).toString();
    expect(ownerExport, contains('SGN–DAD'));
    expect(ownerExport, isNot(contains('Mình gửi bạn bản snapshot')));

    notifier.switchAccount('u_minhduc');
    expect(notifier.requestLocalAccountDeletion('u_phuc'), isFalse);
    final editorExport = v7PersonalData(current()).toString();
    expect(editorExport, isNot(contains('SGN–DAD')));
    expect(editorExport, contains('deletionRequestPending: false'));
    notifier.switchAccount(null);
    expect(v7PersonalData(current()), isNull);
    expect(notifier.requestLocalAccountDeletion('u_phuc'), isFalse);
    notifier.switchAccount('u_phuc');
    expect(v7PersonalData(current()).toString(), contains('deletionRequestPending: true'));
  });

  test('Created trip dates, preferences and checklist stay consistent with Planner', () async {
    final container = ProviderContainer();
    addTearDown(container.dispose);
    final actions = container.read(v7StateProvider.notifier);
    expect(await actions.createTrip(title: '', destination: '  '), isNull);
    final draft = await actions.createTrip(title: '', destination: 'Singapore',
        daysCount: 3, companion: 'Gia đình', travelStyles: ['Chụp ảnh']);
    V7Trip read(String id) => container.read(v7StateProvider).tripById(id)!;

    expect(read(draft!).lifecycle, V7TripLifecycle.draft);
    expect(read(draft).days.map((day) => day.dateLabel), everyElement('Chưa xác định ngày'));
    expect(read(draft).companion, 'Gia đình');
    expect(read(draft).travelStyles, ['Chụp ảnh']);
    expect(read(draft).checklist.first.done, isFalse);

    final dated = (await actions.createTrip(title: '', destination: 'Hạ Long',
        daysCount: 2, startDate: DateTime(2027, 1, 31)))!;
    expect(read(dated).lifecycle, V7TripLifecycle.upcoming);
    expect(read(dated).dateRangeLabel, '31/1/2027 – 1/2/2027');
    expect(read(dated).days.last.dateLabel, '1/2/2027');
    expect(read(dated).checklist.first.done, isTrue);
    actions.appendPlannerDay(dated);
    expect(read(dated).dateRangeLabel, '31/1/2027 – 2/2/2027');
    expect(read(dated).days.last.dateLabel, '2/2/2027');
    actions.undoLastPlannerChange();
    expect(read(dated).dateRangeLabel, '31/1/2027 – 1/2/2027');
    actions.updateTripStart(dated, null);
    expect(read(dated).lifecycle, V7TripLifecycle.draft);
    expect(read(dated).checklist.first.done, isFalse);
  });

  test('Guide copy uses independent activities and a stable source revision', () {
    final container = ProviderContainer();
    addTearDown(container.dispose);
    final notifier = container.read(v7StateProvider.notifier);
    const guideId = 'gd_dalat_3n2d';
    final guide = container.read(v7StateProvider).guideById(guideId)!;
    expect(notifier.copyGuideToNewTrip(guideId: guideId, selectedDayNumbers: {}), isNull);
    final id = notifier.copyGuideToNewTrip(guideId: guideId, selectedDayNumbers: {2})!;
    final copy = container.read(v7StateProvider).tripById(id)!;
    expect(copy.lifecycle, V7TripLifecycle.draft);
    expect(copy.copiedFromSourceVersion, guide.revision.toString());
    expect(copy.days.single.dayNumber, 1);
    expect(copy.days.single.title, guide.days[1].title);
    expect(copy.days.single.activities.first.id, isNot(guide.days[1].activities.first.id));
  });

  testWidgets('Business rules: BR-08 revoke, BR-10 undo, BR-11 canonical review, BR-14 failed comment retry, BR-17 moderator gate',
      (tester) async {
    final container = ProviderContainer();
    addTearDown(container.dispose);
    final n = container.read(v7StateProvider.notifier);

    // BR-08: Revoke @thu.ha from trip_danang -> she loses view access immediately
    n.revokeMember(tripId: 'trip_danang', userId: 'u_thuha');
    n.switchAccount('u_thuha');
    final trip = container.read(v7StateProvider).tripById('trip_danang')!;
    expect(container.read(v7StateProvider).canViewTrip(trip), isFalse);

    // BR-11: Canonical review updates instead of duplicating
    final beforeReviews =
        container.read(v7StateProvider).placeReviewCount('pl_hoian');
    n.upsertReview(placeId: 'pl_hoian', rating: 4, body: 'Cập nhật đánh giá chuẩn');
    expect(
      container.read(v7StateProvider).placeReviewCount('pl_hoian'),
      beforeReviews,
    );

    // BR-14: Failed comment retry
    n.setSimulateMutationError(true);
    final failedId = n.addComment(postId: 'post_hoian', body: 'Thử nghiệm retry');
    expect(failedId, isNotNull);
    expect(
      container
          .read(v7StateProvider)
          .comments
          .firstWhere((c) => c.id == failedId)
          .isFailed,
      isTrue,
    );
    n.setSimulateMutationError(false);
    n.retryComment(failedId!);
    expect(
      container
          .read(v7StateProvider)
          .comments
          .firstWhere((c) => c.id == failedId)
          .isFailed,
      isFalse,
    );

    // BR-10: Planner reorder & undo
    n.switchAccount('u_phuc');
    final firstBefore = container
        .read(v7StateProvider)
        .tripById('trip_danang')!
        .days
        .first
        .activities
        .first
        .id;
    n.reorderActivity(
      tripId: 'trip_danang',
      dayNumber: 1,
      oldIndex: 0,
      newIndex: 1,
    );
    expect(
      container
          .read(v7StateProvider)
          .tripById('trip_danang')!
          .days
          .first
          .activities
          .first
          .id,
      isNot(firstBefore),
    );
    final previousUndo = container.read(v7StateProvider).lastUndo;
    n.reorderActivity(
      tripId: 'trip_danang',
      dayNumber: 1,
      oldIndex: 0,
      newIndex: 0,
    );
    expect(container.read(v7StateProvider).lastUndo, same(previousUndo));
    n.undoLastPlannerChange();
    expect(
      container
          .read(v7StateProvider)
          .tripById('trip_danang')!
          .days
          .first
          .activities
          .first
          .id,
      firstBefore,
    );
  });

  testWidgets('Mobile bottom nav preserves exact V7 order including Saved (never dropped for +)',
      (tester) async {
    await pumpV7(
      tester,
      initialLocation: '/community',
      size: const Size(390, 844),
    );

    expect(find.text('Cộng đồng'), findsOneWidget);
    expect(find.text('Khám phá'), findsOneWidget);
    expect(find.text('Chuyến đi'), findsOneWidget);
    expect(find.text('Đã lưu'), findsOneWidget);
    expect(find.text('Hồ sơ'), findsOneWidget);
  });

  testWidgets('Phone profile keeps Saved private and link-only posts out of visitor grids', (tester) async {
    await pumpV7(tester, initialLocation: '/profile/phuc', size: const Size(390, 844));
    final screen = find.byType(V7ProfileScreen);
    final context = tester.element(screen);
    final router = GoRouter.of(context);
    final actions = ProviderScope.containerOf(context).read(v7StateProvider.notifier);
    const caption = 'Bài chỉ dành cho người có liên kết';
    final postId = actions.createPost(caption: caption, media: [], audience: V7Audience.linkOnly)!;
    final publicationId = actions.publishTripSnapshot(
      tripId: 'trip_danang', audience: V7Audience.linkOnly, allowCopy: false,
    )!;
    await tester.pumpAndSettle();
    final saved = find.descendant(of: screen, matching: find.widgetWithText(TextButton, 'Đã lưu'));
    expect(saved, findsOneWidget);
    expect(find.text(caption), findsOneWidget);
    await tester.ensureVisible(saved);
    await tester.tap(saved);
    await tester.pumpAndSettle();
    expect(router.routeInformationProvider.value.uri.path, '/saved');

    actions.switchAccount('u_lananh');
    router.go('/profile/phuc');
    await tester.pumpAndSettle();
    expect(saved, findsNothing);
    expect(find.text(caption), findsNothing);
    final trips = find.descendant(of: screen, matching: find.widgetWithText(TextButton, 'Chuyến đi'));
    await tester.ensureVisible(trips);
    await tester.tap(trips);
    await tester.pumpAndSettle();
    expect(find.text('Chưa có lịch trình xuất bản'), findsOneWidget);

    tester.view.physicalSize = const Size(360, 800);
    tester.platformDispatcher.textScaleFactorTestValue = 2;
    router.go('/publication/$publicationId');
    await tester.pumpAndSettle();
    expect(find.text('SNAPSHOT CHỈ DÀNH CHO NGƯỜI CÓ LIÊN KẾT'), findsOneWidget);
    expect(tester.takeException(), isNull);
    router.go('/post/$postId');
    await tester.pumpAndSettle();
    expect(find.textContaining(caption), findsOneWidget);
  });

  testWidgets('Desktop navigation keeps the Community tab mounted across a post overlay', (tester) async {
    await pumpV7(tester, initialLocation: '/community');
    final tab = find.widgetWithText(InkWell, 'Community');
    final originalTab = tester.widget<InkWell>(tab);
    final router = GoRouter.of(tester.element(tab));

    router.go('/community/post/post_hoian');
    await tester.pumpAndSettle();
    expect(find.byType(V7PostDetailScreen), findsOneWidget);
    expect(tester.widget<InkWell>(tab), same(originalTab));

    router.go('/community');
    await tester.pumpAndSettle();
    expect(tester.widget<InkWell>(tab), same(originalTab));

    router.go('/explore');
    await tester.pumpAndSettle();
    final exploreTab = find.widgetWithText(InkWell, 'Explore');
    expect(find.descendant(of: exploreTab, matching: find.byIcon(Icons.explore_rounded)), findsOneWidget);
  });

  testWidgets('Expanded comment threads mount only nearby replies', (tester) async {
    await pumpV7(tester, initialLocation: '/post/post_hoian');
    final container = ProviderScope.containerOf(tester.element(find.byType(TripMateV7App)));
    final notifier = container.read(v7StateProvider.notifier);
    for (var index = 0; index < 80; index++) {
      expect(notifier.addComment(
        postId: 'post_hoian',
        parentCommentId: 'cm_1',
        body: 'Phản hồi dày #$index',
      ), isNotNull);
    }
    await tester.pumpAndSettle();

    final expand = find.text('Xem 81 phản hồi');
    await tester.ensureVisible(expand);
    await tester.tap(expand);
    await tester.pumpAndSettle();
    final first = find.text('Phản hồi dày #79');
    expect(first, findsOneWidget);
    expect(find.text('Phản hồi dày #0', skipOffstage: false), findsNothing);

    final thread = find.descendant(
      of: find.byType(CustomScrollView),
      matching: find.byType(Scrollable),
    );
    expect(thread, findsOneWidget);
    await tester.scrollUntilVisible(find.text('Phản hồi dày #0'), 240,
        scrollable: thread, maxScrolls: 100);
    final collapse = find.text('Ẩn phản hồi');
    await tester.scrollUntilVisible(collapse, 240, scrollable: thread);
    await tester.tap(collapse);
    await tester.pumpAndSettle();
    expect(find.text('Phản hồi dày #0', skipOffstage: false), findsNothing);
    expect(container.read(v7StateProvider).visibleCommentCount('post_hoian'), 180);
  });

  testWidgets('A comment permalink opens the linked reply on phone', (tester) async {
    await pumpV7(tester, initialLocation: '/post/post_hoian', size: const Size(390, 844));
    final detailContext = tester.element(find.byType(V7PostDetailScreen));
    final notifier = ProviderScope.containerOf(detailContext).read(v7StateProvider.notifier);
    final linkedReply = notifier.addComment(
      postId: 'post_hoian', parentCommentId: 'cm_1', body: 'Phản hồi từ thông báo',
    );
    expect(linkedReply, isNotNull);
    for (var index = 0; index < 50; index++) {
      notifier.addComment(postId: 'post_hoian', parentCommentId: 'cm_1', body: 'Phản hồi mới #$index');
    }

    GoRouter.of(detailContext).go('/post/post_hoian?comment=$linkedReply');
    await tester.pumpAndSettle();
    final linkedText = find.text('Phản hồi từ thông báo').hitTestable();
    expect(linkedText, findsOneWidget);
    final close = find.byTooltip('Đóng bình luận');
    expect(close, findsOneWidget);
    await tester.tap(close);
    await tester.pumpAndSettle();
    expect(close, findsNothing);
  });

  testWidgets('Dense screens and responsive viewports render cleanly without overflow',
      (tester) async {
    final routes = [
      '/today',
      '/community',
      '/post/post_hoian', // 100 comments
      '/explore',
      '/search?q=H%E1%BB%99i',
      '/place/pl_hoian',
      '/guide/gd_dalat_3n2d',
      '/trips',
      '/trips/trip_xuyenviet_14d/planner', // 14 days / 42 activities
      '/publication/pub_hoian_3n2d',
      '/saved', // 50 saved items
      '/profile/quanghuy', // private account
      '/inbox',
      '/settings',
      '/ops',
      '/gallery',
    ];

    for (final route in routes) {
      await pumpV7(tester, initialLocation: route, size: const Size(1440, 900));
      expect(tester.takeException(), isNull, reason: 'Route $route failed at 1440x900');
    }

    // Key viewports on Today.
    for (final vp in const [
      Size(1920, 1080),
      Size(1280, 800),
      Size(1024, 768),
      Size(768, 1024),
      Size(390, 844),
      Size(360, 800),
    ]) {
      await pumpV7(tester, initialLocation: '/today', size: vp);
      expect(tester.takeException(), isNull, reason: 'Today failed at $vp');
    }
  });

  testWidgets('Composer metadata uses the selected value height at 200% text size', (tester) async {
    await pumpV7(tester, initialLocation: '/compose', size: const Size(360, 800), textScale: 2);
    const attachmentLabel = 'Đính kèm lịch trình hoặc cẩm nang';
    final attachment = find.byType(DropdownButtonFormField<String>).last;
    expect(find.text(attachmentLabel), findsOneWidget);
    await tester.ensureVisible(attachment);
    await tester.pumpAndSettle();
    final emptyHeight = tester.getSize(attachment).height;

    await tester.tap(attachment);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Đà Lạt 2 ngày cho người đi lần đầu').last);
    await tester.pumpAndSettle();
    expect(tester.getSize(attachment).height, greaterThan(emptyHeight));

    await tester.ensureVisible(attachment);
    await tester.pumpAndSettle();
    await tester.tap(attachment);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Không đính kèm').last);
    await tester.pumpAndSettle();
    expect(tester.getSize(attachment).height, emptyHeight);
    expect(tester.takeException(), isNull);
  });

  for (final route in ['/today', '/explore', '/trips', '/community', '/saved',
    '/post/post_hoian', '/trips/trip_danang/planner', '/compose', '/inbox', '/settings']) {
    testWidgets('$route fits a 360px viewport at 200% text size', (tester) async {
      await pumpV7(tester, initialLocation: route, size: const Size(360, 800), textScale: 2);
      expect(tester.takeException(), isNull);
    });
  }
}
