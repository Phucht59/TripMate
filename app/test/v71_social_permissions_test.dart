import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tripmate/features/v7/v7_models.dart';
import 'package:tripmate/features/v7/v7_state.dart';

void main() {
  late ProviderContainer container;
  V7AppState state() => container.read(v7StateProvider);
  V7StateNotifier actions() => container.read(v7StateProvider.notifier);

  setUp(() {
    container = ProviderContainer();
    addTearDown(container.dispose);
  });

  test('Story expires at its deadline and only its author retains archive access', () {
    final active = state().stories.firstWhere((story) => story.id == 'st_1');
    final deadline = active.expiresAt!;
    expect(state().canViewStory(active, now: deadline.subtract(const Duration(seconds: 1))), isTrue);
    expect(state().canViewStory(active, now: deadline), isFalse);
    expect(state().canViewArchivedStory(active, now: deadline), isFalse);
    actions().switchAccount('u_thuha');
    expect(state().canViewStory(active, now: deadline), isFalse);
    expect(state().canViewArchivedStory(active, now: deadline), isTrue);
    actions().switchAccount('u_lananh');
    expect(state().canViewArchivedStory(active, now: deadline), isFalse);
  });

  test('Guide discovery excludes link-only guides and authors blocked in either direction', () {
    V7LivingGuide guide(String id, String author, V7Audience audience) => V7LivingGuide(
      id: id, authorId: author, title: 'Cẩm nang kiểm thử',
      destination: 'Đà Lạt', subtitle: '', coverAsset: '', updatedAtLabel: '',
      durationLabel: '', suitableFor: '', whyGo: '', tips: const [], days: const [],
      linkedPlaceIds: const [], audience: audience,
    );
    final unlisted = guide('unlisted_guide', 'u_thuha', V7Audience.linkOnly);
    final discovery = state().copyWith(guides: [unlisted, ...state().guides]);
    expect(discovery.canViewGuide(unlisted), isTrue);
    expect(discovery.discoverableGuides.map((guide) => guide.id),
        ['gd_dalat_3n2d', 'gd_hoian_3n2d']);
    actions().toggleBlockUser('u_thuha');
    expect(state().discoverableGuides.map((guide) => guide.id), ['gd_hoian_3n2d']);
    expect(state().canViewGuide(unlisted), isFalse);
    actions().switchAccount('u_thuha');
    final phucGuide = guide('public_guide', 'u_phuc', V7Audience.public);
    final reverse = state().copyWith(guides: [phucGuide]);
    expect(reverse.canViewGuide(phucGuide), isFalse);
    expect(reverse.discoverableGuides, isEmpty);
  });

  test('Blocking hides both sides’ posts and stories and prevents messages to existing DMs', () {
    final inbox = state().conversations.singleWhere((row) => row.id == 'conv_thuha');
    actions().toggleBlockUser('u_thuha');
    expect(state().canViewPost(state().postById('post_hoian')!), isFalse);
    expect(state().canReadConversation(inbox), isFalse);

    actions().switchAccount('u_thuha');
    expect(state().canViewPost(state().postById('post_singapore')!), isFalse);
    expect(state().canViewStory(state().stories.firstWhere((story) => story.id == 'st_4')), isFalse);
    expect(state().canReadConversation(inbox), isFalse);
    actions().sendMessage(conversationId: inbox.id, body: 'Blocked message');
    expect(state().conversations.singleWhere((row) => row.id == inbox.id).messages, inbox.messages);

    actions().switchAccount('u_phuc');
    actions().toggleBlockUser('u_thuha');
    actions().switchAccount('u_thuha');
    expect(state().canViewPost(state().postById('post_singapore')!), isTrue);
    expect(state().canReadConversation(inbox), isTrue);
  });

  test(
    'Story reply is addressed to the two accounts and excludes self replies',
    () {
      final originalGroup = state().conversations.first;
      final id = actions().replyToStory(
        storyId: 'st_1',
        viewerId: 'u_phuc',
        body: 'Hẹn ở Đà Lạt',
      );
      expect(id, 'conv_thuha');
      expect(
        actions().replyToStory(
          storyId: 'st_4',
          viewerId: 'u_phuc',
          body: 'Self reply',
        ),
        isNull,
      );
      expect(state().conversations.first, same(originalGroup));
      actions().switchAccount('u_thuha');
      final delivered = state().visibleConversations
          .singleWhere((row) => row.id == id)
          .messages
          .last;
      expect(delivered.storyId, 'st_1');
      expect(delivered.senderId, 'u_phuc');
      expect(delivered.body, 'Hẹn ở Đà Lạt');
      expect(
        actions().replyToStory(
          storyId: 'st_1',
          viewerId: 'u_phuc',
          body: 'Stale action',
        ),
        isNull,
      );
    },
  );

  test('Invitation grants editor permissions only after acceptance and revokes them immediately', () {
    actions().inviteOrUpdateMember(
      tripId: 'trip_danang',
      userId: 'u_lananh',
      role: V7MemberRole.editor,
    );
    actions().switchAccount('u_lananh');
    V7Trip trip() => state().tripById('trip_danang')!;
    expect(state().canViewTrip(trip()), isFalse);
    expect(
      state().visibleNotifications.single.targetRoute,
      '/trips/trip_danang/invite',
    );
    expect(actions().respondToTripInvite('trip_danang', accept: true), isTrue);
    expect(state().canEditTrip(trip()), isTrue);
    expect(
      state().visibleConversations.any((row) => row.tripId == 'trip_danang'),
      isTrue,
    );
    actions().switchAccount('u_phuc');
    actions().revokeMember(tripId: 'trip_danang', userId: 'u_lananh');
    actions().switchAccount('u_lananh');
    expect(state().canViewTrip(trip()), isFalse);
    expect(
      state().visibleConversations.any((row) => row.tripId == 'trip_danang'),
      isFalse,
    );
  });

  test('Sharing or updating a review keeps the rating count and post linkage canonical', () {
    actions().upsertReview(
      placeId: 'pl_hoian',
      rating: 4,
      body: 'Đánh giá cục bộ',
    );
    final review = state().reviews.singleWhere(
      (row) => row.authorId == 'u_phuc' && row.placeId == 'pl_hoian',
    );
    final total = state().placeReviewCount('pl_hoian');
    final post = actions().shareReview(review.id);
    expect(post, isNotNull);
    expect(actions().shareReview(review.id), post);
    expect(state().postById(post!)?.reviewId, review.id);
    actions().upsertReview(placeId: 'pl_hoian', rating: 5, body: 'Đã cập nhật');
    expect(state().placeReviewCount('pl_hoian'), total);
    expect(state().reviews.singleWhere((row) => row.id == review.id).rating, 5);
    actions().deleteReview(review.id);
    expect(state().canViewPost(state().postById(post)!), isFalse);
    expect(state().placeReviewCount('pl_hoian'), total - 1);
  });

  test('Comment retry delivers the notification once to its reply target', () {
    final root = state().comments.firstWhere(
      (row) =>
          row.postId == 'post_hoian' &&
          row.parentCommentId == null &&
          row.authorId == 'u_minhduc',
    );
    actions().setSimulateMutationError(true);
    final id = actions().addComment(
      postId: root.postId,
      body: 'Thử trả lời',
      parentCommentId: root.id,
      replyToCommentId: root.id,
    )!;
    final route = '/post/${root.postId}?comment=$id';
    expect(
      state().notifications.any((row) => row.targetRoute == route),
      isFalse,
    );
    actions().setSimulateMutationError(false);
    actions().retryComment(id);
    actions().retryComment(id);
    actions().switchAccount('u_minhduc');
    expect(
      state().visibleNotifications.where((row) => row.targetRoute == route),
      hasLength(1),
    );
    expect(
      state()
          .visibleComments(root.postId)
          .singleWhere((row) => row.id == id)
          .replyToCommentId,
      root.id,
    );
  });
}
