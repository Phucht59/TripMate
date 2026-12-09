import 'v7_models.dart';
import 'v7_state.dart';

Map<String, Object?>? v7PersonalData(V7AppState state) {
  final user = state.currentUser;
  if (user == null) return null;
  final collections = state.myCollections.toList();
  final collectionIds = collections.map((collection) => collection.id).toSet();

  return {
    'schemaVersion': 1,
    'source': 'TripMate V7.1 local session',
    'account': {
      'id': user.id,
      'handle': user.handle,
      'displayName': user.displayName,
      'bio': user.bio,
      'location': user.location,
      'isPrivate': user.isPrivate,
      'hasAvatar': user.avatarBytes != null || user.avatarAsset.isNotEmpty,
      'deletionRequestPending': state.pendingAccountDeletionIds.contains(user.id),
    },
    'posts': [
      for (final post in state.posts.where((item) => item.authorId == user.id))
        {
          'id': post.id,
          'caption': post.caption,
          'audience': post.audience.name,
          'placeId': post.primaryPlaceId,
          'createdAtLabel': post.createdAtLabel,
          'media': post.media.map(_media).toList(),
        },
    ],
    'postDrafts': [
      for (final draft in state.currentUserDrafts)
        {
          'id': draft.id,
          'caption': draft.caption,
          'placeId': draft.placeId,
          'audience': draft.audience.name,
          'media': draft.media.map(_media).toList(),
        },
    ],
    'comments': [
      for (final comment in state.comments.where((item) => item.authorId == user.id))
        {'id': comment.id, 'postId': comment.postId, 'body': comment.body,
          'parentCommentId': comment.parentCommentId, 'createdAtLabel': comment.createdAtLabel},
    ],
    'stories': [
      for (final story in state.stories.where((item) => item.authorId == user.id))
        {
          'id': story.id,
          'text': story.overlayText,
          'audience': story.audience.name,
          'closeFriendsOnly': story.closeFriendsOnly,
          'placeId': story.placeId,
          'expiresAt': story.expiresAt?.toUtc().toIso8601String(),
        },
    ],
    'reviews': [
      for (final review in state.reviews.where((item) => item.authorId == user.id))
        {'id': review.id, 'placeId': review.placeId, 'body': review.body, 'rating': review.rating},
    ],
    'ownedTrips': [
      for (final trip in state.trips.where((item) => item.ownerId == user.id))
        {
          'id': trip.id,
          'title': trip.title,
          'destination': trip.destination,
          'dateRangeLabel': trip.dateRangeLabel,
          'companion': trip.companion,
          'travelStyles': trip.travelStyles,
          'privateBudgetNote': trip.privateBudgetNote,
          'privateDocuments': trip.privateDocuments,
          'days': trip.days.map(_day).toList(),
          'checklist': [
            for (final item in trip.checklist) {'label': item.label, 'done': item.done},
          ],
        },
    ],
    'publications': [
      for (final publication in state.publications.where((item) => item.authorId == user.id))
        {'id': publication.id, 'title': publication.title, 'summary': publication.summary,
          'sourceTripId': publication.sourceTripId, 'audience': publication.audience.name,
          'isRevoked': publication.isRevoked, 'days': publication.sanitizedDays.map(_day).toList()},
    ],
    'guides': [
      for (final guide in state.guides.where((item) => item.authorId == user.id))
        {'id': guide.id, 'title': guide.title, 'description': guide.whyGo,
          'tips': guide.tips, 'days': guide.days.map(_day).toList()},
    ],
    'collections': [
      for (final collection in collections) {'id': collection.id, 'name': collection.name},
    ],
    'savedItems': [
      for (final item in state.savedItems.where((item) => collectionIds.contains(item.collectionId)))
        {'id': item.id, 'collectionId': item.collectionId, 'kind': item.kind.name,
          'targetId': item.targetId},
    ],
    'sentMessages': [
      for (final conversation in state.visibleConversations)
        for (final message in conversation.messages.where((item) => item.senderId == user.id))
          {'id': message.id, 'conversationId': conversation.id, 'body': message.body,
            'timeLabel': message.timeLabel},
    ],
  };
}

Map<String, Object?> _day(V7TripDay day) => {
  'dayNumber': day.dayNumber,
  'dateLabel': day.dateLabel,
  'title': day.title,
  'privateNote': day.privateDayNote,
  'activities': [
    for (final activity in day.activities)
      {'id': activity.id, 'title': activity.title, 'timeRange': activity.timeRange,
        'placeId': activity.placeId, 'estimatedCostVnd': activity.estimatedCostVnd,
        'privateNote': activity.privateNote},
  ],
};

Map<String, Object?> _media(V7PostMedia media) => {
  'type': media.isVideo ? 'video' : 'image',
  'placeId': media.placeId,
  'caption': media.caption,
};
