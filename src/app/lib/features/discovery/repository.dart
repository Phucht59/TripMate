import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

final discoveryProvider = Provider<DiscoveryRepository?>((ref) => null);

typedef Data = Map<String, dynamic>;
typedef ProfileDetails = ({String name, String bio});
typedef ProfileImages = ({String cover, String avatar});

enum ContentKind {
  place('Place'),
  guide('Guide'),
  post('Post');

  const ContentKind(this.label);
  final String label;
}

class ContentRef {
  const ContentRef(this.kind, this.id, {this.version = ''})
    : assert(kind == ContentKind.guide ? version != '' : version == '');

  factory ContentRef.fromBookmark(Data data) => ContentRef(
    ContentKind.values.byName(data['kind'] as String),
    data['targetId'] as String,
    version: data['versionId'] as String,
  );

  factory ContentRef.fromAttachment(Data data) => ContentRef(
    ContentKind.values.byName(data['kind'] as String),
    data['id'] as String,
    version: data['version'] as String? ?? '',
  );

  final ContentKind kind;
  final String id;
  final String version;
  String get key => kind == ContentKind.guide
      ? '${kind.name}:$id:$version'
      : '${kind.name}:$id';

  Data get bookmarkFields => {
    'schema': 1,
    'kind': kind.name,
    'targetId': id,
    'versionId': version,
  };
}

List<List<String>> bookmarkKeyBatches(Iterable<ContentRef> refs) {
  final keys = refs.map((ref) => ref.key).toSet().toList();
  return [
    for (var offset = 0; offset < keys.length; offset += 20)
      keys.skip(offset).take(20).toList(),
  ];
}

class ContentCard {
  const ContentCard(this.ref, this.data);
  final ContentRef ref;
  final Data data;

  String get title => (data['name'] ?? data['title']) as String;
  String? get image => data['image'] as String?;
  String get description => data['description'] as String? ?? '';
  String get category => data['category'] as String? ?? '';
  String get authorId => data['authorId'] as String? ?? '';
  String get publishedOn {
    final date = data['publishedAt'] as Timestamp?;
    return date?.toDate().toUtc().toIso8601String().split('T').first ?? '';
  }
}

class Catalog {
  const Catalog(
    this.destinations,
    this.places,
    this.guides, {
    this.notice,
    this.release,
    this.digest,
  });
  final List<Data> destinations;
  final List<ContentCard> places;
  final List<ContentCard> guides;
  final String? notice;
  final String? release;
  final String? digest;
}

/// Reads bounded version references only while the catalog identity is stable.
Future<List<ContentCard>> readCatalogGuideVersions(
  Catalog catalog, {
  required Future<({String release, String? digest})> Function() readIdentity,
  required Future<ContentCard?> Function(ContentRef) readVersion,
}) async {
  final before = await readIdentity();
  if (catalog.release != before.release || catalog.digest != before.digest) {
    throw const StaleFeed();
  }
  final versions = await Future.wait(
    catalog.guides.map((guide) => readVersion(guide.ref)),
  );
  if (await readIdentity() != before) throw const StaleFeed();
  return versions.whereType<ContentCard>().toList();
}

/// Match only explicit current catalog attachments, never inferred post text.
List<ContentCard> storiesForDestination(
  Catalog catalog,
  String destinationId,
  Iterable<ContentCard> stories, {
  String? placeId,
  int limit = 3,
}) {
  final places = catalog.places
      .where((card) => card.data['destinationId'] == destinationId)
      .map((card) => card.ref.id)
      .toSet();
  final guides = catalog.guides
      .where((card) => card.data['destinationId'] == destinationId)
      .map((card) => (card.ref.id, card.ref.version))
      .toSet();
  return stories
      .where((story) {
        final attachment = story.data['attachment'];
        if (attachment is! Map) return false;
        final id = attachment['id'];
        final version = attachment['version'];
        if (placeId != null) {
          return attachment['kind'] == 'place' &&
              id == placeId &&
              version == '' &&
              places.contains(id);
        }
        return attachment['kind'] == 'place' &&
                id is String &&
                version == '' &&
                places.contains(id) ||
            attachment['kind'] == 'guide' &&
                id is String &&
                version is String &&
                guides.contains((id, version));
      })
      .take(limit)
      .toList();
}

/// Read one bounded feed page and reject results across catalog changes.
Future<List<ContentCard>> readDestinationStories(
  Catalog catalog,
  String destinationId, {
  String? placeId,
  int limit = 3,
  required Future<({String release, String? digest})> Function() readIdentity,
  required Future<List<ContentCard>> Function() readPage,
  required Future<ContentCard?> Function(ContentCard) readVersion,
}) async {
  final before = await readIdentity();
  if (catalog.release != before.release || catalog.digest != before.digest) {
    throw const StaleFeed();
  }
  final page = await readPage();
  final versions = await Future.wait(
    page.map((header) {
      // New publications carry this small current-version projection on the
      // feed header. Older documents retain the authorized version-read path.
      if (header.data.containsKey('attachment')) {
        return Future<ContentCard?>.value(header);
      }
      return readVersion(header);
    }),
  );
  if (await readIdentity() != before) throw const StaleFeed();
  return storiesForDestination(
    catalog,
    destinationId,
    versions.whereType<ContentCard>(),
    placeId: placeId,
    limit: limit,
  );
}

enum TargetStatus { available, unavailable, superseded }

class TargetResult {
  const TargetResult(this.status, {this.card, this.source, this.author});
  final TargetStatus status;
  final ContentCard? card;
  final Data? source;
  final Data? author;
}

class ContentPage<T> {
  const ContentPage(this.items, {this.cursor});
  final List<T> items;
  final Object? cursor;
}

/// Resolve a bounded private index page through owner-authorized point reads.
/// Stale pointers never turn into cards, and release changes invalidate the
/// whole page rather than mixing versions from different catalogs.
Future<List<ContentCard>> readPrivateStoryPage({
  required String ownerProfile,
  required String release,
  required Iterable<({String id, String version})> pointers,
  required Future<String> Function() readRelease,
  required Future<ContentCard?> Function(String id) readPost,
}) async {
  if (await readRelease() != release) throw const StaleFeed();
  final rows = pointers.toList();
  if (rows.length > 12 ||
      rows.map((row) => row.id).toSet().length != rows.length) {
    throw const StaleFeed();
  }
  final cards = await Future.wait(
    rows.map((row) async {
      final card = await readPost(row.id);
      if (card == null ||
          card.ref.id != row.id ||
          card.authorId != ownerProfile ||
          card.data['audience'] != 'private' ||
          card.data['status'] != 'published' ||
          card.data['releaseId'] != release ||
          card.data['version'] != row.version) {
        return null;
      }
      return card;
    }),
  );
  if (await readRelease() != release) throw const StaleFeed();
  return cards.whereType<ContentCard>().toList();
}

class SavedItem {
  const SavedItem(this.ref, this.target);
  final ContentRef ref;
  final TargetResult target;
}

/// Resolve one bounded Saved page concurrently while sharing author reads.
/// Reject a page assembled across two different catalog identities.
Future<List<SavedItem>> readSavedTargets(
  Iterable<ContentRef> refs, {
  required ({String release, String? digest}) identity,
  required Future<({String release, String? digest})> Function() readIdentity,
  required Future<Data?> Function(String) readProfile,
  required Future<TargetResult> Function(
    ContentRef,
    Future<Data?> Function(String),
  )
  resolve,
}) async {
  final profiles = <String, Future<Data?>>{};
  Future<Data?> cachedProfile(String id) =>
      profiles.putIfAbsent(id, () => readProfile(id));
  final items = await Future.wait(
    refs.map((ref) async => SavedItem(ref, await resolve(ref, cachedProfile))),
  );
  if (await readIdentity() != identity) throw const StaleFeed();
  return items;
}

abstract interface class DiscoveryRepository {
  String get profileId;
  Future<Catalog> catalog();
  Future<TargetResult> resolve(ContentRef ref);
  Future<ContentPage<ContentCard>> posts({String? author, Object? cursor});
  Future<Data?> profile(String id);
  Future<ContentPage<SavedItem>> bookmarks({ContentKind? kind, Object? cursor});
  Future<bool> isSaved(ContentRef ref);
  Future<void> setSaved(ContentRef ref, bool saved);
  Future<void> withdrawPost(String id);
}

String normalizeSearch(String value) {
  const folds = <String, String>{
    'áàâäãåăấầẩẫậắằẳẵặạả': 'a',
    'éèêëếềểễệẹẻẽ': 'e',
    'íìîïịỉĩ': 'i',
    'óòôöõøơốồổỗộớờởỡợọỏ': 'o',
    'úùûüưứừửữựụủũ': 'u',
    'ýỳÿỵỷỹ': 'y',
    'ç': 'c',
    'ñ': 'n',
    'đ': 'd',
    '’': "'",
  };
  var result = value.toLowerCase().replaceAll(RegExp(r'[\u0300-\u036f]'), '');
  for (final fold in folds.entries) {
    result = result.replaceAll(RegExp('[${fold.key}]'), fold.value);
  }
  return result.trim().replaceAll(RegExp(r'\s+'), ' ');
}

bool matchesSearch(String query, Iterable<String> displayedFields) {
  final terms = normalizeSearch(query)
      .split(' ')
      .where((term) => term.isNotEmpty);
  final searchable = normalizeSearch(displayedFields.join(' '));
  return terms.every(searchable.contains);
}

String factStatusFor(Data fact, DateTime reviewDate) {
  final status = fact['status'] as String? ?? 'unknown';
  if (status != 'checked') return status;
  final date = reviewDate.toIso8601String().split('T').first;
  final from = fact['checkedOn'] as String?;
  final through = fact['validThrough'] as String?;
  return from != null &&
          through != null &&
          from.compareTo(date) <= 0 &&
          through.compareTo(date) >= 0
      ? 'checked'
      : 'stale';
}

typedef PostAccessSnapshot = ({String? version, bool authoritative});
typedef ProfileAccessSnapshot = ({Data? profile, bool authoritative});

abstract interface class PostAccessRepository {
  Stream<PostAccessSnapshot> watchPostAccess(String id);
}

abstract interface class FollowingRepository {
  Future<Set<String>> followedProfiles(Set<String> targets);
  Future<void> setFollowing(String target, bool follow);
}

abstract interface class ProfileGuidesRepository {
  Future<ContentPage<ContentCard>> guidePosts({String? author, Object? cursor});
}

abstract interface class PostFeedWatchRepository {
  Stream<ContentPage<ContentCard>> watchPosts();
  Stream<ContentPage<ContentCard>> watchFollowingPosts();
}

abstract interface class SavedWatchRepository {
  Stream<bool> watchSaved(ContentRef ref);
}

abstract interface class MembershipWatchRepository {
  Stream<bool> watchMembershipAccess();
}

class FirestoreDiscovery
    implements
        DiscoveryRepository,
        SavedWatchRepository,
        MembershipWatchRepository,
        FollowingRepository,
        PostAccessRepository,
        ProfileGuidesRepository,
        PostFeedWatchRepository {
  FirestoreDiscovery(this.db, this.uid, this.profileId, {this.fixture = true});
  final FirebaseFirestore db;
  final String uid;
  final bool fixture;
  @override
  final String profileId;
  static const server = GetOptions(source: Source.server);
  static const deadline = Duration(seconds: 6);
  static const pageSize = 20;
  static const feedSize = 12;
  ({String release, String digest, Future<Catalog> read})? _catalogCache;

  Future<DocumentSnapshot<Data>> _pointer() =>
      db.doc('catalog/current').get(server).timeout(deadline);

  String _release(DocumentSnapshot<Data> pointer) {
    final data = pointer.data();
    if (pointer.metadata.isFromCache ||
        pointer.metadata.hasPendingWrites ||
        data == null ||
        data['schema'] != 1 ||
        !(fixture
            ? data['synthetic'] == true ||
                (data['synthetic'] == false &&
                    data['edition'] == 'singapore-reviewed' &&
                    RegExp(r'^b11-[0-9a-f]{24}$').hasMatch('${data['releaseId']}'))
            : data['synthetic'] == false)) {
      throw StateError('Catalog unavailable');
    }
    return data['releaseId'] as String;
  }

  CollectionReference<Data> _catalog(String release, String kind) =>
      db.collection('catalogReleases/$release/$kind');

  ContentCard _card(DocumentSnapshot<Data> doc, ContentKind kind) {
    final data = doc.data()!;
    return ContentCard(
      ContentRef(
        kind,
        doc.id,
        version: kind == ContentKind.guide ? data['version'] as String : '',
      ),
      data,
    );
  }

  @override
  Future<Catalog> catalog() async {
    final pointer = await _pointer();
    if (!fixture && !pointer.exists &&
        !pointer.metadata.isFromCache && !pointer.metadata.hasPendingWrites) {
      return const Catalog([], [], []);
    }
    final release = _release(pointer);
    final digest = pointer.data()?['digest'];
    final cached = _catalogCache;
    if (digest is String &&
        cached?.release == release &&
        cached?.digest == digest) {
      return cached!.read;
    }
    final read = _readCatalog(pointer, release);
    if (digest is String) {
      _catalogCache = (release: release, digest: digest, read: read);
    }
    try {
      return await read;
    } catch (_) {
      if (_catalogCache?.read == read) _catalogCache = null;
      rethrow;
    }
  }

  Future<Catalog> _readCatalog(
    DocumentSnapshot<Data> pointer,
    String release,
  ) async {
    final destinations = await _catalog(
      release,
      'destinations',
    ).orderBy('name').limit(pageSize).get(server);
    final guides = await _catalog(
      release,
      'guides',
    ).orderBy('name').limit(pageSize).get(server);
    final query = _catalog(
      release,
      'places',
    ).orderBy('name').orderBy(FieldPath.documentId);
    final places = <ContentCard>[];
    QueryDocumentSnapshot<Data>? last;
    for (var remaining = 50; remaining > 0;) {
      final size = remaining < pageSize ? remaining : pageSize;
      final page = await (last == null ? query : query.startAfterDocument(last))
          .limit(size)
          .get(server);
      places.addAll(page.docs.map((doc) => _card(doc, ContentKind.place)));
      if (page.docs.length < size) break;
      last = page.docs.last;
      remaining -= size;
    }
    return Catalog(
      destinations.docs.map((doc) => {'id': doc.id, ...doc.data()}).toList(),
      places,
      guides.docs.map((doc) => _card(doc, ContentKind.guide)).toList(),
      release: release,
      digest: pointer.data()?['digest'] as String?,
      notice: pointer.data()?['synthetic'] == false
          ? ((pointer.data()?['sources'] as Map)['stb-tourist-attractions']
                    as Map)['attribution']
                as String
          : null,
    );
  }

  Future<DocumentSnapshot<Data>?> _authorized(
    DocumentReference<Data> doc,
  ) async {
    try {
      final result = await doc.get(server).timeout(deadline);
      if (result.metadata.isFromCache || result.metadata.hasPendingWrites) {
        throw StateError('Content requires a current server response');
      }
      return result.exists ? result : null;
    } on FirebaseException catch (error) {
      if (error.code == 'permission-denied') return null;
      rethrow;
    }
  }

  /// Read the exact guide versions from a bounded catalog without re-reading
  /// the catalog pointer and summary document for each guide. A release change
  /// invalidates the entire result, so the caller can refresh it coherently.
  Future<List<ContentCard>> catalogGuideVersions(Catalog catalog) =>
      readCatalogGuideVersions(
        catalog,
        readIdentity: () async {
          final pointer = await _pointer();
          return (
            release: _release(pointer),
            digest: pointer.data()?['digest'] as String?,
          );
        },
        readVersion: (ref) async {
          final doc = await _authorized(
            db.doc('guideVersions/${ref.id}/versions/${ref.version}'),
          );
          return doc == null ? null : ContentCard(ref, doc.data()!);
        },
      );

  Stream<ProfileAccessSnapshot> watchProfileAccess(String id) {
    late StreamController<ProfileAccessSnapshot> controller;
    StreamSubscription<DocumentSnapshot<Data>>? memberSub,
        catalogSub,
        profileSub;
    DocumentSnapshot<Data>? member, catalog, profile;
    var closed = false;
    var failed = false;
    bool confirmed(DocumentSnapshot<Data>? value) =>
        value != null &&
        !value.metadata.isFromCache &&
        !value.metadata.hasPendingWrites;
    void emit() {
      if (closed || failed) return;
      if (!confirmed(member) || !confirmed(catalog) || !confirmed(profile)) {
        controller.add((profile: null, authoritative: false));
        return;
      }
      final m = member!.data(), c = catalog!.data(), p = profile!.data();
      final valid =
          m != null &&
          c != null &&
          p != null &&
          m['enabled'] == true &&
          m['status'] != 'disabling' &&
          p['status'] == 'active' &&
          p['releaseId'] == c['releaseId'];
      controller.add((profile: valid ? p : null, authoritative: true));
    }

    void failure(Object error, StackTrace stack) {
      if (!closed && !failed) {
        failed = true;
        controller.addError(error, stack);
      }
    }

    controller = StreamController<ProfileAccessSnapshot>(
      onListen: () {
        memberSub = db
            .doc('members/$uid')
            .snapshots(includeMetadataChanges: true)
            .listen((value) {
              member = value;
              emit();
            }, onError: failure);
        catalogSub = db
            .doc('catalog/current')
            .snapshots(includeMetadataChanges: true)
            .listen((value) {
              catalog = value;
              emit();
            }, onError: failure);
        profileSub = db
            .doc('profiles/$id')
            .snapshots(includeMetadataChanges: true)
            .listen((value) {
              profile = value;
              emit();
            }, onError: failure);
      },
      onCancel: () async {
        closed = true;
        await Future.wait([
          if (memberSub != null) memberSub!.cancel(),
          if (catalogSub != null) catalogSub!.cancel(),
          if (profileSub != null) profileSub!.cancel(),
        ]);
      },
    );
    return controller.stream;
  }

  @override
  Stream<PostAccessSnapshot> watchPostAccess(String id) {
    // Security-rule dependencies do not themselves notify a post listener.
    // Private posts additionally require the server-owned UID binding.
    late StreamController<PostAccessSnapshot> controller;
    StreamSubscription<DocumentSnapshot<Data>>? postSub,
        memberSub,
        catalogSub,
        authorSub,
        ownerSub;
    DocumentSnapshot<Data>? post, member, catalog, author, owner;
    String? authorId;
    var generation = 0;
    var profileRevision = 0;
    var ownerGeneration = 0;
    var privatePost = false;
    var closed = false;
    var failed = false;
    bool confirmed(DocumentSnapshot<Data>? s) =>
        s != null && !s.metadata.isFromCache && !s.metadata.hasPendingWrites;
    void emit() {
      if (closed || failed) return;
      if (!confirmed(post) ||
          !confirmed(member) ||
          !confirmed(catalog) ||
          (authorId != null && !confirmed(author)) ||
          (privatePost && !confirmed(owner))) {
        controller.add((version: null, authoritative: false));
        return;
      }
      final p = post!.data(),
          m = member!.data(),
          c = catalog!.data(),
          a = author?.data();
      final valid =
          p != null &&
          m != null &&
          c != null &&
          a != null &&
          m['enabled'] == true &&
          m['status'] != 'disabling' &&
          p['status'] == 'published' &&
          (p['audience'] == 'members' ||
              (p['audience'] == 'private' &&
                  fixture &&
                  m['profileId'] == p['authorId'] &&
                  owner?.data()?['uid'] == uid)) &&
          p['releaseId'] == c['releaseId'] &&
          a['status'] == 'active' &&
          a['releaseId'] == c['releaseId'] &&
          p['version'] is String;
      controller.add((
        version: valid ? '${p['version']}:$profileRevision' : null,
        authoritative: true,
      ));
    }

    void failure(Object error, StackTrace stack) {
      if (!closed && !failed) {
        failed = true;
        controller.addError(error, stack);
      }
    }

    controller = StreamController<PostAccessSnapshot>(
      onListen: () {
        memberSub = db
            .doc('members/$uid')
            .snapshots(includeMetadataChanges: true)
            .listen((value) {
              member = value;
              emit();
            }, onError: failure);
        catalogSub = db
            .doc('catalog/current')
            .snapshots(includeMetadataChanges: true)
            .listen((value) {
              catalog = value;
              emit();
            }, onError: failure);
        postSub = db
            .doc('posts/$id')
            .snapshots(includeMetadataChanges: true)
            .listen((value) {
              post = value;
              final nextPrivate = value.data()?['audience'] == 'private';
              if (privatePost != nextPrivate) {
                privatePost = nextPrivate;
                ownerGeneration++;
                ownerSub?.cancel();
                ownerSub = null;
                owner = null;
                if (nextPrivate) {
                  final request = ownerGeneration;
                  ownerSub = db
                      .doc('socialOwners/$id')
                      .snapshots(includeMetadataChanges: true)
                      .listen(
                        (value) {
                          if (closed || request != ownerGeneration) return;
                          owner = value;
                          emit();
                        },
                        onError: (Object error, StackTrace stack) {
                          if (request == ownerGeneration) failure(error, stack);
                        },
                      );
                }
              }
              final next = value.data()?['authorId'];
              final nextAuthor = next is String && next.isNotEmpty
                  ? next
                  : null;
              if (authorId != nextAuthor) {
                generation++;
                authorSub?.cancel();
                authorSub = null;
                author = null;
                authorId = nextAuthor;
                if (nextAuthor != null) {
                  final request = generation;
                  authorSub = db
                      .doc('profiles/$nextAuthor')
                      .snapshots(includeMetadataChanges: true)
                      .listen(
                        (value) {
                          if (closed || request != generation) return;
                          author = value;
                          profileRevision++;
                          emit();
                        },
                        onError: (Object error, StackTrace stack) {
                          if (request == generation) failure(error, stack);
                        },
                      );
                }
              }
              emit();
            }, onError: failure);
      },
      onCancel: () async {
        closed = true;
        generation++;
        ownerGeneration++;
        await Future.wait([
          if (postSub != null) postSub!.cancel(),
          if (memberSub != null) memberSub!.cancel(),
          if (catalogSub != null) catalogSub!.cancel(),
          if (authorSub != null) authorSub!.cancel(),
          if (ownerSub != null) ownerSub!.cancel(),
        ]);
      },
    );
    return controller.stream;
  }

  @override
  Future<TargetResult> resolve(ContentRef ref) async {
    final pointer = await _pointer();
    return _resolve(ref, pointer, _release(pointer));
  }

  Future<TargetResult> _resolve(
    ContentRef ref,
    DocumentSnapshot<Data> pointer,
    String release, {
    Future<Data?> Function(String)? readProfile,
  }) async {
    final sources = pointer.data()!['sources'] as Data;
    Data? sourceFor(Data data) =>
        (sources[data['sourceId']] as Map?)?.cast<String, dynamic>();
    const missing = TargetResult(TargetStatus.unavailable);
    switch (ref.kind) {
      case ContentKind.place:
        final doc = await _authorized(_catalog(release, 'places').doc(ref.id));
        return doc == null
            ? missing
            : TargetResult(
                TargetStatus.available,
                card: _card(doc, ref.kind),
                source: sourceFor(doc.data()!),
              );
      case ContentKind.guide:
        final card = await _authorized(_catalog(release, 'guides').doc(ref.id));
        if (card == null) return missing;
        if (card.data()!['version'] != ref.version) {
          return TargetResult(
            TargetStatus.superseded,
            card: _card(card, ref.kind),
          );
        }
        final doc = await _authorized(
          db.doc('guideVersions/${ref.id}/versions/${ref.version}'),
        );
        if (doc == null) return missing;
        return TargetResult(
          TargetStatus.available,
          card: ContentCard(ref, doc.data()!),
          source: sourceFor(doc.data()!),
        );
      case ContentKind.post:
        final post = await _authorized(db.doc('posts/${ref.id}'));
        if (post == null) return missing;
        final header = post.data()!;
        final doc = await _authorized(
          post.reference
              .collection('versions')
              .doc(header['version'] as String),
        );
        final author = await (readProfile ?? profile)(
          header['authorId'] as String,
        );
        if (doc == null || author == null) return missing;
        return TargetResult(
          TargetStatus.available,
          card: ContentCard(ref, {...header, ...doc.data()!}),
          source: sourceFor(doc.data()!),
          author: author,
        );
    }
  }

  @override
  Future<ContentPage<ContentCard>> posts({String? author, Object? cursor}) =>
      _feed(author: author, cursor: cursor, guides: false);

  @override
  Stream<ContentPage<ContentCard>> watchPosts() => db
      .doc('catalog/current')
      .snapshots(includeMetadataChanges: true)
      .where(
        (pointer) =>
            !pointer.metadata.isFromCache && !pointer.metadata.hasPendingWrites,
      )
      .asyncExpand((pointer) {
        final release = _release(pointer);
        return _feedQuery(release, guides: false)
            .limit(pageSize)
            .snapshots(includeMetadataChanges: true)
            .where(
              (snapshot) =>
                  !snapshot.metadata.isFromCache &&
                  !snapshot.metadata.hasPendingWrites,
            )
            .map((snapshot) => _liveFeedPage(snapshot, release));
      });

  @override
  Stream<ContentPage<ContentCard>> watchFollowingPosts() => db
      .doc('catalog/current')
      .snapshots(includeMetadataChanges: true)
      .where(
        (pointer) =>
            !pointer.metadata.isFromCache && !pointer.metadata.hasPendingWrites,
      )
      .asyncExpand((pointer) {
        final release = _release(pointer);
        return _following
            .limit(feedSize + 1)
            .snapshots(includeMetadataChanges: true)
            .where(
              (snapshot) =>
                  !snapshot.metadata.isFromCache &&
                  !snapshot.metadata.hasPendingWrites,
            )
            .asyncExpand((following) {
              if (following.docs.isEmpty) {
                return Stream<ContentPage<ContentCard>>.value(
                  const ContentPage<ContentCard>([]),
                );
              }
              if (following.docs.length <= feedSize) {
                final authors = following.docs.map((row) => row.id).toList()
                  ..sort();
                return _feedQuery(release, authors: authors, guides: false)
                    .limit(pageSize)
                    .snapshots(includeMetadataChanges: true)
                    .where(
                      (snapshot) =>
                          !snapshot.metadata.isFromCache &&
                          !snapshot.metadata.hasPendingWrites,
                    )
                    .map(
                      (snapshot) =>
                          _liveFeedPage(snapshot, release, authors: authors),
                    );
              }
              return _feedQuery(release, guides: false)
                  .limit(pageSize)
                  .snapshots(includeMetadataChanges: true)
                  .where(
                    (snapshot) =>
                        !snapshot.metadata.isFromCache &&
                        !snapshot.metadata.hasPendingWrites,
                  )
                  .asyncMap((snapshot) async {
                    final page = _liveFeedPage(snapshot, release);
                    final eligible = await followedProfiles(
                      page.items
                          .map((post) => post.authorId)
                          .where((id) => id.isNotEmpty)
                          .toSet(),
                    );
                    return ContentPage<ContentCard>(
                      page.items
                          .where((post) => eligible.contains(post.authorId))
                          .toList(),
                      cursor: page.cursor,
                    );
                  });
            });
      });

  @override
  Future<ContentPage<ContentCard>> guidePosts({
    String? author,
    Object? cursor,
  }) => _feed(author: author, cursor: cursor, guides: true);

  Future<List<ContentCard>> recentPosts() async =>
      (await _feed(guides: false, pageSize: 3)).items;

  /// Version rules verify publication, current version and active author.
  /// The feed already provides the authorized header, so avoid resolving each
  /// post and author a second time. Release identity brackets the whole read.
  Future<List<ContentCard>> destinationStories(
    Catalog catalog,
    String destinationId, {
    String? placeId,
  }) => readDestinationStories(
    catalog,
    destinationId,
    placeId: placeId,
    readIdentity: () async {
      final pointer = await _pointer();
      return (
        release: _release(pointer),
        digest: pointer.data()?['digest'] as String?,
      );
    },
    readPage: () async => (await _feed(guides: false)).items,
    readVersion: (header) async {
      final version = header.data['version'];
      if (version is! String ||
          !RegExp(r'^v[1-9][0-9]{0,5}$').hasMatch(version)) {
        return null;
      }
      final doc = await _authorized(
        db.doc('posts/${header.ref.id}/versions/$version'),
      );
      return doc == null
          ? null
          : ContentCard(header.ref, {...header.data, ...doc.data()!});
    },
  );

  Future<ContentPage<ContentCard>> destinationStoryPage(
    Catalog catalog,
    String destinationId, {
    String? placeId,
    Object? cursor,
  }) async {
    Object? next;
    final cards = await readDestinationStories(
      catalog,
      destinationId,
      placeId: placeId,
      limit: feedSize,
      readIdentity: () async {
        final pointer = await _pointer();
        return (
          release: _release(pointer),
          digest: pointer.data()?['digest'] as String?,
        );
      },
      readPage: () async {
        final page = await _feed(guides: false, cursor: cursor);
        next = page.cursor;
        return page.items;
      },
      readVersion: (header) async {
        final version = header.data['version'];
        if (version is! String ||
            !RegExp(r'^v[1-9][0-9]{0,5}$').hasMatch(version)) {
          return null;
        }
        final doc = await _authorized(
          db.doc('posts/${header.ref.id}/versions/$version'),
        );
        return doc == null
            ? null
            : ContentCard(header.ref, {...header.data, ...doc.data()!});
      },
    );
    return ContentPage(cards, cursor: next);
  }

  CollectionReference<Data> get _following =>
      db.collection('users/$uid/followingProfiles');

  @override
  Future<Set<String>> followedProfiles(Set<String> targets) async {
    if (targets.isEmpty) return const {};
    final result = await _following
        .where(FieldPath.documentId, whereIn: targets.toList())
        .limit(feedSize)
        .get(server)
        .timeout(deadline);
    if (result.metadata.isFromCache || result.metadata.hasPendingWrites) {
      throw const StaleFeed();
    }
    return result.docs.map((row) => row.id).toSet();
  }

  @override
  Future<void> setFollowing(String target, bool follow) async {
    final reference = _following.doc(target);
    await db
        .runTransaction<void>(
          (tx) async {
            final current = await tx.get(reference);
            if (current.exists == follow) return;
            if (follow) {
              tx.set(reference, {
                'target': target,
                'followedAt': FieldValue.serverTimestamp(),
              });
            } else {
              tx.delete(reference);
            }
          },
          maxAttempts: 3,
          timeout: deadline,
        )
        .timeout(deadline);
  }

  Future<ContentPage<ContentCard>> followingPosts({Object? cursor}) async {
    final anchor = cursor as _FeedCursor?;
    if (anchor?.authors != null || anchor == null) {
      final following = await _following
          .limit(feedSize + 1)
          .get(server)
          .timeout(deadline);
      if (following.metadata.isFromCache ||
          following.metadata.hasPendingWrites) {
        throw const StaleFeed();
      }
      if (following.docs.isEmpty) return const ContentPage([]);
      if (following.docs.length <= feedSize) {
        return _feed(
          guides: false,
          cursor: cursor,
          authors: following.docs.map((row) => row.id).toList()..sort(),
        );
      }
      if (anchor != null) throw const StaleFeed();
    }
    final window = await _feed(guides: false, cursor: cursor);
    final eligible = await followedProfiles(
      window.items
          .map((post) => post.authorId)
          .where((id) => id.isNotEmpty)
          .toSet(),
    );
    return ContentPage(
      window.items.where((post) => eligible.contains(post.authorId)).toList(),
      cursor: window.cursor,
    );
  }

  Future<ContentPage<ContentCard>> _feed({
    String? author,
    List<String>? authors,
    Object? cursor,
    required bool guides,
    int pageSize = feedSize,
  }) async {
    final release = _release(await _pointer());
    Query<Data> query = _feedQuery(
      release,
      author: author,
      authors: authors,
      guides: guides,
    );
    final anchor = cursor as _FeedCursor?;
    final scope = authors?.join(',');
    if (anchor != null) {
      if (anchor.release != release ||
          anchor.author != author ||
          anchor.authors != scope ||
          anchor.guides != guides) {
        throw const StaleFeed();
      }
      query = query.startAfterDocument(anchor.document);
    }
    final snapshot = await query.limit(pageSize).get(server).timeout(deadline);
    if (snapshot.metadata.isFromCache || snapshot.metadata.hasPendingWrites) {
      throw const StaleFeed();
    }
    return ContentPage(
      snapshot.docs.map((doc) => _card(doc, ContentKind.post)).toList(),
      cursor: snapshot.docs.length == pageSize
          ? _FeedCursor(release, author, scope, guides, snapshot.docs.last)
          : null,
    );
  }

  Query<Data> _feedQuery(
    String release, {
    String? author,
    List<String>? authors,
    required bool guides,
  }) {
    Query<Data> query = db
        .collection('posts')
        .where('releaseId', isEqualTo: release)
        .where('status', isEqualTo: 'published')
        .where('audience', isEqualTo: 'members');
    if (!fixture) query = query.where('synthetic', isEqualTo: false);
    if (author != null) query = query.where('authorId', isEqualTo: author);
    if (authors != null) query = query.where('authorId', whereIn: authors);
    if (guides) query = query.where('publicationKind', isEqualTo: 'guide');
    return query
        .orderBy('publishedAt', descending: true)
        .orderBy(FieldPath.documentId, descending: true);
  }

  ContentPage<ContentCard> _liveFeedPage(
    QuerySnapshot<Data> snapshot,
    String release, {
    String? author,
    List<String>? authors,
    bool guides = false,
  }) {
    final scope = authors?.join(',');
    return ContentPage<ContentCard>(
      snapshot.docs.map((doc) => _card(doc, ContentKind.post)).toList(),
      cursor: snapshot.docs.length == pageSize
          ? _FeedCursor(release, author, scope, guides, snapshot.docs.last)
          : null,
    );
  }

  @override
  Future<Data?> profile(String id) async =>
      (await _authorized(db.doc('profiles/$id')))?.data();

  Future<String> currentReleaseId() async => _release(await _pointer());

  Future<ContentCard?> postSummary(String id) async {
    final post = await _authorized(db.doc('posts/$id'));
    return post == null ? null : _card(post, ContentKind.post);
  }

  Future<ContentPage<ContentCard>> privateStories({Object? cursor}) async {
    if (!fixture || profileId.isEmpty) {
      throw StateError('Private stories unavailable');
    }
    final release = _release(await _pointer());
    final anchor = cursor as _PrivateStoryCursor?;
    if (anchor != null && (anchor.release != release || anchor.uid != uid)) {
      throw const StaleFeed();
    }
    Query<Data> query = db
        .collection('users/$uid/privateStoryIndex')
        .orderBy('updatedAt', descending: true)
        .orderBy(FieldPath.documentId, descending: true);
    if (anchor != null) query = query.startAfterDocument(anchor.document);
    final snapshot = await query.limit(feedSize).get(server).timeout(deadline);
    if (snapshot.metadata.isFromCache || snapshot.metadata.hasPendingWrites) {
      throw const StaleFeed();
    }
    final pointers = <({String id, String version})>[];
    for (final row in snapshot.docs) {
      final data = row.data();
      final version = data['version'];
      if (!RegExp(r'^story-[a-z0-9]{20}$').hasMatch(row.id) ||
          data['schema'] != 1 ||
          version is! String ||
          !RegExp(r'^v[1-9][0-9]{0,5}$').hasMatch(version) ||
          data['updatedAt'] is! Timestamp) {
        throw const StaleFeed();
      }
      pointers.add((id: row.id, version: version));
    }
    final cards = await readPrivateStoryPage(
      ownerProfile: profileId,
      release: release,
      pointers: pointers,
      readRelease: () async => _release(await _pointer()),
      readPost: postSummary,
    );
    return ContentPage(
      cards,
      cursor: snapshot.docs.length == feedSize
          ? _PrivateStoryCursor(uid, release, snapshot.docs.last)
          : null,
    );
  }

  Future<bool> updateOwnProfile(
    ProfileDetails before,
    ProfileDetails after, {
    ProfileImages? previousImages,
    ProfileImages? nextImages,
  }) {
    if (profileId.isEmpty || (!fixture && (previousImages != null || nextImages != null))) {
      throw StateError('Profile edits unavailable');
    }
    final target = db.doc('profiles/$profileId');
    return db
        .runTransaction(
          (transaction) async {
            final current = (await transaction.get(target)).data();
            if (current == null) throw StateError('Profile unavailable');
            final changed = <String, String>{};
            for (final (field, original, desired) in [
              ('name', before.name, after.name),
              ('bio', before.bio, after.bio),
              if (previousImages != null && nextImages != null) ...[
                ('coverAsset', previousImages.cover, nextImages.cover),
                ('avatarAsset', previousImages.avatar, nextImages.avatar),
              ],
            ]) {
              final value = current[field] ?? '';
              if (original == desired || value == desired) continue;
              if (value != original) return false;
              changed[field] = desired;
            }
            final newName = changed['name'];
            if (newName != null) {
              final directory = db.doc('recipientDirectory/$profileId');
              final entry = (await transaction.get(directory)).data();
              if (entry != null && entry['active'] == true) {
                transaction.update(directory, {
                  'name': newName,
                  'lookupName': newName.toLowerCase(),
                });
              }
            }
            if (changed.isNotEmpty) transaction.update(target, changed);
            return true;
          },
          maxAttempts: 2,
          timeout: deadline,
        )
        .timeout(deadline);
  }

  CollectionReference<Data> get _saved => db.collection('users/$uid/bookmarks');

  @override
  Future<bool> isSaved(ContentRef ref) async =>
      (await _authorized(_saved.doc(ref.key))) != null;

  @override
  Stream<bool> watchSaved(ContentRef ref) => _saved
      .doc(ref.key)
      .snapshots(includeMetadataChanges: true)
      .where(
        (snapshot) =>
            !snapshot.metadata.isFromCache &&
            !snapshot.metadata.hasPendingWrites,
      )
      .map((snapshot) => snapshot.exists);

  /// Looks up only the bounded set displayed by the guide search page.
  Future<Map<String, bool>> savedStates(List<ContentRef> refs) async {
    final batches = bookmarkKeyBatches(refs);
    if (batches.isEmpty) return {};
    final present = <String>{};
    for (final keys in batches) {
      final page = await _saved
          .where(FieldPath.documentId, whereIn: keys)
          .limit(20)
          .get(server)
          .timeout(deadline);
      if (page.metadata.isFromCache || page.metadata.hasPendingWrites) {
        throw StateError('Saved requires a current server response');
      }
      present.addAll(page.docs.map((doc) => doc.id));
    }
    return {
      for (final batch in batches)
        for (final key in batch) key: present.contains(key),
    };
  }

  @override
  Future<void> setSaved(ContentRef ref, bool saved) async {
    final doc = _saved.doc(ref.key);
    await db
        .runTransaction(
          (transaction) async {
            final current = await transaction.get(doc);
            if (saved && !current.exists) {
              transaction.set(doc, {
                ...ref.bookmarkFields,
                'savedAt': FieldValue.serverTimestamp(),
              });
            } else if (!saved && current.exists) {
              transaction.delete(doc);
            }
          },
          maxAttempts: 2,
          timeout: deadline,
        )
        .timeout(deadline);
  }

  Query<Data> _bookmarkQuery({ContentKind? kind, Object? cursor}) {
    Query<Data> query = _saved;
    if (kind != null) query = query.where('kind', isEqualTo: kind.name);
    query = query
        .orderBy('savedAt', descending: true)
        .orderBy(FieldPath.documentId, descending: true);
    if (cursor != null) {
      query = query.startAfterDocument(cursor as DocumentSnapshot<Data>);
    }
    return query.limit(pageSize);
  }

  Stream<QuerySnapshot<Data>> watchBookmarks({
    ContentKind? kind,
    Object? cursor,
  }) => _bookmarkQuery(
    kind: kind,
    cursor: cursor,
  ).snapshots(includeMetadataChanges: true);

  Stream<DocumentSnapshot<Data>> watchMembership() =>
      db.doc('members/$uid').snapshots(includeMetadataChanges: true);

  @override
  Stream<bool> watchMembershipAccess() => watchMembership()
      .where(
        (member) =>
            !member.metadata.isFromCache && !member.metadata.hasPendingWrites,
      )
      .map(
        (member) =>
            member.exists &&
            member.data()?['enabled'] == true &&
            member.data()?['status'] != 'disabling',
      );

  @override
  Future<ContentPage<SavedItem>> bookmarks({
    ContentKind? kind,
    Object? cursor,
  }) async {
    final page = await _bookmarkQuery(
      kind: kind,
      cursor: cursor,
    ).get(server).timeout(deadline);
    return resolveBookmarkPage(page);
  }

  Future<ContentPage<SavedItem>> resolveBookmarkPage(
    QuerySnapshot<Data> page,
  ) async {
    if (page.metadata.isFromCache || page.metadata.hasPendingWrites) {
      throw StateError('Saved requires a current server response');
    }
    var items = <SavedItem>[];
    if (page.docs.isNotEmpty) {
      final pointer = await _pointer();
      final release = _release(pointer);
      items = await readSavedTargets(
        page.docs.map((doc) => ContentRef.fromBookmark(doc.data())),
        identity: (
          release: release,
          digest: pointer.data()?['digest'] as String?,
        ),
        readIdentity: () async {
          final current = await _pointer();
          return (
            release: _release(current),
            digest: current.data()?['digest'] as String?,
          );
        },
        readProfile: profile,
        resolve: (ref, readProfile) =>
            _resolve(ref, pointer, release, readProfile: readProfile),
      );
    }
    return ContentPage(
      items,
      cursor: page.docs.length == pageSize ? page.docs.last : null,
    );
  }

  @override
  Future<void> withdrawPost(String id) async {
    if (!fixture) throw StateError('Withdrawal authority unavailable');
    final doc = db.doc('posts/$id');
    await db.runTransaction((transaction) async {
      final post = await transaction.get(doc);
      if (!post.exists) throw StateError('Post unavailable');
      transaction.update(doc, {'status': 'deletion-pending'});
    });
  }
}

class _FeedCursor {
  const _FeedCursor(
    this.release,
    this.author,
    this.authors,
    this.guides,
    this.document,
  );
  final String release;
  final String? author;
  final String? authors;
  final bool guides;
  final DocumentSnapshot<Data> document;
}

class _PrivateStoryCursor {
  const _PrivateStoryCursor(this.uid, this.release, this.document);
  final String uid;
  final String release;
  final DocumentSnapshot<Data> document;
}

class StaleFeed implements Exception {
  const StaleFeed();
}
