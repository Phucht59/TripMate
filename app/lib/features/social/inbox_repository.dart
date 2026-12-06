import 'dart:convert';

import 'package:cloud_firestore/cloud_firestore.dart';

import '../discovery/member_directory.dart';
import '../discovery/repository.dart';

class DirectThread {
  const DirectThread(
    this.id,
    this.other,
    this.updatedAt, {
    required this.unread,
    this.name,
  });

  final String id;
  final String other;
  final Timestamp updatedAt;
  final bool unread;
  final String? name;
}

class DirectMessage {
  const DirectMessage(
    this.id,
    this.author,
    this.text,
    this.post,
    this.createdAt,
  );

  final String id;
  final String author;
  final String text;
  final String? post;
  final Timestamp createdAt;
}

typedef DirectDraft = ({String id, String text, String? post});

class InboxRepository {
  const InboxRepository(this.discovery);

  final FirestoreDiscovery discovery;
  static const pageSize = 12;
  static const maxBytes = 2400;
  static final _profilePattern = RegExp(r'^[a-z0-9][a-z0-9-]{0,47}$');

  String get profile => discovery.profileId;

  String threadId(String other) {
    if (other == profile || !_profilePattern.hasMatch(other)) {
      throw ArgumentError('Invalid recipient handle');
    }
    return ([profile, other]..sort()).join('~');
  }

  DocumentReference<Data> _thread(String id) =>
      discovery.db.collection('directThreads').doc(id);
  CollectionReference<Data> _messages(String id) =>
      _thread(id).collection('directMessages');
  CollectionReference<Data> get _reads =>
      discovery.db.collection('users/${discovery.uid}/directThreadReads');

  Future<bool> exists(String thread) async {
    final result = await _thread(thread)
        .get(FirestoreDiscovery.server)
        .timeout(FirestoreDiscovery.deadline);
    _requireConfirmed(result.metadata);
    return result.exists;
  }

  Future<ContentPage<DirectThread>> threads({Object? cursor}) async {
    final query = discovery.db
        .collection('directThreads')
        .where('participants', arrayContains: profile)
        .orderBy('updatedAt', descending: true);
    final window = cursor == null
        ? query
        : query.startAfterDocument(cursor as DocumentSnapshot<Data>);
    final found = await window
        .limit(pageSize)
        .get(FirestoreDiscovery.server)
        .timeout(FirestoreDiscovery.deadline);
    _requireConfirmed(found.metadata);
    if (found.docs.isEmpty) return const ContentPage([]);
    final handles = {
      for (final row in found.docs)
        row.id: (row.data()['participants'] as List).cast<String>().firstWhere(
          (id) => id != profile,
        ),
    };
    final namesRead = MemberDirectory(discovery).names(handles.values.toSet());
    final reads = await _reads
        .where(
          FieldPath.documentId,
          whereIn: found.docs.map((doc) => doc.id).toList(),
        )
        .limit(pageSize)
        .get(FirestoreDiscovery.server)
        .timeout(FirestoreDiscovery.deadline);
    _requireConfirmed(reads.metadata);
    final names = await namesRead;
    final lastRead = {
      for (final row in reads.docs) row.id: row.data()['seenAt'] as Timestamp,
    };
    return ContentPage(
      found.docs.map((row) {
        final data = row.data();
        final author = data['lastAuthor'] as String;
        final other = handles[row.id]!;
        final Timestamp timestamp = data['updatedAt'] as Timestamp;
        final seen = lastRead[row.id];
        return DirectThread(
          row.id,
          other,
          timestamp,
          name: names[other],
          unread:
              author != profile &&
              (seen == null || seen.compareTo(timestamp) < 0),
        );
      }).toList(),
      cursor: found.docs.length == pageSize ? found.docs.last : null,
    );
  }

  Query<Data> _ordered(String thread) =>
      _messages(thread)
          .orderBy('createdAt', descending: true)
          .orderBy(FieldPath.documentId, descending: true);

  Stream<ContentPage<DirectMessage>?> watch(String thread) => _ordered(thread)
      .limit(pageSize)
      .snapshots(includeMetadataChanges: true)
      .where((snapshot) => !snapshot.metadata.hasPendingWrites)
      .map(
        (snapshot) =>
            snapshot.metadata.isFromCache ? null : _readMessages(snapshot),
      );

  Future<ContentPage<DirectMessage>> older(String thread, Object cursor) async {
    final snapshot = await _ordered(thread)
        .startAfterDocument(cursor as DocumentSnapshot<Data>)
        .limit(pageSize)
        .get(FirestoreDiscovery.server)
        .timeout(FirestoreDiscovery.deadline);
    _requireConfirmed(snapshot.metadata);
    return _readMessages(snapshot);
  }

  ContentPage<DirectMessage> _readMessages(QuerySnapshot<Data> snapshot) =>
      ContentPage(
        snapshot.docs.map((row) {
          final data = row.data();
          final post = data['postId'] as String;
          return DirectMessage(
            row.id,
            data['authorId'] as String,
            data['body'] as String,
            post.isEmpty ? null : post,
            data['createdAt'] as Timestamp,
          );
        }).toList(),
        cursor: snapshot.docs.length == pageSize ? snapshot.docs.last : null,
      );

  DirectDraft draft(String other, String text, String? post) =>
      (id: _messages(threadId(other)).doc().id, text: text.trim(), post: post);

  Future<void> send(String other, DirectDraft draft) {
    if (utf8.encode(draft.text).length > maxBytes ||
        (draft.text.isEmpty && draft.post == null)) {
      throw ArgumentError('Invalid message body');
    }
    final thread = threadId(other);
    final parent = _thread(thread);
    final entry = _messages(thread).doc(draft.id);
    final attachment = draft.post ?? '';
    return discovery.db.runTransaction<void>(
      (transaction) async {
        final existing = await transaction.get(parent);
        if (existing.exists) {
          final sent = (await transaction.get(entry)).data();
          if (sent != null) {
            if (sent['authorId'] == profile &&
                sent['body'] == draft.text &&
                sent['postId'] == attachment) {
              return;
            }
            throw StateError('Message request already used');
          }
        }
        transaction.set(parent, {
          'participants': thread.split('~'),
          'lastMessageId': draft.id,
          'lastAuthor': profile,
          'updatedAt': FieldValue.serverTimestamp(),
        });
        transaction.set(entry, {
          'authorId': profile,
          'body': draft.text,
          'postId': attachment,
          'createdAt': FieldValue.serverTimestamp(),
        });
      },
      timeout: const Duration(seconds: 10),
      maxAttempts: 3,
    );
  }

  Future<void> markRead(String thread, DirectMessage latest) {
    final marker = _reads.doc(thread);
    return discovery.db.runTransaction<void>(
      (transaction) async {
        final current =
            (await transaction.get(marker)).data()?['seenAt'] as Timestamp?;
        if (current != null && current.compareTo(latest.createdAt) >= 0) return;
        transaction.set(marker, {
          'messageId': latest.id,
          'seenAt': latest.createdAt,
        });
      },
      timeout: FirestoreDiscovery.deadline,
      maxAttempts: 3,
    );
  }

  void _requireConfirmed(SnapshotMetadata metadata) {
    if (metadata.isFromCache || metadata.hasPendingWrites) {
      throw StateError('Inbox requires a current server response');
    }
  }
}
