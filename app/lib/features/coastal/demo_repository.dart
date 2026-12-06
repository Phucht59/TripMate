import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';

import '../discovery/repository.dart' show matchesSearch, normalizeSearch;
import 'catalog.dart';
import 'fixtures.dart';
import 'models.dart';
import 'workspace_codec.dart';

typedef CoastalSearchHit = ({ContentKey key, String photo, String title});

class CoastalSharePreview {
  CoastalSharePreview._(this._source, this.recipient, this.trip);

  final CoastalTrip _source;
  final Traveler recipient;
  final CoastalTrip trip;
  bool _used = false;
}

class CoastalStoryPreview {
  CoastalStoryPreview._(this._actor, this._source, this.draft, this.itinerary);

  final String _actor;
  final CoastalTrip? _source;
  final StoryDraft draft;
  final List<List<String>> itinerary;
  bool _used = false;
}

class CoastalDemoRepository extends ChangeNotifier {
  CoastalDemoRepository({
    this.catalog,
    this.isSample = true,
    String? savedWorkspace,
    this.writeWorkspace,
  }) {
    if (isSample) {
      _trips.addAll(CoastalFixtures.trips());
      _downloads['owner'] = {
        'city-break': (
          phase: DownloadPhase.ready,
          progress: 1,
          snapshot: _copyItinerary(_trips['city-break']!),
        ),
      };
      for (final person in CoastalFixtures.travelers) {
        _profiles[person.id] = person;
      }
      _stories.addAll(CoastalFixtures.stories);
    } else {
      _profiles['owner'] = const Traveler(
        'owner',
        'Traveler',
        'traveler',
        '',
        'sage',
        city: '',
        showCity: false,
      );
      _saved.clear();
      _follows.clear();
      _grants.clear();
      _comments.clear();
      _downloads.clear();
      _restore(savedWorkspace);
    }
  }

  final TravelCatalog? catalog;
  final bool isSample;
  final void Function(String)? writeWorkspace;
  bool storageAvailable = true;
  final _trips = <String, CoastalTrip>{};
  final _profiles = <String, Traveler>{};
  final _stories = <Story>[];
  final _saved = <String, Set<ContentKey>>{
    'owner': {
      for (final place in CoastalFixtures.places.skip(1).take(1)) place.key,
      CoastalFixtures.places[3].key,
      CoastalFixtures.guides.first.key,
      CoastalFixtures.stories[1].key,
      CoastalFixtures.stories[2].key,
    },
  };
  final _likes = <String, Set<String>>{};
  final _messages = <({String from, String to, String text, String? post})>[];
  final _messageDrafts = <(String, String), ({String text, String? post})>{};

  Iterable<({String from, String to, String text, String? post})> messagesWith(
    String id,
  ) => _messages.where(
    (m) =>
        (m.from == account && m.to == id) || (m.to == account && m.from == id),
  );

  Set<String> get recentConversationIds => {
    for (final message in _messages.reversed)
      if (message.from == account)
        message.to
      else if (message.to == account)
        message.from,
  };

  ({String text, String? post})? messageDraft(String id) =>
      account == null ? null : _messageDrafts[(account!, id)];

  void saveMessageDraft(String id, {required String text, String? post}) {
    final actor = account;
    if (!isSample || actor == null || id == actor || profile(id) == null) {
      return;
    }
    if (post != null && story(post)?.audience != Audience.community) return;
    if (text.trim().isEmpty && post == null) {
      _messageDrafts.remove((actor, id));
    } else {
      _messageDrafts[(actor, id)] = (text: text, post: post);
    }
  }

  bool messageTraveler(String id, String text, {String? post}) {
    if (!isSample || account == null || id == account || profile(id) == null) {
      return false;
    }
    if (post != null && story(post)?.audience != Audience.community) {
      return false;
    }
    if (text.trim().isEmpty && post == null) return false;
    _messages.add((from: account!, to: id, text: text.trim(), post: post));
    _messageDrafts.remove((account!, id));
    notifyListeners();
    return true;
  }

  final _follows = <String, Set<String>>{
    'owner': {'member'},
  };
  final _comments = <String, List<Comment>>{
    'supertrees': [
      (author: 'other', body: 'Early mornings are so peaceful here.'),
    ],
  };
  final _grants = <String, Set<String>>{
    'city-break': {'member'},
    'mira-weekend': {'owner'},
  };
  final _preferences = <String, CoastalPreferences>{};
  final _drafts = <String, StoryDraft>{};
  final _downloads = <String, Map<String, Download>>{};
  final _timers = <(String, String), Timer>{};
  final _failedOnce = <(String, String)>{};
  String? _account = 'owner';
  bool _offline = false;
  int _nextId = 0;
  DateTime get _singaporeNow =>
      DateTime.now().toUtc().add(const Duration(hours: 8));
  DateTime get today {
    if (isSample) return CoastalFixtures.today;
    final now = _singaporeNow;
    return DateTime.utc(now.year, now.month, now.day);
  }

  int get nowMinute {
    if (isSample) return CoastalFixtures.nowMinute;
    final now = _singaporeNow;
    return now.hour * 60 + now.minute;
  }

  String nextId(String prefix) => '$prefix-${++_nextId}';
  bool get offline => _offline;
  String? get account => _account;
  Traveler? get me => _profiles[_account];
  Iterable<Traveler> get people => _profiles.values;
  Traveler? profile(String id) => _profiles[id];
  List<Place> get places => isSample ? CoastalFixtures.places : catalog!.places;
  List<Guide> get guides => isSample ? CoastalFixtures.guides : catalog!.guides;
  CatalogPhoto? photo(String id) => catalog?.photos[id];
  Place? place(String? id) => places.where((item) => item.id == id).firstOrNull;
  Guide? guide(String? id) => guides.where((item) => item.id == id).firstOrNull;
  bool _canReadStory(Story story) =>
      signedIn &&
      (story.audience == Audience.community || story.author == _account);
  List<Story> get stories => _stories.where(_canReadStory).toList();

  List<Place> demoLandmarkCandidates(String photo) => [
    if (isSample)
      for (final id in CoastalFixtures.recognitionCandidates[photo] ?? const [])
        ?place(id),
  ];

  Iterable<String> searchSuggestions(String query) {
    final term = normalizeSearch(query);
    if (offline || term.isEmpty) return const [];
    return {
      for (final place in places)
        if (matchesSearch(term, [
          place.title,
          place.area,
          place.address,
          ...place.aliases,
        ]))
          place.title,
      for (final guide in guides)
        if (matchesSearch(term, [guide.title])) guide.title,
      for (final story in stories)
        if (matchesSearch(term, [story.title])) story.title,
    }.take(6);
  }

  List<CoastalSearchHit> searchCatalog(
    String query,
    String category, {
    required Map<String, String> categoryLabels,
  }) => [
    if (category != 'Guides' && category != 'Stories')
      for (final place in places)
        if ((category == 'All' ||
                category == 'Places' ||
                place.category == category) &&
            matchesSearch(query, [
              place.title,
              place.area,
              place.address,
              place.category,
              categoryLabels[place.category] ?? '',
              ...place.aliases,
            ]))
          (key: place.key, photo: place.photo, title: place.title),
    if (category == 'All' || category == 'Guides')
      for (final guide in guides)
        if (matchesSearch(query, [
          guide.title,
          guide.description,
          ...guide.days.expand((day) => day).map((item) => item.title),
        ]))
          (key: guide.key, photo: guide.photo, title: guide.title),
    if (category == 'All' || category == 'Stories')
      for (final story in stories)
        if (matchesSearch(query, [
          story.title,
          story.caption,
          place(story.placeId)?.title ?? '',
        ]))
          (
            key: story.key,
            photo: story.photos.firstOrNull ?? '',
            title: story.title,
          ),
  ];

  Story? story(String id) => _stories
      .where((item) => item.id == id && _canReadStory(item))
      .firstOrNull;
  StoryDraft? get storyDraft => _drafts[_account];
  bool get signedIn => _account != null;
  Set<ContentKey> get saved => Set.unmodifiable(_saved[_account] ?? {});
  Set<String> get following => Set.unmodifiable(_follows[_account] ?? {});
  bool likes(String id) => _likes[_account]?.contains(id) ?? false;
  int likeCount(String id) => story(id) == null
      ? 0
      : _likes.values.where((items) => items.contains(id)).length;
  List<Comment> comments(String id) =>
      story(id) == null ? const [] : List.unmodifiable(_comments[id] ?? []);
  List<CoastalTrip> get ownTrips =>
      _trips.values.where((trip) => trip.owner == _account).toList();
  List<CoastalTrip> get sharedTrips => _trips.values
      .where(
        (trip) =>
            !trip.archived && (_grants[trip.id]?.contains(_account) ?? false),
      )
      .map(_viewerTrip)
      .toList();
  CoastalTrip? trip(String id) {
    final item = _trips[id];
    if (item == null || item.owner == _account) return item;
    if (!item.archived && (_grants[id]?.contains(_account) ?? false)) {
      return _viewerTrip(item);
    }
    return null;
  }

  CoastalTrip _viewerTrip(CoastalTrip source) {
    final days = <List<Activity>>[];
    for (final (dayIndex, day) in source.days.indexed) {
      final stops = <Activity>[];
      for (final entry in day) {
        final venue = place(entry.placeId);
        if (venue == null) continue;
        stops.add(
          Activity(
            'view-${dayIndex + 1}-${stops.length + 1}',
            venue.title,
            placeId: venue.id,
            minute: entry.minute,
            duration: 0,
          ),
        );
      }
      days.add(List.unmodifiable(stops));
    }
    // The sandbox catalog currently contains only reviewed Singapore places.
    const destination = 'Singapore';
    return CoastalTrip(
      id: source.id,
      owner: '',
      name: '$destination itinerary',
      destination: destination,
      start: source.start,
      end: source.end,
      zone: source.zone,
      photo: '',
      days: List.unmodifiable(days),
    );
  }

  bool owns(String id) => _trips[id]?.owner == _account && signedIn;
  Set<String> viewers(String id) =>
      owns(id) ? Set.unmodifiable(_grants[id] ?? {}) : {};
  Map<String, Download> get downloads =>
      Map.unmodifiable(_downloads[_account] ?? {});
  Iterable<CoastalTrip> get preparedTrips sync* {
    for (final download in (_downloads[_account] ?? {}).values) {
      if (download.snapshot case final trip?) yield trip;
    }
  }

  CoastalTrip? preparedTrip(String id) => _downloads[_account]?[id]?.snapshot;

  CoastalTrip _copyItinerary(CoastalTrip source) => source.copyWith(
    days: List.unmodifiable(source.days.map(List<Activity>.unmodifiable)),
    unscheduled: List.unmodifiable(source.unscheduled),
  );
  CoastalPreferences get preferences =>
      _preferences[_account] ??
      (
        appearance: 'Light',
        language: 'English',
        dateStyle: 'Readable',
        clock24: true,
        reduceMotion: false,
        notifications: false,
      );

  void _restore(String? encoded) {
    if (encoded == null) return;
    try {
      final row = jsonDecode(encoded) as JsonMap;
      if (row['version'] != 1) throw const FormatException('Unknown workspace');
      final trips = (row['trips'] as List)
          .cast<JsonMap>()
          .map(restoreTrip)
          .toList();
      final stories = (row['stories'] as List)
          .cast<JsonMap>()
          .map(restoreStory)
          .toList();
      final saved = {
        for (final key in (row['saved'] as List).cast<JsonMap>())
          (
            kind: ContentKind.values.byName(key['kind']),
            id: key['id'] as String,
          ),
      };
      final person = restoreTraveler(row['profile']);
      final draft = row['draft'] == null ? null : restoreDraft(row['draft']);
      final preferences = restorePreferences(row['preferences']);
      _nextId = row['nextId'] as int;
      for (final trip in trips) {
        _trips[trip.id] = trip;
      }
      _stories.addAll(stories);
      _saved['owner'] = saved;
      _profiles['owner'] = person;
      if (draft != null) _drafts['owner'] = draft;
      _preferences['owner'] = preferences;
    } catch (_) {
      storageAvailable = false;
    }
  }

  void _changed() {
    if (!isSample && storageAvailable) {
      try {
        writeWorkspace?.call(
          jsonEncode({
            'version': 1,
            'nextId': _nextId,
            'trips': _trips.values.map(tripData).toList(),
            'stories': _stories.map(storyData).toList(),
            'saved': [
              for (final key in saved) {'kind': key.kind.name, 'id': key.id},
            ],
            'profile': travelerData(_profiles['owner']!),
            'draft': _drafts['owner'] == null
                ? null
                : draftData(_drafts['owner']!),
            'preferences': preferencesData(
              _preferences['owner'] ?? preferences,
            ),
          }),
        );
      } catch (_) {
        storageAvailable = false;
      }
    }
    notifyListeners();
  }

  Future<bool> signIn(({String email, String password}) credentials) async {
    await Future<void>.delayed(const Duration(milliseconds: 450));
    final id = credentials.email.trim().toLowerCase().split('@').first;
    if (credentials.email.trim().toLowerCase() != '$id@tripmate.test' ||
        credentials.password != 'coastal-demo' ||
        !_profiles.containsKey(id)) {
      return false;
    }
    if (_account != id) {
      _stopActiveDownloads();
      _offline = false;
    }
    _account = id;
    _changed();
    return true;
  }

  void signOut() {
    _stopActiveDownloads();
    _account = null;
    _offline = false;
    _changed();
  }

  void _stopActiveDownloads() {
    for (final key
        in _timers.keys.where((key) => key.$1 == _account).toList()) {
      _removeDownload(key.$1, key.$2);
    }
  }

  void setOffline(bool value) {
    if (_offline == value) return;
    _offline = value;
    if (_downloads[_account] case final entries? when value) {
      final pending = _timers.keys.where((key) => key.$1 == _account).toList();
      for (final key in pending) {
        _timers.remove(key)?.cancel();
        _failedOnce.add(key);
        entries[key.$2] = (
          phase: DownloadPhase.failed,
          progress: entries[key.$2]!.progress,
          snapshot: null,
        );
      }
    }
    _changed();
  }

  void toggleSave(ContentKey key) => _toggle(_saved, key);
  void toggleLike(String id) {
    if (story(id) != null) _toggle(_likes, id);
  }

  void toggleFollow(String id) => _toggle(_follows, id);
  void _toggle<T>(Map<String, Set<T>> map, T value) {
    final actor = _account;
    if (actor == null) return;
    final list = map.putIfAbsent(actor, () => {});
    if (!list.remove(value)) list.add(value);
    _changed();
  }

  void addComment(String post, String body) {
    final actor = _account;
    if (actor == null || story(post) == null || body.trim().isEmpty) return;
    _comments.putIfAbsent(post, () => []).add((
      author: actor,
      body: body.trim(),
    ));
    _changed();
  }

  void saveStoryDraft(StoryDraft? draft) {
    final actor = _account;
    if (actor == null) return;
    if (draft == null) {
      _drafts.remove(actor);
    } else {
      _drafts[actor] = draft;
    }
    _changed();
  }

  Iterable<({int day, String id, Place venue})> shareableStoryStops(
    String? tripId,
  ) sync* {
    final trip = _trips[tripId];
    if (trip == null || trip.owner != account || trip.archived) return;
    for (final (index, day) in trip.days.indexed) {
      for (final item in day) {
        if (place(item.placeId) case final venue?) {
          yield (day: index, id: item.id, venue: venue);
        }
      }
    }
  }

  List<List<String>> storyItinerary(
    String? tripId,
    Audience audience, {
    List<String>? activityIds,
  }) {
    final trip = _trips[tripId];
    if (trip == null || trip.owner != account) return const [];
    if (audience == Audience.onlyMe) {
      return List.unmodifiable(
        trip.days.map(
          (day) => List<String>.unmodifiable(day.map((item) => item.title)),
        ),
      );
    }
    final included = activityIds?.toSet();
    final grouped = <int, List<String>>{};
    for (final stop
        in shareableStoryStops(tripId)
            .where((stop) => included == null || included.contains(stop.id))
            .take(12)) {
      grouped.putIfAbsent(stop.day, () => []).add(stop.venue.title);
    }
    return List.unmodifiable(grouped.values.map(List<String>.unmodifiable));
  }

  CoastalStoryPreview? previewStory(StoryDraft draft) {
    final actor = _account;
    final trip = _trips[draft.tripId];
    if (actor == null ||
        (draft.tripId != null && trip?.owner != actor) ||
        (!isSample && draft.audience == Audience.community)) {
      return null;
    }
    final itinerary = storyItinerary(
      draft.tripId,
      draft.audience,
      activityIds: draft.sharedActivityIds,
    );
    if (draft.tripId != null &&
        draft.audience == Audience.community &&
        itinerary.isEmpty) {
      return null;
    }
    final captured = (
      title: draft.title,
      caption: draft.caption,
      photos: List<String>.unmodifiable(draft.photos),
      placeId: draft.placeId,
      tripId: draft.tripId,
      sharedActivityIds: draft.sharedActivityIds == null
          ? null
          : List<String>.unmodifiable(draft.sharedActivityIds!),
      audience: draft.audience,
    );
    return CoastalStoryPreview._(actor, trip, captured, itinerary);
  }

  Story? publish(CoastalStoryPreview review) {
    final draft = review.draft;
    if (review._used ||
        account != review._actor ||
        !identical(_trips[draft.tripId], review._source)) {
      return null;
    }
    review._used = true;
    final story = Story(
      id: nextId('post'),
      author: review._actor,
      title: draft.title,
      caption: draft.caption,
      photos: List.unmodifiable(draft.photos),
      placeId: draft.placeId,
      audience: draft.audience,
      itinerary: review.itinerary,
    );
    _stories.insert(0, story);
    saveStoryDraft(null);
    return story;
  }

  bool usernameAvailable(String value) => !_profiles.values.any(
    (person) =>
        person.id != _account &&
        person.username.toLowerCase() == value.toLowerCase(),
  );

  void saveProfile(Traveler person) {
    if (person.id != _account) return;
    _profiles[person.id] = person;
    _changed();
  }

  void savePreferences(CoastalPreferences value) {
    final actor = _account;
    if (actor == null) return;
    _preferences[actor] = value;
    _changed();
  }

  void saveTrip(CoastalTrip trip) {
    if (trip.owner != _account ||
        !signedIn ||
        (_trips.containsKey(trip.id) && !owns(trip.id))) {
      return;
    }
    _trips[trip.id] = trip;
    if (trip.archived) {
      _grants.remove(trip.id);
      _removeDownload(trip.owner, trip.id);
    }
    _changed();
  }

  void deleteTrip(String id) {
    if (!owns(id)) return;
    _trips.remove(id);
    _grants.remove(id);
    cancelDownload(id);
  }

  CoastalSharePreview? previewShare(String id, String viewer) {
    final trip = _trips[id];
    final recipient = _profiles[viewer];
    if (!isSample ||
        offline ||
        trip == null ||
        !owns(id) ||
        trip.archived ||
        recipient == null ||
        viewer == _account ||
        viewer == 'outsider' ||
        viewers(id).contains(viewer)) {
      return null;
    }
    final projection = _viewerTrip(trip);
    if (projection.days.every((day) => day.isEmpty)) return null;
    return CoastalSharePreview._(trip, recipient, projection);
  }

  bool invite(CoastalSharePreview review) {
    if (review._used) return false;
    final current = previewShare(review.trip.id, review.recipient.id);
    if (current == null ||
        !identical(current._source, review._source) ||
        !identical(current.recipient, review.recipient)) {
      return false;
    }
    _grants.putIfAbsent(review.trip.id, () => {}).add(review.recipient.id);
    review._used = true;
    _changed();
    return true;
  }

  bool revoke(String id, String viewer) {
    if (offline || !owns(id) || _grants[id]?.remove(viewer) != true) {
      return false;
    }
    _changed();
    return true;
  }

  void startDownload(String id) {
    final actor = _account;
    final source = trip(id);
    if (!isSample ||
        actor == null ||
        source == null ||
        !owns(id) ||
        source.archived ||
        offline) {
      return;
    }
    final key = (actor, id);
    if (_timers.containsKey(key)) return;
    final entries = _downloads.putIfAbsent(actor, () => {});
    if (entries[id]?.phase == DownloadPhase.ready) return;
    entries[id] = (
      phase: DownloadPhase.downloading,
      progress: 0,
      snapshot: null,
    );
    _timers[key] = Timer.periodic(const Duration(milliseconds: 220), (timer) {
      final progress = timer.tick / 12;
      final fail =
          !identical(_trips[id], source) ||
          (id == 'culture-weekend' && timer.tick >= 5 && _failedOnce.add(key));
      final ready = !fail && progress >= 1;
      entries[id] = (
        phase: fail
            ? DownloadPhase.failed
            : ready
            ? DownloadPhase.ready
            : DownloadPhase.downloading,
        progress: progress.clamp(0, 1).toDouble(),
        snapshot: ready ? _copyItinerary(source) : null,
      );
      if (fail || progress >= 1) {
        timer.cancel();
        _timers.remove(key);
      }
      _changed();
    });
    _changed();
  }

  void cancelDownload(String id) {
    final actor = _account;
    if (actor == null) return;
    _removeDownload(actor, id);
    _changed();
  }

  void removePreparedCopies(Iterable<String> ids) {
    final actor = _account;
    final entries = _downloads[actor];
    if (actor == null || entries == null) return;
    var removed = false;
    for (final id in ids) {
      if (entries[id]?.phase != DownloadPhase.ready) continue;
      _removeDownload(actor, id);
      removed = true;
    }
    if (removed) _changed();
  }

  void _removeDownload(String actor, String id) {
    _timers.remove((actor, id))?.cancel();
    _downloads[actor]?.remove(id);
  }

  @override
  void dispose() {
    for (final timer in _timers.values) {
      timer.cancel();
    }
    super.dispose();
  }
}
