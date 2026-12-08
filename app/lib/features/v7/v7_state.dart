import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'v7_fixtures.dart';
import 'v7_models.dart';

@immutable
class V7PlannerUndoSnapshot {
  const V7PlannerUndoSnapshot({
    required this.tripId,
    required this.previousDays,
    required this.description,
  });

  final String tripId;
  final List<V7TripDay> previousDays;
  final String description;
}

@immutable
class V7AppState {
  const V7AppState({
    required this.currentUserId, // null => Guest
    required this.users,
    required this.places,
    required this.posts,
    required this.comments,
    required this.stories,
    required this.trips,
    required this.publications,
    required this.guides,
    required this.reviews,
    required this.collections,
    required this.savedItems,
    required this.conversations,
    required this.notifications,
    required this.moderationItems,
    required this.followingIds,
    required this.requestedFollowIds,
    required this.blockedUserIds,
    required this.drafts,
    this.themeMode = ThemeMode.light,
    this.isVietnamese = true,
    this.reducedMotion = false,
    this.simulateOffline = false,
    this.simulateMutationError = false,
    this.lastUndo,
    this.toastMessage,
  });

  final String? currentUserId;
  final List<V7User> users;
  final List<V7Place> places;
  final List<V7Post> posts;
  final List<V7Comment> comments;
  final List<V7Story> stories;
  final List<V7Trip> trips;
  final List<V7TripPublication> publications;
  final List<V7LivingGuide> guides;
  final List<V7Review> reviews;
  final List<V7Collection> collections;
  final List<V7SavedItem> savedItems;
  final List<V7Conversation> conversations;
  final List<V7Notification> notifications;
  final List<V7ModerationItem> moderationItems;
  final Set<String> followingIds;
  final Set<String> requestedFollowIds;
  final Set<String> blockedUserIds;
  final List<V7Draft> drafts;

  final ThemeMode themeMode;
  final bool isVietnamese;
  final bool reducedMotion;
  final bool simulateOffline;
  final bool simulateMutationError;
  final V7PlannerUndoSnapshot? lastUndo;
  final String? toastMessage;

  bool get isGuest => currentUserId == null;

  V7User? get currentUser => currentUserId == null
      ? null
      : users.cast<V7User?>().firstWhere(
            (u) => u?.id == currentUserId,
            orElse: () => null,
          );

  V7User? userById(String id) =>
      users.cast<V7User?>().firstWhere((u) => u?.id == id, orElse: () => null);

  V7User? userByHandle(String handle) => users.cast<V7User?>().firstWhere(
        (u) => u?.handle.toLowerCase() == handle.toLowerCase(),
        orElse: () => null,
      );

  V7Place? placeById(String id) =>
      places.cast<V7Place?>().firstWhere((p) => p?.id == id, orElse: () => null);

  V7Trip? tripById(String id) =>
      trips.cast<V7Trip?>().firstWhere((t) => t?.id == id, orElse: () => null);

  V7TripPublication? publicationById(String id) => publications
      .cast<V7TripPublication?>()
      .firstWhere((p) => p?.id == id, orElse: () => null);

  V7LivingGuide? guideById(String id) => guides
      .cast<V7LivingGuide?>()
      .firstWhere((g) => g?.id == id, orElse: () => null);

  V7Post? postById(String id) =>
      posts.cast<V7Post?>().firstWhere((p) => p?.id == id, orElse: () => null);

  /// Dynamic average rating computed strictly from canonical reviews (BR-09).
  double placeAverageRating(String placeId) {
    final list = reviews.where((r) => r.placeId == placeId).toList();
    if (list.isEmpty) return 0;
    final sum = list.fold<int>(0, (s, r) => s + r.rating);
    return sum / list.length;
  }

  int placeReviewCount(String placeId) =>
      reviews.where((r) => r.placeId == placeId).length;

  int get unreadNotificationsCount =>
      isGuest ? 0 : notifications.where((n) => !n.isRead).length;

  int get unreadInboxCount => isGuest
      ? 0
      : conversations.fold<int>(0, (s, c) => s + c.unreadCount);

  /// Permission check for private trip access (BR-08).
  bool canViewTrip(V7Trip trip) {
    if (currentUserId == null) return false;
    if (trip.ownerId == currentUserId) return true;
    return trip.members
        .any((m) => m.userId == currentUserId && !m.revoked);
  }

  bool canEditTrip(V7Trip trip) {
    if (currentUserId == null) return false;
    if (trip.ownerId == currentUserId) return true;
    return trip.members.any(
      (m) =>
          m.userId == currentUserId &&
          !m.revoked &&
          (m.role == V7MemberRole.editor || m.role == V7MemberRole.owner),
    );
  }

  bool isSaved(V7SavedKind kind, String targetId) => savedItems
      .any((s) => s.kind == kind && s.targetId == targetId && !s.isUnavailable);

  List<V7Draft> get currentUserDrafts => currentUserId == null
      ? const []
      : drafts.where((d) => d.ownerId == currentUserId).toList();

  V7AppState copyWith({
    Object? currentUserId = _sentinel,
    List<V7User>? users,
    List<V7Place>? places,
    List<V7Post>? posts,
    List<V7Comment>? comments,
    List<V7Story>? stories,
    List<V7Trip>? trips,
    List<V7TripPublication>? publications,
    List<V7LivingGuide>? guides,
    List<V7Review>? reviews,
    List<V7Collection>? collections,
    List<V7SavedItem>? savedItems,
    List<V7Conversation>? conversations,
    List<V7Notification>? notifications,
    List<V7ModerationItem>? moderationItems,
    Set<String>? followingIds,
    Set<String>? requestedFollowIds,
    Set<String>? blockedUserIds,
    List<V7Draft>? drafts,
    ThemeMode? themeMode,
    bool? isVietnamese,
    bool? reducedMotion,
    bool? simulateOffline,
    bool? simulateMutationError,
    Object? lastUndo = _sentinel,
    Object? toastMessage = _sentinel,
  }) {
    return V7AppState(
      currentUserId: identical(currentUserId, _sentinel)
          ? this.currentUserId
          : currentUserId as String?,
      users: users ?? this.users,
      places: places ?? this.places,
      posts: posts ?? this.posts,
      comments: comments ?? this.comments,
      stories: stories ?? this.stories,
      trips: trips ?? this.trips,
      publications: publications ?? this.publications,
      guides: guides ?? this.guides,
      reviews: reviews ?? this.reviews,
      collections: collections ?? this.collections,
      savedItems: savedItems ?? this.savedItems,
      conversations: conversations ?? this.conversations,
      notifications: notifications ?? this.notifications,
      moderationItems: moderationItems ?? this.moderationItems,
      followingIds: followingIds ?? this.followingIds,
      requestedFollowIds: requestedFollowIds ?? this.requestedFollowIds,
      blockedUserIds: blockedUserIds ?? this.blockedUserIds,
      drafts: drafts ?? this.drafts,
      themeMode: themeMode ?? this.themeMode,
      isVietnamese: isVietnamese ?? this.isVietnamese,
      reducedMotion: reducedMotion ?? this.reducedMotion,
      simulateOffline: simulateOffline ?? this.simulateOffline,
      simulateMutationError:
          simulateMutationError ?? this.simulateMutationError,
      lastUndo: identical(lastUndo, _sentinel)
          ? this.lastUndo
          : lastUndo as V7PlannerUndoSnapshot?,
      toastMessage: identical(toastMessage, _sentinel)
          ? this.toastMessage
          : toastMessage as String?,
    );
  }
}

const Object _sentinel = Object();

class V7StateNotifier extends Notifier<V7AppState> {
  int _idSeq = 1000;
  String _nextId(String prefix) => '${prefix}_${++_idSeq}';

  @override
  V7AppState build() {
    return V7AppState(
      currentUserId: 'u_phuc',
      users: V7Fixtures.users(),
      places: V7Fixtures.places(),
      posts: V7Fixtures.posts(),
      comments: V7Fixtures.comments(),
      stories: V7Fixtures.stories(),
      trips: V7Fixtures.trips(),
      publications: V7Fixtures.publications(),
      guides: V7Fixtures.guides(),
      reviews: V7Fixtures.reviews(),
      collections: V7Fixtures.collections(),
      savedItems: V7Fixtures.savedItems(),
      conversations: V7Fixtures.conversations(),
      notifications: V7Fixtures.notifications(),
      moderationItems: V7Fixtures.moderationQueue(),
      followingIds: const {'u_thuha', 'u_minhduc'},
      requestedFollowIds: const {},
      blockedUserIds: const {},
      drafts: const [
        V7Draft(
          id: 'dr_1',
          ownerId: 'u_phuc',
          caption: 'Bản nháp: Tổng hợp quán cà phê sáng ở Hội An...',
          placeId: 'pl_hoian',
          updatedAtLabel: 'Hôm nay, 08:40',
        ),
      ],
    );
  }

  /// Account & role switcher with strict session/undo isolation (BR-03).
  void switchAccount(String? userId) {
    state = state.copyWith(
      currentUserId: userId,
      lastUndo: null,
      toastMessage: userId == null
          ? 'Đã chuyển sang chế độ Khách (Guest)'
          : 'Đã chuyển tài khoản sang @${state.userById(userId)?.handle ?? userId}',
    );
  }

  void setThemeMode(ThemeMode mode) => state = state.copyWith(themeMode: mode);
  void setLanguage(bool isVi) => state = state.copyWith(isVietnamese: isVi);
  void setReducedMotion(bool value) =>
      state = state.copyWith(reducedMotion: value);
  void setSimulateOffline(bool value) =>
      state = state.copyWith(simulateOffline: value);
  void setSimulateMutationError(bool value) =>
      state = state.copyWith(simulateMutationError: value);
  void clearToast() => state = state.copyWith(toastMessage: null);

  bool toggleLikePost(String postId) {
    final uid = state.currentUserId;
    if (uid == null) return false;
    final nextPosts = state.posts.map((p) {
      if (p.id != postId) return p;
      final likes = Set<String>.from(p.likedBy);
      if (likes.contains(uid)) {
        likes.remove(uid);
      } else {
        likes.add(uid);
      }
      return p.copyWith(likedBy: likes);
    }).toList();
    state = state.copyWith(posts: nextPosts);
    return true;
  }

  /// Adds comment or reply; if simulateMutationError is enabled, records failed state for Retry (BR-14).
  String? addComment({
    required String postId,
    required String body,
    String? parentCommentId,
  }) {
    final uid = state.currentUserId;
    if (uid == null || body.trim().isEmpty) return null;
    final id = _nextId('cm');
    final failed = state.simulateOffline || state.simulateMutationError;
    final comment = V7Comment(
      id: id,
      postId: postId,
      authorId: uid,
      body: body.trim(),
      createdAtLabel: failed ? 'Gửi thất bại' : 'Vừa xong',
      parentCommentId: parentCommentId,
      isFailed: failed,
    );
    state = state.copyWith(
      comments: [comment, ...state.comments],
      toastMessage: failed
          ? 'Không thể gửi bình luận (mô phỏng lỗi mạng). Nhấn Thử lại.'
          : null,
    );
    return id;
  }

  void retryComment(String commentId) {
    if (state.simulateOffline) {
      state = state.copyWith(toastMessage: 'Vẫn đang ngoại tuyến — chưa thể gửi lại.');
      return;
    }
    state = state.copyWith(
      comments: state.comments
          .map((c) => c.id == commentId
              ? c.copyWith(isFailed: false, isPending: false)
              : c)
          .toList(),
      toastMessage: 'Đã gửi lại bình luận thành công.',
    );
  }

  void toggleFollow(String targetUserId) {
    final uid = state.currentUserId;
    if (uid == null || uid == targetUserId) return;
    final target = state.userById(targetUserId);
    if (target == null) return;

    final following = Set<String>.from(state.followingIds);
    final requested = Set<String>.from(state.requestedFollowIds);

    if (following.contains(targetUserId)) {
      following.remove(targetUserId);
    } else if (requested.contains(targetUserId)) {
      requested.remove(targetUserId);
    } else if (target.isPrivate) {
      requested.add(targetUserId);
    } else {
      following.add(targetUserId);
    }
    state = state.copyWith(
      followingIds: following,
      requestedFollowIds: requested,
    );
  }

  void toggleBlockUser(String targetUserId) {
    final blocked = Set<String>.from(state.blockedUserIds);
    final following = Set<String>.from(state.followingIds);
    if (blocked.contains(targetUserId)) {
      blocked.remove(targetUserId);
    } else {
      blocked.add(targetUserId);
      following.remove(targetUserId);
    }
    state = state.copyWith(
      blockedUserIds: blocked,
      followingIds: following,
      toastMessage: blocked.contains(targetUserId)
          ? 'Đã chặn người dùng này.'
          : 'Đã bỏ chặn người dùng.',
    );
  }

  void updateCurrentProfile({
    required String displayName,
    required String bio,
    required String location,
    required bool isPrivate,
  }) {
    final uid = state.currentUserId;
    if (uid == null) return;
    state = state.copyWith(
      users: state.users
          .map((u) => u.id == uid
              ? u.copyWith(
                  displayName: displayName.trim(),
                  bio: bio.trim(),
                  location: location.trim(),
                  isPrivate: isPrivate,
                )
              : u)
          .toList(),
      toastMessage: 'Đã lưu cập nhật hồ sơ.',
    );
  }

  void saveDraft({required String caption, String? placeId}) {
    final uid = state.currentUserId;
    if (uid == null || caption.trim().isEmpty) return;
    final draft = V7Draft(
      id: _nextId('dr'),
      ownerId: uid,
      caption: caption.trim(),
      placeId: placeId,
      updatedAtLabel: 'Vừa lưu',
    );
    state = state.copyWith(
      drafts: [draft, ...state.drafts],
      toastMessage: 'Đã lưu bản nháp vào tài khoản của bạn.',
    );
  }

  String? createPost({
    required String caption,
    required List<V7PostMedia> media,
    String? primaryPlaceId,
    String? attachedPublicationId,
    V7Audience audience = V7Audience.public,
  }) {
    final uid = state.currentUserId;
    if (uid == null) return null;
    final id = _nextId('post');
    final place = primaryPlaceId != null ? state.placeById(primaryPlaceId) : null;
    final post = V7Post(
      id: id,
      authorId: uid,
      createdAtLabel: 'Vừa xong',
      caption: caption.trim(),
      media: media.isEmpty
          ? [
              V7PostMedia(
                assetPath: place?.coverAsset.isNotEmpty == true
                    ? place!.coverAsset
                    : V7Fixtures.imgBay,
                placeId: place?.id,
                placeName: place?.name,
              ),
            ]
          : media,
      hashtags: const ['#TripMate', '#DuLich'],
      primaryPlaceId: place?.id,
      primaryPlaceName: place?.name,
      attachedPublicationId: attachedPublicationId,
      audience: audience,
    );
    state = state.copyWith(
      posts: [post, ...state.posts],
      toastMessage: 'Đã đăng bài viết mới.',
    );
    return id;
  }

  void createStory({
    required String overlayText,
    required String mediaAsset,
    String? placeId,
    bool closeFriendsOnly = false,
  }) {
    final uid = state.currentUserId;
    if (uid == null) return;
    final place = placeId != null ? state.placeById(placeId) : null;
    final story = V7Story(
      id: _nextId('st'),
      authorId: uid,
      mediaAsset: mediaAsset,
      overlayText: overlayText.trim().isEmpty ? 'Khoảnh khắc chuyến đi' : overlayText.trim(),
      createdAtLabel: 'Vừa xong',
      placeId: place?.id,
      placeName: place?.name,
      closeFriendsOnly: closeFriendsOnly,
    );
    state = state.copyWith(
      stories: [story, ...state.stories],
      toastMessage: 'Đã đăng Story 24h (mô phỏng cục bộ).',
    );
  }

  void markStoryViewed(String storyId) {
    final uid = state.currentUserId;
    if (uid == null) return;
    state = state.copyWith(
      stories: state.stories
          .map((s) => s.id == storyId
              ? s.copyWith(viewedBy: {...s.viewedBy, uid})
              : s)
          .toList(),
    );
  }

  void deletePost(String postId) {
    state = state.copyWith(
      posts: state.posts.where((p) => p.id != postId).toList(),
      toastMessage: 'Đã xoá bài viết.',
    );
  }

  void togglePinPost(String postId) {
    state = state.copyWith(
      posts: state.posts
          .map((p) => p.id == postId ? p.copyWith(isPinned: !p.isPinned) : p)
          .toList(),
    );
  }

  void saveItemToCollection({
    required V7SavedKind kind,
    required String targetId,
    required String title,
    required String subtitle,
    required String thumbnailAsset,
    required String collectionId,
  }) {
    if (state.currentUserId == null) return;
    final exists = state.savedItems.any(
      (s) =>
          s.kind == kind &&
          s.targetId == targetId &&
          s.collectionId == collectionId,
    );
    if (exists) {
      state = state.copyWith(
        savedItems: state.savedItems
            .where((s) => !(s.kind == kind &&
                s.targetId == targetId &&
                s.collectionId == collectionId))
            .toList(),
        toastMessage: 'Đã bỏ lưu khỏi bộ sưu tập.',
      );
      return;
    }
    state = state.copyWith(
      savedItems: [
        V7SavedItem(
          id: _nextId('sv'),
          kind: kind,
          targetId: targetId,
          title: title,
          subtitle: subtitle,
          thumbnailAsset: thumbnailAsset,
          collectionId: collectionId,
        ),
        ...state.savedItems,
      ],
      toastMessage: 'Đã lưu vào bộ sưu tập.',
    );
  }

  String? createCollection(String name) {
    final uid = state.currentUserId;
    if (uid == null || name.trim().isEmpty) return null;
    final id = _nextId('col');
    state = state.copyWith(
      collections: [
        V7Collection(
          id: id,
          ownerId: uid,
          name: name.trim(),
          coverAsset: V7Fixtures.imgBay,
        ),
        ...state.collections,
      ],
      toastMessage: 'Đã tạo bộ sưu tập "$name".',
    );
    return id;
  }

  /// Create a new Trip (used by 5-step Wizard & Multi-select Saved Places -> Trip BR-18).
  String? createTrip({
    required String title,
    required String destination,
    required String dateRangeLabel,
    int daysCount = 3,
    List<V7Place> initialPlaces = const [],
  }) {
    final uid = state.currentUserId;
    if (uid == null) return null;
    final id = _nextId('trip');
    final cover = initialPlaces.isNotEmpty && initialPlaces.first.coverAsset.isNotEmpty
        ? initialPlaces.first.coverAsset
        : V7Fixtures.imgHarbor;

    final days = List<V7TripDay>.generate(daysCount.clamp(1, 14), (idx) {
      final activities = idx == 0
          ? initialPlaces.asMap().entries.map((entry) {
              final p = entry.value;
              final hour = 9 + entry.key * 2;
              return V7TripActivity(
                id: _nextId('act'),
                timeRange: '${hour.toString().padLeft(2, '0')}:00 – ${(hour + 2).toString().padLeft(2, '0')}:00',
                title: p.name,
                subtitle: '${p.region}, ${p.country}',
                category: p.category,
                placeId: p.id,
                thumbnailAsset: p.coverAsset.isEmpty ? null : p.coverAsset,
              );
            }).toList()
          : <V7TripActivity>[];
      return V7TripDay(
        dayNumber: idx + 1,
        dateLabel: 'Ngày ${idx + 1}',
        title: idx == 0 ? 'Khởi hành & khám phá $destination' : 'Trải nghiệm $destination',
        activities: activities,
      );
    });

    final trip = V7Trip(
      id: id,
      ownerId: uid,
      title: title.trim().isEmpty ? 'Chuyến đi $destination' : title.trim(),
      destination: destination.trim(),
      dateRangeLabel: dateRangeLabel.trim().isEmpty ? 'Chưa chọn ngày' : dateRangeLabel,
      coverAsset: cover,
      lifecycle: V7TripLifecycle.upcoming,
      days: days,
      checklist: const [
        V7ChecklistItem(id: 'new_ck_1', label: 'Xác nhận ngày đi', done: true),
        V7ChecklistItem(id: 'new_ck_2', label: 'Đặt vé & chỗ ở', done: false),
      ],
      members: [V7TripMember(userId: uid, role: V7MemberRole.owner)],
    );

    state = state.copyWith(
      trips: [trip, ...state.trips],
      toastMessage: 'Đã tạo chuyến đi "${trip.title}".',
    );
    return id;
  }

  /// Add Place directly into a Trip Day (Vertical Prototype step).
  void addPlaceToTrip({
    required String tripId,
    required int dayNumber,
    required V7Place place,
    String timeRange = '14:00 – 16:00',
  }) {
    final trip = state.tripById(tripId);
    if (trip == null || !state.canEditTrip(trip)) return;

    final prevDays = trip.days;
    final nextDays = trip.days.map((d) {
      if (d.dayNumber != dayNumber) return d;
      final act = V7TripActivity(
        id: _nextId('act'),
        timeRange: timeRange,
        title: place.name,
        subtitle: '${place.region} · ${place.visitDuration}',
        category: place.category,
        placeId: place.id,
        thumbnailAsset: place.coverAsset.isEmpty ? null : place.coverAsset,
      );
      return d.copyWith(activities: [...d.activities, act]);
    }).toList();

    state = state.copyWith(
      trips: state.trips
          .map((t) => t.id == tripId ? t.copyWith(days: nextDays) : t)
          .toList(),
      lastUndo: V7PlannerUndoSnapshot(
        tripId: tripId,
        previousDays: prevDays,
        description: 'Thêm ${place.name} vào Ngày $dayNumber',
      ),
      toastMessage: 'Đã thêm "${place.name}" vào Ngày $dayNumber (${trip.title}).',
    );
  }

  void addCustomActivityToTrip({
    required String tripId,
    required int dayNumber,
    required String title,
    required String timeRange,
    required String category,
    int estimatedCostVnd = 0,
  }) {
    final trip = state.tripById(tripId);
    if (trip == null || !state.canEditTrip(trip) || title.trim().isEmpty) return;

    final prevDays = trip.days;
    final nextDays = trip.days.map((d) {
      if (d.dayNumber != dayNumber) return d;
      return d.copyWith(
        activities: [
          ...d.activities,
          V7TripActivity(
            id: _nextId('act'),
            timeRange: timeRange,
            title: title.trim(),
            subtitle: category,
            category: category,
            estimatedCostVnd: estimatedCostVnd,
          ),
        ],
      );
    }).toList();

    state = state.copyWith(
      trips: state.trips
          .map((t) => t.id == tripId ? t.copyWith(days: nextDays) : t)
          .toList(),
      lastUndo: V7PlannerUndoSnapshot(
        tripId: tripId,
        previousDays: prevDays,
        description: 'Thêm hoạt động "$title"',
      ),
      toastMessage: 'Đã thêm hoạt động mới.',
    );
  }

  /// Keyboard-friendly reorder within a day with Undo support (BR-10).
  void reorderActivity({
    required String tripId,
    required int dayNumber,
    required int oldIndex,
    required int newIndex,
  }) {
    final trip = state.tripById(tripId);
    if (trip == null || !state.canEditTrip(trip)) return;
    final prevDays = trip.days;
    final nextDays = trip.days.map((d) {
      if (d.dayNumber != dayNumber) return d;
      final list = List<V7TripActivity>.from(d.activities);
      if (oldIndex < 0 ||
          oldIndex >= list.length ||
          newIndex < 0 ||
          newIndex >= list.length) {
        return d;
      }
      final item = list.removeAt(oldIndex);
      list.insert(newIndex, item);
      return d.copyWith(activities: list);
    }).toList();

    state = state.copyWith(
      trips: state.trips
          .map((t) => t.id == tripId ? t.copyWith(days: nextDays) : t)
          .toList(),
      lastUndo: V7PlannerUndoSnapshot(
        tripId: tripId,
        previousDays: prevDays,
        description: 'Sắp xếp lại hoạt động Ngày $dayNumber',
      ),
    );
  }

  void removeActivity({
    required String tripId,
    required int dayNumber,
    required String activityId,
  }) {
    final trip = state.tripById(tripId);
    if (trip == null || !state.canEditTrip(trip)) return;
    final prevDays = trip.days;
    final nextDays = trip.days.map((d) {
      if (d.dayNumber != dayNumber) return d;
      return d.copyWith(
        activities: d.activities.where((a) => a.id != activityId).toList(),
      );
    }).toList();

    state = state.copyWith(
      trips: state.trips
          .map((t) => t.id == tripId ? t.copyWith(days: nextDays) : t)
          .toList(),
      lastUndo: V7PlannerUndoSnapshot(
        tripId: tripId,
        previousDays: prevDays,
        description: 'Xoá hoạt động khỏi Ngày $dayNumber',
      ),
      toastMessage: 'Đã xoá hoạt động. Có thể Hoàn tác.',
    );
  }

  void undoLastPlannerChange() {
    final snap = state.lastUndo;
    if (snap == null) return;
    state = state.copyWith(
      trips: state.trips
          .map((t) =>
              t.id == snap.tripId ? t.copyWith(days: snap.previousDays) : t)
          .toList(),
      lastUndo: null,
      toastMessage: 'Đã hoàn tác: ${snap.description}',
    );
  }

  /// Dynamic checklist toggle (BR-09: real computed progress).
  void toggleChecklistItem(String tripId, String itemId) {
    final trip = state.tripById(tripId);
    if (trip == null || !state.canEditTrip(trip)) return;
    state = state.copyWith(
      trips: state.trips
          .map((t) => t.id == tripId
              ? t.copyWith(
                  checklist: t.checklist
                      .map((c) =>
                          c.id == itemId ? c.copyWith(done: !c.done) : c)
                      .toList(),
                )
              : t)
          .toList(),
    );
  }

  void inviteOrUpdateMember({
    required String tripId,
    required String userId,
    required V7MemberRole role,
  }) {
    final trip = state.tripById(tripId);
    if (trip == null || trip.ownerId != state.currentUserId) return;
    final exists = trip.members.any((m) => m.userId == userId);
    final nextMembers = exists
        ? trip.members
            .map((m) => m.userId == userId
                ? m.copyWith(role: role, revoked: false)
                : m)
            .toList()
        : [...trip.members, V7TripMember(userId: userId, role: role)];

    state = state.copyWith(
      trips: state.trips
          .map((t) => t.id == tripId ? t.copyWith(members: nextMembers) : t)
          .toList(),
      toastMessage: 'Đã cập nhật quyền thành viên.',
    );
  }

  void revokeMember({required String tripId, required String userId}) {
    final trip = state.tripById(tripId);
    if (trip == null || trip.ownerId != state.currentUserId) return;
    state = state.copyWith(
      trips: state.trips
          .map((t) => t.id == tripId
              ? t.copyWith(
                  members: t.members
                      .map((m) =>
                          m.userId == userId ? m.copyWith(revoked: true) : m)
                      .toList(),
                )
              : t)
          .toList(),
      toastMessage: 'Đã thu hồi quyền truy cập của thành viên (BR-08).',
    );
  }

  /// Publish a SANITIZED TripPublication snapshot (BR-05: strips private notes & costs).
  String? publishTripSnapshot({
    required String tripId,
    required V7Audience audience,
    required bool allowCopy,
    String? customSummary,
  }) {
    final uid = state.currentUserId;
    final trip = state.tripById(tripId);
    if (uid == null || trip == null || trip.ownerId != uid) return null;

    final sanitizedDays = trip.days
        .map(
          (d) => V7TripDay(
            dayNumber: d.dayNumber,
            dateLabel: 'Ngày ${d.dayNumber}',
            title: d.title,
            privateDayNote: '', // stripped
            activities: d.activities
                .map(
                  (a) => V7TripActivity(
                    id: a.id,
                    timeRange: a.timeRange,
                    title: a.title,
                    subtitle: a.subtitle,
                    category: a.category,
                    placeId: a.placeId,
                    thumbnailAsset: a.thumbnailAsset,
                    estimatedCostVnd: 0, // private cost stripped
                    privateNote: '', // stripped
                  ),
                )
                .toList(),
          ),
        )
        .toList();

    final pubId = _nextId('pub');
    final pub = V7TripPublication(
      id: pubId,
      sourceTripId: trip.id,
      authorId: uid,
      title: trip.title,
      destination: trip.destination,
      summary: customSummary?.trim().isNotEmpty == true
          ? customSummary!.trim()
          : 'Bản snapshot công khai đã tự động lọc bỏ ghi chú riêng tư, tài liệu cá nhân và chi phí nội bộ.',
      durationLabel: '${trip.days.length} ngày · ${trip.totalActivities} hoạt động',
      coverAsset: trip.coverAsset,
      sanitizedDays: sanitizedDays,
      audience: audience,
      publishedAtLabel: 'Vừa xuất bản',
      allowCopy: allowCopy,
    );

    state = state.copyWith(
      publications: [pub, ...state.publications],
      toastMessage: 'Đã xuất bản snapshot công khai (đã lọc dữ liệu riêng tư).',
    );
    return pubId;
  }

  void revokePublication(String pubId) {
    state = state.copyWith(
      publications: state.publications
          .map((p) => p.id == pubId ? p.copyWith(isRevoked: true) : p)
          .toList(),
      toastMessage: 'Đã thu hồi bản xuất bản. Khách truy cập sẽ thấy trạng thái không khả dụng.',
    );
  }

  /// Independent Copy from a TripPublication (BR-06, BR-07).
  String? copyPublicationToNewTrip({
    required String pubId,
    Set<int>? selectedDayNumbers,
  }) {
    final uid = state.currentUserId;
    final pub = state.publicationById(pubId);
    if (uid == null || pub == null || pub.isRevoked || !pub.allowCopy) {
      return null;
    }

    final copiedDays = pub.sanitizedDays
        .where((d) =>
            selectedDayNumbers == null ||
            selectedDayNumbers.isEmpty ||
            selectedDayNumbers.contains(d.dayNumber))
        .map(
          (d) => V7TripDay(
            dayNumber: d.dayNumber,
            dateLabel: d.dateLabel,
            title: d.title,
            activities: d.activities
                .map(
                  (a) => V7TripActivity(
                    id: _nextId('copy_act'),
                    timeRange: a.timeRange,
                    title: a.title,
                    subtitle: a.subtitle,
                    category: a.category,
                    placeId: a.placeId,
                    thumbnailAsset: a.thumbnailAsset,
                  ),
                )
                .toList(),
          ),
        )
        .toList();

    final newTripId = _nextId('trip_copy');
    final newTrip = V7Trip(
      id: newTripId,
      ownerId: uid,
      title: '${pub.title} (Bản sao của tôi)',
      destination: pub.destination,
      dateRangeLabel: 'Chưa chọn ngày',
      coverAsset: pub.coverAsset,
      lifecycle: V7TripLifecycle.upcoming,
      days: copiedDays,
      checklist: const [
        V7ChecklistItem(id: 'cp_ck_1', label: 'Tùy chỉnh lịch trình theo nhóm', done: false),
        V7ChecklistItem(id: 'cp_ck_2', label: 'Chọn ngày khởi hành', done: false),
      ],
      members: [V7TripMember(userId: uid, role: V7MemberRole.owner)],
      copiedFromSourceTitle: pub.title,
    );

    state = state.copyWith(
      trips: [newTrip, ...state.trips],
      publications: state.publications
          .map((p) =>
              p.id == pubId ? p.copyWith(copiesCount: p.copiesCount + 1) : p)
          .toList(),
      toastMessage: 'Đã tạo bản sao độc lập "${newTrip.title}".',
    );
    return newTripId;
  }

  /// Independent Copy from a Living Guide (full or partial days BR-06, BR-07).
  String? copyGuideToNewTrip({
    required String guideId,
    Set<int>? selectedDayNumbers,
  }) {
    final uid = state.currentUserId;
    final guide = state.guideById(guideId);
    if (uid == null || guide == null) return null;

    final chosenDays = guide.days
        .where((d) =>
            selectedDayNumbers == null ||
            selectedDayNumbers.isEmpty ||
            selectedDayNumbers.contains(d.dayNumber))
        .toList();

    final newTripId = _nextId('trip_gd');
    final trip = V7Trip(
      id: newTripId,
      ownerId: uid,
      title: '${guide.destination} (Từ cẩm nang)',
      destination: guide.destination,
      dateRangeLabel: 'Chưa chọn ngày',
      coverAsset: guide.coverAsset,
      lifecycle: V7TripLifecycle.upcoming,
      days: chosenDays,
      checklist: const [
        V7ChecklistItem(id: 'gd_ck_1', label: 'Xem lại các mẹo từ cẩm nang', done: true),
        V7ChecklistItem(id: 'gd_ck_2', label: 'Đặt lịch ngày khởi hành', done: false),
      ],
      members: [V7TripMember(userId: uid, role: V7MemberRole.owner)],
      copiedFromSourceTitle: guide.title,
    );

    state = state.copyWith(
      trips: [trip, ...state.trips],
      toastMessage: 'Đã sao chép lịch trình từ cẩm nang thành chuyến đi độc lập.',
    );
    return newTripId;
  }

  void submitGuideProposal({
    required String guideId,
    required String summary,
  }) {
    final uid = state.currentUserId;
    if (uid == null || summary.trim().isEmpty) return;
    final prop = V7GuideProposal(
      id: _nextId('prop'),
      authorId: uid,
      summary: summary.trim(),
      status: 'pending',
      createdAtLabel: 'Vừa gửi',
    );
    state = state.copyWith(
      guides: state.guides
          .map((g) => g.id == guideId
              ? g.copyWith(proposals: [prop, ...g.proposals])
              : g)
          .toList(),
      toastMessage: 'Đã gửi đề xuất chỉnh sửa cho tác giả cẩm nang.',
    );
  }

  void reviewGuideProposal({
    required String guideId,
    required String proposalId,
    required bool approve,
  }) {
    state = state.copyWith(
      guides: state.guides
          .map((g) => g.id == guideId
              ? g.copyWith(
                  updatedAtLabel: approve ? 'Vừa cập nhật' : g.updatedAtLabel,
                  proposals: g.proposals
                      .map((p) => p.id == proposalId
                          ? p.copyWith(status: approve ? 'approved' : 'rejected')
                          : p)
                      .toList(),
                )
              : g)
          .toList(),
      toastMessage: approve ? 'Đã duyệt đề xuất cập nhật cẩm nang.' : 'Đã từ chối đề xuất.',
    );
  }

  /// Canonical Review per (authorId, placeId) — BR-11: updates existing rather than duplicating.
  void upsertReview({
    required String placeId,
    required int rating,
    required String body,
  }) {
    final uid = state.currentUserId;
    if (uid == null || body.trim().isEmpty) return;

    final existingIdx = state.reviews
        .indexWhere((r) => r.placeId == placeId && r.authorId == uid);
    if (existingIdx >= 0) {
      final updated = List<V7Review>.from(state.reviews);
      updated[existingIdx] = updated[existingIdx].copyWith(
        rating: rating.clamp(1, 5),
        body: body.trim(),
        createdAtLabel: 'Vừa cập nhật',
      );
      state = state.copyWith(
        reviews: updated,
        toastMessage: 'Đã cập nhật đánh giá chuẩn của bạn cho địa điểm này.',
      );
    } else {
      final review = V7Review(
        id: _nextId('rev'),
        placeId: placeId,
        authorId: uid,
        rating: rating.clamp(1, 5),
        body: body.trim(),
        createdAtLabel: 'Vừa xong',
      );
      state = state.copyWith(
        reviews: [review, ...state.reviews],
        toastMessage: 'Đã đăng đánh giá địa điểm.',
      );
    }
  }

  void sendMessage({required String conversationId, required String body}) {
    final uid = state.currentUserId;
    if (uid == null || body.trim().isEmpty) return;
    final failed = state.simulateOffline || state.simulateMutationError;
    final msg = V7Message(
      id: _nextId('msg'),
      senderId: uid,
      body: body.trim(),
      timeLabel: failed ? 'Lỗi gửi' : 'Vừa xong',
      isFailed: failed,
    );
    state = state.copyWith(
      conversations: state.conversations
          .map((c) => c.id == conversationId
              ? c.copyWith(messages: [...c.messages, msg], unreadCount: 0)
              : c)
          .toList(),
    );
  }

  void retryMessage(String conversationId, String messageId) {
    if (state.simulateOffline) return;
    state = state.copyWith(
      conversations: state.conversations
          .map((c) => c.id == conversationId
              ? c.copyWith(
                  messages: c.messages
                      .map((m) => m.id == messageId
                          ? m.copyWith(isFailed: false, isPending: false)
                          : m)
                      .toList(),
                )
              : c)
          .toList(),
    );
  }

  void acceptMessageRequest(String conversationId) {
    state = state.copyWith(
      conversations: state.conversations
          .map((c) => c.id == conversationId
              ? c.copyWith(requestAccepted: true, unreadCount: 0)
              : c)
          .toList(),
      toastMessage: 'Đã chấp nhận tin nhắn chờ.',
    );
  }

  void markConversationRead(String conversationId) {
    state = state.copyWith(
      conversations: state.conversations
          .map((c) => c.id == conversationId ? c.copyWith(unreadCount: 0) : c)
          .toList(),
    );
  }

  void markAllNotificationsRead() {
    state = state.copyWith(
      notifications:
          state.notifications.map((n) => n.copyWith(isRead: true)).toList(),
    );
  }

  void resolveModeration(String itemId, V7ModerationStatus status) {
    if (state.currentUser?.isModerator != true) return;
    final target = state.moderationItems.firstWhere((m) => m.id == itemId);
    final nextPosts = status == V7ModerationStatus.takedownApplied
        ? state.posts
            .map((p) => p.id == target.targetId
                ? p.copyWith(isTakenDown: true)
                : p)
            .toList()
        : state.posts;
    state = state.copyWith(
      posts: nextPosts,
      moderationItems: state.moderationItems
          .map((m) => m.id == itemId ? m.copyWith(status: status) : m)
          .toList(),
      toastMessage: 'Đã cập nhật trạng thái kiểm duyệt.',
    );
  }
}

final v7StateProvider =
    NotifierProvider<V7StateNotifier, V7AppState>(V7StateNotifier.new);
