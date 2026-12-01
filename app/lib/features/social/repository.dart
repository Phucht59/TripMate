import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../discovery/repository.dart';
import '../offline/package.dart';

final socialProvider = Provider<SocialRepository?>((ref) => null);
final socialRefreshProvider = NotifierProvider<SocialRefresh, int>(
  SocialRefresh.new,
);

class SocialRefresh extends Notifier<int> {
  @override
  int build() => 0;
  void changed() => state++;
}

class SocialCommand {
  const SocialCommand(this.id, this.kind, this.payload, this.issuedAt);

  final String id;
  final String kind;
  final Data payload;
  final int issuedAt;

  Data get record => {
    'status': 'pending',
    'kind': kind,
    'issuedAt': issuedAt,
    'payload': payload,
  };
}

abstract interface class SocialRepository {
  SocialCommand begin(String kind, Data payload);
  Future<Data> submit(SocialCommand command);
}

class FirestoreSocial implements SocialRepository {
  const FirestoreSocial(this.db, this.uid);
  final FirebaseFirestore db;
  final String uid;
  CollectionReference<Data> get queue =>
      db.collection('users/$uid/socialIntents');

  @override
  SocialCommand begin(String kind, Data payload) => SocialCommand(
    queue.doc().id,
    kind,
    payload,
    DateTime.now().millisecondsSinceEpoch,
  );

  @override
  Future<Data> submit(SocialCommand command) async {
    final target = queue.doc(command.id);
    final expected = preparedDigest(command.record);
    Data? completed(Data? value) {
      if (value == null) return null;
      if (value['status'] == 'pending') {
        return preparedDigest(value) == expected
            ? null
            : const {'status': 'rejected', 'code': 'conflict'};
      }
      return value['inputDigest'] == expected
          ? value
          : const {'status': 'rejected', 'code': 'conflict'};
    }

    try {
      final existing = await db
          .runTransaction(
            (transaction) async {
              final current = (await transaction.get(target)).data();
              if (current != null) return completed(current);
              if (DateTime.now().millisecondsSinceEpoch - command.issuedAt >
                  15 * 60000) {
                return const <String, dynamic>{
                  'status': 'rejected',
                  'code': 'expired',
                };
              }
              transaction.set(target, command.record);
              return null;
            },
            timeout: const Duration(seconds: 6),
            maxAttempts: 2,
          )
          .timeout(const Duration(seconds: 8));
      if (existing != null) return existing;
      return (await target
          .snapshots(includeMetadataChanges: true)
          .where(
            (snapshot) =>
                !snapshot.metadata.hasPendingWrites &&
                !snapshot.metadata.isFromCache,
          )
          .map((snapshot) => completed(snapshot.data()))
          .firstWhere((result) => result != null)
          .timeout(const Duration(seconds: 10)))!;
    } on FirebaseException catch (error) {
      if (['permission-denied', 'unauthenticated'].contains(error.code)) {
        return const {'status': 'rejected', 'code': 'denied'};
      }
    } catch (_) {
      // Keep the command identity to reconcile an uncertain result.
    }
    return const {'status': 'unknown'};
  }
}

String publicationMessage(Object? code) => switch (code) {
  'conflict' => 'The post changed. Open its current version before editing.',
  'source-changed' =>
    'The trip or source changed. Select the current trip and preview again.',
  'source-unavailable' =>
    'A selected place, guide or activity is no longer eligible.',
  'denied' => 'Publication access is unavailable.',
  'expired' ||
  'preview-required' => 'The approval expired. Review a new preview.',
  _ => 'This request could not be approved. Review the draft.',
};
