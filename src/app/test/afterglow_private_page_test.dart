import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:tripmate/features/discovery/repository.dart';

void main() {
  const id = 'story-abcdefghijklmnopqrst';
  const pointer = (id: id, version: 'v1');
  ContentCard card(Map<String, dynamic> extra) =>
      ContentCard(const ContentRef(ContentKind.post, id), {
        'title': 'Private fixture',
        'authorId': 'mira',
        'audience': 'private',
        'status': 'published',
        'releaseId': 'fixture',
        'version': 'v1',
        ...extra,
      });

  test(
    'private page keeps only matching owner, release, audience and version',
    () async {
      for (final change in [
        <String, dynamic>{},
        {'authorId': 'other'},
        {'audience': 'members'},
        {'status': 'removed'},
        {'releaseId': 'other'},
        {'version': 'v2'},
      ]) {
        final result = await readPrivateStoryPage(
          ownerProfile: 'mira',
          release: 'fixture',
          pointers: [pointer],
          readRelease: () async => 'fixture',
          readPost: (_) async => card(change),
        );
        expect(result.length, change.isEmpty ? 1 : 0);
      }
    },
  );

  test(
    'private page rejects a release change during an asynchronous read',
    () async {
      final post = Completer<ContentCard?>();
      var release = 'fixture';
      final result = readPrivateStoryPage(
        ownerProfile: 'mira',
        release: release,
        pointers: [pointer],
        readRelease: () async => release,
        readPost: (_) => post.future,
      );
      await Future<void>.delayed(Duration.zero);
      release = 'other';
      post.complete(card({}));
      await expectLater(result, throwsA(isA<StaleFeed>()));
    },
  );

  test('private page rejects duplicate and oversized pointer pages', () async {
    await expectLater(
      readPrivateStoryPage(
        ownerProfile: 'mira',
        release: 'fixture',
        pointers: [pointer, pointer],
        readRelease: () async => 'fixture',
        readPost: (_) async => null,
      ),
      throwsA(isA<StaleFeed>()),
    );
    await expectLater(
      readPrivateStoryPage(
        ownerProfile: 'mira',
        release: 'fixture',
        pointers: [
          for (var index = 0; index < 13; index++)
            (id: 'story-$index', version: 'v1'),
        ],
        readRelease: () async => 'fixture',
        readPost: (_) async => null,
      ),
      throwsA(isA<StaleFeed>()),
    );
  });
}
