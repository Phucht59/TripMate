import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

final discoveryProvider = Provider<DiscoveryRepository?>((ref) => null);

typedef Data = Map<String, dynamic>;
typedef ProfileDetails = ({String name, String bio});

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
  const Catalog(this.destinations, this.places, this.guides, {this.notice});
  final List<Data> destinations;
  final List<ContentCard> places;
  final List<ContentCard> guides;
  final String? notice;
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

class SavedItem {
  const SavedItem(this.ref, this.target);
  final ContentRef ref;
  final TargetResult target;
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

class FirestoreDiscovery implements DiscoveryRepository {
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
        (data['synthetic'] != true &&
            !(fixture &&
                data['synthetic'] == false &&
                data['edition'] == 'singapore-reviewed' &&
                RegExp(r'^b11-[0-9a-f]{24}$')
                    .hasMatch('${data['releaseId']}')))) {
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

  @override
  Future<TargetResult> resolve(ContentRef ref) async {
    final pointer = await _pointer();
    return _resolve(ref, pointer, _release(pointer));
  }

  Future<TargetResult> _resolve(
    ContentRef ref,
    DocumentSnapshot<Data> pointer,
    String release,
  ) async {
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
        final author = await profile(header['authorId'] as String);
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

  Future<ContentPage<ContentCard>> guidePosts({Object? cursor}) =>
      _feed(cursor: cursor, guides: true);

  Future<List<ContentCard>> recentPosts() async =>
      (await _feed(guides: false, pageSize: 3)).items;

  Future<ContentPage<ContentCard>> _feed({
    String? author,
    Object? cursor,
    required bool guides,
    int pageSize = feedSize,
  }) async {
    final release = _release(await _pointer());
    Query<Data> query = db
        .collection('posts')
        .where('releaseId', isEqualTo: release)
        .where('status', isEqualTo: 'published')
        .where('audience', isEqualTo: 'members');
    if (author != null) query = query.where('authorId', isEqualTo: author);
    if (guides) query = query.where('publicationKind', isEqualTo: 'guide');
    query = query
        .orderBy('publishedAt', descending: true)
        .orderBy(FieldPath.documentId, descending: true);
    final anchor = cursor as _FeedCursor?;
    if (anchor != null) {
      if (anchor.release != release ||
          anchor.author != author ||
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
          ? _FeedCursor(release, author, guides, snapshot.docs.last)
          : null,
    );
  }

  @override
  Future<Data?> profile(String id) async =>
      (await _authorized(db.doc('profiles/$id')))?.data();

  Future<bool> updateOwnProfile(ProfileDetails before, ProfileDetails after) {
    if (!fixture || profileId.isEmpty) {
      throw StateError('Profile edits unavailable');
    }
    final target = db.doc('profiles/$profileId');
    return db
        .runTransaction(
          (transaction) async {
            final current = (await transaction.get(target)).data();
            if (current == null) throw StateError('Profile unavailable');
            final changed = <String, String>{};
            if (after.name != before.name && current['name'] != after.name) {
              if (current['name'] != before.name) return false;
              changed['name'] = after.name;
            }
            final currentBio = current['bio'] ?? '';
            if (after.bio != before.bio && currentBio != after.bio) {
              if (currentBio != before.bio) return false;
              changed['bio'] = after.bio;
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

  @override
  Future<ContentPage<SavedItem>> bookmarks({
    ContentKind? kind,
    Object? cursor,
  }) async {
    Query<Data> query = _saved;
    if (kind != null) query = query.where('kind', isEqualTo: kind.name);
    query = query
        .orderBy('savedAt', descending: true)
        .orderBy(FieldPath.documentId, descending: true);
    if (cursor != null) {
      query = query.startAfterDocument(cursor as DocumentSnapshot<Data>);
    }
    final page = await query.limit(pageSize).get(server).timeout(deadline);
    if (page.metadata.isFromCache || page.metadata.hasPendingWrites) {
      throw StateError('Saved requires a current server response');
    }
    final items = <SavedItem>[];
    if (page.docs.isNotEmpty) {
      final pointer = await _pointer();
      final release = _release(pointer);
      for (final doc in page.docs) {
        final ref = ContentRef.fromBookmark(doc.data());
        items.add(SavedItem(ref, await _resolve(ref, pointer, release)));
      }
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
  const _FeedCursor(this.release, this.author, this.guides, this.document);
  final String release;
  final String? author;
  final bool guides;
  final DocumentSnapshot<Data> document;
}

class StaleFeed implements Exception {
  const StaleFeed();
}
