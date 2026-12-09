import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/local_commands.dart';
import '../discovery/repository.dart';

final socialProvider = Provider<SocialRepository?>((ref) => null);
final socialRefreshProvider = NotifierProvider<SocialRefresh, int>(
  SocialRefresh.new,
);
final followingRefreshProvider = NotifierProvider<SocialRefresh, int>(
  SocialRefresh.new,
);

class SocialRefresh extends Notifier<int> {
  @override
  int build() => 0;
  void changed() => state++;
}

typedef SocialCommand = LocalCommand;
typedef SocialRepository = LocalCommands;

class FirestoreSocial extends FirestoreCommands {
  const FirestoreSocial(FirebaseFirestore db, String uid)
    : super(db, uid, 'socialIntents');

  Future<Data?> guideDraft() => _draft('guideDrafts');

  Future<Data?> storyDraft() => _draft('storyDrafts');

  Future<Data?> _draft(String collection) async {
    final result = await db
        .doc('users/$uid/$collection/current')
        .get(const GetOptions(source: Source.server))
        .timeout(const Duration(seconds: 6));
    if (result.metadata.isFromCache || result.metadata.hasPendingWrites) {
      throw StateError('A current draft could not be verified.');
    }
    return result.data();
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
