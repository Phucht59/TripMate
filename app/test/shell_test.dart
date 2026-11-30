import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tripmate/app/shell.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  for (final width in [390.0, 1440.0]) {
    testWidgets(
      'FND-W${width == 390 ? "01" : "02"} four routes at ${width.toInt()} logical pixels',
      (tester) async {
        tester.view.devicePixelRatio = 1;
        tester.view.physicalSize = Size(width, 844);
        addTearDown(tester.view.resetPhysicalSize);
        addTearDown(tester.view.resetDevicePixelRatio);
        await tester.pumpWidget(const ProviderScope(child: TripMateShellApp()));
        await tester.pumpAndSettle();
        expect(find.byKey(const ValueKey('page-Today')), findsOneWidget);
        expect(
          find.byType(width == 390 ? NavigationBar : NavigationRail),
          findsOneWidget,
        );
        for (final name in ['Explore', 'Trips', 'Community', 'Today']) {
          await tester.tap(find.text(name).first);
          await tester.pumpAndSettle();
          expect(find.byKey(ValueKey('page-$name')), findsOneWidget);
          expect(tester.takeException(), isNull);
        }
        await tester.pumpWidget(const SizedBox.shrink());
      },
    );
  }
}
