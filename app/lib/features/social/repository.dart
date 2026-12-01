import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/local_commands.dart';

final socialProvider = Provider<SocialRepository?>((ref) => null);
final socialRefreshProvider = NotifierProvider<SocialRefresh, int>(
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
