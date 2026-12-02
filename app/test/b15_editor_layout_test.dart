import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tripmate/app/design.dart';
import 'package:tripmate/features/trips/editor_panels.dart';

void main() {
  testWidgets('B15 mobile editor action stays above the keyboard', (
    tester,
  ) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(390, 664);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetViewInsets);
    String? result;
    await tester.pumpWidget(
      MaterialApp(
        theme: Editorial.theme(),
        home: Scaffold(
          body: Builder(
            builder: (context) => TextButton(
              onPressed: () async {
                result = await editorSheet<String>(
                  context,
                  (sheet) => Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const TextField(
                        decoration: InputDecoration(
                          labelText: 'Activity title',
                        ),
                      ),
                      FilledButton(
                        onPressed: () => Navigator.of(sheet).pop('saved'),
                        child: const Text('Apply to draft'),
                      ),
                    ],
                  ),
                );
              },
              child: const Text('Open editor'),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('Open editor'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'Walk the quay');
    tester.view.viewInsets = const FakeViewPadding(bottom: 320);
    await tester.pumpAndSettle();

    final action = find.widgetWithText(FilledButton, 'Apply to draft');
    expect(tester.getBottomRight(action).dy, lessThanOrEqualTo(664 - 320));
    expect(
      tester.getSize(action).height,
      greaterThanOrEqualTo(Editorial.touch),
    );
    await tester.tap(action);
    await tester.pumpAndSettle();
    expect(result, 'saved');
    expect(tester.takeException(), isNull);
  });
}
