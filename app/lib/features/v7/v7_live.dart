import 'dart:convert';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:http/http.dart' as http;
import 'package:intl/intl.dart';

import '../auth/otp_client.dart';
import '../discovery/repository.dart';
import '../discovery/review_repository.dart';
import '../sharing/repository.dart';
import '../social/discussion_repository.dart';
import '../social/inbox_repository.dart';
import '../social/post_reactions.dart';
import '../trips/edit_repository.dart';
import '../trips/editing.dart';
import '../trips/repository.dart';
import 'v7_models.dart';

class V7LiveRepository {
  V7LiveRepository(this.discovery, this.trips, {required this.idToken})
    : inbox = InboxRepository(discovery),
      sharing = FirestoreSharing(trips.db, trips.uid, fixture: false),
      discussion = DiscussionRepository(trips.db),
      reviews = PlaceReviewRepository(discovery);

  final FirestoreDiscovery discovery;
  final FirestoreTrips trips;
  final Future<String?> Function() idToken;
  final InboxRepository inbox;
  final FirestoreSharing sharing;
  final DiscussionRepository discussion;
  final PlaceReviewRepository reviews;
  final Map<String, ContentRef> guideRefs = {};

  String get profileId => discovery.profileId;

  Future<void> _processTripEdit(String id) async {
    final auth = await idToken();
    final endpoint = AuthOtpClient.resolveEndpoint();
    if (auth == null || endpoint == null) throw StateError('Trip session unavailable');
    final response = await http.post(
      endpoint.replace(path: '/api/trip-edit'),
      headers: {'Content-Type': 'application/json', 'Authorization': 'Bearer $auth'},
      body: jsonEncode({'id': id}),
    ).timeout(const Duration(seconds: 12));
    if (response.statusCode != 200) throw StateError('Trip worker unavailable');
  }

  Future<V7Trip?> editTrip(String tripId, TripData? Function(TripPlan) change) async {
    final base = await trips.read(tripId);
    if (base == null || base.trip.closed) throw StateError('Trip unavailable');
    final command = change(base);
    if (command == null) return null;
    final draft = EditDraft(base);
    if (!draft.apply(command)) throw StateError('Trip changed');
    final editor = FirestoreTripEdits(
      trips.db, trips.uid, journal: trips.journal, processPending: _processTripEdit,
    );
    final outcome = await editor.submit(editor.begin(draft));
    if (outcome.code != 'confirmed') throw StateError(outcome.code);
    return loadTrip(tripId);
  }

  Future<V7Trip?> addActivity(
    String tripId, int day, String title, String timeRange, {String? placeId}
  ) => editTrip(tripId, (plan) {
    final times = timeRange.split(RegExp(r'\s*[-–—]\s*'));
    final begin = parseClock(times.first);
    final end = times.length == 2 ? parseClock(times.last) : null;
    if (timeRange.trim().isNotEmpty &&
        (times.length > 2 || begin == null || (times.length == 2 && (end == null || end < begin)))) {
      throw const FormatException('Invalid activity time');
    }
    return {
      'type': 'add-item',
      'id': freshPlanId(tripId, 'i'),
      'bucket': plan.dayId(day - 1),
      'title': title.trim(),
      'placeId': placeId,
      'duplicate': false,
      'timing': timingInput(begin == null ? 'UNSCHEDULED' : 'FLEXIBLE_LOCAL',
        begin == null || end == null ? null : end - begin, minute: begin),
    };
  });

  DocumentReference<Map<String, dynamic>> get _deletionRequest =>
      trips.db.doc('accountDeletionRequests/${trips.uid}');

  Future<bool> hasDeletionRequest() async {
    final request = await _deletionRequest
        .get(FirestoreDiscovery.server)
        .timeout(FirestoreDiscovery.deadline);
    return request.exists;
  }

  Future<void> requestAccountDeletion() => trips.db.runTransaction<void>(
    (transaction) async {
      final ref = _deletionRequest;
      if ((await transaction.get(ref)).exists) return;
      transaction.set(ref, {
        'status': 'requested',
        'requestedAt': FieldValue.serverTimestamp(),
      });
    },
    timeout: FirestoreDiscovery.deadline,
  );

  Future<V7User?> profile(String id) async {
    final row = await discovery.profile(id);
    if (row == null) return null;
    return V7User(
      id: id,
      handle: id,
      displayName: _text(row, 'name', id),
      bio: _text(row, 'bio'),
      location: '',
      avatarAsset: _image(_text(row, 'avatarAsset')),
    );
  }

  Future<({List<V7Place> places, List<V7LivingGuide> guides})> catalog() async {
    final catalog = await discovery.catalog();
    final destinations = {
      for (final row in catalog.destinations)
        _text(row, 'id'): _text(row, 'name'),
    };
    final places = catalog.places.map((card) {
      final data = card.data;
      final image = _image(card.image);
      final lat = data['lat'];
      final lng = data['lng'];
      final hasCoordinates = lat is num && lng is num;
      return V7Place(
        id: card.ref.id,
        name: card.title,
        region: destinations[data['destinationId']] ?? _text(data, 'destinationName'),
        country: _text(data, 'country'),
        category: card.category,
        summary: card.description,
        coverAsset: image,
        galleryAssets: [if (image.isNotEmpty) image],
        bestSeason: '',
        visitDuration: '',
        priceHint: '',
        suitableFor: '',
        tags: const [],
        lat: hasCoordinates ? lat.toDouble() : 0,
        lng: hasCoordinates ? lng.toDouble() : 0,
      );
    }).toList();
    guideRefs.addEntries(catalog.guides.map((card) => MapEntry(card.ref.id, card.ref)));
    final guides = await Future.wait(catalog.guides.map((entry) async {
      final resolved = await discovery.resolve(entry.ref);
      final card = resolved.card ?? entry;
      return V7LivingGuide(
        id: card.ref.id,
        authorId: card.authorId,
        title: card.title,
        destination: destinations[card.data['destinationId']] ?? '',
        subtitle: card.description,
        coverAsset: _image(card.image),
        updatedAtLabel: card.publishedOn,
        durationLabel: '',
        suitableFor: '',
        whyGo: card.description,
        tips: const [],
        days: _days(resolved.source?['days'], card.ref.id),
        linkedPlaceIds: const [],
      );
    }));
    return (places: places, guides: guides);
  }

  Future<V7Post?> post(ContentRef ref) async {
    final result = await discovery.resolve(ref);
    final card = result.card;
    if (card == null || result.status != TargetStatus.available) return null;
    final reaction = await PostReactionRepository(discovery, ref.id).current();
    final image = _image(card.image);
    return V7Post(
      id: card.ref.id,
      authorId: card.authorId,
      createdAtLabel: card.publishedOn,
      caption: _text(card.data, 'body', card.description.isEmpty ? card.title : card.description),
      media: [if (image.isNotEmpty) V7PostMedia(assetPath: image)],
      hashtags: const [],
      likedBy: {if (reaction.liked) profileId},
      totalLikes: reaction.count,
    );
  }

  Future<({List<V7Post> items, Set<String> following})> feed() async {
    if ((await discovery.catalog()).release == null) return (items: <V7Post>[], following: <String>{});
    final page = await discovery.posts();
    final items = (await Future.wait(page.items.map((item) => post(item.ref))))
        .whereType<V7Post>().toList();
    final following = await discovery.followedProfiles(items.map((item) => item.authorId).toSet());
    return (items: items, following: following);
  }

  Future<List<V7Trip>> loadTrips() async {
    final ownerPage = await trips.list();
    final sharedPage = await sharing.list();
    final own = await Future.wait(ownerPage.trips.map((trip) => loadTrip(trip.id)));
    return [
      ...own.whereType<V7Trip>(),
      for (final shared in sharedPage.trips) _sharedTrip(shared),
    ];
  }

  Future<V7Trip?> loadTrip(String id) async {
    final plan = await trips.read(id);
    if (plan == null) return null;
    final notes = await trips.readPrivateNotes(plan.trip);
    final days = _days(plan.days, id, start: plan.trip.startDay, notes: notes);
    return _trip(
      id: id,
      title: plan.trip.title,
      destination: plan.trip.destination,
      days: days,
      start: plan.trip.startDay,
      owner: profileId,
      archived: plan.trip.closed,
      note: notes[null] ?? '',
    );
  }

  V7Trip _sharedTrip(SharedView view) => _trip(
    id: view.id,
    title: _text(view.data, 'title', view.destination),
    destination: view.destination,
    days: _days(view.days, view.id, start: view.start),
    start: view.start,
  );

  V7Trip _trip({
    required String id,
    required String title,
    required String destination,
    required List<V7TripDay> days,
    required int? start,
    String owner = '',
    bool archived = false,
    String note = '',
  }) {
    final today = civilDay(DateTime.now());
    final end = start == null ? null : start + (days.isEmpty ? 0 : days.length - 1);
    final lifecycle = switch ((archived, start, end)) {
      (true, _, _) => V7TripLifecycle.archived,
      (_, null, _) => V7TripLifecycle.draft,
      (_, final int first, _) when first > today => V7TripLifecycle.upcoming,
      (_, _, final int last) when last < today => V7TripLifecycle.completed,
      _ => V7TripLifecycle.ongoing,
    };
    return V7Trip(
      id: id,
      ownerId: owner,
      title: title,
      destination: destination,
      dateRangeLabel: start == null ? '' : '${_day(start)} – ${_day(end!)}',
      coverAsset: '',
      lifecycle: lifecycle,
      days: days,
      checklist: const [],
      members: [
        V7TripMember(userId: profileId, role: owner.isEmpty ? V7MemberRole.viewer : V7MemberRole.owner),
      ],
      privateBudgetNote: note,
    );
  }

  Future<List<V7SavedItem>> bookmarks() async {
    if ((await discovery.catalog()).release == null) return const [];
    final page = await discovery.bookmarks();
    return page.items.map((saved) {
      final ref = saved.ref;
      final card = saved.target.card;
      if (ref.kind == ContentKind.guide) guideRefs.putIfAbsent(ref.id, () => ref);
      return V7SavedItem(
        id: ref.key,
        kind: V7SavedKind.values.byName(ref.kind.name),
        targetId: ref.id,
        title: card?.title ?? ref.id,
        subtitle: card?.description ?? '',
        thumbnailAsset: _image(card?.image),
        collectionId: 'bookmarks',
        isUnavailable: saved.target.status != TargetStatus.available,
      );
    }).toList();
  }

  ContentRef? bookmarkRef(V7SavedKind kind, String id) => switch (kind) {
    V7SavedKind.place => ContentRef(ContentKind.place, id),
    V7SavedKind.post => ContentRef(ContentKind.post, id),
    V7SavedKind.guide => guideRefs[id],
    V7SavedKind.publication => null,
  };

  Future<List<V7Conversation>> conversations() async {
    final threads = await inbox.threads();
    return threads.items.map((thread) => V7Conversation(
      id: thread.id,
      title: thread.name ?? thread.other,
      kind: V7ConversationKind.direct,
      participantIds: [profileId, thread.other],
      avatarAsset: '',
      messages: const [],
      unreadCount: thread.unread ? 1 : 0,
    )).toList();
  }

  Stream<ContentPage<DirectMessage>> messages(String id) =>
      inbox.watch(id).where((page) => page != null).cast<ContentPage<DirectMessage>>();

  V7Message message(DirectMessage item) => V7Message(
    id: item.id,
    senderId: item.author,
    body: item.text,
    timeLabel: DateFormat('dd/MM HH:mm').format(item.createdAt.toDate().toLocal()),
  );

  Future<List<V7Comment>> comments(String postId) async {
    final page = await discussion.page(postId);
    return page.items.map((item) => V7Comment(
      id: item.id,
      postId: postId,
      authorId: item.authorId,
      body: item.body,
      createdAtLabel: DateFormat('dd/MM HH:mm').format(item.createdAt.toLocal()),
    )).toList();
  }

  Future<List<V7Review>> placeReviews(String id) async {
    final list = await reviews.page(id);
    return list.items.map((item) => V7Review(
      id: item.author,
      placeId: id,
      authorId: item.author,
      rating: item.rating,
      body: item.body,
      createdAtLabel: DateFormat('dd/MM/yyyy').format(item.revision.toDate().toLocal()),
    )).toList();
  }
}

String _text(Map row, String key, [String fallback = '']) =>
    row[key] is String ? row[key] as String : fallback;

String _day(int index) => DateFormat('dd/MM/yyyy').format(civilDate(index));

String _image(String? value) => switch (value) {
  'harbor' => 'assets/b04/harbor.png',
  'terrace' => 'assets/b04/terrace.png',
  'bay' || 'gallery' || 'kampong' || 'gardens' => 'assets/coastal/$value.webp',
  final String path when path.startsWith('assets/') => path,
  _ => '',
};

List<V7TripDay> _days(
  Object? raw,
  String id, {
  int? start,
  Map<String?, String> notes = const {},
}) {
  final rows = (raw as List? ?? const []).whereType<Map>().toList();
  return [
    for (final (dayIndex, row) in rows.indexed)
      V7TripDay(
        dayNumber: dayIndex + 1,
        dateLabel: start == null ? '${dayIndex + 1}' : _day(start + dayIndex),
        title: _text(row, 'label'),
        activities: [
          for (final (index, stop) in (row['stops'] as List? ?? const []).whereType<Map>().indexed)
            V7TripActivity(
              id: _text(stop, 'id', '$id:d$dayIndex:i$index'),
              timeRange: _minutes(stop['displayMinute'] ?? stop['minute'], stop['duration']),
              title: _text(stop, 'title'),
              subtitle: '',
              category: _text(stop, 'category'),
              placeId: stop['placeId'] as String?,
              privateNote: notes[stop['id']] ?? '',
            ),
        ],
      ),
  ];
}

String _minutes(Object? start, Object? duration) {
  if (start is! int) return '';
  String time(int value) => '${(value ~/ 60).toString().padLeft(2, '0')}:${(value % 60).toString().padLeft(2, '0')}';
  return duration is int ? '${time(start)} – ${time(start + duration)}' : time(start);
}
