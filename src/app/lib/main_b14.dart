import 'dart:convert';
import 'dart:js_interop';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'app/design.dart';
import 'app/runtime.dart';
import 'app/shell.dart';
import 'features/discovery/repository.dart';
import 'features/offline/lan_catalog.dart';
import 'features/offline/lan_pilot.dart';
import 'features/offline/lan_workspace.dart';
import 'features/today/screen.dart';
import 'features/today/travel_day.dart';
import 'features/trips/edit_repository.dart';
import 'features/trips/editing.dart';
import 'features/trips/repository.dart';

@JS('tripMateB14.read')
external JSPromise<JSString?> _read();
@JS('tripMateB14.change')
external JSPromise<JSAny?> _change(JSFunction update);
@JS('tripMateB14.readyForOffline')
external JSPromise<JSBoolean> _readyForOffline();
@JS('tripMateB14.catalog')
external JSPromise<JSString> _catalog();
@JS('tripMateB14.applyEditsReady')
external JSPromise<JSFunction> _applyEditsReady();
@JS('tripMateB14.travelContext')
external JSString? _travelContext();
@JS('tripMateB14.rememberTravelContext')
external void _rememberTravelContext(JSString data);

TodaySession _travelSession() {
  final session = TodaySession(
    onChanged: (current) {
      final id = current.trip;
      final day = current.days[id];
      _rememberTravelContext(
        jsonEncode({
          'trip': id,
          'civilDate': day?.civilDate,
          'dayId': day?.dayId,
        }).toJS,
      );
    },
  );
  final stored = _travelContext();
  if (stored != null) {
    try {
      final data = asRow(jsonDecode(stored.toDart));
      session.trip = data['trip'] as String?;
      if (data['dayId'] case final String dayId when session.trip != null) {
        session.days[session.trip!] = TravelSelection(
          data['civilDate'] as int?,
          dayId,
        );
      }
    } on FormatException {
      // A preference can be discarded without touching the workspace.
    } on TypeError {
      session.trip = null;
    }
  }
  return session;
}

Future<LocalPlanEdit> _loadEditor() async {
  final apply = await _applyEditsReady().toDart;
  return (String tripId, TripData input) {
    final output = apply.callAsFunction(
      null,
      tripId.toJS,
      jsonEncode(input).toJS,
    );
    return asRow(jsonDecode((output as JSString).toDart));
  };
}

class _BrowserStore implements LanPilotStore {
  const _BrowserStore();

  @override
  Future<String?> read() async => (await _read().toDart)?.toDart;

  @override
  Future<void> change(String? Function(String?) update) async {
    JSString? apply(JSString? value) => update(value?.toDart)?.toJS;
    await _change(apply.toJS).toDart;
  }
}

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const _LanPilot());
}

class _LanPilot extends StatefulWidget {
  const _LanPilot();

  @override
  State<_LanPilot> createState() => _LanPilotState();
}

class _LanPilotState extends State<_LanPilot> {
  late final travelSession = _travelSession();
  final workspace = LanWorkspace(
    const _BrowserStore(),
    LanCatalog(() async => (await _catalog().toDart).toDart),
    _loadEditor,
  );
  bool busy = false;
  bool prepared = false;
  String? error;

  @override
  void initState() {
    super.initState();
    open();
  }

  Future<void> open({bool initialize = false, bool demo = false}) async {
    setState(() {
      busy = true;
      error = null;
    });
    var available = false;
    String? message;
    try {
      if (initialize) {
        final ready = (await _readyForOffline().toDart).toDart;
        if (ready) {
          await workspace.initialize(demo: demo);
        } else {
          message = 'Connect to the laptop over trusted HTTPS and try again.';
        }
      }
      available = await workspace.exists();
    } catch (_) {
      message = 'Device storage is unavailable. Reopen the app and try again.';
    }
    if (!mounted) return;
    setState(() {
      busy = false;
      prepared = available;
      error = message;
    });
  }

  @override
  Widget build(BuildContext context) {
    if (prepared) {
      return ProviderScope(
        overrides: [
          localPwaProvider.overrideWithValue(true),
          localWorkspaceProvider.overrideWithValue(true),
          tripsProvider.overrideWithValue(workspace),
          tripEditsProvider.overrideWithValue(workspace),
          discoveryProvider.overrideWithValue(workspace),
        ],
        child: TripMateShellApp(travelContext: travelSession),
      );
    }
    return MaterialApp(
      title: 'TripMate',
      theme: Editorial.theme(),
      home: Scaffold(
        appBar: AppBar(title: const Text('TripMate')),
        body: SafeArea(
          child: PageFrame(
            maxWidth: 520,
            children: [
              const SizedBox(height: Editorial.large),
              Text(
                'Plan your next trip',
                style: Theme.of(context).textTheme.displaySmall,
              ),
              const SizedBox(height: Editorial.medium),
              StatePanel(
                'Local workspace',
                message: busy ? 'Checking device storage…' : error ?? 'Explore Singapore and keep your itinerary on this device.',
                action: Wrap(
                  spacing: 10,
                  runSpacing: 8,
                  children: [
                    FilledButton(
                      onPressed: busy ? null : () => open(initialize: true),
                      child: const Text('Start planning'),
                    ),
                    OutlinedButton(
                      onPressed: busy
                          ? null
                          : () => open(initialize: true, demo: true),
                      child: const Text('Prepare demo trip'),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
