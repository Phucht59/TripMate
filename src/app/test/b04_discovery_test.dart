import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tripmate/app/shell.dart';
import 'package:tripmate/features/discovery/repository.dart';
import 'package:tripmate/features/discovery/afterglow_media.dart';
import 'package:tripmate/features/discovery/screens.dart';

const oldGuide = ContentRef(ContentKind.guide, 'lanes', version: 'v1');
const guide = ContentRef(ContentKind.guide, 'lanes', version: 'v2');
const place = ContentRef(ContentKind.place, 'amber');
const post = ContentRef(ContentKind.post, 'morning');
const guideCard = ContentCard(guide, {
  'name': 'Lanes and lanterns',
  'description': 'One quiet walk.',
  'destinationId': 'porto',
  'days': [
    {
      'name': 'Around the quay',
      'stops': ['amber'],
    },
  ],
});
const placeCard = ContentCard(place, {
  'name': 'Amber Quay',
  'category': 'Waterfront',
  'destinationId': 'porto',
  'description': 'Sheltered water.',
});
const postCard = ContentCard(post, {
  'title': 'Morning on the quay',
  'body': 'A short walk.',
  'authorId': 'mira',
  'attachment': {'kind': 'place', 'id': 'amber'},
});

class QueuedSavedDiscovery extends FakeDiscovery {
  final pendingWrites = <Completer<void>>[];

  @override
  Future<void> setSaved(ContentRef ref, bool saved) async {
    final pending = Completer<void>();
    pendingWrites.add(pending);
    await pending.future;
    await super.setSaved(ref, saved);
  }
}

class WatchedSavedDiscovery extends FakeDiscovery
    implements SavedWatchRepository, MembershipWatchRepository {
  final watches = <StreamController<bool>>[];
  final membershipWatches = <StreamController<bool>>[];
  int activeMembershipWatches = 0;

  @override
  Stream<bool> watchSaved(ContentRef ref) {
    final watch = StreamController<bool>();
    watches.add(watch);
    return watch.stream;
  }

  @override
  Stream<bool> watchMembershipAccess() {
    late StreamController<bool> watch;
    watch = StreamController<bool>.broadcast(
      onListen: () => activeMembershipWatches++,
      onCancel: () => activeMembershipWatches--,
    );
    membershipWatches.add(watch);
    return watch.stream;
  }
}

class WatchedPostDiscovery extends FakeDiscovery
    implements PostAccessRepository {
  final access = StreamController<PostAccessSnapshot>.broadcast();
  final requests = <Completer<TargetResult>>[];

  @override
  Stream<PostAccessSnapshot> watchPostAccess(String id) => access.stream;

  @override
  Future<TargetResult> resolve(ContentRef ref) {
    if (ref.kind != ContentKind.post) return super.resolve(ref);
    final request = Completer<TargetResult>();
    requests.add(request);
    return request.future;
  }
}

class SavedGateDiscovery extends FakeDiscovery implements PostAccessRepository {
  final access = StreamController<PostAccessSnapshot>.broadcast();
  static const card = ContentCard(post, {
    'title': 'Protected saved story',
    'authorId': 'mira',
    'version': 'v1',
  });

  @override
  Stream<PostAccessSnapshot> watchPostAccess(String id) => access.stream;

  @override
  Future<ContentPage<SavedItem>> bookmarks({
    ContentKind? kind,
    Object? cursor,
  }) async => const ContentPage([
    SavedItem(post, TargetResult(TargetStatus.available, card: card)),
  ]);
}

class DelayedUnsaveDiscovery extends FakeDiscovery {
  final pending = Completer<void>();
  @override
  Future<void> setSaved(ContentRef ref, bool saved) => pending.future;
}

class DelayedSavedDiscovery extends FakeDiscovery {
  final pending = Completer<ContentPage<SavedItem>>();
  @override
  Future<ContentPage<SavedItem>> bookmarks({
    ContentKind? kind,
    Object? cursor,
  }) => pending.future;
}

class DelayedFeedDiscovery extends FakeDiscovery {
  final pending = Completer<ContentPage<ContentCard>>();
  @override
  Future<ContentPage<ContentCard>> posts({String? author, Object? cursor}) =>
      pending.future;
}

class QueuedFeedDiscovery extends FakeDiscovery {
  final requests = <Completer<ContentPage<ContentCard>>>[];

  @override
  Future<ContentPage<ContentCard>> posts({String? author, Object? cursor}) {
    final request = Completer<ContentPage<ContentCard>>();
    requests.add(request);
    return request.future;
  }
}

class CountingFeedDiscovery extends FakeDiscovery {
  final reads = <String, int>{};
  static const second = ContentCard(ContentRef(ContentKind.post, 'second'), {
    'title': 'Second story',
    'authorId': 'theo',
  });

  @override
  Future<ContentPage<ContentCard>> posts({
    String? author,
    Object? cursor,
  }) async => const ContentPage([postCard, second]);

  @override
  Future<bool> isSaved(ContentRef ref) {
    reads.update(ref.key, (value) => value + 1, ifAbsent: () => 1);
    return super.isSaved(ref);
  }
}

class DeferredGridDiscovery extends FakeDiscovery {
  final writes = <Completer<void>>[];
  final reads = <(String, Completer<bool>)>[];
  bool deferReads = false;

  @override
  Future<bool> isSaved(ContentRef ref) {
    if (!deferReads) return super.isSaved(ref);
    final result = Completer<bool>();
    reads.add((ref.key, result));
    return result.future;
  }

  @override
  Future<void> setSaved(ContentRef ref, bool value) async {
    final write = Completer<void>();
    writes.add(write);
    await write.future;
    if (value) {
      saves.add(ref);
    } else {
      saves.removeWhere((entry) => entry.key == ref.key);
    }
  }
}

class DelayedProfileDiscovery extends FakeDiscovery {
  final oldProfile = Completer<Data?>();
  final requestedAuthors = <String?>[];
  @override
  Future<Data?> profile(String id) => id == 'mira'
      ? oldProfile.future
      : Future.value({'name': 'Theo New', 'bio': 'New profile'});
  @override
  Future<ContentPage<ContentCard>> posts({
    String? author,
    Object? cursor,
  }) async {
    requestedAuthors.add(author);
    return const ContentPage([]);
  }
}

class FakeDiscovery implements DiscoveryRepository {
  final List<ContentRef> saves = [];
  Future<Catalog>? catalogOverride;
  bool withdrawn = false;

  @override
  String get profileId => 'mira';

  @override
  Future<Catalog> catalog() =>
      catalogOverride ??
      Future.value(
        const Catalog(
          [
            {
              'id': 'porto',
              'name': 'Porto Vela',
              'area': 'Amber Coast',
              'description': 'Fictional harbor.',
            },
          ],
          [placeCard],
          [guideCard],
        ),
      );

  @override
  Future<ContentPage<SavedItem>> bookmarks({
    ContentKind? kind,
    Object? cursor,
  }) async => ContentPage([
    for (final entry in saves)
      if (kind == null || kind == entry.kind)
        SavedItem(entry, await resolve(entry)),
  ]);

  @override
  Future<bool> isSaved(ContentRef ref) async =>
      saves.any((item) => item.key == ref.key);

  @override
  Future<ContentPage<ContentCard>> posts({
    String? author,
    Object? cursor,
  }) async => ContentPage(withdrawn ? [] : [postCard]);

  @override
  Future<Data?> profile(String id) async => id == 'mira' ? profileData : null;

  static const profileData = {'name': 'Mira Vale', 'bio': 'Exploring by foot.'};

  @override
  Future<TargetResult> resolve(ContentRef ref) async {
    if (ref.key == oldGuide.key) {
      return const TargetResult(TargetStatus.superseded, card: guideCard);
    }
    if (ref.key == guide.key) {
      return const TargetResult(TargetStatus.available, card: guideCard);
    }
    if (ref.key == place.key) {
      return const TargetResult(TargetStatus.available, card: placeCard);
    }
    if (ref.key == post.key && !withdrawn) {
      return const TargetResult(
        TargetStatus.available,
        card: postCard,
        author: profileData,
      );
    }
    return const TargetResult(TargetStatus.unavailable);
  }

  @override
  Future<void> setSaved(ContentRef ref, bool saved) async {
    if (saved && !await isSaved(ref)) saves.add(ref);
    if (!saved) saves.removeWhere((entry) => entry.key == ref.key);
  }

  @override
  Future<void> withdrawPost(String id) async => withdrawn = true;
}

class WatchedFeedDiscovery extends FakeDiscovery
    implements PostFeedWatchRepository {
  final watches = <StreamController<ContentPage<ContentCard>>>[];
  final followingWatches = <StreamController<ContentPage<ContentCard>>>[];
  int activeWatches = 0;
  int activeFollowingWatches = 0;

  @override
  Stream<ContentPage<ContentCard>> watchPosts() {
    late final StreamController<ContentPage<ContentCard>> watch;
    watch = StreamController<ContentPage<ContentCard>>.broadcast(
      onListen: () => activeWatches++,
      onCancel: () => activeWatches--,
    );
    watches.add(watch);
    return watch.stream;
  }

  @override
  Stream<ContentPage<ContentCard>> watchFollowingPosts() {
    late final StreamController<ContentPage<ContentCard>> watch;
    watch = StreamController<ContentPage<ContentCard>>.broadcast(
      onListen: () => activeFollowingWatches++,
      onCancel: () => activeFollowingWatches--,
    );
    followingWatches.add(watch);
    return watch.stream;
  }
}

class PagedDestinationDiscovery extends FakeDiscovery {
  @override
  Future<ContentPage<ContentCard>> posts({
    String? author,
    Object? cursor,
  }) async => cursor == null
      ? const ContentPage([], cursor: 'older')
      : const ContentPage([postCard]);

  @override
  Future<TargetResult> resolve(ContentRef ref) async => ref.key == post.key
      ? TargetResult(
          TargetStatus.available,
          card: ContentCard(post, {
            ...postCard.data,
            'attachment': {'kind': 'place', 'id': 'amber', 'version': ''},
          }),
        )
      : super.resolve(ref);
}

class InterruptedDestinationDiscovery extends PagedDestinationDiscovery {
  int attempts = 0;
  @override
  Future<ContentPage<ContentCard>> posts({
    String? author,
    Object? cursor,
  }) async {
    if (cursor == null) return const ContentPage([postCard], cursor: 'older');
    if (attempts++ == 0) throw StateError('offline');
    return const ContentPage([]);
  }
}

class DestinationRetryDiscovery extends FakeDiscovery {
  DestinationRetryDiscovery(this.firstError);
  final Object firstError;
  int catalogReads = 0;
  int postReads = 0;

  @override
  Future<Catalog> catalog() {
    catalogReads++;
    return super.catalog();
  }

  @override
  Future<ContentPage<ContentCard>> posts({String? author, Object? cursor}) {
    postReads++;
    if (postReads == 1) return Future.error(firstError);
    return super.posts(author: author, cursor: cursor);
  }

  @override
  Future<TargetResult> resolve(ContentRef ref) async {
    if (ref.key == post.key) {
      return TargetResult(
        TargetStatus.available,
        card: ContentCard(post, {
          ...postCard.data,
          'attachment': {'kind': 'place', 'id': 'amber', 'version': ''},
        }),
        author: FakeDiscovery.profileData,
      );
    }
    return super.resolve(ref);
  }
}

class ProfileGuideDiscovery extends FakeDiscovery
    implements ProfileGuidesRepository {
  final requests = <(String?, Object?)>[];
  @override
  Future<ContentPage<ContentCard>> guidePosts({
    String? author,
    Object? cursor,
  }) async {
    requests.add((author, cursor));
    return cursor == null
        ? const ContentPage([
            ContentCard(ContentRef(ContentKind.post, 'guide-one'), {
              'title': 'First authored guide',
              'authorId': 'mira',
              'publicationKind': 'guide',
            }),
          ], cursor: 'next')
        : const ContentPage([
            ContentCard(ContentRef(ContentKind.post, 'guide-two'), {
              'title': 'Second authored guide',
              'authorId': 'mira',
              'publicationKind': 'guide',
            }),
          ]);
  }
}

Future<void> start(
  WidgetTester tester,
  FakeDiscovery repo, {
  double width = 390,
}) async {
  tester.view.devicePixelRatio = 1;
  tester.view.physicalSize = Size(width, 850);
  addTearDown(tester.view.resetDevicePixelRatio);
  addTearDown(tester.view.resetPhysicalSize);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [discoveryProvider.overrideWithValue(repo)],
      child: const TripMateShellApp(),
    ),
  );
  await tester.pumpAndSettle();
}

Future<void> tapText(WidgetTester tester, String label) async {
  final finder = find.text(label).last;
  await tester.ensureVisible(finder);
  await tester.tap(finder);
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('Community feed follows live server pages while visible', (
    tester,
  ) async {
    final repo = WatchedFeedDiscovery();
    addTearDown(() async {
      for (final watch in repo.watches) {
        if (!watch.isClosed) await watch.close();
      }
      for (final watch in repo.followingWatches) {
        if (!watch.isClosed) await watch.close();
      }
    });
    var visible = true;
    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          home: StatefulBuilder(
            builder: (context, update) => Scaffold(
              body: Column(
                children: [
                  TextButton(
                    onPressed: () => update(() => visible = !visible),
                    child: const Text('Toggle feed visibility'),
                  ),
                  Expanded(
                    child: CommunityVisibility(
                      visible,
                      child: CommunityScreen(repo),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(repo.watches, hasLength(1));
    expect(repo.activeWatches, 1);

    const original = ContentCard(ContentRef(ContentKind.post, 'live-story'), {
      'title': 'Original live story',
      'body': 'First version.',
      'authorId': 'mira',
    });
    repo.watches.single.add(const ContentPage([original]));
    await tester.pumpAndSettle();
    expect(find.text('Original live story'), findsOneWidget);

    const edited = ContentCard(ContentRef(ContentKind.post, 'live-story'), {
      'title': 'Updated live story',
      'body': 'Edited version.',
      'authorId': 'mira',
    });
    repo.watches.single.add(const ContentPage([edited]));
    await tester.pumpAndSettle();
    expect(find.text('Updated live story'), findsOneWidget);
    expect(find.text('Original live story'), findsNothing);

    await tester.tap(find.text('Toggle feed visibility'));
    await tester.pump();
    await tester.pump();
    expect(repo.activeWatches, 0);
    expect(repo.activeFollowingWatches, 0);
    await tester.tap(find.text('Toggle feed visibility'));
    await tester.pump();
    await tester.pump();
    expect(repo.watches, hasLength(2));
    expect(repo.activeWatches, 1);
    await tester.pumpWidget(const SizedBox.shrink());
  });

  testWidgets('profile guides use the author scope and next cursor', (
    tester,
  ) async {
    final repo = ProfileGuideDiscovery();
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(1440, 900);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.view.resetPhysicalSize);
    final router = GoRouter(
      initialLocation: '/profile/mira?tab=guides',
      routes: [
        GoRoute(
          path: '/profile/:id',
          builder: (_, state) => Scaffold(
            body: CommunityScreen(
              repo,
              author: state.pathParameters['id'],
              profilePage: true,
              profileTab: state.uri.queryParameters['tab'],
            ),
          ),
        ),
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(
      ProviderScope(child: MaterialApp.router(routerConfig: router)),
    );
    await tester.pumpAndSettle();
    expect(find.text('First authored guide'), findsOneWidget);
    expect(repo.requests, [('mira', null)]);
    await tapText(tester, 'Load more guides');
    expect(find.text('First authored guide'), findsOneWidget);
    expect(find.text('Second authored guide'), findsOneWidget);
    expect(repo.requests, [('mira', null), ('mira', 'next')]);
    await tester.tap(find.byTooltip('Refresh profile'));
    await tester.pumpAndSettle();
    expect(repo.requests.last, ('mira', null));
    expect(find.text('Second authored guide'), findsNothing);
  });

  testWidgets('saved story rechecks access when Community returns', (
    tester,
  ) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(1440, 900);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.view.resetPhysicalSize);
    final repo = SavedGateDiscovery();
    addTearDown(repo.access.close);
    var active = true;
    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          home: StatefulBuilder(
            builder: (context, update) => Scaffold(
              body: Column(
                children: [
                  TextButton(
                    onPressed: () => update(() => active = !active),
                    child: const Text('Toggle visibility'),
                  ),
                  Expanded(
                    child: CommunityVisibility(
                      active,
                      child: CommunityScreen(
                        repo,
                        author: 'mira',
                        profilePage: true,
                        profileTab: 'saved',
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
    await tester.pump();
    await tester.pump();
    expect(repo.access.hasListener, isTrue);
    expect(find.text('Protected saved story'), findsNothing);
    repo.access.add((version: 'v1:1', authoritative: true));
    await tester.pumpAndSettle();
    expect(find.text('Protected saved story'), findsOneWidget);
    await tester.tap(find.text('Toggle visibility'));
    await tester.pump();
    await tester.pump();
    expect(repo.access.hasListener, isFalse);
    expect(find.text('Protected saved story'), findsNothing);
    repo.access.add((version: 'v1:2', authoritative: true));
    await tester.pump();
    await tester.tap(find.text('Toggle visibility'));
    await tester.pump();
    await tester.pump();
    expect(repo.access.hasListener, isTrue);
    expect(find.text('Protected saved story'), findsNothing);
    repo.access.add((version: null, authoritative: true));
    await tester.pumpAndSettle();
    expect(find.text('Protected saved story'), findsNothing);
    expect(find.text('Saved story unavailable'), findsOneWidget);
  });

  test('saved page shares author reads and preserves bookmark order', () async {
    final first = Completer<TargetResult>();
    final second = Completer<TargetResult>();
    final refs = [
      const ContentRef(ContentKind.post, 'first'),
      const ContentRef(ContentKind.post, 'second'),
    ];
    var profileReads = 0;
    final result = readSavedTargets(
      refs,
      identity: (release: 'r1', digest: 'd1'),
      readIdentity: () async => (release: 'r1', digest: 'd1'),
      readProfile: (_) async {
        profileReads++;
        return {'name': 'Author'};
      },
      resolve: (ref, readProfile) async {
        await readProfile('same-author');
        return ref.id == 'first' ? first.future : second.future;
      },
    );
    await Future<void>.delayed(Duration.zero);
    expect(profileReads, 1);
    second.complete(const TargetResult(TargetStatus.unavailable));
    first.complete(const TargetResult(TargetStatus.available));
    expect((await result).map((item) => item.ref.id), ['first', 'second']);
  });

  test('saved page rejects a catalog change during resolution', () async {
    final pending = Completer<TargetResult>();
    var identity = (release: 'r1', digest: 'd1');
    final result = readSavedTargets(
      [const ContentRef(ContentKind.post, 'first')],
      identity: identity,
      readIdentity: () async => identity,
      readProfile: (_) async => null,
      resolve: (_, _) => pending.future,
    );
    identity = (release: 'r2', digest: 'd2');
    pending.complete(const TargetResult(TargetStatus.available));
    await expectLater(result, throwsA(isA<StaleFeed>()));
  });

  testWidgets(
    'post page hides stale content and stops watching when inactive',
    (tester) async {
      final repo = WatchedPostDiscovery();
      addTearDown(repo.access.close);
      var active = true;
      await tester.pumpWidget(
        ProviderScope(
          child: MaterialApp(
            home: StatefulBuilder(
              builder: (context, update) => Scaffold(
                body: Column(
                  children: [
                    TextButton(
                      onPressed: () => update(() => active = !active),
                      child: const Text('Toggle community'),
                    ),
                    Expanded(
                      child: CommunityVisibility(
                        active,
                        child: PostPage(repo, post.id),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      );
      await tester.pump();
      expect(repo.access.hasListener, isTrue);
      expect(find.text('Verifying post access'), findsOneWidget);
      await tester.pump(const Duration(seconds: 12));
      expect(find.text('Could not verify post access'), findsOneWidget);
      await tester.tap(find.text('Retry'));
      await tester.pump();
      expect(find.text('Verifying post access'), findsOneWidget);
      repo.access.add((version: 'v1', authoritative: true));
      await tester.pump();
      expect(repo.requests, hasLength(1));
      repo.access.add((version: 'v1', authoritative: false));
      repo.requests.first.complete(
        const TargetResult(
          TargetStatus.available,
          card: postCard,
          author: FakeDiscovery.profileData,
        ),
      );
      await tester.pump();
      expect(find.text('Verifying post access'), findsOneWidget);
      expect(find.text(postCard.title), findsNothing);
      repo.access.add((version: 'v2', authoritative: true));
      await tester.pump();
      expect(repo.requests, hasLength(2));
      repo.requests.last.complete(
        const TargetResult(
          TargetStatus.available,
          card: postCard,
          author: FakeDiscovery.profileData,
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text(postCard.title), findsWidgets);
      await tester.tap(find.text('Toggle community'));
      await tester.pump();
      expect(repo.access.hasListener, isFalse);
      expect(find.text(postCard.title), findsNothing);
      await tester.tap(find.text('Toggle community'));
      await tester.pump();
      expect(repo.access.hasListener, isTrue);
      expect(find.text('Verifying post access'), findsOneWidget);
      repo.access.addError(
        FirebaseException(plugin: 'test', code: 'permission-denied'),
      );
      await tester.pump();
      expect(find.text('Post unavailable'), findsOneWidget);
      expect(find.text(postCard.title), findsNothing);
      await tester.tap(find.text('Retry'));
      await tester.pump();
      expect(find.text('Verifying post access'), findsOneWidget);
      repo.access.add((version: 'v2', authoritative: true));
      await tester.pump();
      expect(repo.requests, hasLength(3));
      repo.requests.last.complete(
        const TargetResult(
          TargetStatus.available,
          card: postCard,
          author: FakeDiscovery.profileData,
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text(postCard.title), findsWidgets);
    },
  );

  testWidgets(
    'private story hides social actions and disappears when access is lost',
    (tester) async {
      final repo = WatchedPostDiscovery();
      addTearDown(repo.access.close);
      await tester.pumpWidget(
        ProviderScope(
          child: MaterialApp(
            home: Scaffold(
              body: CommunityVisibility(true, child: PostPage(repo, post.id)),
            ),
          ),
        ),
      );
      await tester.pump();
      repo.access.add((version: 'v1', authoritative: true));
      await tester.pump();
      repo.requests.single.complete(
        const TargetResult(
          TargetStatus.available,
          card: ContentCard(post, {
            'title': 'Private fixture',
            'body': 'Private content',
            'authorId': 'mira',
            'audience': 'private',
          }),
          author: FakeDiscovery.profileData,
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Only you can view this story'), findsOneWidget);
      expect(find.text('Private content'), findsOneWidget);
      expect(find.text('Send in a message'), findsNothing);
      expect(find.text('Manage post'), findsNothing);
      repo.access.add((version: null, authoritative: true));
      await tester.pumpAndSettle();
      expect(find.text('Private content'), findsNothing);
      expect(find.text('Post unavailable'), findsOneWidget);
      await tester.pumpWidget(const SizedBox.shrink());
    },
  );

  testWidgets(
    'saved cards ignore a previous account request after switching back',
    (tester) async {
      final previous = QueuedSavedDiscovery();
      final next = FakeDiscovery();
      DiscoveryRepository active = previous;
      await tester.pumpWidget(
        MaterialApp(
          home: StatefulBuilder(
            builder: (context, update) => Scaffold(
              body: Column(
                children: [
                  TextButton(
                    onPressed: () => update(
                      () => active = identical(active, previous)
                          ? next
                          : previous,
                    ),
                    child: const Text('Switch account'),
                  ),
                  Expanded(
                    child: SingleChildScrollView(
                      child: TodayContentGrid(active, const [placeCard]),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byIcon(Icons.bookmark_border));
      await tester.pump();
      expect(previous.pendingWrites.length, 1);
      await tester.tap(find.text('Switch account'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Switch account'));
      await tester.pumpAndSettle();
      final button = tester.widget<IconButton>(
        find
            .ancestor(
              of: find.byIcon(Icons.bookmark_border),
              matching: find.byType(IconButton),
            )
            .first,
      );
      expect(button.onPressed, isNull);
      previous.pendingWrites.first.completeError(
        StateError('old account request'),
      );
      await tester.pumpAndSettle();
      expect(
        find.text(
          'Could not update Saved. Check your connection and try again.',
        ),
        findsNothing,
      );
      await tester.tap(find.byIcon(Icons.bookmark_border));
      await tester.pump();
      expect(previous.pendingWrites.length, 2);
      previous.pendingWrites.last.complete();
      await tester.pumpAndSettle();
      expect(find.byIcon(Icons.bookmark), findsOneWidget);
    },
  );

  testWidgets('reopened saved cards wait for and reflect an earlier write', (
    tester,
  ) async {
    final repo = QueuedSavedDiscovery();
    var showGrid = true;
    await tester.pumpWidget(
      MaterialApp(
        home: StatefulBuilder(
          builder: (context, update) => Scaffold(
            body: Column(
              children: [
                TextButton(
                  onPressed: () => update(() => showGrid = !showGrid),
                  child: const Text('Toggle grid'),
                ),
                if (showGrid)
                  Expanded(
                    child: SingleChildScrollView(
                      child: TodayContentGrid(repo, const [placeCard]),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.byIcon(Icons.bookmark_border));
    await tester.pump();
    await tester.tap(find.text('Toggle grid'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Toggle grid'));
    await tester.pumpAndSettle();
    final button = tester.widget<IconButton>(
      find
          .ancestor(
            of: find.byIcon(Icons.bookmark_border),
            matching: find.byType(IconButton),
          )
          .first,
    );
    expect(button.onPressed, isNull);
    repo.pendingWrites.first.complete();
    await tester.pumpAndSettle();
    expect(find.byIcon(Icons.bookmark), findsOneWidget);
    expect(await repo.isSaved(place), isTrue);
  });

  testWidgets('saved cards stay synchronized across visible grids', (
    tester,
  ) async {
    final repo = QueuedSavedDiscovery();
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            child: Column(
              children: [
                TodayContentGrid(repo, const [placeCard]),
                TodayContentGrid(repo, const [placeCard]),
              ],
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.byIcon(Icons.bookmark_border).first);
    await tester.pump();
    final buttons = tester
        .widgetList<IconButton>(find.byType(IconButton))
        .toList();
    expect(buttons.where((button) => button.onPressed == null), hasLength(2));
    repo.pendingWrites.first.complete();
    await tester.pumpAndSettle();
    expect(find.byIcon(Icons.bookmark), findsNWidgets(2));
  });

  testWidgets(
    'saved cards reload a pending write after the visible list changes',
    (tester) async {
      final repo = QueuedSavedDiscovery();
      var expanded = false;
      const second = ContentCard(ContentRef(ContentKind.place, 'museum'), {
        'name': 'City Museum',
        'category': 'Culture',
      });
      await tester.pumpWidget(
        MaterialApp(
          home: StatefulBuilder(
            builder: (context, update) => Scaffold(
              body: Column(
                children: [
                  TextButton(
                    onPressed: () => update(() => expanded = true),
                    child: const Text('Change list'),
                  ),
                  Expanded(
                    child: SingleChildScrollView(
                      child: TodayContentGrid(repo, [
                        placeCard,
                        if (expanded) second,
                      ]),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byIcon(Icons.bookmark_border));
      await tester.pump();
      await tester.tap(find.text('Change list'));
      await tester.pumpAndSettle();
      final buttons = tester
          .widgetList<IconButton>(find.byType(IconButton))
          .toList();
      expect(buttons.where((button) => button.onPressed == null), hasLength(1));
      expect(buttons.where((button) => button.onPressed != null), hasLength(1));
      await tester.tap(find.byIcon(Icons.bookmark_border).last);
      await tester.pump();
      expect(repo.pendingWrites, hasLength(2));
      repo.pendingWrites.last.complete();
      await tester.pumpAndSettle();
      repo.pendingWrites.first.complete();
      await tester.pumpAndSettle();
      expect(await repo.isSaved(place), isTrue);
      expect(await repo.isSaved(second.ref), isTrue);
      expect(find.byIcon(Icons.bookmark), findsNWidgets(2));
    },
  );

  testWidgets(
    'Community refreshes after returning during a pending feed read',
    (tester) async {
      final repo = QueuedFeedDiscovery();
      var visible = false;
      await tester.pumpWidget(
        ProviderScope(
          child: MaterialApp(
            home: StatefulBuilder(
              builder: (context, update) => Scaffold(
                body: Column(
                  children: [
                    TextButton(
                      onPressed: () => update(() => visible = !visible),
                      child: const Text('Toggle Community'),
                    ),
                    Expanded(
                      child: CommunityVisibility(
                        visible,
                        child: CommunityScreen(repo),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      );
      await tester.pump();
      expect(repo.requests, hasLength(1));
      await tester.tap(find.text('Toggle Community'));
      await tester.pump();
      await tester.pump();
      expect(repo.requests, hasLength(1));
      repo.requests.first.complete(const ContentPage([]));
      await tester.pump();
      await tester.pump();
      expect(repo.requests, hasLength(2));
      repo.requests.last.complete(const ContentPage([postCard]));
      await tester.pumpAndSettle();
      expect(find.text('Morning on the quay'), findsOneWidget);
    },
  );

  testWidgets('saving one grid item does not reread unrelated items', (
    tester,
  ) async {
    const second = ContentCard(ContentRef(ContentKind.place, 'museum'), {
      'name': 'City Museum',
      'category': 'Culture',
    });
    final repo = CountingFeedDiscovery();
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            child: TodayContentGrid(repo, const [placeCard, second]),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    final before = repo.reads[second.ref.key];
    expect(before, 1);
    await tester.tap(find.byIcon(Icons.bookmark_border).first);
    await tester.pumpAndSettle();
    expect(repo.reads[second.ref.key], before);
    expect(find.byIcon(Icons.bookmark), findsOneWidget);
  });

  testWidgets(
    'grid preserves two saves while individual rechecks are delayed',
    (tester) async {
      const second = ContentCard(ContentRef(ContentKind.place, 'museum'), {
        'name': 'City Museum',
        'category': 'Culture',
      });
      final repo = DeferredGridDiscovery();
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(
              child: TodayContentGrid(repo, const [placeCard, second]),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      repo.deferReads = true;
      await tester.tap(find.byIcon(Icons.bookmark_border).first);
      await tester.pump();
      await tester.tap(find.byIcon(Icons.bookmark_border).last);
      await tester.pump();
      expect(repo.writes, hasLength(2));
      repo.writes.first.complete();
      await tester.pump();
      await tester.pump();
      expect(repo.reads, hasLength(1));
      repo.writes.last.complete();
      await tester.pump();
      await tester.pump();
      expect(repo.reads, hasLength(1));
      repo.reads.first.$2.complete(true);
      await tester.pump();
      await tester.pump();
      expect(repo.reads, hasLength(2));
      expect(repo.reads.map((row) => row.$1), [place.key, second.ref.key]);
      repo.reads.last.$2.complete(true);
      await tester.pumpAndSettle();
      expect(find.byIcon(Icons.bookmark), findsNWidgets(2));
    },
  );

  testWidgets('Community save controls share pending and confirmed state', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(1600, 900);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final repo = QueuedSavedDiscovery();
    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          home: Scaffold(
            body: Row(
              children: [
                Expanded(child: CommunityScreen(repo)),
                Expanded(child: CommunityScreen(repo)),
              ],
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Save'), findsNWidgets(2));
    await tester.tap(find.text('Save').first);
    await tester.pump();
    expect(repo.pendingWrites, hasLength(1));
    expect(find.text('Updating…'), findsNWidgets(2));
    repo.pendingWrites.single.complete();
    await tester.pumpAndSettle();
    expect(find.text('Unsave'), findsNWidgets(2));
  });

  testWidgets('Saved watch errors and closure require a fresh subscription', (
    tester,
  ) async {
    final repo = WatchedSavedDiscovery();
    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(home: Scaffold(body: CommunityScreen(repo))),
      ),
    );
    await tester.pumpAndSettle();
    expect(repo.watches, hasLength(1));
    expect(find.text('Save'), findsOneWidget);
    repo.watches.first.addError(StateError('watch failed'));
    await tester.pumpAndSettle();
    expect(find.text('Retry Saved check'), findsOneWidget);
    expect(find.text('Save'), findsNothing);
    await tester.tap(find.text('Retry Saved check'));
    await tester.pumpAndSettle();
    expect(repo.watches, hasLength(2));
    repo.watches.last.add(true);
    await tester.pumpAndSettle();
    expect(find.text('Unsave'), findsOneWidget);
    unawaited(repo.watches.last.close());
    await tester.pumpAndSettle();
    expect(find.text('Retry Saved check'), findsOneWidget);
    await tester.tap(find.text('Retry Saved check'));
    await tester.pumpAndSettle();
    expect(repo.watches, hasLength(3));
    repo.watches.last.add(false);
    await tester.pumpAndSettle();
    expect(find.text('Save'), findsOneWidget);
    await tester.pumpWidget(const SizedBox.shrink());
    for (final watch in repo.watches) {
      unawaited(watch.close());
    }
  });

  testWidgets('visible bookmark controls share one membership watch', (
    tester,
  ) async {
    final repo = WatchedSavedDiscovery();
    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          home: Scaffold(
            body: Row(
              children: [
                Expanded(child: CommunityScreen(repo)),
                Expanded(child: CommunityScreen(repo)),
              ],
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Save'), findsNWidgets(2));
    expect(repo.membershipWatches, hasLength(1));
    expect(repo.activeMembershipWatches, 1);
    repo.membershipWatches.single.add(true);
    await tester.pumpAndSettle();
    repo.membershipWatches.single.add(false);
    await tester.pumpAndSettle();
    expect(find.text('Retry Saved check'), findsNWidgets(2));
    await tester.tap(find.text('Retry Saved check').first);
    await tester.pumpAndSettle();
    expect(repo.membershipWatches, hasLength(2));
    expect(repo.activeMembershipWatches, 1);
    repo.membershipWatches.last.add(true);
    await tester.pumpAndSettle();
    expect(find.text('Save'), findsNWidgets(2));
    await tester.pumpWidget(const SizedBox.shrink());
    expect(repo.activeMembershipWatches, 0);
    for (final watch in [...repo.watches, ...repo.membershipWatches]) {
      unawaited(watch.close());
    }
  });

  testWidgets('saving one feed story does not reread another bookmark', (
    tester,
  ) async {
    final repo = CountingFeedDiscovery();
    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(home: Scaffold(body: CommunityScreen(repo))),
      ),
    );
    await tester.pumpAndSettle();
    final before = repo.reads[CountingFeedDiscovery.second.ref.key];
    expect(before, 1);
    await tester.tap(find.text('Save').first);
    await tester.pumpAndSettle();
    expect(repo.reads[CountingFeedDiscovery.second.ref.key], before);
    expect(find.text('Unsave'), findsOneWidget);
  });

  testWidgets('Community ignores a late error from the previous account', (
    tester,
  ) async {
    final previous = DelayedFeedDiscovery();
    final next = DelayedFeedDiscovery();
    var active = previous as DiscoveryRepository;
    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          home: StatefulBuilder(
            builder: (context, update) => Scaffold(
              body: Column(
                children: [
                  TextButton(
                    onPressed: () => update(() => active = next),
                    child: const Text('Switch account'),
                  ),
                  Expanded(child: CommunityScreen(active)),
                ],
              ),
            ),
          ),
        ),
      ),
    );
    await tester.pump();
    await tester.tap(find.text('Switch account'));
    await tester.pump();
    previous.pending.completeError(StateError('Old account failure'));
    await tester.pump();
    expect(find.text('Could not load content'), findsNothing);
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
    next.pending.complete(const ContentPage([]));
    await tester.pumpAndSettle();
    expect(find.text('No published posts yet'), findsOneWidget);
    expect(find.text('Could not load content'), findsNothing);
  });

  testWidgets('Community ignores a delayed feed from the previous account', (
    tester,
  ) async {
    final previous = DelayedFeedDiscovery();
    final next = DelayedFeedDiscovery();
    var active = previous as DiscoveryRepository;
    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          home: StatefulBuilder(
            builder: (context, update) => Scaffold(
              body: Column(
                children: [
                  TextButton(
                    onPressed: () => update(() => active = next),
                    child: const Text('Switch account'),
                  ),
                  Expanded(child: CommunityScreen(active)),
                ],
              ),
            ),
          ),
        ),
      ),
    );
    await tester.pump();
    await tester.tap(find.text('Switch account'));
    await tester.pump();
    previous.pending.complete(const ContentPage([postCard]));
    await tester.pump();
    expect(find.text('Morning on the quay'), findsNothing);
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
    next.pending.complete(const ContentPage([]));
    await tester.pumpAndSettle();
    expect(find.text('Morning on the quay'), findsNothing);
    expect(find.text('No published posts yet'), findsOneWidget);
  });

  testWidgets(
    'Community stops an old profile request before loading its feed',
    (tester) async {
      final repo = DelayedProfileDiscovery();
      var author = 'mira';
      await tester.pumpWidget(
        ProviderScope(
          child: MaterialApp(
            home: StatefulBuilder(
              builder: (context, update) => Scaffold(
                body: Column(
                  children: [
                    TextButton(
                      onPressed: () => update(() => author = 'theo'),
                      child: const Text('Switch profile'),
                    ),
                    Expanded(child: CommunityScreen(repo, author: author)),
                  ],
                ),
              ),
            ),
          ),
        ),
      );
      await tester.pump();
      await tester.tap(find.text('Switch profile'));
      await tester.pumpAndSettle();
      expect(find.text('Theo New'), findsOneWidget);
      repo.oldProfile.complete({'name': 'Mira Old', 'bio': 'Old profile'});
      await tester.pumpAndSettle();
      expect(find.text('Mira Old'), findsNothing);
      expect(find.text('Theo New'), findsOneWidget);
      expect(repo.requestedAuthors, ['theo']);
    },
  );

  testWidgets(
    'thumbnail-only catalog photos use the bundled rendition and disclose its size',
    (tester) async {
      expect(SingaporePhoto.places['stb-1027'], SingaporePhoto.artScience);
      expect(SingaporePhoto.places['stb-988'], SingaporePhoto.botanic);
      expect(SingaporePhoto.places['stb-1034'], SingaporePhoto.henderson);
      expect(
        SingaporePhoto.artScience.attribution,
        contains('330 px source thumbnail'),
      );
      expect(SingaporePhoto.profilePresets.keys.toSet(), {
        'bay',
        'gardens',
        'gallery',
        'chinatown',
        'kampong',
        'food',
      });
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(body: SingaporePhoto.artScience.image(height: 200)),
        ),
      );
      final image = tester.widget<Image>(find.byType(Image));
      expect(
        (image.image as AssetImage).assetName,
        'assets/coastal/artscience-thumb.webp',
      );
      expect(image.semanticLabel, contains('Basile Morin · CC BY-SA 4.0'));
    },
  );

  testWidgets('Saved hides the previous account while the replacement loads', (
    tester,
  ) async {
    final previous = FakeDiscovery()..saves.add(place);
    final next = DelayedSavedDiscovery();
    var active = previous as DiscoveryRepository;
    await tester.pumpWidget(
      MaterialApp(
        home: StatefulBuilder(
          builder: (context, update) => Scaffold(
            body: Column(
              children: [
                TextButton(
                  onPressed: () => update(() => active = next),
                  child: const Text('Switch account'),
                ),
                Expanded(child: SavedScreen(active)),
              ],
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Amber Quay'), findsOneWidget);
    await tester.tap(find.text('Switch account'));
    await tester.pump();
    expect(find.text('Amber Quay'), findsNothing);
    next.pending.complete(const ContentPage([]));
    await tester.pumpAndSettle();
    expect(find.text('Nothing saved here yet'), findsOneWidget);
    expect(find.text('Amber Quay'), findsNothing);
  });

  testWidgets('an old unsave failure cannot affect the new account', (
    tester,
  ) async {
    final previous = DelayedUnsaveDiscovery()..saves.add(place);
    final next = FakeDiscovery()..saves.add(guide);
    var active = previous as DiscoveryRepository;
    await tester.pumpWidget(
      MaterialApp(
        home: StatefulBuilder(
          builder: (context, update) => Scaffold(
            body: Column(
              children: [
                TextButton(
                  onPressed: () => update(
                    () =>
                        active = identical(active, previous) ? next : previous,
                  ),
                  child: const Text('Switch account'),
                ),
                Expanded(child: SavedScreen(active)),
              ],
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('Unsave'));
    await tester.pump();
    expect(find.text('Removing…'), findsOneWidget);
    await tester.tap(find.text('Switch account'));
    await tester.pumpAndSettle();
    expect(find.text('Lanes and lanterns'), findsOneWidget);
    expect(find.text('Unsave'), findsOneWidget);
    await tester.tap(find.text('Switch account'));
    await tester.pumpAndSettle();
    expect(find.text('Amber Quay'), findsOneWidget);
    previous.pending.completeError(StateError('old account request failed'));
    await tester.pumpAndSettle();
    expect(find.text('Could not unsave this item.'), findsNothing);
    expect(find.text('Amber Quay'), findsOneWidget);
    expect(find.text('Unsave'), findsOneWidget);
  });

  test(
    'destination story reads reject release changes and preserve legacy fallback',
    () async {
      const catalog = Catalog(
        [],
        [placeCard],
        [guideCard],
        release: 'r1',
        digest: 'd1',
      );
      final linked = ContentCard(post, {
        'title': 'linked',
        'attachment': {'kind': 'place', 'id': 'amber', 'version': ''},
      });
      final legacy = ContentCard(post, {'title': 'legacy'});
      final pending = Completer<ContentCard?>();
      final started = Completer<void>();
      var identity = (release: 'r1', digest: 'd1' as String?);
      final result = readDestinationStories(
        catalog,
        'porto',
        readIdentity: () async => identity,
        readPage: () async {
          started.complete();
          return [legacy];
        },
        readVersion: (_) {
          return pending.future;
        },
      );
      await started.future;
      identity = (release: 'r2', digest: 'd2');
      pending.complete(linked);
      await expectLater(result, throwsA(isA<StaleFeed>()));
      final missing = await readDestinationStories(
        catalog,
        'porto',
        readIdentity: () async => (release: 'r1', digest: 'd1'),
        readPage: () async => [legacy],
        readVersion: (_) async => null,
      );
      expect(missing, isEmpty);
    },
  );

  test('destination story projection skips version document reads', () async {
    const catalog = Catalog(
      [],
      [placeCard],
      [guideCard],
      release: 'r1',
      digest: 'd1',
    );
    final linked = ContentCard(post, {
      'title': 'linked',
      'attachment': {'kind': 'place', 'id': 'amber', 'version': ''},
    });
    var versionReads = 0;
    final result = await readDestinationStories(
      catalog,
      'porto',
      readIdentity: () async => (release: 'r1', digest: 'd1'),
      readPage: () async => [linked],
      readVersion: (_) async {
        versionReads += 1;
        return null;
      },
    );
    expect(result.map((story) => story.ref.id), [post.id]);
    expect(versionReads, 0);
  });

  testWidgets('destination story retry repeats the failed story read only', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(1440, 1000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final repo = DestinationRetryDiscovery(StateError('temporary read error'));
    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          home: Scaffold(body: DestinationPage(repo, 'porto')),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Could not load content'), findsOneWidget);
    expect(repo.catalogReads, 1);
    expect(repo.postReads, 1);
    await tester.ensureVisible(find.text('Retry'));
    await tester.tap(find.text('Retry'));
    await tester.pumpAndSettle();
    expect(repo.catalogReads, 1);
    expect(repo.postReads, 2);
    expect(find.text('Recent stories for this destination'), findsOneWidget);
    expect(find.text('Morning on the quay'), findsOneWidget);
  });

  testWidgets('destination story retry refreshes a stale catalog first', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(1440, 1000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final repo = DestinationRetryDiscovery(const StaleFeed());
    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          home: Scaffold(body: DestinationPage(repo, 'porto')),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('This feed changed'), findsOneWidget);
    await tester.ensureVisible(find.text('Retry'));
    await tester.tap(find.text('Retry'));
    await tester.pumpAndSettle();
    expect(repo.catalogReads, 2);
    expect(repo.postReads, 2);
    expect(find.text('Morning on the quay'), findsOneWidget);
  });

  testWidgets('destination can search past an empty matching page', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(1440, 1200);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          home: Scaffold(
            body: DestinationPage(PagedDestinationDiscovery(), 'porto'),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Load more stories'));
    await tester.tap(find.text('Load more stories'));
    await tester.pumpAndSettle();
    expect(find.text('Morning on the quay'), findsOneWidget);
    expect(find.text('Load more stories'), findsNothing);
  });

  testWidgets(
    'destination keeps loaded stories and retries the same older page',
    (tester) async {
      tester.view.physicalSize = const Size(1440, 1200);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final repo = InterruptedDestinationDiscovery();
      await tester.pumpWidget(
        ProviderScope(
          child: MaterialApp(
            home: Scaffold(body: DestinationPage(repo, 'porto')),
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.text('Load more stories'));
      await tester.tap(find.text('Load more stories'));
      await tester.pumpAndSettle();
      expect(find.text('Morning on the quay'), findsOneWidget);
      expect(find.text('Could not load more stories.'), findsOneWidget);
      await tester.tap(find.text('Retry loading more stories'));
      await tester.pumpAndSettle();
      expect(find.text('Morning on the quay'), findsOneWidget);
      expect(find.text('Retry loading more stories'), findsNothing);
      expect(repo.attempts, 2);
    },
  );

  test('destination stories require a current explicit catalog attachment', () {
    const catalog = Catalog([], [placeCard], [guideCard]);
    ContentCard story(String id, Map<String, Object?>? attachment) =>
        ContentCard(ContentRef(ContentKind.post, id), {
          'title': id,
          'attachment': attachment,
        });
    final candidates = [
      story('place', {'kind': 'place', 'id': 'amber', 'version': ''}),
      story('guide', {'kind': 'guide', 'id': 'lanes', 'version': 'v2'}),
      story('old-guide', {'kind': 'guide', 'id': 'lanes', 'version': 'v1'}),
      story('other-place', {'kind': 'place', 'id': 'elsewhere', 'version': ''}),
      story('untagged', null),
      story('third', {'kind': 'place', 'id': 'amber', 'version': ''}),
      story('fourth', {'kind': 'place', 'id': 'amber', 'version': ''}),
    ];
    expect(
      storiesForDestination(
        catalog,
        'porto',
        candidates,
      ).map((item) => item.ref.id),
      ['place', 'guide', 'third'],
    );
    expect(storiesForDestination(catalog, 'other', candidates), isEmpty);
    expect(
      storiesForDestination(
        catalog,
        'porto',
        candidates,
        placeId: 'amber',
      ).map((item) => item.ref.id),
      ['place', 'third', 'fourth'],
    );
    expect(
      storiesForDestination(catalog, 'porto', candidates, placeId: 'elsewhere'),
      isEmpty,
    );
    final many = List.generate(
      12,
      (index) => story('match-$index', {
        'kind': 'place',
        'id': 'amber',
        'version': '',
      }),
    );
    expect(
      storiesForDestination(
        catalog,
        'porto',
        many,
        placeId: 'amber',
        limit: 12,
      ),
      hasLength(12),
    );
  });

  test(
    'catalog guide reads reject a release changed while versions load',
    () async {
      const catalog = Catalog([], [], [guideCard], release: 'r1', digest: 'd1');
      var identity = (release: 'r1', digest: 'd1' as String?);
      final pending = Completer<ContentCard?>();
      final started = Completer<void>();
      final result = readCatalogGuideVersions(
        catalog,
        readIdentity: () async => identity,
        readVersion: (_) {
          started.complete();
          return pending.future;
        },
      );
      await started.future;
      identity = (release: 'r2', digest: 'd2');
      pending.complete(guideCard);
      await expectLater(result, throwsA(isA<StaleFeed>()));
    },
  );

  test(
    'catalog guide reads stop on stale input and omit unavailable versions',
    () async {
      const missing = ContentCard(
        ContentRef(ContentKind.guide, 'missing', version: 'v1'),
        {'name': 'Missing'},
      );
      const catalog = Catalog(
        [],
        [],
        [guideCard, missing],
        release: 'r1',
        digest: 'd1',
      );
      var reads = 0;
      await expectLater(
        readCatalogGuideVersions(
          catalog,
          readIdentity: () async => (release: 'r1', digest: 'different'),
          readVersion: (_) async {
            reads++;
            return null;
          },
        ),
        throwsA(isA<StaleFeed>()),
      );
      expect(reads, 0);
      final cards = await readCatalogGuideVersions(
        catalog,
        readIdentity: () async => (release: 'r1', digest: 'd1'),
        readVersion: (ref) async => ref.key == guide.key ? guideCard : null,
      );
      expect(cards.map((card) => card.ref.key), [guide.key]);
    },
  );

  test(
    'bookmark batches deduplicate keys and respect the 20 document bound',
    () {
      final refs = [
        for (var i = 0; i < 25; i++)
          ContentRef(ContentKind.guide, 'g$i', version: 'v1'),
      ];
      expect(bookmarkKeyBatches([]), isEmpty);
      final batches = bookmarkKeyBatches([...refs, refs.first]);
      expect(batches.map((batch) => batch.length), [20, 5]);
      expect(
        batches.expand((batch) => batch).toSet(),
        refs.map((ref) => ref.key).toSet(),
      );
    },
  );
  test('B04-U01 typed bookmark keys preserve kind and exact guide version', () {
    expect(guide.key, 'guide:lanes:v2');
    expect(oldGuide.key, isNot(guide.key));
    expect(ContentRef.fromBookmark(guide.bookmarkFields).key, guide.key);
    expect(
      ContentRef.fromAttachment({'kind': 'place', 'id': 'lanes'}).key,
      'place:lanes',
    );
  });

  test('B04-U02 search folds accented names and whitespace', () {
    expect(matchesSearch('  SAFFRON cafe ', ['Saffron Café']), isTrue);
    expect(matchesSearch(' Da  NANG ', ['Đà Nẵng']), isTrue);
    expect(matchesSearch('cafe station', ['Saffron Café']), isFalse);
  });

  test('B04-U03 facts are re-evaluated for the review date', () {
    final fact = {
      'status': 'checked',
      'checkedOn': '2026-11-20',
      'validThrough': '2026-12-10',
    };
    expect(factStatusFor(fact, DateTime(2026, 11, 25)), 'checked');
    expect(factStatusFor(fact, DateTime(2026, 12, 11)), 'stale');
    expect(factStatusFor(fact, DateTime(2026, 11, 19)), 'stale');
    expect(
      factStatusFor({'status': 'unknown'}, DateTime(2026, 11, 25)),
      'unknown',
    );
  });

  testWidgets('B04-W01 no match and exit do not create a trip', (tester) async {
    final repo = FakeDiscovery();
    await start(tester, repo);
    await tapText(tester, 'Explore');
    await tester.enterText(find.byType(TextField), 'no-such-destination');
    await tester.pumpAndSettle();
    expect(find.text('No matching content'), findsOneWidget);
    await tapText(tester, 'Trips');
    expect(find.text('No trips yet'), findsOneWidget);
    expect(repo.saves, isEmpty);
  });

  testWidgets('B04-W02 exact guide preview and Saved survive desktop back', (
    tester,
  ) async {
    final repo = FakeDiscovery();
    await start(tester, repo, width: 1440);
    await tapText(tester, 'Explore');
    await tapText(tester, 'Guides');
    await tapText(tester, 'Lanes and lanterns');
    expect(find.text('Guide version v2'), findsOneWidget);
    await tapText(tester, 'Save');
    expect(repo.saves.single.key, guide.key);
    await tester.tap(find.byTooltip('Close').last);
    await tester.pumpAndSettle();
    expect(find.text('Browse catalog'), findsOneWidget);
    await tapText(tester, 'Trips');
    expect(find.text('No trips yet'), findsOneWidget);
  });

  testWidgets(
    'B04-W03 unavailable Saved target remains removable and superseded guide is explicit',
    (tester) async {
      final repo = FakeDiscovery()..saves.addAll([post, oldGuide]);
      repo.withdrawn = true;
      await start(tester, repo, width: 1440);
      await tester.tap(find.byTooltip('Saved'));
      await tester.pumpAndSettle();
      expect(find.text('Saved target unavailable'), findsNWidgets(2));
      expect(find.text('Morning on the quay'), findsNothing);
      await tapText(tester, 'Review guide version');
      expect(
        find.text('This guide version is no longer current'),
        findsOneWidget,
      );
      await tapText(tester, 'Open current preview');
      expect(find.text('Guide version v2'), findsOneWidget);
    },
  );

  testWidgets('B04-W04 Community profile and typed place use one detail flow', (
    tester,
  ) async {
    final repo = FakeDiscovery();
    await start(tester, repo);
    await tapText(tester, 'Community');
    await tapText(tester, 'Author profile');
    expect(find.text('Mira Vale'), findsOneWidget);
    await tapText(tester, 'Read Morning on the quay');
    await tapText(tester, 'Place · Amber Quay');
    expect(find.text('Amber Quay'), findsOneWidget);
    expect(find.text('Address unavailable'), findsOneWidget);
    expect(repo.saves, isEmpty);
  });

  testWidgets('B04-W05 exposes loading, error and retry', (tester) async {
    final completer = Completer<Catalog>();
    final repo = FakeDiscovery()..catalogOverride = completer.future;
    await start(tester, repo);
    await tester.tap(find.text('Explore').last);
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
    completer.completeError(StateError('Synthetic unavailable'));
    await tester.pumpAndSettle();
    expect(find.text('Could not load content'), findsOneWidget);
    await tester.enterText(find.byType(TextField).first, 'Amber');
    await tester.pumpAndSettle();
    expect(find.text('Could not load content'), findsOneWidget);
    repo.catalogOverride = null;
    await tapText(tester, 'Retry');
    expect(find.text('Amber Quay'), findsOneWidget);
    expect(find.text('Porto Vela'), findsNothing);
  });
}
