import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tripmate/app/shell.dart';
import 'package:tripmate/features/discovery/repository.dart';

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
    repo.catalogOverride = null;
    await tapText(tester, 'Retry');
    expect(find.text('Porto Vela'), findsOneWidget);
  });
}
