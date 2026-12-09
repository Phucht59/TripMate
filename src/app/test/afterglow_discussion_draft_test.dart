import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tripmate/features/social/discussion.dart';

void main() {
  const owner = (uid: 'owner', post: 'post-1');
  const other = (uid: 'other', post: 'post-1');

  test(
    'uncertain comment retries reuse the same id and preserve account drafts',
    () async {
      final container = ProviderContainer(
        overrides: [commentDraftsProvider.overrideWith(CommentDrafts.new)],
      );
      addTearDown(container.dispose);
      final drafts = container.read(commentDraftsProvider.notifier);
      drafts.edit(owner, '  A quiet walk  ');
      drafts.edit(other, 'Different account');
      final pending = Completer<void>();
      final attempted = <(String, String)>[];
      var ids = 0;
      final first = drafts.send(owner, () => 'id-${++ids}', (id, body) {
        attempted.add((id, body));
        return pending.future;
      });
      expect(container.read(commentDraftsProvider)[owner]?.busy, isTrue);
      drafts.edit(owner, 'Cannot replace a pending request');
      pending.completeError(StateError('network outcome unknown'));
      await first;
      expect(container.read(commentDraftsProvider)[owner]?.pending?.id, 'id-1');
      expect(
        container.read(commentDraftsProvider)[other]?.text,
        'Different account',
      );
      await drafts.send(
        owner,
        () => 'id-${++ids}',
        (id, body) async => attempted.add((id, body)),
      );
      expect(ids, 1);
      expect(attempted, [('id-1', 'A quiet walk'), ('id-1', 'A quiet walk')]);
      expect(container.read(commentDraftsProvider)[owner]?.text, isEmpty);
      expect(container.read(commentDraftsProvider)[owner]?.pending, isNull);
    },
  );

  test('denied comments retain editable text and session disposal ignores completion', () async {
    final container = ProviderContainer(
      overrides: [commentDraftsProvider.overrideWith(CommentDrafts.new)],
    );
    final drafts = container.read(commentDraftsProvider.notifier);
    drafts.edit(owner, 'Keep this draft');
    await drafts.send(
      owner,
      () => 'id-1',
      (_, _) async =>
          throw FirebaseException(plugin: 'test', code: 'permission-denied'),
    );
    expect(container.read(commentDraftsProvider)[owner]?.pending, isNull);
    expect(
      container.read(commentDraftsProvider)[owner]?.text,
      'Keep this draft',
    );
    drafts.edit(owner, 'Edited after denial');
    final pending = Completer<void>();
    final future = drafts.send(owner, () => 'id-2', (_, _) => pending.future);
    container.dispose();
    pending.complete();
    await future;
  });
}
