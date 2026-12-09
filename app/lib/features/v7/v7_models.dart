import 'package:flutter/foundation.dart';

enum V7Audience { public, followers, privateOnly, linkOnly }

enum V7TripLifecycle { draft, upcoming, ongoing, completed, archived }

enum V7MemberRole { owner, editor, viewer }

enum V7SavedKind { place, post, guide, publication }

enum V7ConversationKind { direct, request, tripGroup }

enum V7ModerationStatus { open, takedownApplied, appealPending, resolved, approved, rejected }

@immutable
class V7User {
  const V7User({
    required this.id,
    required this.handle,
    required this.displayName,
    required this.bio,
    required this.location,
    required this.avatarAsset,
    this.avatarBytes,
    this.isPrivate = false,
    this.isModerator = false,
    this.followersCount = 0,
    this.followingCount = 0,
    this.tripsCount = 0,
    this.website = '',
  });

  final String id;
  final String handle;
  final String displayName;
  final String bio;
  final String location;
  final String avatarAsset;
  final Uint8List? avatarBytes;
  final bool isPrivate;
  final bool isModerator;
  final int followersCount;
  final int followingCount;
  final int tripsCount;
  final String website;

  V7User copyWith({
    String? displayName,
    String? bio,
    String? location,
    bool? isPrivate,
    String? website,
    int? followersCount,
    int? followingCount,
    Uint8List? avatarBytes,
  }) {
    return V7User(
      id: id,
      handle: handle,
      displayName: displayName ?? this.displayName,
      bio: bio ?? this.bio,
      location: location ?? this.location,
      avatarAsset: avatarAsset,
      avatarBytes: avatarBytes ?? this.avatarBytes,
      isPrivate: isPrivate ?? this.isPrivate,
      isModerator: isModerator,
      followersCount: followersCount ?? this.followersCount,
      followingCount: followingCount ?? this.followingCount,
      tripsCount: tripsCount,
      website: website ?? this.website,
    );
  }
}

@immutable
class V7Place {
  const V7Place({
    required this.id,
    required this.name,
    required this.region,
    required this.country,
    required this.category,
    required this.summary,
    required this.coverAsset,
    required this.galleryAssets,
    required this.bestSeason,
    required this.visitDuration,
    required this.priceHint,
    this.openingHours = '',
    required this.suitableFor,
    required this.tags,
    required this.lat,
    required this.lng,
    this.isMissingMedia = false,
  });

  final String id;
  final String name;
  final String region;
  final String country;
  final String category;
  final String summary;
  final String coverAsset;
  final List<String> galleryAssets;
  final String bestSeason;
  final String visitDuration;
  final String priceHint;
  final String openingHours;
  final String suitableFor;
  final List<String> tags;
  final double lat;
  final double lng;
  final bool isMissingMedia;

  bool get hasCoordinates => lat.isFinite && lng.isFinite &&
      lat.abs() <= 90 && lng.abs() <= 180 && (lat != 0 || lng != 0);

  V7Place withCatalogCorrection(V7CatalogCorrection correction) => V7Place(
        id: id,
        name: name,
        region: region,
        country: country,
        category: category,
        summary: summary,
        coverAsset: coverAsset,
        galleryAssets: galleryAssets,
        bestSeason: bestSeason,
        visitDuration: visitDuration,
        priceHint: correction.priceHint ?? priceHint,
        openingHours: correction.openingHours ?? openingHours,
        suitableFor: suitableFor,
        tags: tags,
        lat: lat,
        lng: lng,
        isMissingMedia: isMissingMedia,
      );
}

@immutable
class V7PostMedia {
  const V7PostMedia({
    required this.assetPath,
    this.placeId,
    this.placeName,
    this.caption = '',
    this.isMissing = false,
    this.localBytes,
    this.contentType,
  });

  final String assetPath;
  final String? placeId;
  final String? placeName;
  final String caption;
  final bool isMissing;
  final Uint8List? localBytes;
  final String? contentType;

  bool get isVideo => contentType?.startsWith('video/') ?? false;

  V7PostMedia withPlace(V7Place? place) => V7PostMedia(
    assetPath: assetPath, caption: caption, isMissing: isMissing,
    localBytes: localBytes, contentType: contentType,
    placeId: place?.id, placeName: place?.name,
  );
}

@immutable
class V7Post {
  const V7Post({
    required this.id,
    required this.authorId,
    required this.createdAtLabel,
    required this.caption,
    required this.media,
    required this.hashtags,
    this.primaryPlaceId,
    this.primaryPlaceName,
    this.taggedUserHandles = const [],
    this.attachedPublicationId,
    this.attachedGuideId,
    this.repostOfId,
    this.reviewId,
    this.audience = V7Audience.public,
    this.likedBy = const {},
    this.totalLikes,
    this.sharesCount = 0,
    this.isPinned = false,
    this.isTakenDown = false,
  });

  final String id;
  final String authorId;
  final String createdAtLabel;
  final String caption;
  final List<V7PostMedia> media;
  final List<String> hashtags;
  final String? primaryPlaceId;
  final String? primaryPlaceName;
  final List<String> taggedUserHandles;
  final String? attachedPublicationId;
  final String? attachedGuideId;
  final String? repostOfId;
  final String? reviewId;
  final V7Audience audience;
  final Set<String> likedBy;
  final int? totalLikes;
  int get likeCount => totalLikes ?? likedBy.length;
  final int sharesCount;
  final bool isPinned;
  final bool isTakenDown;

  V7Post copyWith({
    String? caption,
    Set<String>? likedBy,
    int? totalLikes,
    int? sharesCount,
    bool? isPinned,
    bool? isTakenDown,
    V7Audience? audience,
  }) {
    return V7Post(
      id: id,
      authorId: authorId,
      createdAtLabel: createdAtLabel,
      caption: caption ?? this.caption,
      media: media,
      hashtags: hashtags,
      primaryPlaceId: primaryPlaceId,
      primaryPlaceName: primaryPlaceName,
      taggedUserHandles: taggedUserHandles,
      attachedPublicationId: attachedPublicationId,
      attachedGuideId: attachedGuideId,
      repostOfId: repostOfId,
      reviewId: reviewId,
      audience: audience ?? this.audience,
      likedBy: likedBy ?? this.likedBy,
      totalLikes: totalLikes ?? this.totalLikes,
      sharesCount: sharesCount ?? this.sharesCount,
      isPinned: isPinned ?? this.isPinned,
      isTakenDown: isTakenDown ?? this.isTakenDown,
    );
  }
}

@immutable
class V7Comment {
  const V7Comment({
    required this.id,
    required this.postId,
    required this.authorId,
    required this.body,
    required this.createdAtLabel,
    this.parentCommentId,
    this.replyToCommentId,
    this.likedBy = const {},
    this.isPending = false,
    this.isFailed = false,
  });

  final String id;
  final String postId;
  final String authorId;
  final String body;
  final String createdAtLabel;
  final String? parentCommentId;
  final String? replyToCommentId;
  final Set<String> likedBy;
  final bool isPending;
  final bool isFailed;

  V7Comment copyWith({
    String? body,
    String? createdAtLabel,
    Set<String>? likedBy,
    bool? isPending,
    bool? isFailed,
  }) {
    return V7Comment(
      id: id,
      postId: postId,
      authorId: authorId,
      body: body ?? this.body,
      createdAtLabel: createdAtLabel ?? this.createdAtLabel,
      parentCommentId: parentCommentId,
      replyToCommentId: replyToCommentId,
      likedBy: likedBy ?? this.likedBy,
      isPending: isPending ?? this.isPending,
      isFailed: isFailed ?? this.isFailed,
    );
  }
}

@immutable
class V7Story {
  const V7Story({
    required this.id,
    required this.authorId,
    required this.mediaAsset,
    required this.overlayText,
    required this.createdAtLabel,
    this.placeId,
    this.placeName,
    this.closeFriendsOnly = false,
    this.audience = V7Audience.public,
    this.closeFriendIds = const {},
    this.expiresAt,
    this.mentionHandles = const [],
    this.localMedia,
    this.viewedBy = const {},
  });

  final String id;
  final String authorId;
  final String mediaAsset;
  final String overlayText;
  final String createdAtLabel;
  final String? placeId;
  final String? placeName;
  final bool closeFriendsOnly;
  final V7Audience audience;
  final Set<String> closeFriendIds;
  final DateTime? expiresAt;
  final List<String> mentionHandles;
  final V7PostMedia? localMedia;
  final Set<String> viewedBy;

  bool hasExpired(DateTime now) => expiresAt?.isAfter(now) == false;

  V7Story copyWith({Set<String>? viewedBy}) => V7Story(
        id: id,
        authorId: authorId,
        mediaAsset: mediaAsset,
        overlayText: overlayText,
        createdAtLabel: createdAtLabel,
        placeId: placeId,
        placeName: placeName,
        closeFriendsOnly: closeFriendsOnly,
        audience: audience,
        closeFriendIds: closeFriendIds,
        expiresAt: expiresAt,
        mentionHandles: mentionHandles,
        localMedia: localMedia,
        viewedBy: viewedBy ?? this.viewedBy,
      );
}

@immutable
class V7TripActivity {
  const V7TripActivity({
    required this.id,
    required this.timeRange,
    required this.title,
    required this.subtitle,
    required this.category,
    this.placeId,
    this.thumbnailAsset,
    this.estimatedCostVnd = 0,
    this.privateNote = '',
  });

  final String id;
  final String timeRange;
  final String title;
  final String subtitle;
  final String category;
  final String? placeId;
  final String? thumbnailAsset;
  final int estimatedCostVnd;
  final String privateNote;

  V7TripActivity copyWith({
    String? timeRange,
    String? title,
    String? subtitle,
    String? category,
    int? estimatedCostVnd,
    String? privateNote,
  }) {
    return V7TripActivity(
      id: id,
      timeRange: timeRange ?? this.timeRange,
      title: title ?? this.title,
      subtitle: subtitle ?? this.subtitle,
      category: category ?? this.category,
      placeId: placeId,
      thumbnailAsset: thumbnailAsset,
      estimatedCostVnd: estimatedCostVnd ?? this.estimatedCostVnd,
      privateNote: privateNote ?? this.privateNote,
    );
  }
}

@immutable
class V7TripDay {
  const V7TripDay({
    required this.dayNumber,
    required this.dateLabel,
    required this.title,
    required this.activities,
    this.privateDayNote = '',
  });

  final int dayNumber;
  final String dateLabel;
  final String title;
  final List<V7TripActivity> activities;
  final String privateDayNote;

  V7TripDay copyWith({
    String? dateLabel,
    String? title,
    List<V7TripActivity>? activities,
    String? privateDayNote,
  }) {
    return V7TripDay(
      dayNumber: dayNumber,
      dateLabel: dateLabel ?? this.dateLabel,
      title: title ?? this.title,
      activities: activities ?? this.activities,
      privateDayNote: privateDayNote ?? this.privateDayNote,
    );
  }
}

@immutable
class V7ChecklistItem {
  const V7ChecklistItem({
    required this.id,
    required this.label,
    required this.done,
  });

  final String id;
  final String label;
  final bool done;

  V7ChecklistItem copyWith({bool? done, String? label}) => V7ChecklistItem(
        id: id,
        label: label ?? this.label,
        done: done ?? this.done,
      );
}

@immutable
class V7TripMember {
  const V7TripMember({
    required this.userId,
    required this.role,
    this.revoked = false,
    this.accepted = true,
  });

  final String userId;
  final V7MemberRole role;
  final bool revoked;
  final bool accepted;
  bool get isActive => accepted && !revoked;

  V7TripMember copyWith({V7MemberRole? role, bool? revoked, bool? accepted}) => V7TripMember(
        userId: userId,
        role: role ?? this.role,
        revoked: revoked ?? this.revoked,
        accepted: accepted ?? this.accepted,
      );
}

@immutable
class V7Trip {
  const V7Trip({
    required this.id,
    required this.ownerId,
    required this.title,
    required this.destination,
    required this.dateRangeLabel,
    required this.coverAsset,
    required this.lifecycle,
    required this.days,
    required this.checklist,
    required this.members,
    this.privateBudgetNote = '',
    this.privateDocuments = const [],
    this.copiedFromSourceTitle,
    this.startDate,
    this.copiedFromSourceId,
    this.copiedFromSourceVersion,
    this.companion,
    this.travelStyles = const [],
  });

  final String id;
  final String ownerId;
  final String title;
  final String destination;
  final String dateRangeLabel;
  final String coverAsset;
  final V7TripLifecycle lifecycle;
  final List<V7TripDay> days;
  final List<V7ChecklistItem> checklist;
  final List<V7TripMember> members;
  final String privateBudgetNote;
  final List<String> privateDocuments;
  final String? copiedFromSourceTitle;
  final DateTime? startDate;
  final String? copiedFromSourceId;
  final String? copiedFromSourceVersion;
  final String? companion;
  final List<String> travelStyles;

  int get totalActivities =>
      days.fold(0, (sum, day) => sum + day.activities.length);

  int get totalEstimatedCostVnd => days.fold(
        0,
        (sum, day) =>
            sum +
            day.activities.fold(0, (s, a) => s + a.estimatedCostVnd),
      );

  int get checkedChecklistCount => checklist.where((c) => c.done).length;

  List<V7TripMember> get activeMembers =>
      members.where((m) => m.isActive).toList(growable: false);

  V7Trip copyWith({
    String? title,
    String? destination,
    String? dateRangeLabel,
    DateTime? startDate,
    bool clearDates = false,
    V7TripLifecycle? lifecycle,
    List<V7TripDay>? days,
    List<V7ChecklistItem>? checklist,
    List<V7TripMember>? members,
    String? privateBudgetNote,
    List<String>? privateDocuments,
  }) {
    return V7Trip(
      id: id,
      ownerId: ownerId,
      title: title ?? this.title,
      destination: destination ?? this.destination,
      dateRangeLabel: dateRangeLabel ?? this.dateRangeLabel,
      coverAsset: coverAsset,
      lifecycle: lifecycle ?? this.lifecycle,
      days: days ?? this.days,
      checklist: checklist ?? this.checklist,
      members: members ?? this.members,
      privateBudgetNote: privateBudgetNote ?? this.privateBudgetNote,
      privateDocuments: privateDocuments ?? this.privateDocuments,
      copiedFromSourceTitle: copiedFromSourceTitle,
      startDate: clearDates ? null : startDate ?? this.startDate,
      copiedFromSourceId: copiedFromSourceId,
      copiedFromSourceVersion: copiedFromSourceVersion,
      companion: companion,
      travelStyles: travelStyles,
    );
  }
}

/// Sanitized public/link snapshot of a Trip (BR-05: no private notes, no receipts, no member emails).
@immutable
class V7TripPublication {
  const V7TripPublication({
    required this.id,
    required this.sourceTripId,
    required this.authorId,
    required this.title,
    required this.destination,
    required this.summary,
    required this.durationLabel,
    required this.coverAsset,
    required this.sanitizedDays,
    required this.audience,
    required this.publishedAtLabel,
    this.allowCopy = true,
    this.isRevoked = false,
    this.copiesCount = 0,
  });

  final String id;
  final String sourceTripId;
  final String authorId;
  final String title;
  final String destination;
  final String summary;
  final String durationLabel;
  final String coverAsset;
  final List<V7TripDay> sanitizedDays;
  final V7Audience audience;
  final String publishedAtLabel;
  final bool allowCopy;
  final bool isRevoked;
  final int copiesCount;

  V7TripPublication copyWith({
    bool? isRevoked,
    bool? allowCopy,
    V7Audience? audience,
    int? copiesCount,
  }) {
    return V7TripPublication(
      id: id,
      sourceTripId: sourceTripId,
      authorId: authorId,
      title: title,
      destination: destination,
      summary: summary,
      durationLabel: durationLabel,
      coverAsset: coverAsset,
      sanitizedDays: sanitizedDays,
      audience: audience ?? this.audience,
      publishedAtLabel: publishedAtLabel,
      allowCopy: allowCopy ?? this.allowCopy,
      isRevoked: isRevoked ?? this.isRevoked,
      copiesCount: copiesCount ?? this.copiesCount,
    );
  }
}

@immutable
class V7GuideProposal {
  const V7GuideProposal({
    required this.id,
    required this.authorId,
    required this.summary,
    required this.status,
    required this.createdAtLabel,
  });

  final String id;
  final String authorId;
  final String summary;
  final String status; // pending | approved | rejected
  final String createdAtLabel;

  V7GuideProposal copyWith({String? status}) => V7GuideProposal(
        id: id,
        authorId: authorId,
        summary: summary,
        status: status ?? this.status,
        createdAtLabel: createdAtLabel,
      );
}

@immutable
class V7LivingGuide {
  const V7LivingGuide({
    required this.id,
    required this.authorId,
    required this.title,
    required this.destination,
    required this.subtitle,
    required this.coverAsset,
    required this.updatedAtLabel,
    required this.durationLabel,
    required this.suitableFor,
    required this.whyGo,
    required this.tips,
    required this.days,
    required this.linkedPlaceIds,
    this.proposals = const [],
    this.likesCount = 0,
    this.savesCount = 0,
    this.audience = V7Audience.public,
    this.revision = 1,
    this.changes = const [],
  });

  final String id;
  final String authorId;
  final String title;
  final String destination;
  final String subtitle;
  final String coverAsset;
  final String updatedAtLabel;
  final String durationLabel;
  final String suitableFor;
  final String whyGo;
  final List<String> tips;
  final List<V7TripDay> days;
  final List<String> linkedPlaceIds;
  final List<V7GuideProposal> proposals;
  final int likesCount;
  final int savesCount;
  final V7Audience audience;
  final int revision;
  final List<({int revision, String activityTitle, String note})> changes;

  V7LivingGuide copyWith({
    String? title,
    String? whyGo,
    List<String>? tips,
    List<V7TripDay>? days,
    List<V7GuideProposal>? proposals,
    String? updatedAtLabel,
    int? revision,
    List<({int revision, String activityTitle, String note})>? changes,
  }) {
    return V7LivingGuide(
      id: id,
      authorId: authorId,
      title: title ?? this.title,
      destination: destination,
      subtitle: subtitle,
      coverAsset: coverAsset,
      updatedAtLabel: updatedAtLabel ?? this.updatedAtLabel,
      durationLabel: durationLabel,
      suitableFor: suitableFor,
      whyGo: whyGo ?? this.whyGo,
      tips: tips ?? this.tips,
      days: days ?? this.days,
      linkedPlaceIds: linkedPlaceIds,
      proposals: proposals ?? this.proposals,
      likesCount: likesCount,
      savesCount: savesCount,
      audience: audience,
      revision: revision ?? this.revision,
      changes: changes ?? this.changes,
    );
  }
}

@immutable
class V7Review {
  const V7Review({
    required this.id,
    required this.placeId,
    required this.authorId,
    required this.rating,
    required this.body,
    required this.createdAtLabel,
    this.photoAssets = const [],
  });

  final String id;
  final String placeId;
  final String authorId;
  final int rating;
  final String body;
  final String createdAtLabel;
  final List<String> photoAssets;

  V7Review copyWith({
    int? rating,
    String? body,
    String? createdAtLabel,
    List<String>? photoAssets,
  }) {
    return V7Review(
      id: id,
      placeId: placeId,
      authorId: authorId,
      rating: rating ?? this.rating,
      body: body ?? this.body,
      createdAtLabel: createdAtLabel ?? this.createdAtLabel,
      photoAssets: photoAssets ?? this.photoAssets,
    );
  }
}

@immutable
class V7SavedItem {
  const V7SavedItem({
    required this.id,
    required this.kind,
    required this.targetId,
    required this.title,
    required this.subtitle,
    required this.thumbnailAsset,
    required this.collectionId,
    this.isUnavailable = false,
  });

  final String id;
  final V7SavedKind kind;
  final String targetId;
  final String title;
  final String subtitle;
  final String thumbnailAsset;
  final String collectionId;
  final bool isUnavailable;
}

@immutable
class V7Collection {
  const V7Collection({
    required this.id,
    required this.ownerId,
    required this.name,
    required this.coverAsset,
    this.isPrivate = true,
  });

  final String id;
  final String ownerId;
  final String name;
  final String coverAsset;
  final bool isPrivate;
}

@immutable
class V7Message {
  const V7Message({
    required this.id,
    required this.senderId,
    required this.body,
    required this.timeLabel,
    this.attachedTripId,
    this.attachedPublicationId,
    this.storyId,
    this.attachedPostId,
    this.isPending = false,
    this.isFailed = false,
  });

  final String id;
  final String senderId;
  final String body;
  final String timeLabel;
  final String? attachedTripId;
  final String? attachedPublicationId;
  final String? storyId;
  final String? attachedPostId;
  final bool isPending;
  final bool isFailed;

  V7Message copyWith({bool? isPending, bool? isFailed, String? timeLabel}) => V7Message(
        id: id,
        senderId: senderId,
        body: body,
        timeLabel: timeLabel ?? this.timeLabel,
        attachedTripId: attachedTripId,
        attachedPublicationId: attachedPublicationId,
        storyId: storyId,
        attachedPostId: attachedPostId,
        isPending: isPending ?? this.isPending,
        isFailed: isFailed ?? this.isFailed,
      );
}

@immutable
class V7Conversation {
  const V7Conversation({
    required this.id,
    required this.title,
    required this.kind,
    required this.participantIds,
    required this.avatarAsset,
    required this.messages,
    this.tripId,
    this.unreadCount = 0,
    this.requestAccepted = true,
  });

  final String id;
  final String title;
  final V7ConversationKind kind;
  final List<String> participantIds;
  final String avatarAsset;
  final List<V7Message> messages;
  final String? tripId;
  final int unreadCount;
  final bool requestAccepted;

  V7Conversation copyWith({
    List<String>? participantIds,
    List<V7Message>? messages,
    int? unreadCount,
    bool? requestAccepted,
  }) {
    return V7Conversation(
      id: id,
      title: title,
      kind: kind,
      participantIds: participantIds ?? this.participantIds,
      avatarAsset: avatarAsset,
      messages: messages ?? this.messages,
      tripId: tripId,
      unreadCount: unreadCount ?? this.unreadCount,
      requestAccepted: requestAccepted ?? this.requestAccepted,
    );
  }
}

@immutable
class V7Notification {
  const V7Notification({
    required this.id,
    required this.type,
    required this.actorName,
    required this.actorAvatar,
    required this.message,
    required this.timeLabel,
    required this.targetRoute,
    this.actorId,
    this.isRead = false,
    this.recipientId = 'u_phuc',
  });

  final String id;
  final String type;
  final String? actorId;
  final String actorName;
  final String actorAvatar;
  final String message;
  final String timeLabel;
  final String targetRoute;
  final bool isRead;
  final String recipientId;

  V7Notification copyWith({bool? isRead}) => V7Notification(
        id: id,
        type: type,
        actorId: actorId,
        actorName: actorName,
        actorAvatar: actorAvatar,
        message: message,
        timeLabel: timeLabel,
        targetRoute: targetRoute,
        isRead: isRead ?? this.isRead,
        recipientId: recipientId,
      );
}

typedef V7CatalogCorrection = ({String? openingHours, String? priceHint});

@immutable
class V7ModerationItem {
  const V7ModerationItem({
    required this.id,
    required this.kind,
    required this.targetId,
    required this.targetTitle,
    required this.reason,
    required this.reporterHandle,
    required this.status,
    this.correction,
  });

  final String id;
  final String kind; // post_report | comment_report | appeal | catalog_correction
  final String targetId;
  final String targetTitle;
  final String reason;
  final String reporterHandle;
  final V7ModerationStatus status;
  final V7CatalogCorrection? correction;

  bool get isContentReport => kind == 'post_report' || kind == 'comment_report';

  bool get isPending => status == V7ModerationStatus.open ||
      status == V7ModerationStatus.appealPending;

  V7ModerationItem copyWith({V7ModerationStatus? status}) => V7ModerationItem(
        id: id,
        kind: kind,
        targetId: targetId,
        targetTitle: targetTitle,
        reason: reason,
        reporterHandle: reporterHandle,
        status: status ?? this.status,
        correction: correction,
      );
}

@immutable
class V7Draft {
  const V7Draft({
    required this.id,
    required this.ownerId,
    required this.caption,
    required this.placeId,
    required this.updatedAtLabel,
    this.media = const [],
    this.attachedPublicationId,
    this.attachedGuideId,
    this.taggedUserHandles = const [],
    this.audience = V7Audience.public,
  });

  final String id;
  final String ownerId;
  final String caption;
  final String? placeId;
  final String updatedAtLabel;
  final List<V7PostMedia> media;
  final String? attachedPublicationId;
  final String? attachedGuideId;
  final List<String> taggedUserHandles;
  final V7Audience audience;
}
