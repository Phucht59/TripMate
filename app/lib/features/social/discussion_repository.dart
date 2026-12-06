import 'dart:convert';

import 'package:cloud_firestore/cloud_firestore.dart';

import '../discovery/repository.dart';

class PostComment {
  const PostComment({
    required this.id,
    required this.authorId,
    required this.body,
    required this.createdAt,
  });

  final String id;
  final String authorId;
  final String body;
  final DateTime createdAt;
}

class DiscussionRepository {
  const DiscussionRepository(this.db);

  final FirebaseFirestore db;
  static const pageSize = 12;
  static const maxBytes = 1800;

  CollectionReference<Data> _comments(String post) =>
      db.collection('posts/$post/postComments');

  String newComment(String post) => _comments(post).doc().id;

  Future<ContentPage<PostComment>> page(String post, {Object? cursor}) async {
    final recent = _comments(post)
        .orderBy('createdAt', descending: true)
        .orderBy(FieldPath.documentId, descending: true);
    final query = cursor == null
        ? recent
        : recent.startAfterDocument(cursor as DocumentSnapshot<Data>);
    final snapshot = await query
        .limit(pageSize)
        .get(FirestoreDiscovery.server)
        .timeout(FirestoreDiscovery.deadline);
    if (snapshot.metadata.isFromCache || snapshot.metadata.hasPendingWrites) {
      throw StateError('Discussion requires a current server response');
    }
    return ContentPage([
      for (final row in snapshot.docs)
        PostComment(
          id: row.id,
          authorId: row.data()['authorId'] as String,
          body: row.data()['body'] as String,
          createdAt: (row.data()['createdAt'] as Timestamp).toDate().toUtc(),
        ),
    ], cursor: snapshot.docs.length == pageSize ? snapshot.docs.last : null);
  }

  Future<void> send({
    required String post,
    required String id,
    required String profile,
    required String body,
  }) {
    if (body.trim().isEmpty || utf8.encode(body).length > maxBytes) {
      throw ArgumentError.value(body.length, 'body length');
    }
    final file = _comments(post).doc(id);
    return db.runTransaction<void>(
      (tx) async {
        final current = await tx.get(file);
        if (!current.exists) {
          tx.set(file, {
            'authorId': profile,
            'body': body,
            'createdAt': FieldValue.serverTimestamp(),
          });
        } else if (current.data()?['authorId'] != profile ||
            current.data()?['body'] != body) {
          throw StateError('Comment request was already used');
        }
      },
      timeout: const Duration(seconds: 10),
      maxAttempts: 3,
    );
  }

  Future<void> delete(String post, String id) =>
      _comments(post).doc(id).delete().timeout(FirestoreDiscovery.deadline);
}
