import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tripmate/app/shell.dart';
import 'package:tripmate/features/privacy/recovery.dart';

void main() {
  test('B12-U01 exact operation cutoff and minimal draft binding', () {
    final issued = DateTime.utc(2026, 12, 1);
    final digest = creationDigest({
      'title': 'First intent',
      'body': 'unsaved draft',
    });
    expect(digest, creationDigest({'title': 'First intent'}));
    expect(digest, isNot(creationDigest({'title': 'Altered intent'})));
    final entry = RecoveryIntent('id', 'CREATE', 'target', 0, issued, digest);
    expect(
      entry.expired(issued.add(const Duration(hours: 23, minutes: 59))),
      isFalse,
    );
    expect(entry.expired(issued.add(operationHorizon)), isTrue);
    expect(
      entry.fields('demo').keys,
      unorderedEquals([
        'environment',
        'kind',
        'targetId',
        'base',
        'issuedAt',
        'digest',
      ]),
    );
  });

  testWidgets(
    'B12-W01 privacy is a session action alongside the four destinations',
    (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(390, 910);
      addTearDown(tester.view.resetDevicePixelRatio);
      addTearDown(tester.view.resetPhysicalSize);
      await tester.pumpWidget(
        ProviderScope(child: TripMateShellApp(onSignOut: () {})),
      );
      await tester.pumpAndSettle();
      for (final destination in ['Today', 'Explore', 'Trips', 'Community']) {
        expect(find.text(destination), findsWidgets);
      }
      await tester.tap(find.byTooltip('Privacy & Data'));
      await tester.pumpAndSettle();
      expect(find.text('Privacy & Data'), findsOneWidget);
      expect(find.textContaining('expire after 14 days'), findsOneWidget);
      expect(
        find.text('Operation recovery requires online sign-in.'),
        findsOneWidget,
      );
      expect(find.text('Remove all local downloads'), findsNothing);
    },
  );
}
