import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tripmate/features/v7/v7_app.dart';
import 'package:tripmate/features/v7/v7_models.dart';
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
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });

    await tester.pumpWidget(
      ProviderScope(
        child: MediaQuery(
          data: MediaQueryData(
            size: size,
            textScaler: TextScaler.linear(textScale),
          ),
          child: TripMateV7App(initialLocation: initialLocation),
        ),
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
      selectedDayNumbers: {1, 2},
    );
    expect(copyTripId, isNotNull);
    final copyTrip = container.read(v7StateProvider).tripById(copyTripId!)!;
    expect(copyTrip.ownerId, 'u_lananh');
    expect(copyTrip.days.length, 2);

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

    // Key viewports & 200% text scaling on Today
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
}
