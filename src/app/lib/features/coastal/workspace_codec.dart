import 'models.dart';

typedef JsonMap = Map<String, dynamic>;

JsonMap activityData(Activity row) => {
  'id': row.id,
  'title': row.title,
  'place': row.placeId,
  'minute': row.minute,
  'duration': row.duration,
  'notes': row.notes,
  'status': row.status.name,
};
Activity restoreActivity(JsonMap row) => Activity(
  row['id'],
  row['title'],
  placeId: row['place'],
  minute: row['minute'],
  duration: row['duration'],
  notes: row['notes'],
  status: ActivityStatus.values.byName(row['status']),
);

JsonMap tripData(CoastalTrip trip) => {
  'id': trip.id,
  'owner': trip.owner,
  'name': trip.name,
  'destination': trip.destination,
  'start': trip.start.toIso8601String(),
  'end': trip.end.toIso8601String(),
  'zone': trip.zone,
  'photo': trip.photo,
  'notes': trip.notes,
  'archived': trip.archived,
  'pace': trip.pace,
  'sourceGuide': trip.sourceGuide,
  'days': [for (final day in trip.days) day.map(activityData).toList()],
  'unscheduled': trip.unscheduled.map(activityData).toList(),
};
CoastalTrip restoreTrip(JsonMap row) => CoastalTrip(
  id: row['id'],
  owner: row['owner'],
  name: row['name'],
  destination: row['destination'],
  start: DateTime.parse(row['start']),
  end: DateTime.parse(row['end']),
  zone: row['zone'],
  photo: row['photo'],
  notes: row['notes'],
  archived: row['archived'],
  pace: row['pace'],
  sourceGuide: row['sourceGuide'],
  days: [
    for (final day in row['days'] as List)
      (day as List).cast<JsonMap>().map(restoreActivity).toList(),
  ],
  unscheduled: (row['unscheduled'] as List)
      .cast<JsonMap>()
      .map(restoreActivity)
      .toList(),
);

JsonMap travelerData(Traveler person) => {
  'name': person.name,
  'username': person.username,
  'bio': person.bio,
  'city': person.city,
  'showCity': person.showCity,
  'cover': person.cover,
  'avatar': person.avatar,
};
Traveler restoreTraveler(JsonMap row) => Traveler(
  'owner',
  row['name'],
  row['username'],
  row['bio'],
  'sage',
  city: row['city'],
  showCity: row['showCity'],
  cover: row['cover'],
  avatar: row['avatar'],
);

JsonMap storyData(Story story) => {
  'id': story.id,
  'title': story.title,
  'caption': story.caption,
  'photos': story.photos,
  'place': story.placeId,
  'guide': story.guideId,
  'audience': story.audience.name,
  'itinerary': story.itinerary,
};
Story restoreStory(JsonMap row) => Story(
  id: row['id'],
  author: 'owner',
  title: row['title'],
  caption: row['caption'],
  photos: (row['photos'] as List).cast<String>(),
  placeId: row['place'],
  guideId: row['guide'],
  audience: Audience.values.byName(row['audience']),
  itinerary: [
    for (final day in row['itinerary'] as List) (day as List).cast<String>(),
  ],
);

JsonMap draftData(StoryDraft draft) => {
  'title': draft.title,
  'caption': draft.caption,
  'photos': draft.photos,
  'place': draft.placeId,
  'trip': draft.tripId,
  if (draft.sharedActivityIds != null) 'activityIds': draft.sharedActivityIds,
  'audience': draft.audience.name,
};
StoryDraft restoreDraft(JsonMap row) => (
  title: row['title'] as String,
  caption: row['caption'] as String,
  photos: (row['photos'] as List).cast<String>(),
  placeId: row['place'] as String?,
  tripId: row['trip'] as String?,
  sharedActivityIds: (row['activityIds'] as List?)?.cast<String>(),
  audience: Audience.values.byName(row['audience']),
);

JsonMap preferencesData(CoastalPreferences values) => {
  'appearance': values.appearance,
  'language': values.language,
  'dateStyle': values.dateStyle,
  'clock24': values.clock24,
  'reduceMotion': values.reduceMotion,
  'notifications': values.notifications,
};
CoastalPreferences restorePreferences(JsonMap row) => (
  appearance: row['appearance'] as String,
  language: row['language'] as String,
  dateStyle: row['dateStyle'] as String,
  clock24: row['clock24'] as bool,
  reduceMotion: row['reduceMotion'] as bool,
  notifications: row['notifications'] as bool,
);
