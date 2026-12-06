enum ContentKind { place, guide, post }

typedef ContentKey = ({ContentKind kind, String id});

class Place {
  const Place(
    this.id,
    this.title,
    this.area,
    this.category,
    this.photo,
    this.address,
    this.about,
    this.duration, {
    this.gallery = const [],
    this.aliases = const [],
    this.observedOn,
  });

  final String id, title, area, category, photo, address, about;
  final int? duration;
  final List<String> gallery, aliases;
  final String? observedOn;
  ContentKey get key => (kind: ContentKind.place, id: id);
}

class Guide {
  const Guide(this.id, this.title, this.description, this.photo, this.days);
  final String id, title, description, photo;
  final List<List<Activity>> days;
  ContentKey get key => (kind: ContentKind.guide, id: id);
}

class Activity {
  const Activity(
    this.id,
    this.title, {
    this.placeId,
    this.minute,
    this.duration = 60,
    this.notes = '',
    this.status = ActivityStatus.planned,
  });
  final String id, title, notes;
  final String? placeId;
  final int? minute;
  final int duration;
  final ActivityStatus status;
}

enum ActivityStatus { planned, completed, skipped }

class CoastalTrip {
  const CoastalTrip({
    required this.id,
    required this.owner,
    required this.name,
    required this.destination,
    required this.start,
    required this.end,
    required this.days,
    this.zone = 'Asia/Singapore',
    this.photo = 'bay',
    this.unscheduled = const [],
    this.notes = '',
    this.archived = false,
    this.pace = 'Balanced',
    this.sourceGuide,
  });

  final String id, owner, name, destination, zone, photo, notes, pace;
  final String? sourceGuide;
  final DateTime start, end;
  final List<List<Activity>> days;
  final List<Activity> unscheduled;
  final bool archived;
  int get dayCount => end.difference(start).inDays + 1;
  List<Activity> items(int? day) => day == null ? unscheduled : days[day];
  DateTime date(int day) => start.add(Duration(days: day));

  CoastalTrip copyWith({
    String? name,
    DateTime? start,
    DateTime? end,
    String? zone,
    String? notes,
    bool? archived,
    List<List<Activity>>? days,
    List<Activity>? unscheduled,
    String? pace,
  }) => CoastalTrip(
    id: id,
    owner: owner,
    name: name ?? this.name,
    destination: destination,
    start: start ?? this.start,
    end: end ?? this.end,
    photo: photo,
    zone: zone ?? this.zone,
    notes: notes ?? this.notes,
    archived: archived ?? this.archived,
    days: days ?? this.days,
    unscheduled: unscheduled ?? this.unscheduled,
    pace: pace ?? this.pace,
    sourceGuide: sourceGuide,
  );
}

class Traveler {
  const Traveler(
    this.id,
    this.name,
    this.username,
    this.bio,
    this.color, {
    this.city = 'Singapore',
    this.showCity = true,
    this.cover = 'chinatown',
    this.avatar,
  });
  final String id, name, username, bio, color, city, cover;
  final String? avatar;
  final bool showCity;
  String get initials => name
      .trim()
      .split(RegExp(r'\s+'))
      .take(2)
      .map((word) => word.isEmpty ? '' : String.fromCharCode(word.runes.first))
      .join()
      .toUpperCase();
}

enum Audience { community, onlyMe }

class Story {
  const Story({
    required this.id,
    required this.author,
    required this.title,
    required this.caption,
    required this.photos,
    this.placeId,
    this.guideId,
    this.audience = Audience.community,
    this.itinerary = const [],
  });
  final String id, author, title, caption;
  final List<String> photos;
  final String? placeId, guideId;
  final Audience audience;
  final List<List<String>> itinerary;
  ContentKey get key => (kind: ContentKind.post, id: id);
}

typedef StoryDraft = ({
  String title,
  String caption,
  List<String> photos,
  String? placeId,
  String? tripId,
  List<String>? sharedActivityIds,
  Audience audience,
});
typedef Comment = ({String author, String body});
typedef CoastalPreferences = ({
  String appearance,
  String language,
  String dateStyle,
  bool clock24,
  bool reduceMotion,
  bool notifications,
});

enum DownloadPhase { downloading, ready, failed }

typedef Download = ({
  DownloadPhase phase,
  double progress,
  CoastalTrip? snapshot,
});
