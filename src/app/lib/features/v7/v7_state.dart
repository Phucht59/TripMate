import 'dart:async';
import 'dart:typed_data';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/afterglow_language.dart';
import '../discovery/repository.dart';
import '../social/inbox_repository.dart';
import '../social/post_reactions.dart';
import '../trips/repository.dart';
import 'v7_fixtures.dart';
import 'v7_live.dart';
import 'v7_models.dart';

final v7LiveProvider = Provider<V7LiveRepository?>((ref) => null);
final v7SignOutProvider = Provider<Future<void> Function()?>((ref) => null);
final v7ViewSessionProvider = Provider<V7ViewSession>((ref) {
  ref.watch(v7StateProvider.select((state) => state.currentUserId));
  return V7ViewSession();
});

typedef V7ProfileEditDraft = ({
  String name,
  String bio,
  String location,
  bool isPrivate,
  Uint8List? avatar,
});

final v7ProfileEditDraftsProvider = Provider((ref) => <String, V7ProfileEditDraft>{});
final v7ReviewEditDraftsProvider =
    Provider((ref) => <(String, String), ({int rating, String body})>{});

typedef V7TripCreationDraft = ({
  String destination,
  String title,
  DateTime? startDate,
  int days,
  String? companion,
  List<String> styles,
  int step,
});

final v7TripCreationDraftsProvider = Provider((ref) => <String, V7TripCreationDraft>{});

String v7TripDateLabel(DateTime date) => '${date.day}/${date.month}/${date.year}';

String v7TripDateRangeLabel(DateTime? start, int days) {
  if (start == null) return 'Chưa chọn ngày';
  if (days <= 1) return v7TripDateLabel(start);
  final end = DateTime(start.year, start.month, start.day + days - 1);
  return '${v7TripDateLabel(start)} – ${v7TripDateLabel(end)}';
}

final v7StoryClockProvider = Provider.autoDispose<DateTime>((ref) {
  final now = DateTime.now();
  final stories = ref.watch(v7StateProvider.select((state) => state.stories));
  DateTime? nextExpiry;
  for (final story in stories) {
    final expiry = story.expiresAt;
    if (expiry != null && expiry.isAfter(now) &&
        (nextExpiry == null || expiry.isBefore(nextExpiry))) {
      nextExpiry = expiry;
    }
  }
  if (nextExpiry != null) {
    final timer = Timer(nextExpiry.difference(now), ref.invalidateSelf);
    ref.onDispose(timer.cancel);
  }
  return now;
});

class V7ViewSession {
  int feedTab = 0;
  final feedOffsets = <int, double>{};
  final postDrafts = <String, String>{};
  V7Draft? composerWorking;
  final searchViews = <String, (String, String, String, bool)>{};
  final queryHistory = <String>[];
}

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
    this.pendingAccountDeletionIds = const {},
    this.blockedByUserIds = const {},
    this.themeMode = ThemeMode.dark,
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
  final Set<String> blockedByUserIds;
  final List<V7Draft> drafts;
  final Set<String> pendingAccountDeletionIds;

  final ThemeMode themeMode;
  final bool isVietnamese;
  final bool reducedMotion;
  final bool simulateOffline;
  final bool simulateMutationError;
  final V7PlannerUndoSnapshot? lastUndo;
  final String? toastMessage;

  bool get isGuest => currentUserId == null;

  bool hasBlockWith(String userId) =>
      blockedUserIds.contains(userId) || blockedByUserIds.contains(userId);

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

  Iterable<V7Notification> get visibleNotifications =>
      notifications.where((notice) => notice.recipientId == currentUserId &&
          _canOpenNotification(notice));

  bool _canOpenNotification(V7Notification notice) {
    final postRoute = notice.targetRoute.startsWith('/post/');
    final actorId = notice.actorId;
    if (actorId != null && (postRoute || notice.type == 'follow' || notice.type == 'follow_request') &&
        hasBlockWith(actorId)) {
      return false;
    }
    if (!postRoute) return true;
    final route = Uri.tryParse(notice.targetRoute);
    if (route == null || route.pathSegments.length != 2) return false;
    final post = postById(route.pathSegments[1]);
    if (notice.type == 'post_moderation') return post?.authorId == currentUserId;
    if (post == null || !canViewPost(post)) return false;
    final commentId = route.queryParameters['comment'];
    if (commentId == null) return true;
    final comment = comments.where((row) =>
        row.postId == post.id && row.id == commentId).firstOrNull;
    if (comment == null || !_canViewComment(comment)) return false;
    final parentId = comment.parentCommentId;
    return parentId == null || comments.any((row) =>
        row.postId == post.id && row.id == parentId && _canViewComment(row));
  }

  int get unreadNotificationsCount =>
      visibleNotifications.where((n) => !n.isRead).length;

  int get unreadInboxCount => isGuest
      ? 0
      : visibleConversations.fold<int>(0, (s, c) => s + c.unreadCount);

  bool canReadConversation(V7Conversation conversation) {
    final viewer = currentUserId;
    if (viewer == null || !conversation.participantIds.contains(viewer)) {
      return false;
    }
    if (conversation.kind == V7ConversationKind.tripGroup) {
      final trip = conversation.tripId == null
          ? null
          : tripById(conversation.tripId!);
      return trip != null && canViewTrip(trip);
    }
    return !conversation.participantIds.any(hasBlockWith);
  }

  Iterable<V7Conversation> get visibleConversations =>
      conversations.where(canReadConversation);

  bool canViewStory(V7Story story, {DateTime? now}) {
    final viewer = currentUserId;
    if (hasBlockWith(story.authorId) ||
        story.hasExpired(now ?? DateTime.now())) {
      return false;
    }
    if (viewer == story.authorId) return true;
    if (story.closeFriendsOnly) return story.closeFriendIds.contains(viewer);
    return switch (story.audience) {
      V7Audience.public => true,
      V7Audience.followers => followingIds.contains(story.authorId),
      _ => false,
    };
  }

  bool canViewArchivedStory(V7Story story, {DateTime? now}) =>
      story.authorId == currentUserId && story.hasExpired(now ?? DateTime.now());

  bool canViewPost(V7Post post) {
    if (post.reviewId != null && !reviews.any((review) => review.id == post.reviewId)) return false;
    if (post.repostOfId case final sourceId?) {
      final source = postById(sourceId);
      if (source == null || source.repostOfId != null || !canViewPost(source)) return false;
    }
    if (post.isTakenDown || hasBlockWith(post.authorId)) {
      return false;
    }
    if (post.authorId == currentUserId) return true;
    final following = followingIds.contains(post.authorId);
    if (userById(post.authorId)?.isPrivate == true && !following) return false;
    return switch (post.audience) {
      V7Audience.public || V7Audience.linkOnly => true,
      V7Audience.followers => following,
      V7Audience.privateOnly => false,
    };
  }

  bool canViewPublication(V7TripPublication publication) {
    if (publication.isRevoked || hasBlockWith(publication.authorId)) return false;
    if (publication.authorId == currentUserId) return true;
    return switch (publication.audience) {
      V7Audience.public || V7Audience.linkOnly => true,
      V7Audience.followers => followingIds.contains(publication.authorId),
      V7Audience.privateOnly => false,
    };
  }

  bool canViewGuide(V7LivingGuide guide) {
    if (hasBlockWith(guide.authorId)) return false;
    if (guide.authorId == currentUserId) return true;
    if (userById(guide.authorId)?.isPrivate == true && !followingIds.contains(guide.authorId)) {
      return false;
    }
    return switch (guide.audience) {
      V7Audience.public || V7Audience.linkOnly => true,
      V7Audience.followers => followingIds.contains(guide.authorId),
      V7Audience.privateOnly => false,
    };
  }

  Iterable<V7LivingGuide> get discoverableGuides => guides.where(
    (guide) => guide.audience != V7Audience.linkOnly && canViewGuide(guide),
  );

  Iterable<V7Collection> get myCollections =>
      collections.where((row) => row.ownerId == currentUserId);

  bool canOpenSaved(V7SavedItem item) =>
      !item.isUnavailable && canSaveTarget(item.kind, item.targetId);

  bool canSaveTarget(V7SavedKind kind, String targetId) {
    switch (kind) {
      case V7SavedKind.place:
        return placeById(targetId) != null;
      case V7SavedKind.post:
        final post = postById(targetId);
        return post != null && canViewPost(post);
      case V7SavedKind.guide:
        final guide = guideById(targetId);
        return guide != null && canViewGuide(guide);
      case V7SavedKind.publication:
        final publication = publicationById(targetId);
        return publication != null && canViewPublication(publication);
    }
  }

  // Mutations replace the comment list. Visibility is evaluated for each reader.
  static final _commentsByPost = Expando<Map<String, List<V7Comment>>>();

  Iterable<V7Comment> _visibleComments(String postId) {
    final byPost = _commentsByPost[comments] ??= _indexComments();
    return (byPost[postId] ?? const <V7Comment>[]).where(_canViewComment);
  }

  Map<String, List<V7Comment>> _indexComments() {
    final byPost = <String, List<V7Comment>>{};
    for (final comment in comments) {
      (byPost[comment.postId] ??= []).add(comment);
    }
    return byPost;
  }

  List<V7Comment> visibleComments(String postId) => _visibleComments(postId).toList();

  int visibleCommentCount(String postId) => _visibleComments(postId).length;

  bool _canViewComment(V7Comment comment) =>
      !hasBlockWith(comment.authorId) &&
      ((!comment.isFailed && !comment.isPending) || comment.authorId == currentUserId);

  /// Permission check for private trip access (BR-08).
  bool canViewTrip(V7Trip trip) {
    if (currentUserId == null) return false;
    if (trip.ownerId == currentUserId) return true;
    return trip.members
        .any((m) => m.userId == currentUserId && m.isActive);
  }

  bool canEditTrip(V7Trip trip) {
    if (currentUserId == null) return false;
    if (trip.ownerId == currentUserId) return true;
    return trip.members.any(
      (m) =>
          m.userId == currentUserId &&
          m.isActive &&
          (m.role == V7MemberRole.editor || m.role == V7MemberRole.owner),
    );
  }

  bool isSaved(V7SavedKind kind, String targetId) {
    final owned = myCollections.map((row) => row.id).toSet();
    return savedItems.any((item) => item.kind == kind && item.targetId == targetId &&
        owned.contains(item.collectionId) && canOpenSaved(item));
  }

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
    Set<String>? blockedByUserIds,
    List<V7Draft>? drafts,
    Set<String>? pendingAccountDeletionIds,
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
      blockedByUserIds: blockedByUserIds ?? this.blockedByUserIds,
      drafts: drafts ?? this.drafts,
      pendingAccountDeletionIds: pendingAccountDeletionIds ?? this.pendingAccountDeletionIds,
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
  V7LiveRepository? get _live => ref.read(v7LiveProvider);
  final _pending = <String>{};
  final _pendingComments = <String, Timer>{};
  final _followingByUser = <String, Set<String>>{};
  final _requestsByUser = <String, Set<String>>{};
  final _blocksByUser = <String, Set<String>>{};
  StreamSubscription<ContentPage<DirectMessage>>? _messages;
  String? _openConversation;

  bool _previewOnly() {
    if (_live == null) return false;
    state = state.copyWith(toastMessage: state.isVietnamese
        ? 'Tính năng này chưa khả dụng.'
        : 'This feature is currently unavailable.');
    return true;
  }

  String _nextId(String prefix) => '${prefix}_${++_idSeq}';

  @override
  V7AppState build() {
    final live = ref.watch(v7LiveProvider);
    ref.onDispose(() {
      for (final timer in _pendingComments.values) {
        timer.cancel();
      }
      _pendingComments.clear();
    });
    if (live != null) {
      ref.onDispose(() => unawaited(_messages?.cancel()));
      unawaited(Future<void>.microtask(refreshLive));
      final profile = live.profileId;
      return V7AppState(
        currentUserId: profile,
        isVietnamese: AfterglowLanguage.instance.value.languageCode == 'vi',
        users: [V7User(id: profile, handle: profile, displayName: profile,
          bio: '', location: '', avatarAsset: '')],
        places: const [], posts: const [], comments: const [], stories: const [],
        trips: const [], publications: const [], guides: const [], reviews: const [],
        collections: [V7Collection(id: 'bookmarks', ownerId: profile, name: 'Đã lưu', coverAsset: '')],
        savedItems: const [], conversations: const [], notifications: const [],
        moderationItems: const [], followingIds: const {}, requestedFollowIds: const {},
        blockedUserIds: const {}, drafts: const [],
      );
    }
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

  Future<void> refreshLive() async {
    if (!ref.mounted || _live == null) return;
    final live = _live!;
    await Future.wait([
      _load('profile', () async {
        final profile = await live.profile(live.profileId);
        if (profile != null) _mergeUsers([profile]);
      }),
      _load('catalog', () async {
        final data = await live.catalog();
        if (ref.mounted) state = state.copyWith(places: data.places, guides: data.guides);
      }),
      _load('feed', () async {
        final data = await live.feed();
        if (!ref.mounted) return;
        state = state.copyWith(posts: data.items, followingIds: data.following);
        await _loadUsers(data.items.map((post) => post.authorId));
      }),
      _load('trips', () async {
        final data = await live.loadTrips();
        if (ref.mounted) state = state.copyWith(trips: data);
      }),
      _load('saved', () async {
        final data = await live.bookmarks();
        if (ref.mounted) state = state.copyWith(savedItems: data);
      }),
      _load('inbox', () async {
        final data = await live.conversations();
        if (ref.mounted) state = state.copyWith(conversations: data);
      }),
    ]);
  }

  Future<void> _load(String key, Future<void> Function() work) async {
    if (!_pending.add(key)) return;
    try {
      await work();
    } catch (_) {
      if (ref.mounted) {
        state = state.copyWith(toastMessage: state.isVietnamese
            ? 'Không thể đồng bộ với TripMate. Vui lòng thử lại.'
            : 'Could not sync with TripMate. Please try again.');
      }
    } finally {
      _pending.remove(key);
    }
  }

  void _mergeUsers(List<V7User> users) {
    if (!ref.mounted) return;
    final byId = {for (final user in [...state.users, ...users]) user.id: user};
    state = state.copyWith(users: byId.values.toList());
  }

  Future<void> _loadUsers(Iterable<String> ids) async {
    if (!ref.mounted || _live == null) return;
    final live = _live!;
    final missing = ids.where((id) => id.isNotEmpty && state.userById(id) == null).toSet();
    final users = await Future.wait(missing.map(live.profile));
    _mergeUsers(users.whereType<V7User>().toList());
  }

  Future<void> openLiveRoute(String path) async {
    final live = _live;
    if (live == null) return;
    final segments = Uri.parse(path).pathSegments;
    if (segments.length < 2) return;
    final id = segments[1];
    if (!RegExp(r'^[A-Za-z0-9_-]{1,128}$').hasMatch(id)) return;
    switch (segments.first) {
      case 'profile':
        if (id != 'me') await _load('profile:$id', () => _loadUsers([id]));
      case 'place':
        await _load('reviews:$id', () async {
          final rows = await live.placeReviews(id);
          if (!ref.mounted) return;
          state = state.copyWith(reviews: [
            ...state.reviews.where((item) => item.placeId != id), ...rows,
          ]);
          await _loadUsers(rows.map((item) => item.authorId));
        });
      case 'post':
        await _load('post:$id', () async {
          final post = await live.post(ContentRef(ContentKind.post, id));
          if (post == null || !ref.mounted) return;
          state = state.copyWith(posts: [
            ...state.posts.where((item) => item.id != id), post,
          ]);
          final comments = await live.comments(id);
          if (!ref.mounted) return;
          state = state.copyWith(comments: [
            ...state.comments.where((item) => item.postId != id), ...comments,
          ]);
          await _loadUsers([post.authorId, ...comments.map((comment) => comment.authorId)]);
        });
      case 'trips':
        if (id == 'new' || state.tripById(id) != null) return;
        await _load('trip:$id', () async {
          final trip = await live.loadTrip(id);
          if (trip != null && ref.mounted && state.tripById(id) == null) {
            state = state.copyWith(trips: [...state.trips, trip]);
          }
        });
    }
  }

  /// Account & role switcher with strict session/undo isolation (BR-03).
  void switchAccount(String? userId) {
    if (_live != null) return;
    if (userId != null && state.userById(userId) == null) return;
    if (state.currentUserId == userId) return;
    final abandoned = _pendingComments.keys.toSet();
    for (final timer in _pendingComments.values) {
      timer.cancel();
    }
    _pendingComments.clear();
    if (state.currentUserId case final outgoing?) {
      _followingByUser[outgoing] = state.followingIds;
      _requestsByUser[outgoing] = state.requestedFollowIds;
      _blocksByUser[outgoing] = state.blockedUserIds;
    }
    state = state.copyWith(
      currentUserId: userId,
      comments: abandoned.isEmpty ? null : [
        for (final item in state.comments)
          if (abandoned.contains(item.id))
            item.copyWith(isPending: false, isFailed: true, createdAtLabel: 'Chưa gửi')
          else item,
      ],
      followingIds: _followingByUser[userId] ?? const {},
      requestedFollowIds: _requestsByUser[userId] ?? const {},
      blockedUserIds: _blocksByUser[userId] ?? const {},
      blockedByUserIds: {
        if (userId != null)
          for (final entry in _blocksByUser.entries)
            if (entry.value.contains(userId)) entry.key,
      },
      lastUndo: null,
      toastMessage: userId == null
          ? 'Đã chuyển sang chế độ Khách (Guest)'
          : 'Đã chuyển tài khoản sang @${state.userById(userId)?.handle ?? userId}',
    );
  }

  void setThemeMode(ThemeMode mode) => state = state.copyWith(themeMode: mode);
  void setLanguage(bool isVi) {
    if (_live != null) AfterglowLanguage.instance.select(isVi ? 'vi' : 'en');
    state = state.copyWith(isVietnamese: isVi);
  }
  void setReducedMotion(bool value) =>
      state = state.copyWith(reducedMotion: value);
  void setSimulateOffline(bool value) =>
      state = state.copyWith(simulateOffline: value);
  void setSimulateMutationError(bool value) =>
      state = state.copyWith(simulateMutationError: value);
  void clearToast() => state = state.copyWith(toastMessage: null);

  bool toggleLikePost(String postId) {
    final live = _live;
    if (live != null) {
      final post = state.postById(postId);
      if (post == null) return false;
      unawaited(_load('like:$postId', () async {
        final result = await PostReactionRepository(live.discovery, postId)
            .setLiked(!post.likedBy.contains(live.profileId));
        if (!ref.mounted) return;
        state = state.copyWith(posts: [
          for (final item in state.posts)
            if (item.id == postId)
              item.copyWith(
                likedBy: {if (result.liked) live.profileId},
                totalLikes: result.count,
              )
            else
              item,
        ]);
      }));
      return true;
    }
    final uid = state.currentUserId;
    if (uid == null) return false;
    final target = state.postById(postId);
    if (target == null || !state.canViewPost(target)) return false;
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
    String? replyToCommentId,
    bool showPending = false,
  }) {
    final uid = state.currentUserId;
    if (uid == null || body.trim().isEmpty) return null;
    final live = _live;
    if (live != null) {
      if (parentCommentId != null && _previewOnly()) return null;
      final id = live.discussion.newComment(postId);
      unawaited(_load('comment:$id', () async {
        await live.discussion.send(post: postId, id: id, profile: uid, body: body.trim());
        if (ref.mounted) await openLiveRoute('/post/$postId');
      }));
      return id;
    }
    final post = state.postById(postId);
    if (post == null || !state.canViewPost(post)) return null;
    V7Comment? target;
    if (parentCommentId != null) {
      final visible = state.visibleComments(postId);
      final root = visible.where((row) => row.id == parentCommentId &&
          row.parentCommentId == null && !row.isFailed && !row.isPending).firstOrNull;
      target = visible.where((row) => row.id == (replyToCommentId ?? parentCommentId) &&
          !row.isFailed && !row.isPending).firstOrNull;
      if (root == null || target == null ||
          (target.id != root.id && target.parentCommentId != root.id)) {
        return null;
      }
    }
    final id = _nextId('cm');
    final failed = state.simulateOffline || state.simulateMutationError;
    final comment = V7Comment(
      id: id,
      postId: postId,
      authorId: uid,
      body: body.trim(),
      createdAtLabel: failed ? 'Gửi thất bại' : showPending ? 'Đang gửi…' : 'Vừa xong',
      parentCommentId: parentCommentId,
      replyToCommentId: target?.id,
      isFailed: failed,
      isPending: showPending && !failed,
    );
    state = state.copyWith(
      comments: [comment, ...state.comments],
      notifications: failed || showPending ? null : _commentNotifications(comment),
      toastMessage: failed
          ? 'Không thể gửi bình luận (mô phỏng lỗi mạng). Nhấn Thử lại.'
          : null,
    );
    if (comment.isPending) {
      _pendingComments[id] = Timer(const Duration(milliseconds: 200), () {
        _pendingComments.remove(id);
        if (!ref.mounted || state.currentUserId != uid) return;
        final pending = state.comments.where((row) => row.id == id && row.isPending).firstOrNull;
        if (pending == null) return;
        final interrupted = state.simulateOffline || state.simulateMutationError ||
            (pending.parentCommentId != null &&
                !state.comments.any((row) => row.id == pending.parentCommentId));
        final updated = pending.copyWith(
          isPending: false, isFailed: interrupted,
          createdAtLabel: interrupted ? 'Gửi thất bại' : 'Vừa xong',
        );
        state = state.copyWith(
          comments: [for (final item in state.comments) if (item.id == id) updated else item],
          notifications: interrupted ? null : _commentNotifications(updated),
        );
      });
    }
    return id;
  }

  List<V7Notification> _commentNotifications(V7Comment comment) {
    final post = state.postById(comment.postId);
    final actor = state.userById(comment.authorId);
    if (post == null || actor == null) return state.notifications;
    final target = state.comments.where((item) => item.id == comment.replyToCommentId).firstOrNull;
    final recipients = {post.authorId, if (target != null) target.authorId}..remove(actor.id);
    return [
      for (final recipient in recipients)
        V7Notification(
          id: _nextId('notice'),
          type: target == null ? 'comment' : 'comment_reply',
          actorName: actor.displayName,
          actorId: actor.id,
          actorAvatar: actor.avatarAsset,
          message: target == null ? 'đã bình luận về bài viết của bạn.' : 'đã trả lời trong cuộc thảo luận.',
          timeLabel: 'Vừa xong',
          targetRoute: '/post/${post.id}?comment=${comment.id}',
          recipientId: recipient,
        ),
      ...state.notifications,
    ];
  }

  void retryComment(String commentId) {
    if (_previewOnly()) return;
    if (state.simulateOffline || state.simulateMutationError) {
      state = state.copyWith(toastMessage: 'Vẫn đang ngoại tuyến — chưa thể gửi lại.');
      return;
    }
    final comment = state.comments.where((item) => item.id == commentId).firstOrNull;
    if (comment == null || comment.authorId != state.currentUserId || !comment.isFailed) return;
    state = state.copyWith(
      comments: state.comments
          .map((c) => c.id == commentId
              ? c.copyWith(isFailed: false, isPending: false, createdAtLabel: 'Vừa xong')
              : c)
          .toList(),
      toastMessage: 'Đã gửi lại bình luận thành công.',
      notifications: _commentNotifications(comment),
    );
  }

  void toggleCommentLike(String id) {
    if (_previewOnly()) return;
    final uid = state.currentUserId;
    if (uid == null) return;
    final target = state.comments.where((row) => row.id == id).firstOrNull;
    final post = target == null ? null : state.postById(target.postId);
    if (post == null || !state.canViewPost(post) ||
        !state.visibleComments(post.id).any((row) => row.id == id)) {
      return;
    }
    state = state.copyWith(comments: [
      for (final comment in state.comments)
        if (comment.id == id && !comment.isFailed && !comment.isPending)
          comment.copyWith(likedBy: {
            ...comment.likedBy.where((liker) => liker != uid),
            if (!comment.likedBy.contains(uid)) uid,
          })
        else
          comment,
    ]);
  }

  void editComment(String id, String value) {
    if (_previewOnly() || value.trim().isEmpty) return;
    state = state.copyWith(comments: [
      for (final comment in state.comments)
        if (comment.id == id && comment.authorId == state.currentUserId)
          comment.copyWith(body: value.trim())
        else
          comment,
    ]);
  }

  void deleteComment(String id) {
    if (_previewOnly()) return;
    final target = state.comments.where((item) => item.id == id).firstOrNull;
    if (target == null || target.authorId != state.currentUserId) return;
    state = state.copyWith(comments: state.comments.where(
      (item) => item.id != id && item.parentCommentId != id,
    ).toList());
  }

  void reportComment(String id) {
    if (_previewOnly()) return;
    final comment = state.comments.where((row) => row.id == id).firstOrNull;
    if (comment == null) return;
    final post = state.postById(comment.postId);
    if (post == null || !state.canViewPost(post) ||
        state.hasBlockWith(comment.authorId) || comment.isPending ||
        comment.isFailed) {
      return;
    }
    _queueContentReport(
      kind: 'comment_report',
      targetId: comment.id,
      targetTitle: comment.body,
      authorId: comment.authorId,
      reason: 'Báo cáo bình luận từ Cộng đồng',
    );
  }

  void reportPost(String id) {
    if (_previewOnly()) return;
    final post = state.postById(id);
    if (post == null || !state.canViewPost(post)) return;
    _queueContentReport(
      kind: 'post_report',
      targetId: post.id,
      targetTitle: post.caption,
      authorId: post.authorId,
      reason: 'Báo cáo bài viết từ Cộng đồng',
    );
  }

  void _queueContentReport({
    required String kind,
    required String targetId,
    required String targetTitle,
    required String authorId,
    required String reason,
  }) {
    final actor = state.currentUser;
    if (actor == null || actor.id == authorId) return;
    if (state.moderationItems.any((item) => item.kind == kind &&
        item.targetId == targetId && item.reporterHandle == actor.handle)) {
      state = state.copyWith(toastMessage: 'Bạn đã báo cáo nội dung này.');
      return;
    }
    state = state.copyWith(
      moderationItems: [
        V7ModerationItem(
          id: _nextId('report'),
          kind: kind,
          targetId: targetId,
          targetTitle: targetTitle,
          reason: reason,
          reporterHandle: actor.handle,
          status: V7ModerationStatus.open,
        ),
        ...state.moderationItems,
      ],
      toastMessage: 'Đã ghi nhận báo cáo trong bản thử nghiệm.',
    );
  }

  void toggleFollow(String targetUserId) {
    final uid = state.currentUserId;
    if (uid == null || uid == targetUserId) return;
    final live = _live;
    if (live != null) {
      unawaited(_load('follow:$targetUserId', () async {
        final follow = !state.followingIds.contains(targetUserId);
        await live.discovery.setFollowing(targetUserId, follow);
        if (!ref.mounted) return;
        final next = {...state.followingIds};
        if (follow) {
          next.add(targetUserId);
        } else {
          next.remove(targetUserId);
        }
        state = state.copyWith(followingIds: next);
      }));
      return;
    }
    final target = state.userById(targetUserId);
    if (target == null || state.hasBlockWith(targetUserId)) return;

    final following = Set<String>.from(state.followingIds);
    final requested = Set<String>.from(state.requestedFollowIds);
    V7Notification? notice;

    if (following.contains(targetUserId)) {
      following.remove(targetUserId);
    } else if (requested.contains(targetUserId)) {
      requested.remove(targetUserId);
    } else if (target.isPrivate) {
      requested.add(targetUserId);
      notice = _followNotice(targetUserId, requested: true);
    } else {
      following.add(targetUserId);
      notice = _followNotice(targetUserId);
    }
    state = state.copyWith(
      followingIds: following,
      requestedFollowIds: requested,
      notifications: [
        ?notice,
        ...state.notifications.where((item) => notice != null ||
            item.recipientId != targetUserId ||
            item.type != 'follow_request' ||
            item.targetRoute != '/profile/${state.currentUser?.handle}'),
      ],
    );
  }

  List<V7User> followConnections(String id, {required bool followers}) {
    Set<String> edges(String actor) => actor == state.currentUserId
        ? state.followingIds : _followingByUser[actor] ?? const {};
    return state.users.where((user) => !state.hasBlockWith(user.id) &&
        (followers ? edges(user.id).contains(id) : edges(id).contains(user.id))).toList();
  }

  List<V7User> incomingFollowRequests() {
    final actor = state.currentUserId;
    if (actor == null) return const [];
    return state.users.where((user) => _requestsByUser[user.id]?.contains(actor) == true &&
        !state.hasBlockWith(user.id)).toList();
  }

  void respondToFollowRequest(String requester, {required bool accept}) {
    if (_previewOnly()) return;
    final actor = state.currentUserId;
    if (actor == null || state.hasBlockWith(requester) ||
        _requestsByUser[requester]?.contains(actor) != true) {
      return;
    }
    _requestsByUser[requester] = _requestsByUser[requester]!.where((id) => id != actor).toSet();
    if (accept) _followingByUser[requester] = {...?_followingByUser[requester], actor};
    final profile = state.userById(requester);
    state = state.copyWith(
      notifications: state.notifications.where((notice) =>
          notice.recipientId != actor || notice.type != 'follow_request' ||
          notice.targetRoute != '/profile/${profile?.handle}').toList(),
      toastMessage: accept ? 'Đã chấp nhận yêu cầu theo dõi.' : 'Đã từ chối yêu cầu theo dõi.',
    );
  }

  V7Notification _followNotice(String recipient, {bool requested = false}) {
    final actor = state.currentUser!;
    return V7Notification(
      id: _nextId('notice'), type: requested ? 'follow_request' : 'follow',
      actorId: actor.id, actorName: actor.displayName, actorAvatar: actor.avatarAsset,
      message: requested ? 'đã gửi yêu cầu theo dõi.' : 'đã bắt đầu theo dõi bạn.',
      timeLabel: 'Vừa xong', targetRoute: '/profile/${actor.handle}',
      recipientId: recipient,
    );
  }

  void toggleBlockUser(String targetUserId) {
    if (_previewOnly()) return;
    final actor = state.currentUserId;
    if (actor == null || targetUserId == actor) return;
    final blocked = Set<String>.from(state.blockedUserIds);
    final following = Set<String>.from(state.followingIds);
    if (blocked.contains(targetUserId)) {
      blocked.remove(targetUserId);
    } else {
      blocked.add(targetUserId);
      following.remove(targetUserId);
      _followingByUser[targetUserId] = {...?_followingByUser[targetUserId]}..remove(actor);
      _requestsByUser[targetUserId] = {...?_requestsByUser[targetUserId]}..remove(actor);
    }
    state = state.copyWith(
      blockedUserIds: blocked,
      followingIds: following,
      requestedFollowIds: state.requestedFollowIds.where((id) => id != targetUserId).toSet(),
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
    Uint8List? avatarBytes,
  }) {
    final live = _live;
    if (live != null) {
      final before = state.currentUser;
      if (before == null) return;
      unawaited(_load('profile-edit', () async {
        final updated = await live.discovery.updateOwnProfile(
          (name: before.displayName, bio: before.bio),
          (name: displayName.trim(), bio: bio.trim()),
        );
        if (!updated) throw StateError('Profile changed');
        final confirmed = await live.profile(live.profileId);
        if (confirmed != null) _mergeUsers([confirmed]);
      }));
      return;
    }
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
                  avatarBytes: avatarBytes,
                )
              : u)
          .toList(),
      toastMessage: 'Đã lưu cập nhật hồ sơ.',
    );
  }

  String? saveDraft({
    required String caption,
    String? placeId,
    String? draftId,
    List<V7PostMedia> media = const [],
    String? attachedPublicationId,
    String? attachedGuideId,
    List<String> taggedUserHandles = const [],
    V7Audience audience = V7Audience.public,
  }) {
    if (_previewOnly()) return null;
    final uid = state.currentUserId;
    if (uid == null || (caption.trim().isEmpty && media.isEmpty)) return null;
    final existing = state.currentUserDrafts.where((draft) => draft.id == draftId).firstOrNull;
    final draft = V7Draft(
      id: existing?.id ?? _nextId('dr'),
      ownerId: uid,
      caption: caption.trim(),
      placeId: placeId,
      updatedAtLabel: 'Vừa lưu',
      media: List.unmodifiable(media),
      attachedPublicationId: attachedPublicationId,
      attachedGuideId: attachedGuideId,
      taggedUserHandles: List.unmodifiable(taggedUserHandles),
      audience: audience,
    );
    state = state.copyWith(
      drafts: [draft, ...state.drafts.where((row) => row.id != draft.id)],
      toastMessage: 'Đã lưu bản nháp vào tài khoản của bạn.',
    );
    return draft.id;
  }

  String? createPost({
    required String caption,
    required List<V7PostMedia> media,
    String? primaryPlaceId,
    String? attachedPublicationId,
    String? attachedGuideId,
    List<String> taggedUserHandles = const [],
    String? draftId,
    V7Audience audience = V7Audience.public,
  }) {
    if (_previewOnly()) return null;
    final uid = state.currentUserId;
    if (uid == null || caption.trim().isEmpty && media.isEmpty) return null;
    if (state.simulateOffline || state.simulateMutationError) return null;
    if (attachedPublicationId != null) {
      final attachment = state.publicationById(attachedPublicationId);
      if (attachment == null || !state.canViewPublication(attachment) ||
          attachment.audience != V7Audience.public) {
        return null;
      }
    }
    if (attachedGuideId != null) {
      final attachment = state.guideById(attachedGuideId);
      if (attachment == null || !state.canViewGuide(attachment) ||
          attachment.audience != V7Audience.public) {
        return null;
      }
    }
    final id = _nextId('post');
    final place = primaryPlaceId != null ? state.placeById(primaryPlaceId) : null;
    final post = V7Post(
      id: id,
      authorId: uid,
      createdAtLabel: 'Vừa xong',
      caption: caption.trim(),
      media: List.unmodifiable(media.take(10)),
      hashtags: RegExp(r'#[\p{L}\p{N}_]+', unicode: true)
          .allMatches(caption).map((match) => match[0]!).toSet().toList(),
      primaryPlaceId: place?.id,
      primaryPlaceName: place?.name,
      attachedPublicationId: attachedPublicationId,
      attachedGuideId: attachedGuideId,
      taggedUserHandles: List.unmodifiable(taggedUserHandles),
      audience: audience,
    );
    state = state.copyWith(
      posts: [post, ...state.posts],
      drafts: state.drafts.where((row) =>
          row.id != draftId || row.ownerId != uid).toList(),
      toastMessage: 'Đã đăng bài viết mới.',
    );
    return id;
  }

  void createStory({
    required String overlayText,
    required String mediaAsset,
    String? placeId,
    bool closeFriendsOnly = false,
    V7Audience audience = V7Audience.public,
    Set<String> closeFriendIds = const {},
    List<String> mentionHandles = const [],
    V7PostMedia? localMedia,
  }) {
    if (_previewOnly()) return;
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
      audience: audience,
      closeFriendIds: Set.unmodifiable(closeFriendIds),
      expiresAt: DateTime.now().add(const Duration(hours: 24)),
      mentionHandles: List.unmodifiable(mentionHandles),
      localMedia: localMedia,
    );
    state = state.copyWith(
      stories: [story, ...state.stories],
      toastMessage: 'Đã đăng Story 24h (mô phỏng cục bộ).',
    );
  }

  void markStoryViewed(String storyId) {
    if (_previewOnly()) return;
    final uid = state.currentUserId;
    if (uid == null) return;
    final story = state.stories.where((item) => item.id == storyId).firstOrNull;
    if (story == null || !state.canViewStory(story) || story.viewedBy.contains(uid)) {
      return;
    }
    state = state.copyWith(
      stories: state.stories
          .map((s) => s.id == storyId
              ? s.copyWith(viewedBy: {...s.viewedBy, uid})
              : s)
          .toList(),
    );
  }

  String? replyToStory({
    required String storyId,
    required String viewerId,
    required String body,
  }) {
    if (_previewOnly() || state.currentUserId != viewerId ||
        body.trim().isEmpty) {
      return null;
    }
    final story = state.stories.where((item) => item.id == storyId).firstOrNull;
    if (story == null || viewerId == story.authorId ||
        !state.canViewStory(story)) {
      return null;
    }
    final id = openDirectConversation(story.authorId, fromStory: true);
    if (id == null) return null;
    sendMessage(conversationId: id, body: body, storyId: storyId);
    return id;
  }

  String? openDirectConversation(String otherId, {bool fromStory = false}) {
    final viewer = state.currentUserId;
    if (viewer == null || viewer == otherId || state.hasBlockWith(otherId)) {
      return null;
    }
    final other = state.userById(otherId);
    if (other == null) return null;
    final participants = [viewer, otherId]..sort();
    final existing = state.visibleConversations.where((conversation) {
      return (conversation.kind == V7ConversationKind.direct ||
              !fromStory && conversation.kind == V7ConversationKind.request) &&
          conversation.participantIds.length == 2 &&
          participants.every(conversation.participantIds.contains);
    }).firstOrNull;
    if (existing != null) return existing.id;
    if (_previewOnly()) return null;
    final conversation = V7Conversation(
      id: 'direct:${participants.join(':')}',
      title: other.displayName,
      kind: V7ConversationKind.direct,
      participantIds: participants,
      avatarAsset: other.avatarAsset,
      messages: const [],
    );
    state = state.copyWith(conversations: [conversation, ...state.conversations]);
    return conversation.id;
  }

  String? repostPost(String id) {
    if (_previewOnly()) return null;
    final actor = state.currentUserId;
    final original = state.postById(id);
    final source = original?.repostOfId == null ? original : state.postById(original!.repostOfId!);
    if (actor == null || source == null || source.authorId == actor ||
        source.audience != V7Audience.public || !state.canViewPost(source) ||
        state.posts.any((post) => post.authorId == actor && post.repostOfId == source.id)) {
      return null;
    }
    final post = V7Post(
      id: _nextId('post'), authorId: actor, createdAtLabel: 'Vừa xong',
      caption: '', media: const [], hashtags: const [], repostOfId: source.id,
    );
    state = state.copyWith(posts: [post, ...state.posts]);
    return post.id;
  }

  void deletePost(String postId) {
    final live = _live;
    if (live != null) {
      unawaited(_load('withdraw:$postId', () async {
        await live.discovery.withdrawPost(postId);
        if (ref.mounted) {
          state = state.copyWith(posts: state.posts.where((post) => post.id != postId).toList());
        }
      }));
      return;
    }
    if (state.currentUserId == null || state.postById(postId)?.authorId != state.currentUserId) return;
    state = state.copyWith(
      posts: state.posts.where((p) => p.id != postId).toList(),
      comments: state.comments.where((comment) => comment.postId != postId).toList(),
      notifications: state.notifications.where((notice) =>
          Uri.parse(notice.targetRoute).path != '/post/$postId').toList(),
      toastMessage: 'Đã xoá bài viết.',
    );
  }

  void togglePinPost(String postId) {
    if (_previewOnly()) return;
    if (state.currentUserId == null || state.postById(postId)?.authorId != state.currentUserId) return;
    state = state.copyWith(
      posts: state.posts
          .map((p) => p.id == postId ? p.copyWith(isPinned: !p.isPinned) : p)
          .toList(),
    );
  }

  void removeSavedPost(String postId) {
    if (state.currentUserId == null) return;
    if (_live != null) {
      saveItemToCollection(kind: V7SavedKind.post, targetId: postId,
        title: '', subtitle: '', thumbnailAsset: '', collectionId: 'bookmarks');
      return;
    }
    final owned = state.collections.where((row) => row.ownerId == state.currentUserId)
        .map((row) => row.id).toSet();
    state = state.copyWith(
      savedItems: state.savedItems.where((item) => item.kind != V7SavedKind.post ||
          item.targetId != postId || !owned.contains(item.collectionId)).toList(),
      toastMessage: 'Đã bỏ lưu bài viết.',
    );
  }

  bool saveItemToCollection({
    required V7SavedKind kind,
    required String targetId,
    required String title,
    required String subtitle,
    required String thumbnailAsset,
    required String collectionId,
    bool? saved,
  }) {
    if (state.currentUserId == null) return false;
    final live = _live;
    if (live != null) {
      final content = live.bookmarkRef(kind, targetId);
      if (content == null) {
        _previewOnly();
        return false;
      }
      unawaited(_load('bookmark:${content.key}', () async {
        final shouldSave = saved ?? !await live.discovery.isSaved(content);
        await live.discovery.setSaved(content, shouldSave);
        final bookmarks = await live.bookmarks();
        if (ref.mounted) state = state.copyWith(savedItems: bookmarks);
      }));
      return true;
    }
    if (!state.collections.any((item) => item.id == collectionId &&
        item.ownerId == state.currentUserId)) {
      return false;
    }
    final exists = state.savedItems.any(
      (s) =>
          s.kind == kind &&
          s.targetId == targetId &&
          s.collectionId == collectionId,
    );
    final shouldSave = saved ?? !exists;
    if (shouldSave == exists) return true;
    if (state.simulateOffline || state.simulateMutationError ||
        (shouldSave && !state.canSaveTarget(kind, targetId))) {
      return false;
    }
    if (!shouldSave) {
      state = state.copyWith(
        savedItems: state.savedItems
            .where((s) => !(s.kind == kind &&
                s.targetId == targetId &&
                s.collectionId == collectionId))
            .toList(),
        toastMessage: 'Đã bỏ lưu khỏi bộ sưu tập.',
      );
      return true;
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
    return true;
  }

  String? createCollection(String name) {
    if (_previewOnly()) return null;
    final uid = state.currentUserId;
    if (uid == null || name.trim().isEmpty) return null;
    if (state.simulateOffline || state.simulateMutationError) {
      state = state.copyWith(toastMessage: 'Chưa thể tạo bộ sưu tập. Hãy thử lại.');
      return null;
    }
    final id = _nextId('col');
    state = state.copyWith(
      collections: [
        V7Collection(
          id: id,
          ownerId: uid,
          name: name.trim(),
          coverAsset: '',
        ),
        ...state.collections,
      ],
      toastMessage: 'Đã tạo bộ sưu tập "$name".',
    );
    return id;
  }

  bool renameCollection(String collectionId, String name) {
    if (_previewOnly()) return false;
    final collection = state.myCollections.where((c) => c.id == collectionId).firstOrNull;
    final title = name.trim();
    if (collection == null || title.isEmpty ||
        state.simulateOffline || state.simulateMutationError) {
      return false;
    }
    if (collection.name == title) return true;
    state = state.copyWith(
      collections: [
        for (final item in state.collections)
          if (item.id == collection.id)
            V7Collection(
              id: item.id,
              ownerId: item.ownerId,
              name: title,
              coverAsset: item.coverAsset,
              isPrivate: item.isPrivate,
            )
          else
            item,
      ],
      toastMessage: 'Đã đổi tên bộ sưu tập.',
    );
    return true;
  }

  bool deleteCollection(String collectionId) {
    if (_previewOnly() || state.simulateOffline || state.simulateMutationError ||
        !state.myCollections.any((c) => c.id == collectionId)) {
      return false;
    }
    state = state.copyWith(
      collections: state.collections.where((c) => c.id != collectionId).toList(),
      savedItems: state.savedItems.where((item) => item.collectionId != collectionId).toList(),
      toastMessage: 'Đã xoá bộ sưu tập.',
    );
    return true;
  }

  /// Create a new Trip (used by 5-step Wizard & Multi-select Saved Places -> Trip BR-18).
  Future<String?> createTrip({
    required String title,
    required String destination,
    int daysCount = 3,
    DateTime? startDate,
    List<V7Place> initialPlaces = const [],
    String? companion,
    List<String> travelStyles = const [],
  }) async {
    final uid = state.currentUserId;
    if (uid == null) return null;
    final name = destination.trim().replaceAll(RegExp(r'\s+'), ' ');
    if (name.isEmpty || name.length > 48) {
      state = state.copyWith(toastMessage: 'Nhập tên điểm đến từ 1 đến 48 ký tự.');
      return null;
    }
    final live = _live;
    if (live != null) {
      if (initialPlaces.isNotEmpty && _previewOnly()) return null;
      String? id;
      await _load('create-trip', () async {
        final destinations = await live.trips.destinations();
        final selected = destinations.where((row) =>
            row.name.toLowerCase() == name.toLowerCase()).firstOrNull
            ?? DestinationChoice('custom', name);
        final operation = live.trips.newCreation();
        final draft = TripDraft(title.trim(), selected, 'Asia/Ho_Chi_Minh',
            startDate == null ? null : civilDay(startDate), dayCount: daysCount);
        final result = await live.trips.create(operation, draft);
        if (result != TripCommandStatus.confirmed) throw StateError(result.name);
        id = operation.targetId;
        final trip = await live.loadTrip(operation.targetId);
        if (!ref.mounted) return;
        if (trip != null) state = state.copyWith(trips: [trip, ...state.trips]);
      });
      return id;
    }
    if (state.simulateMutationError) {
      state = state.copyWith(toastMessage: 'Chưa tạo được chuyến đi. Hãy thử lại.');
      return null;
    }
    final id = _nextId('trip');
    final cover = initialPlaces.isNotEmpty && initialPlaces.first.coverAsset.isNotEmpty
        ? initialPlaces.first.coverAsset
        : '';

    final days = List<V7TripDay>.generate(daysCount.clamp(1, 14), (idx) {
      final activities = idx == 0
          ? initialPlaces.asMap().entries.map((entry) {
              final p = entry.value;
              return V7TripActivity(
                id: _nextId('act'),
                timeRange: '',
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
        dateLabel: startDate == null ? 'Chưa xác định ngày' :
            v7TripDateLabel(DateTime(startDate.year, startDate.month, startDate.day + idx)),
        title: idx == 0 ? 'Khởi hành & khám phá $name' : 'Trải nghiệm $name',
        activities: activities,
      );
    });

    final trip = V7Trip(
      id: id,
      ownerId: uid,
      title: title.trim().isEmpty ? 'Chuyến đi $name' : title.trim(),
      destination: name,
      dateRangeLabel: v7TripDateRangeLabel(startDate, days.length),
      coverAsset: cover,
      lifecycle: startDate == null ? V7TripLifecycle.draft : V7TripLifecycle.upcoming,
      startDate: startDate,
      days: days,
      companion: companion,
      travelStyles: List.unmodifiable(travelStyles),
      checklist: [
        V7ChecklistItem(id: 'new_ck_1', label: 'Xác nhận ngày đi', done: startDate != null),
        const V7ChecklistItem(id: 'new_ck_2', label: 'Đặt vé & chỗ ở', done: false),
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
  void _saveLivePlan(String tripId, Future<V7Trip?> Function() write) {
    unawaited(_load('edit-trip:$tripId', () async {
      final trip = await write();
      if (trip != null && ref.mounted) {
        state = state.copyWith(trips: [
          for (final row in state.trips) row.id == tripId ? trip : row,
        ]);
      }
    }));
  }

  void addPlaceToTrip({
    required String tripId,
    required int dayNumber,
    required V7Place place,
    String timeRange = '',
  }) {
    final trip = state.tripById(tripId);
    if (trip == null || !state.canEditTrip(trip)) return;
    final live = _live;
    if (live != null) {
      _saveLivePlan(tripId, () => live.addActivity(tripId, dayNumber, place.name, timeRange, placeId: place.id));
      return;
    }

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
    final live = _live;
    if (live != null) {
      _saveLivePlan(tripId, () => live.addActivity(tripId, dayNumber, title, timeRange));
      return;
    }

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
    final day = trip.days.where((row) => row.dayNumber == dayNumber).firstOrNull;
    if (day == null || oldIndex == newIndex || oldIndex < 0 || newIndex < 0 ||
        oldIndex >= day.activities.length || newIndex >= day.activities.length) {
      return;
    }
    final next = [...day.activities];
    final moved = next.removeAt(oldIndex);
    next.insert(newIndex, moved);
    final live = _live;
    if (live != null) {
      final anchor = next.skip(newIndex + 1).firstOrNull?.id;
      _saveLivePlan(tripId, () => live.editTrip(tripId, (plan) => {
        'type': 'move-item', 'id': moved.id, 'bucket': plan.dayId(dayNumber - 1),
        'before': anchor, 'resolution': 'reject',
      }));
      return;
    }
    final nextDays = [
      for (final item in trip.days)
        if (item.dayNumber == dayNumber) item.copyWith(activities: next) else item,
    ];

    state = state.copyWith(
      trips: state.trips
          .map((t) => t.id == tripId ? t.copyWith(days: nextDays) : t)
          .toList(),
      lastUndo: V7PlannerUndoSnapshot(
        tripId: tripId,
        previousDays: trip.days,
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
    final live = _live;
    if (live != null) {
      _saveLivePlan(tripId, () => live.editTrip(tripId, (_) => {'type': 'remove-item', 'id': activityId}));
      return;
    }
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

  String? editPlannerActivity({
    required String tripId,
    required int fromDay,
    required int toDay,
    required V7TripActivity activity,
  }) {
    if (_previewOnly()) return 'Chỉnh sửa này hiện chỉ có trong bản thử nghiệm.';
    final trip = state.tripById(tripId);
    final origin = trip?.days.where((row) => row.dayNumber == fromDay).firstOrNull;
    final destination = trip?.days.where((row) => row.dayNumber == toDay).firstOrNull;
    if (trip == null || !state.canEditTrip(trip) || trip.lifecycle == V7TripLifecycle.archived ||
        origin == null || destination == null ||
        !origin.activities.any((row) => row.id == activity.id)) {
      return 'Hoạt động hoặc quyền chỉnh sửa đã thay đổi.';
    }
    if (activity.title.trim().isEmpty) return 'Nhập tên hoạt động.';
    final span = _plannerTimeRange(activity.timeRange);
    if (activity.timeRange.isNotEmpty && span == null) return 'Chọn giờ kết thúc sau giờ bắt đầu.';
    if (span != null) {
      for (final item in destination.activities) {
        if (item.id == activity.id) continue;
        final scheduled = _plannerTimeRange(item.timeRange);
        if (scheduled != null && span.$1 < scheduled.$2 && scheduled.$1 < span.$2) {
          return 'Khung giờ trùng với ${item.title}.';
        }
      }
    }
    final days = [
      for (final day in trip.days)
        if (day.dayNumber == fromDay || day.dayNumber == toDay)
          day.copyWith(activities: [
            for (final item in day.activities)
              if (item.id != activity.id) item else if (fromDay == toDay) activity,
            if (toDay != fromDay && day.dayNumber == toDay) activity,
          ])
        else day,
    ];
    _savePlannerDays(trip, days, fromDay == toDay ? 'Đã cập nhật hoạt động.' : 'Đã chuyển sang Ngày $toDay.');
    return null;
  }

  (int, int)? _plannerTimeRange(String value) {
    final times = RegExp(r'(\d{1,2}):(\d{2})').allMatches(value).toList();
    if (times.length != 2) return null;
    int minutes(RegExpMatch time) {
      final h = int.parse(time[1]!);
      final m = int.parse(time[2]!);
      return h < 24 && m < 60 ? h * 60 + m : -1;
    }
    final start = minutes(times[0]);
    final end = minutes(times[1]);
    return start >= 0 && end > start ? (start, end) : null;
  }

  void appendPlannerDay(String tripId) {
    if (_previewOnly()) return;
    final trip = state.tripById(tripId);
    if (trip == null || !state.canEditTrip(trip) || trip.lifecycle == V7TripLifecycle.archived) return;
    final number = trip.days.isEmpty ? 1 : trip.days.last.dayNumber + 1;
    _savePlannerDays(
      trip,
      [...trip.days, V7TripDay(
        dayNumber: number, title: 'Lịch trình ngày $number',
        dateLabel: 'Chưa xác định ngày', activities: const [],
      )],
      'Đã thêm Ngày $number.',
    );
  }

  void updateTripStart(String tripId, DateTime? date) {
    if (_previewOnly()) return;
    final trip = state.tripById(tripId);
    if (trip == null || state.currentUserId != trip.ownerId ||
        trip.lifecycle == V7TripLifecycle.archived || trip.lifecycle == V7TripLifecycle.completed) {
      return;
    }
    final start = date == null ? null : DateTime(date.year, date.month, date.day);
    state = state.copyWith(
      lastUndo: null,
      trips: [
        for (final item in state.trips)
          if (item.id == tripId) item.copyWith(
            startDate: start, clearDates: start == null,
            dateRangeLabel: v7TripDateRangeLabel(start, item.days.length),
            lifecycle: start == null ? V7TripLifecycle.draft : V7TripLifecycle.upcoming,
            checklist: [
              for (final entry in item.checklist)
                entry.id == 'new_ck_1' ? entry.copyWith(done: start != null) : entry,
            ],
            days: [
              for (var index = 0; index < item.days.length; index++)
                item.days[index].copyWith(dateLabel: start == null ? 'Chưa xác định ngày' :
                    v7TripDateLabel(DateTime(start.year, start.month, start.day + index))),
            ],
          ) else item,
      ],
      toastMessage: start == null ? 'Đã bỏ ngày dự kiến.' : 'Đã cập nhật ngày khởi hành.',
    );
  }

  void _savePlannerDays(V7Trip trip, List<V7TripDay> days, String message) {
    state = state.copyWith(
      trips: [
        for (final item in state.trips)
          if (item.id == trip.id) _withPlannerDays(item, days) else item,
      ],
      lastUndo: V7PlannerUndoSnapshot(
        tripId: trip.id, previousDays: trip.days, description: message,
      ),
      toastMessage: message,
    );
  }

  V7Trip _withPlannerDays(V7Trip trip, List<V7TripDay> days) {
    final start = trip.startDate;
    if (start == null || trip.days.length == days.length) return trip.copyWith(days: days);
    return trip.copyWith(
      dateRangeLabel: v7TripDateRangeLabel(start, days.length),
      days: [
        for (var index = 0; index < days.length; index++)
          days[index].copyWith(dateLabel: v7TripDateLabel(DateTime(start.year, start.month, start.day + index))),
      ],
    );
  }

  void undoLastPlannerChange() {
    if (_previewOnly()) return;
    final snap = state.lastUndo;
    final trip = snap == null ? null : state.tripById(snap.tripId);
    if (snap == null || trip == null || !state.canEditTrip(trip)) return;
    state = state.copyWith(
      trips: state.trips
          .map((t) =>
              t.id == snap.tripId ? _withPlannerDays(t, snap.previousDays) : t)
          .toList(),
      lastUndo: null,
      toastMessage: 'Đã hoàn tác: ${snap.description}',
    );
  }

  /// Dynamic checklist toggle (BR-09: real computed progress).
  void toggleChecklistItem(String tripId, String itemId) {
    if (_previewOnly()) return;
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
    if (_previewOnly()) return;
    final trip = state.tripById(tripId);
    final actor = state.currentUser;
    if (trip == null || actor == null || trip.ownerId != actor.id ||
        userId == actor.id || role == V7MemberRole.owner || state.userById(userId) == null) {
      return;
    }
    final prior = trip.members.where((row) => row.userId == userId).firstOrNull;
    final inviting = prior == null || prior.revoked;
    final next = V7TripMember(userId: userId, role: role, accepted: prior?.isActive ?? false);
    final nextMembers = [...trip.members.where((row) => row.userId != userId), next];

    state = state.copyWith(
      trips: state.trips
          .map((t) => t.id == tripId ? t.copyWith(members: nextMembers) : t)
          .toList(),
      notifications: !inviting ? null : [
        V7Notification(
          id: _nextId('notice'), type: 'trip_invite', recipientId: userId,
          actorId: actor.id, actorName: actor.displayName, actorAvatar: actor.avatarAsset,
          message: 'đã mời bạn tham gia một chuyến đi.',
          timeLabel: 'Vừa xong', targetRoute: '/trips/$tripId/invite',
        ),
        ...state.notifications,
      ],
      toastMessage: inviting ? 'Đã gửi lời mời tham gia.' : 'Đã cập nhật quyền thành viên.',
    );
  }

  void revokeMember({required String tripId, required String userId}) {
    if (_previewOnly()) return;
    final trip = state.tripById(tripId);
    if (trip == null || trip.ownerId != state.currentUserId || userId == trip.ownerId) return;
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
      conversations: [
        for (final conversation in state.conversations)
          if (conversation.tripId == tripId)
            conversation.copyWith(participantIds: conversation.participantIds.where((id) => id != userId).toList())
          else conversation,
      ],
      toastMessage: 'Đã thu hồi quyền truy cập của thành viên.',
    );
  }

  bool respondToTripInvite(String tripId, {required bool accept}) {
    if (_previewOnly() || state.simulateOffline || state.simulateMutationError) return false;
    final trip = state.tripById(tripId);
    final actor = state.currentUser;
    if (trip == null || actor == null || !trip.members.any((row) =>
        row.userId == actor.id && !row.accepted && !row.revoked)) {
      return false;
    }
    state = state.copyWith(
      trips: [
        for (final item in state.trips)
          if (item.id == tripId) item.copyWith(members: [
            for (final member in item.members)
              if (member.userId == actor.id) member.copyWith(accepted: accept, revoked: !accept)
              else member,
          ]) else item,
      ],
      conversations: !accept ? null : [
        for (final conversation in state.conversations)
          if (conversation.tripId == tripId)
            conversation.copyWith(participantIds: {...conversation.participantIds, actor.id}.toList())
          else conversation,
      ],
      notifications: [
        V7Notification(
          id: _nextId('notice'), type: 'trip_invite_response', recipientId: trip.ownerId,
          actorId: actor.id, actorName: actor.displayName, actorAvatar: actor.avatarAsset,
          message: accept ? 'đã tham gia chuyến đi.' : 'đã từ chối lời mời tham gia chuyến đi.',
          timeLabel: 'Vừa xong', targetRoute: '/trips/$tripId',
        ),
        ...state.notifications,
      ],
    );
    return true;
  }

  /// Publish a SANITIZED TripPublication snapshot (BR-05: strips private notes & costs).
  String? publishTripSnapshot({
    required String tripId,
    required V7Audience audience,
    required bool allowCopy,
    String? customSummary,
  }) {
    if (_previewOnly()) return null;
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
    if (_previewOnly()) return;
    final actor = state.currentUserId;
    if (actor == null || state.publicationById(pubId)?.authorId != actor) return;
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
    Set<String>? selectedPlaceIds,
    ({String tripId, int dayNumber})? appendTo,
  }) {
    if (_previewOnly()) return null;
    final uid = state.currentUserId;
    final pub = state.publicationById(pubId);
    if (uid == null || pub == null || !state.canViewPublication(pub) || !pub.allowCopy) {
      return null;
    }

    final copiedDays = _copyItineraryDays(pub.sanitizedDays, selectedDayNumbers, selectedPlaceIds);
    if (copiedDays.isEmpty) return null;
    if (appendTo != null) return _appendCopiedDays(appendTo, copiedDays);

    final newTripId = _nextId('trip_copy');
    final newTrip = V7Trip(
      id: newTripId,
      ownerId: uid,
      title: '${pub.title} (Bản sao của tôi)',
      destination: pub.destination,
      dateRangeLabel: 'Chưa chọn ngày',
      coverAsset: pub.coverAsset,
      lifecycle: V7TripLifecycle.draft,
      days: copiedDays,
      checklist: const [
        V7ChecklistItem(id: 'cp_ck_1', label: 'Tùy chỉnh lịch trình theo nhóm', done: false),
        V7ChecklistItem(id: 'cp_ck_2', label: 'Chọn ngày khởi hành', done: false),
      ],
      members: [V7TripMember(userId: uid, role: V7MemberRole.owner)],
      copiedFromSourceTitle: pub.title,
      copiedFromSourceId: pub.id,
      copiedFromSourceVersion: pub.id,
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
    Set<String>? selectedPlaceIds,
    ({String tripId, int dayNumber})? appendTo,
  }) {
    if (_previewOnly()) return null;
    final uid = state.currentUserId;
    final guide = state.guideById(guideId);
    if (uid == null || guide == null || !state.canViewGuide(guide)) return null;

    final chosenDays = _copyItineraryDays(guide.days, selectedDayNumbers, selectedPlaceIds);
    if (chosenDays.isEmpty) return null;
    if (appendTo != null) return _appendCopiedDays(appendTo, chosenDays);

    final newTripId = _nextId('trip_gd');
    final trip = V7Trip(
      id: newTripId,
      ownerId: uid,
      title: '${guide.destination} (Từ cẩm nang)',
      destination: guide.destination,
      dateRangeLabel: 'Chưa chọn ngày',
      coverAsset: guide.coverAsset,
      lifecycle: V7TripLifecycle.draft,
      days: chosenDays,
      checklist: const [
        V7ChecklistItem(id: 'gd_ck_1', label: 'Xem lại các mẹo từ cẩm nang', done: true),
        V7ChecklistItem(id: 'gd_ck_2', label: 'Đặt lịch ngày khởi hành', done: false),
      ],
      members: [V7TripMember(userId: uid, role: V7MemberRole.owner)],
      copiedFromSourceTitle: guide.title,
      copiedFromSourceId: guide.id,
      copiedFromSourceVersion: guide.revision.toString(),
    );

    state = state.copyWith(
      trips: [trip, ...state.trips],
      toastMessage: 'Đã sao chép lịch trình từ cẩm nang thành chuyến đi độc lập.',
    );
    return newTripId;
  }

  List<V7TripDay> _copyItineraryDays(
    List<V7TripDay> days,
    Set<int>? selectedDayNumbers,
    Set<String>? selectedPlaceIds,
  ) {
    bool keepActivity(V7TripActivity activity) =>
        selectedPlaceIds == null || selectedPlaceIds.contains(activity.placeId);
    final chosen = days.where((day) =>
        (selectedDayNumbers == null || selectedDayNumbers.contains(day.dayNumber)) &&
        (selectedPlaceIds == null || day.activities.any(keepActivity)));
    return [
      for (final (index, day) in chosen.indexed)
        V7TripDay(
          dayNumber: index + 1,
          dateLabel: 'Chưa chọn ngày',
          title: day.title,
          activities: [
            for (final activity in day.activities.where(keepActivity))
              V7TripActivity(
                id: _nextId('copy_act'),
                timeRange: activity.timeRange,
                title: activity.title,
                subtitle: activity.subtitle,
                category: activity.category,
                placeId: activity.placeId,
                thumbnailAsset: activity.thumbnailAsset,
              ),
          ],
        ),
    ];
  }

  String? _appendCopiedDays(
    ({String tripId, int dayNumber}) destination,
    List<V7TripDay> copiedDays,
  ) {
    final trip = state.tripById(destination.tripId);
    if (trip == null || !state.canEditTrip(trip) ||
        trip.lifecycle == V7TripLifecycle.archived || trip.lifecycle == V7TripLifecycle.completed) {
      return null;
    }
    final day = trip.days.where((day) => day.dayNumber == destination.dayNumber).firstOrNull;
    final activities = copiedDays.expand((day) => day.activities).toList();
    if (day == null || activities.isEmpty) return null;
    state = state.copyWith(
      trips: [
        for (final row in state.trips)
          if (row.id == trip.id)
            row.copyWith(days: [
              for (final previous in row.days)
                if (previous.dayNumber == day.dayNumber)
                  previous.copyWith(activities: [...previous.activities, ...activities])
                else previous,
            ])
          else row,
      ],
      lastUndo: V7PlannerUndoSnapshot(
        tripId: trip.id,
        previousDays: trip.days,
        description: 'Thêm hoạt động từ lịch trình mẫu',
      ),
      toastMessage: 'Đã thêm ${activities.length} hoạt động vào Ngày ${day.dayNumber}.',
    );
    return trip.id;
  }

  bool submitGuideProposal({
    required String guideId,
    required String summary,
  }) {
    if (_previewOnly() || state.simulateOffline || state.simulateMutationError) return false;
    final uid = state.currentUserId;
    final guide = state.guideById(guideId);
    final message = summary.trim();
    if (uid == null || guide == null || guide.authorId == uid ||
        !state.canViewGuide(guide) || message.isEmpty || message.length > 400) {
      return false;
    }
    final prop = V7GuideProposal(
      id: _nextId('prop'),
      authorId: uid,
      summary: message,
      status: 'pending',
      createdAtLabel: 'Vừa gửi',
    );
    _replaceGuide(
      guide.copyWith(proposals: [prop, ...guide.proposals]),
      toastMessage: 'Đã gửi đề xuất chỉnh sửa cho tác giả cẩm nang.',
    );
    return true;
  }

  bool rejectGuideProposal({
    required String guideId,
    required String proposalId,
  }) {
    if (_previewOnly() || state.simulateOffline || state.simulateMutationError) return false;
    final guide = state.guideById(guideId);
    if (guide == null || guide.authorId != state.currentUserId ||
        !guide.proposals.any((proposal) =>
            proposal.id == proposalId && proposal.status == 'pending')) {
      return false;
    }
    _replaceGuide(
      guide.copyWith(proposals: [
        for (final proposal in guide.proposals)
          proposal.id == proposalId ? proposal.copyWith(status: 'rejected') : proposal,
      ]),
      toastMessage: 'Đã từ chối đề xuất.',
    );
    return true;
  }

  bool publishGuideActivityNote({
    required String guideId,
    required int expectedRevision,
    required int dayNumber,
    required String activityId,
    required String note,
    String? proposalId,
  }) {
    if (_previewOnly() || state.simulateOffline || state.simulateMutationError) return false;
    final guide = state.guideById(guideId);
    final newNote = note.trim();
    if (guide == null || guide.authorId != state.currentUserId ||
        guide.revision != expectedRevision || newNote.isEmpty || newNote.length > 400 ||
        (proposalId != null && !guide.proposals.any((proposal) =>
            proposal.id == proposalId && proposal.status == 'pending'))) {
      return false;
    }
    final day = guide.days.where((row) => row.dayNumber == dayNumber).firstOrNull;
    final activity = day?.activities.where((row) => row.id == activityId).firstOrNull;
    if (day == null || activity == null || activity.subtitle.trim() == newNote) return false;
    final revision = guide.revision + 1;
    _replaceGuide(guide.copyWith(
      days: [
        for (final row in guide.days)
          if (row.dayNumber == dayNumber)
            row.copyWith(activities: [
              for (final stop in row.activities)
                stop.id == activityId ? stop.copyWith(subtitle: newNote) : stop,
            ])
          else row,
      ],
      proposals: [
        for (final proposal in guide.proposals)
          proposal.id == proposalId ? proposal.copyWith(status: 'approved') : proposal,
      ],
      changes: [(revision: revision, activityTitle: activity.title, note: newNote), ...guide.changes],
      revision: revision,
      updatedAtLabel: 'Vừa cập nhật',
    ), toastMessage: 'Đã xuất bản phiên bản $revision của cẩm nang.');
    return true;
  }

  void _replaceGuide(V7LivingGuide guide, {required String toastMessage}) {
    state = state.copyWith(
      guides: [for (final row in state.guides) row.id == guide.id ? guide : row],
      toastMessage: toastMessage,
    );
  }

  /// Canonical Review per (authorId, placeId) — BR-11: updates existing rather than duplicating.
  String? shareReview(String reviewId) {
    if (_previewOnly() || state.simulateOffline || state.simulateMutationError) return null;
    final actor = state.currentUserId;
    final review = state.reviews.where((row) => row.id == reviewId && row.authorId == actor).firstOrNull;
    final place = review == null ? null : state.placeById(review.placeId);
    if (actor == null || review == null || place == null) return null;
    final existing = state.posts.where((row) => row.reviewId == reviewId && !row.isTakenDown).firstOrNull;
    if (existing != null) return existing.id;
    final post = V7Post(
      id: _nextId('post'), authorId: actor, createdAtLabel: 'Vừa xong',
      caption: 'Đánh giá ${place.name}', media: const [], hashtags: const [],
      primaryPlaceId: place.id, primaryPlaceName: place.name, reviewId: review.id,
    );
    state = state.copyWith(posts: [post, ...state.posts]);
    return post.id;
  }

  void deleteReview(String reviewId) {
    if (_previewOnly()) return;
    final actor = state.currentUserId;
    if (!state.reviews.any((row) => row.id == reviewId && row.authorId == actor)) return;
    state = state.copyWith(
      reviews: state.reviews.where((row) => row.id != reviewId).toList(),
      toastMessage: 'Đã xoá đánh giá.',
    );
  }

  void upsertReview({
    required String placeId,
    required int rating,
    required String body,
  }) {
    final live = _live;
    if (live != null) {
      unawaited(_load('review:$placeId', () async {
        final previous = await live.reviews.own(placeId);
        await live.reviews.save(placeId, rating, body, previous?.revision);
        if (ref.mounted) await openLiveRoute('/place/$placeId');
      }));
      return;
    }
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

  void sendMessage({
    required String conversationId,
    required String body,
    String? storyId,
    String? attachedPostId,
  }) {
    final live = _live;
    if (live != null) {
      final conversation = state.conversations.where((row) => row.id == conversationId).firstOrNull;
      final other = conversation?.participantIds.where((id) => id != live.profileId).firstOrNull;
      if (other == null || body.trim().isEmpty) return;
      final draft = live.inbox.draft(other, body, null);
      unawaited(_load('message:${draft.id}', () => live.inbox.send(other, draft)));
      return;
    }
    final uid = state.currentUserId;
    if (uid == null || body.trim().isEmpty) return;
    final conversation = state.visibleConversations
        .where((row) => row.id == conversationId).firstOrNull;
    if (conversation == null || !conversation.requestAccepted) return;
    if (attachedPostId != null) {
      final post = state.postById(attachedPostId);
      if (post == null || !state.canViewPost(post)) return;
    }
    final failed = state.simulateOffline || state.simulateMutationError;
    final msg = V7Message(
      id: _nextId('msg'),
      senderId: uid,
      body: body.trim(),
      timeLabel: failed ? 'Lỗi gửi' : 'Vừa xong',
      isFailed: failed,
      storyId: storyId,
      attachedPostId: attachedPostId,
    );
    state = state.copyWith(
      conversations: state.conversations
          .map((c) => c.id == conversationId
              ? c.copyWith(messages: [...c.messages, msg], unreadCount: 0)
              : c)
          .toList(),
      posts: attachedPostId == null || failed ? null : [
        for (final post in state.posts)
          if (post.id == attachedPostId) post.copyWith(sharesCount: post.sharesCount + 1)
          else post,
      ],
    );
  }

  void retryMessage(String conversationId, String messageId) {
    if (_previewOnly()) return;
    if (state.simulateOffline || state.simulateMutationError) return;
    final conversation = state.visibleConversations
        .where((row) => row.id == conversationId).firstOrNull;
    if (conversation == null || !conversation.requestAccepted) return;
    final actor = state.currentUserId;
    state = state.copyWith(
      conversations: state.conversations
          .map((c) => c.id == conversationId
              ? c.copyWith(
                  messages: c.messages
                      .map((m) => m.id == messageId && m.senderId == actor && m.isFailed
                          ? m.copyWith(isFailed: false, isPending: false, timeLabel: 'Vừa xong')
                          : m)
                      .toList(),
                )
              : c)
          .toList(),
    );
  }

  void acceptMessageRequest(String conversationId) {
    if (_previewOnly()) return;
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
    final live = _live;
    if (live != null) {
      if (_openConversation == conversationId) return;
      _openConversation = conversationId;
      unawaited(_messages?.cancel());
      _messages = live.messages(conversationId).listen((page) {
        if (!ref.mounted || _openConversation != conversationId) return;
        final entries = page.items.reversed.map(live.message).toList();
        state = state.copyWith(conversations: [
          for (final row in state.conversations)
            if (row.id == conversationId)
              row.copyWith(messages: entries, unreadCount: 0)
            else
              row,
        ]);
        if (page.items.firstOrNull case final latest?) {
          unawaited(_load('read:${latest.id}', () => live.inbox.markRead(conversationId, latest)));
        }
      }, onError: (Object error) {
        if (ref.mounted) state = state.copyWith(toastMessage: 'Không thể tải tin nhắn.');
      });
      return;
    }
    state = state.copyWith(
      conversations: state.conversations
          .map((c) => c.id == conversationId ? c.copyWith(unreadCount: 0) : c)
          .toList(),
    );
  }

  void markAllNotificationsRead() {
    state = state.copyWith(
      notifications:
          state.notifications.map((n) => n.recipientId == state.currentUserId
              ? n.copyWith(isRead: true) : n).toList(),
    );
  }

  void markNotificationRead(String id) {
    state = state.copyWith(notifications: [
      for (final item in state.notifications)
        if (item.id == id && item.recipientId == state.currentUserId)
          item.copyWith(isRead: true)
        else
          item,
    ]);
  }

  bool requestLocalAccountDeletion(String accountId) {
    if (_live != null || state.currentUserId != accountId) return false;
    if (state.pendingAccountDeletionIds.contains(accountId)) return true;
    if (state.simulateMutationError) return false;
    state = state.copyWith(pendingAccountDeletionIds: {
      ...state.pendingAccountDeletionIds,
      accountId,
    });
    return true;
  }

  bool submitPostAppeal(String postId, String reason) {
    if (_previewOnly() || state.simulateOffline || state.simulateMutationError) return false;
    final post = state.postById(postId);
    final actor = state.currentUser;
    final detail = reason.trim();
    if (post == null || actor == null || post.authorId != actor.id || !post.isTakenDown ||
        detail.isEmpty || state.moderationItems.any((item) =>
            item.kind == 'appeal' && item.targetId == postId && item.isPending)) {
      return false;
    }
    state = state.copyWith(
      moderationItems: [
        V7ModerationItem(
          id: _nextId('appeal'),
          kind: 'appeal',
          targetId: postId,
          targetTitle: post.caption,
          reason: detail,
          reporterHandle: actor.handle,
          status: V7ModerationStatus.appealPending,
        ),
        ...state.moderationItems,
      ],
      toastMessage: 'Đã gửi khiếu nại.',
    );
    return true;
  }

  bool submitCatalogCorrection(String placeId, V7CatalogCorrection correction, String reason) {
    if (_previewOnly() || state.simulateOffline || state.simulateMutationError) return false;
    final actor = state.currentUser;
    final place = state.placeById(placeId);
    final detail = reason.trim();
    if (actor == null || place == null || detail.isEmpty ||
        state.moderationItems.any((item) => item.kind == 'catalog_correction' &&
            item.targetId == placeId && item.reporterHandle == actor.handle && item.isPending)) {
      return false;
    }
    final hours = correction.openingHours?.trim();
    final price = correction.priceHint?.trim();
    final changes = (
      openingHours: hours == null || hours.isEmpty || hours == place.openingHours ? null : hours,
      priceHint: price == null || price.isEmpty || price == place.priceHint ? null : price,
    );
    if (changes.openingHours == null && changes.priceHint == null) return false;
    state = state.copyWith(
      moderationItems: [
        V7ModerationItem(
          id: _nextId('correction'),
          kind: 'catalog_correction',
          targetId: placeId,
          targetTitle: place.name,
          reason: detail,
          reporterHandle: actor.handle,
          status: V7ModerationStatus.open,
          correction: changes,
        ),
        ...state.moderationItems,
      ],
      toastMessage: 'Đã gửi đề xuất hiệu chỉnh.',
    );
    return true;
  }

  bool resolveModeration(String itemId, V7ModerationStatus status) {
    if (_previewOnly() || state.currentUser?.isModerator != true ||
        state.simulateOffline || state.simulateMutationError) {
      return false;
    }
    final target = state.moderationItems.where((m) => m.id == itemId).firstOrNull;
    if (target == null || !target.isPending) return false;
    final takedown = status == V7ModerationStatus.takedownApplied;
    final approved = status == V7ModerationStatus.approved;
    final review = target.kind == 'appeal' || target.kind == 'catalog_correction';
    if (review ? !approved && status != V7ModerationStatus.rejected
        : !target.isContentReport || (!takedown && status != V7ModerationStatus.resolved)) {
      return false;
    }
    final restorePost = approved && target.kind == 'appeal';
    if (restorePost && state.postById(target.targetId)?.isTakenDown != true) return false;
    final correction = approved ? target.correction : null;
    if (approved && target.kind == 'catalog_correction' &&
        (correction == null || state.placeById(target.targetId) == null)) {
      return false;
    }
    final post = target.kind == 'post_report' || target.kind == 'appeal'
        ? state.postById(target.targetId) : null;
    final notice = switch (target.kind) {
      'post_report' when takedown && post?.isTakenDown == false => 'Bài viết của bạn đã bị gỡ.',
      'appeal' when approved => 'Khiếu nại được chấp nhận. Bài viết đã được khôi phục.',
      'appeal' => 'Khiếu nại về bài viết đã bị từ chối.',
      _ => null,
    };
    state = state.copyWith(
      posts: restorePost || (takedown && target.kind == 'post_report')
          ? [
              for (final post in state.posts)
                if (post.id == target.targetId) post.copyWith(isTakenDown: takedown)
                else post,
            ]
          : null,
      places: correction == null ? null : [
        for (final place in state.places)
          if (place.id == target.targetId) place.withCatalogCorrection(correction)
          else place,
      ],
      comments: takedown && target.kind == 'comment_report'
          ? state.comments.where((comment) => comment.id != target.targetId &&
              comment.parentCommentId != target.targetId).toList()
          : null,
      moderationItems: state.moderationItems
          .map((m) => m.id == itemId ? m.copyWith(status: status) : m)
          .toList(),
      notifications: post == null || notice == null ? null : [
        V7Notification(
          id: _nextId('nt'),
          type: 'post_moderation',
          actorName: 'TripMate',
          actorAvatar: '',
          message: notice,
          timeLabel: 'Vừa xong',
          targetRoute: '/post/${post.id}',
          recipientId: post.authorId,
        ),
        ...state.notifications,
      ],
      toastMessage: 'Đã cập nhật trạng thái kiểm duyệt.',
    );
    return true;
  }
}

final v7StateProvider =
    NotifierProvider<V7StateNotifier, V7AppState>(V7StateNotifier.new);
