import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tripmate/app/shell.dart';
import 'package:tripmate/features/discovery/repository.dart';
import 'package:tripmate/features/social/repository.dart';
import 'package:tripmate/features/social/living_guide.dart';
import 'package:tripmate/features/trips/repository.dart';

import 'b04_discovery_test.dart' show FakeDiscovery;
import 'b05_trips_test.dart' show FixtureTrips, makeTrip;

class PagedSourceTrips extends FixtureTrips {
  @override
  Future<TripPage> list({Object? after}) async => after == null
      ? TripPage([makeTrip('first', 'First confirmed trip', null).trip], 'next')
      : TripPage([
          makeTrip('second', 'Second confirmed trip', null).trip,
        ], null);

  @override
  Future<TripPlan?> read(String id) async => makeTrip(
    id,
    id == 'first' ? 'First confirmed trip' : 'Second confirmed trip',
    null,
    days: [
      {
        'stops': [
          {
            'id': 'public-stop',
            'placeId': 'amber',
            'title': 'Private custom title',
            'mode': 'FLEXIBLE_LOCAL',
            'minute': 730,
          },
        ],
      },
    ],
  );
}

class ManySourceTrips extends PagedSourceTrips {
  @override
  Future<TripPlan?> read(String id) async => makeTrip(
    id,
    'Many stops',
    null,
    days: [
      {
        'stops': [
          for (var index = 0; index < 13; index++)
            {
              'id': 'stop-$index',
              'title': 'Stop $index',
              'placeId': 'amber',
              'mode': 'FLEXIBLE_LOCAL',
            },
        ],
      },
    ],
  );
}

class FixtureSocial implements SocialRepository {
  final commands = <SocialCommand>[];
  int sequence = 0;
  bool interrupted = false;

  @override
  SocialCommand begin(String kind, Data payload) =>
      SocialCommand('operation-${sequence++}', kind, payload, 0);

  @override
  Future<Data> submit(SocialCommand command) async {
    commands.add(command);
    if (command.kind == 'cancel') return {'status': 'canceled'};
    if (command.kind == 'preview') {
      return {
        'status': 'ready',
        'digest': 'fixture-review',
        'visible': {
          ...command.payload,
          'authorName': 'Mira Vale',
          'template': null,
        },
      };
    }
    if (!interrupted) {
      interrupted = true;
      return {'status': 'unknown'};
    }
    return {'status': 'confirmed'};
  }
}

class DelayedPublication extends FixtureSocial {
  final publication = Completer<Data>();

  @override
  Future<Data> submit(SocialCommand command) {
    if (command.kind == 'publish') {
      commands.add(command);
      return publication.future;
    }
    return super.submit(command);
  }
}

class DelayedGuideSocial extends Fake implements FirestoreSocial {
  final publication = Completer<Data>();
  final commands = <SocialCommand>[];
  int sequence = 0;

  @override
  Future<Data?> guideDraft() async => null;

  @override
  SocialCommand begin(String kind, Data payload) =>
      SocialCommand('guide-${sequence++}', kind, payload, 0);

  @override
  Future<Data> submit(SocialCommand command) async {
    commands.add(command);
    if (command.kind == 'preview') {
      return {
        'status': 'ready',
        'digest': 'fixture-guide-review',
        'visible': {
          'version': 'v1',
          'title': command.payload['title'],
          'body': command.payload['body'],
          'template': {
            'destination': 'Porto Vela',
            'days': [],
            'attribution': 'Fixture',
          },
        },
      };
    }
    if (command.kind == 'publish') return publication.future;
    if (command.kind == 'save-guide-draft') {
      return {'status': 'draft-saved', 'revision': 1};
    }
    return {'status': 'canceled'};
  }
}

Future<void> showComposer(
  WidgetTester tester,
  FixtureSocial social,
  double width,
) async {
  tester.view.devicePixelRatio = 1;
  tester.view.physicalSize = Size(width, 1140);
  addTearDown(tester.view.resetDevicePixelRatio);
  addTearDown(tester.view.resetPhysicalSize);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        discoveryProvider.overrideWithValue(FakeDiscovery()),
        tripsProvider.overrideWithValue(FixtureTrips()),
        socialProvider.overrideWithValue(social),
      ],
      child: const TripMateShellApp(),
    ),
  );
  await tester.pumpAndSettle();
  await click(tester, 'Community');
  await click(tester, 'New story');
  await tester.enterText(find.byType(TextField).first, 'A local story');
  await tester.enterText(find.byType(TextField).last, 'Bring a notebook.');
}

Future<void> click(WidgetTester tester, String label) async {
  final target = find.text(label).last;
  await tester.ensureVisible(target);
  await tester.tap(target);
  await tester.pumpAndSettle();
}

void main() {
  testWidgets(
    'guide close protects edits and recognizes a confirmed saved draft',
    (tester) async {
      final discovery = FakeDiscovery();
      final social = DelayedGuideSocial();
      final trips = FixtureTrips();
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            discoveryProvider.overrideWithValue(discovery),
            tripsProvider.overrideWithValue(trips),
            socialProvider.overrideWithValue(social),
          ],
          child: MaterialApp(
            home: Builder(
              builder: (context) => Scaffold(
                body: TextButton(
                  onPressed: () =>
                      editLivingGuide(context, social, discovery, trips),
                  child: const Text('Open guide editor'),
                ),
              ),
            ),
          ),
        ),
      );
      await click(tester, 'Open guide editor');
      await tester.enterText(
        find.widgetWithText(TextField, 'Guide title'),
        'Keep my guide',
      );
      await tester.tap(find.byType(CloseButton));
      await tester.pumpAndSettle();
      expect(find.text('Discard guide changes?'), findsOneWidget);
      await click(tester, 'Keep editing');
      expect(find.text('Keep my guide'), findsOneWidget);
      await click(tester, 'Save private draft');
      expect(find.text('Private guide draft saved.'), findsOneWidget);
      await tester.enterText(
        find.widgetWithText(TextField, 'Guide title'),
        'Later edit',
      );
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(find.text('Discard guide changes?'), findsOneWidget);
      expect(
        find.text(
          'Your unsaved changes will be lost. The saved private draft remains.',
        ),
        findsOneWidget,
      );
      await click(tester, 'Discard changes');
      expect(find.text('Open guide editor'), findsOneWidget);
      expect(
        social.commands.where((command) => command.kind == 'save-guide-draft'),
        hasLength(1),
      );
    },
  );

  testWidgets(
    'guide editor hides the old draft and ignores a late publication after session change',
    (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(1440, 1140);
      addTearDown(tester.view.resetDevicePixelRatio);
      addTearDown(tester.view.resetPhysicalSize);
      final originalDiscovery = FakeDiscovery();
      final originalSocial = DelayedGuideSocial();
      final trips = FixtureTrips();
      Widget app(DiscoveryRepository discovery, FirestoreSocial social) =>
          ProviderScope(
            overrides: [
              discoveryProvider.overrideWithValue(discovery),
              tripsProvider.overrideWithValue(trips),
              socialProvider.overrideWithValue(social),
            ],
            child: MaterialApp(
              home: Builder(
                builder: (context) => Scaffold(
                  body: TextButton(
                    onPressed: () =>
                        editLivingGuide(context, social, discovery, trips),
                    child: const Text('Open guide editor'),
                  ),
                ),
              ),
            ),
          );
      await tester.pumpWidget(app(originalDiscovery, originalSocial));
      await click(tester, 'Open guide editor');
      await tester.enterText(
        find.widgetWithText(TextField, 'Guide title'),
        'Private guide title',
      );
      await tester.enterText(
        find.widgetWithText(TextField, 'Guide description'),
        'Private guide text',
      );
      final placePicker = find.byType(DropdownButton<String>).last;
      await tester.ensureVisible(placePicker);
      await tester.tap(placePicker);
      await tester.pumpAndSettle();
      await click(tester, 'Amber Quay');
      await click(tester, 'Review guide');
      await tester.tap(find.text('Publish guide'));
      await tester.pump();
      expect(originalSocial.commands.last.kind, 'publish');

      await tester.pumpWidget(app(FakeDiscovery(), DelayedGuideSocial()));
      await tester.pump();
      expect(find.text('Session changed'), findsOneWidget);
      expect(find.text('Private guide title'), findsNothing);
      expect(find.text('Private guide text'), findsNothing);
      await tester.pumpWidget(app(originalDiscovery, originalSocial));
      await tester.pump();
      originalSocial.publication.complete({'status': 'confirmed'});
      await tester.pumpAndSettle();
      expect(find.text('Session changed'), findsOneWidget);
      await click(tester, 'Close editor');
      expect(find.text('Private guide title'), findsNothing);
    },
  );

  testWidgets(
    'session change hides the old draft and ignores a late confirmation',
    (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(1440, 1140);
      addTearDown(tester.view.resetDevicePixelRatio);
      addTearDown(tester.view.resetPhysicalSize);
      final originalDiscovery = FakeDiscovery();
      final originalSocial = DelayedPublication();
      final trips = FixtureTrips();
      Widget app(DiscoveryRepository discovery, SocialRepository social) =>
          ProviderScope(
            overrides: [
              discoveryProvider.overrideWithValue(discovery),
              tripsProvider.overrideWithValue(trips),
              socialProvider.overrideWithValue(social),
            ],
            child: const TripMateShellApp(),
          );
      await tester.pumpWidget(app(originalDiscovery, originalSocial));
      await tester.pumpAndSettle();
      await click(tester, 'Community');
      await click(tester, 'New story');
      await tester.enterText(find.byType(TextField).first, 'Private old story');
      await tester.enterText(find.byType(TextField).last, 'Private old text');
      await click(tester, 'Preview for members');
      await click(
        tester,
        'I reviewed this story and approve the sandbox members audience',
      );
      await tester.tap(find.text('Publish to members'));
      await tester.pump();
      expect(originalSocial.commands.last.kind, 'publish');

      await tester.pumpWidget(app(FakeDiscovery(), FixtureSocial()));
      await tester.pump();
      expect(find.text('Session changed'), findsOneWidget);
      expect(find.text('Private old story'), findsNothing);
      expect(find.text('Private old text'), findsNothing);

      await tester.pumpWidget(app(originalDiscovery, originalSocial));
      await tester.pump();
      expect(find.text('Session changed'), findsOneWidget);
      originalSocial.publication.complete({'status': 'confirmed'});
      await tester.pumpAndSettle();
      expect(find.text('Session changed'), findsOneWidget);
      await click(tester, 'Close editor');
      expect(find.text('Private old story'), findsNothing);
    },
  );

  testWidgets(
    'stop limit disables only unselected choices and allows replacement',
    (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(1440, 1140);
      addTearDown(tester.view.resetDevicePixelRatio);
      addTearDown(tester.view.resetPhysicalSize);
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            discoveryProvider.overrideWithValue(FakeDiscovery()),
            tripsProvider.overrideWithValue(ManySourceTrips()),
            socialProvider.overrideWithValue(FixtureSocial()),
          ],
          child: const TripMateShellApp(),
        ),
      );
      await tester.pumpAndSettle();
      await click(tester, 'Community');
      await click(tester, 'New story');
      await click(tester, 'Choose source trip');
      await click(tester, 'First confirmed trip');
      final boxes = find.byType(CheckboxListTile);
      expect(boxes, findsNWidgets(13));
      for (var index = 0; index < 12; index++) {
        await tester.ensureVisible(boxes.at(index));
        await tester.tap(boxes.at(index));
        await tester.pumpAndSettle();
      }
      expect(tester.widget<CheckboxListTile>(boxes.at(12)).onChanged, isNull);
      expect(tester.widget<CheckboxListTile>(boxes.first).onChanged, isNotNull);
      await tester.ensureVisible(boxes.first);
      await tester.tap(boxes.first);
      await tester.pumpAndSettle();
      expect(
        tester.widget<CheckboxListTile>(boxes.at(12)).onChanged,
        isNotNull,
      );
      await tester.ensureVisible(boxes.at(12));
      await tester.tap(boxes.at(12));
      await tester.pumpAndSettle();
      expect(tester.widget<CheckboxListTile>(boxes.at(12)).value, isTrue);
      expect(tester.widget<CheckboxListTile>(boxes.first).onChanged, isNull);
    },
  );

  testWidgets('source picker returns to previous trip page', (tester) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(1440, 1140);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.view.resetPhysicalSize);
    final social = FixtureSocial();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          discoveryProvider.overrideWithValue(FakeDiscovery()),
          tripsProvider.overrideWithValue(PagedSourceTrips()),
          socialProvider.overrideWithValue(social),
        ],
        child: const TripMateShellApp(),
      ),
    );
    await tester.pumpAndSettle();
    await click(tester, 'Community');
    await click(tester, 'New story');
    await click(tester, 'Choose source trip');
    expect(find.text('First confirmed trip'), findsOneWidget);
    await click(tester, 'More trips');
    expect(find.text('Second confirmed trip'), findsOneWidget);
    await click(tester, 'Previous trips');
    expect(find.text('First confirmed trip'), findsOneWidget);
    await click(tester, 'First confirmed trip');
    expect(
      find.textContaining('First confirmed trip · confirmed revision 1'),
      findsOneWidget,
    );
    await click(tester, 'Amber Quay');
    await tester.enterText(find.byType(TextField).first, 'Story title');
    await tester.enterText(find.byType(TextField).last, 'Story text');
    await click(tester, 'Preview for members');
    expect(social.commands.single.payload['trip'], {
      'id': 'first',
      'revision': 1,
      'items': ['public-stop'],
    });
    expect(
      social.commands.single.payload.toString(),
      isNot(contains('Private custom title')),
    );
    await click(tester, 'Back to draft');
    await click(tester, 'Remove source trip');
    expect(find.text('Amber Quay'), findsNothing);
    await click(tester, 'Preview for members');
    expect(social.commands.last.payload['trip'], isNull);
  });

  testWidgets('catalog retry keeps the story draft', (tester) async {
    final repo = FakeDiscovery();
    final social = FixtureSocial();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          discoveryProvider.overrideWithValue(repo),
          tripsProvider.overrideWithValue(FixtureTrips()),
          socialProvider.overrideWithValue(social),
        ],
        child: const TripMateShellApp(),
      ),
    );
    await tester.pumpAndSettle();
    await click(tester, 'Community');
    final failed = Completer<Catalog>();
    repo.catalogOverride = failed.future;
    await click(tester, 'New story');
    await tester.enterText(find.byType(TextField).first, 'Draft survives');
    await tester.enterText(find.byType(TextField).last, 'Original text stays.');
    failed.completeError(StateError('Catalog unavailable'));
    await tester.pumpAndSettle();
    expect(
      find.text('Catalog unavailable. You can still publish original text.'),
      findsOneWidget,
    );
    repo.catalogOverride = null;
    await click(tester, 'Retry catalog');
    expect(find.text('Draft survives'), findsOneWidget);
    expect(find.text('Original text stays.'), findsOneWidget);
    expect(find.text('No place or guide'), findsOneWidget);
    await click(tester, 'Preview for members');
    expect(find.text('Draft survives'), findsOneWidget);
  });

  testWidgets('B09-W01 canceling a reviewed draft issues no publish request', (
    tester,
  ) async {
    final social = FixtureSocial();
    await showComposer(tester, social, 390);
    await click(tester, 'Preview for members');
    expect(find.text('Member preview'), findsOneWidget);
    expect(find.text('A local story'), findsOneWidget);
    final publish = tester.widget<FilledButton>(
      find.ancestor(
        of: find.text('Publish to members'),
        matching: find.byType(FilledButton),
      ),
    );
    expect(publish.onPressed, isNull);
    await tester.tap(find.byTooltip('Cancel draft'));
    await tester.pumpAndSettle();
    expect(social.commands.map((entry) => entry.kind), ['preview', 'cancel']);
    expect(find.text('A local story'), findsNothing);
  });

  testWidgets(
    'B09-W02 explicit approval and uncertain retry retain the same command',
    (tester) async {
      final social = FixtureSocial();
      await showComposer(tester, social, 1440);
      await click(tester, 'Preview for members');
      await click(
        tester,
        'I reviewed this story and approve the sandbox members audience',
      );
      await click(tester, 'Publish to members');
      expect(find.textContaining('Result unconfirmed'), findsOneWidget);
      await click(tester, 'Check same request');
      expect(social.commands.last, same(social.commands[1]));
      expect(social.commands.last.payload, {
        'preview': social.commands.first.id,
        'digest': 'fixture-review',
        'audience': 'members',
      });
      expect(find.text('New story'), findsOneWidget);
    },
  );
}
