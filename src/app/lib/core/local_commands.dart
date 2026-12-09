import 'dart:async';
import 'dart:convert';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:crypto/crypto.dart';

import '../features/discovery/repository.dart';
import '../features/trips/editing.dart';

String _digest(Data data) =>
    sha256.convert(utf8.encode(canonicalEdit(data))).toString();

class LocalCommand {
  const LocalCommand(this.id, this.kind, this.payload, this.issuedAt);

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

abstract interface class LocalCommands {
  LocalCommand begin(String kind, Data payload);
  Future<Data> submit(LocalCommand command);
}

class FirestoreCommands implements LocalCommands {
  const FirestoreCommands(this.db, this.uid, this.group);
  final String group;
  final FirebaseFirestore db;
  final String uid;
  CollectionReference<Data> get queue => db.collection('users/$uid/$group');

  @override
  LocalCommand begin(String kind, Data payload) => LocalCommand(
    queue.doc().id,
    kind,
    payload,
    DateTime.now().millisecondsSinceEpoch,
  );

  @override
  Future<Data> submit(LocalCommand command) async {
    final target = queue.doc(command.id);
    final expected = _digest(command.record);
    Data? completed(Data? value) {
      if (value == null) return null;
      if (value['status'] == 'pending') {
        return _digest(value) == expected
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
    // A listener can miss or delay a terminal snapshot while other listeners
    // lose access as a result of the same command. Recheck the exact command
    // on the server before reporting uncertainty; never accept cached data.
    try {
      final snapshot = await target
          .get(const GetOptions(source: Source.server))
          .timeout(const Duration(seconds: 6));
      if (!snapshot.metadata.isFromCache &&
          !snapshot.metadata.hasPendingWrites) {
        final result = completed(snapshot.data());
        if (result != null) return result;
      }
    } catch (_) {
      // The original operation can still be checked using the same ID.
    }
    return const {'status': 'unknown'};
  }
}
