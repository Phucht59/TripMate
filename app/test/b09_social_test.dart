import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tripmate/app/shell.dart';
import 'package:tripmate/features/discovery/repository.dart';
import 'package:tripmate/features/social/repository.dart';
import 'package:tripmate/features/trips/repository.dart';

import 'b04_discovery_test.dart' show FakeDiscovery;
import 'b05_trips_test.dart' show FixtureTrips;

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
