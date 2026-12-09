import 'package:cloud_firestore/cloud_firestore.dart';

import 'repository.dart';

typedef MemberDirectoryEntry = ({String handle, String name});

class MemberDirectory {
  const MemberDirectory(this.discovery);

  final FirestoreDiscovery discovery;
  static final _profilePattern = RegExp(r'^[a-z0-9][a-z0-9-]{0,47}$');

  Future<ContentPage<MemberDirectoryEntry>> search(
    String filter, {
    Object? cursor,
    int pageSize = 12,
  }) async {
    final text = filter.trim().toLowerCase();
    final byHandle = text.startsWith('@');
    final prefix = byHandle ? text.substring(1) : text;
    if (byHandle && prefix.isNotEmpty && !_profilePattern.hasMatch(prefix)) {
      return const ContentPage([]);
    }
    final field = byHandle ? FieldPath.documentId : 'lookupName';
    var request = discovery.db
        .collection('recipientDirectory')
        .where('active', isEqualTo: true);
    if (!discovery.fixture) {
      request = request.where('userAccount', isEqualTo: true);
    }
    request = request.orderBy(field);
    if (prefix.isNotEmpty) {
      request = request.startAt([prefix]);
      final end = _nextPrefix(prefix);
      if (end != null) request = request.endBefore([end]);
    }
    if (cursor case (
      final String expected,
      final DocumentSnapshot<Data> anchor,
    )) {
      if (expected != 'profiles-v1') {
        throw StateError('Recipient directory has changed');
      }
      request = request.startAfterDocument(anchor);
    }
    final snapshot = await request
        .limit(pageSize)
        .get(FirestoreDiscovery.server)
        .timeout(FirestoreDiscovery.deadline);
    _requireConfirmed(snapshot.metadata);
    return ContentPage(
      [
        for (final row in snapshot.docs)
          if (row.id != discovery.profileId)
            (handle: row.id, name: row.data()['name'] as String),
      ],
      cursor: snapshot.docs.length == pageSize
          ? ('profiles-v1', snapshot.docs.last)
          : null,
    );
  }

  static String? _nextPrefix(String prefix) {
    final scalars = prefix.runes.toList();
    while (scalars.isNotEmpty) {
      final last = scalars.removeLast();
      if (last < 0x10ffff) {
        return String.fromCharCodes([
          ...scalars,
          last == 0xd7ff ? 0xe000 : last + 1,
        ]);
      }
    }
    return null;
  }

  Future<Map<String, String>> names(Set<String> handles) async {
    try {
      var request = discovery.db
          .collection('recipientDirectory')
          .where('active', isEqualTo: true)
          .where(FieldPath.documentId, whereIn: handles.toList());
      if (!discovery.fixture) {
        request = request.where('userAccount', isEqualTo: true);
      }
      final names = await request
          .limit(12)
          .get(FirestoreDiscovery.server)
          .timeout(const Duration(seconds: 3));
      _requireConfirmed(names.metadata);
      return {
        for (final row in names.docs) row.id: row.data()['name'] as String,
      };
    } catch (_) {
      // Handles remain available from the confirmed conversation page.
      return const {};
    }
  }

  void _requireConfirmed(SnapshotMetadata metadata) {
    if (metadata.isFromCache || metadata.hasPendingWrites) {
      throw StateError('Member directory requires a current server response');
    }
  }
}
