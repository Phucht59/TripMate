import 'dart:convert';

import 'package:cloud_firestore/cloud_firestore.dart';

import 'repository.dart';

class ReviewChanged implements Exception {
  const ReviewChanged();
}

class PlaceReview {
  PlaceReview.fromData(Data data)
    : author = data['authorId'] as String,
      rating = data['rating'] as int,
      body = data['body'] as String,
      revision = data['updatedAt'] as Timestamp;

  final String author;
  final int rating;
  final String body;
  final Timestamp revision;
}

class PlaceReviewRepository {
  const PlaceReviewRepository(this.discovery);

  final FirestoreDiscovery discovery;
  static const pageSize = 12;
  static const maxBytes = 2400;

  CollectionReference<Data> _reviews(String place) =>
      discovery.db.collection('placeReviews/$place/placeReviewEntries');

  DocumentReference<Data> _owned(String place) =>
      _reviews(place).doc(discovery.profileId);

  Future<PlaceReview?> own(String place) async {
    final snapshot = await _owned(place)
        .get(FirestoreDiscovery.server)
        .timeout(FirestoreDiscovery.deadline);
    _requireConfirmed(snapshot.metadata);
    final data = snapshot.data();
    return data == null ? null : PlaceReview.fromData(data);
  }

  Future<ContentPage<PlaceReview>> page(String place, {Object? cursor}) async {
    final ordered = _reviews(place)
        .orderBy('updatedAt', descending: true)
        .orderBy(FieldPath.documentId, descending: true);
    final query = cursor == null
        ? ordered
        : ordered.startAfterDocument(cursor as DocumentSnapshot<Data>);
    final results = await query
        .limit(pageSize)
        .get(FirestoreDiscovery.server)
        .timeout(FirestoreDiscovery.deadline);
    _requireConfirmed(results.metadata);
    return ContentPage(
      results.docs
          .map((document) => PlaceReview.fromData(document.data()))
          .toList(),
      cursor: results.docs.length == pageSize ? results.docs.last : null,
    );
  }

  Stream<ContentPage<PlaceReview>> watchPage(String place, {Object? cursor}) {
    final ordered = _reviews(place)
        .orderBy('updatedAt', descending: true)
        .orderBy(FieldPath.documentId, descending: true);
    final query = cursor == null
        ? ordered
        : ordered.startAfterDocument(cursor as DocumentSnapshot<Data>);
    return query.limit(pageSize).snapshots().map(
      (results) => ContentPage(
        results.docs
            .map((document) => PlaceReview.fromData(document.data()))
            .toList(),
        cursor: results.docs.length == pageSize ? results.docs.last : null,
      ),
    );
  }

  Future<void> save(
    String place,
    int rating,
    String body,
    Timestamp? expected,
  ) async {
    final trimmed = body.trim();
    if (rating < 1 ||
        rating > 5 ||
        trimmed.isEmpty ||
        utf8.encode(trimmed).length > maxBytes) {
      throw ArgumentError('A valid score and review are required');
    }
    final ref = _owned(place);
    final accepted = await discovery.db.runTransaction<bool>(
      (transaction) async {
        final current = (await transaction.get(ref)).data();
        if (current?['rating'] == rating && current?['body'] == trimmed) {
          return true;
        }
        if (current?['updatedAt'] != expected) return false;
        transaction.set(ref, {
          'authorId': discovery.profileId,
          'rating': rating,
          'body': trimmed,
          'updatedAt': FieldValue.serverTimestamp(),
        });
        return true;
      },
      timeout: const Duration(seconds: 10),
      maxAttempts: 3,
    );
    if (!accepted) throw const ReviewChanged();
  }

  Future<void> remove(String place, Timestamp expected) async {
    final ref = _owned(place);
    final accepted = await discovery.db.runTransaction<bool>(
      (transaction) async {
        final current = (await transaction.get(ref)).data();
        if (current == null) return true;
        if (current['updatedAt'] != expected) return false;
        transaction.delete(ref);
        return true;
      },
      timeout: const Duration(seconds: 10),
      maxAttempts: 3,
    );
    if (!accepted) throw const ReviewChanged();
  }

  void _requireConfirmed(SnapshotMetadata metadata) {
    if (metadata.isFromCache || metadata.hasPendingWrites) {
      throw StateError('Reviews require a current server response');
    }
  }
}
