import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'features/coastal/app.dart';
import 'features/coastal/browser_storage.dart';
import 'features/coastal/catalog.dart';
import 'features/coastal/demo_repository.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final TravelCatalog catalog;
  try {
    catalog = TravelCatalog.decode(
      await rootBundle.loadString('assets/travel/catalog.json'),
    );
  } catch (_) {
    runApp(
      const MaterialApp(
        home: Scaffold(
          body: Center(
            child: Text(
              'TripMate couldn’t open the travel catalog. Refresh to try again.',
            ),
          ),
        ),
      ),
    );
    return;
  }
  const sample = bool.fromEnvironment('TRIPMATE_SAMPLE_WORKSPACE');
  String? saved;
  var storageAvailable = true;
  if (!sample) {
    try {
      saved = readWorkspace();
    } catch (_) {
      storageAvailable = false;
    }
  }
  final repo = CoastalDemoRepository(
    catalog: catalog,
    isSample: sample,
    savedWorkspace: saved,
    writeWorkspace: sample
        ? null
        : (value) {
            if (readWorkspace() != saved) {
              throw StateError('Workspace changed in another tab');
            }
            writeWorkspace(value);
            saved = value;
          },
  );
  if (!storageAvailable) repo.storageAvailable = false;
  runApp(CoastalApp(repository: repo));
}
