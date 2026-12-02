import 'dart:js_interop';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'app/design.dart';
import 'app/runtime.dart';
import 'app/shell.dart';
import 'features/discovery/repository.dart';
import 'features/offline/lan_pilot.dart';
import 'features/trips/edit_repository.dart';
import 'features/trips/repository.dart';

@JS('tripMateB14.read')
external JSPromise<JSString?> _read();
@JS('tripMateB14.change')
external JSPromise<JSAny?> _change(JSFunction update);
@JS('tripMateB14.readyForOffline')
external JSPromise<JSBoolean> _readyForOffline();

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
  static const trips = LanPilotTrips(_BrowserStore());
  bool busy = false;
  bool prepared = false;
  String? error;

  @override
  void initState() {
    super.initState();
    open();
  }

  Future<void> open({bool prepare = false}) async {
    setState(() {
      busy = true;
      error = null;
    });
    var available = false;
    String? message;
    try {
      if (prepare) {
        final ready = (await _readyForOffline().toDart).toDart;
        if (ready) {
          await trips.prepare();
        } else {
          message = 'Connect to the laptop over trusted HTTPS and try again.';
        }
      }
      available = await trips.read(LanPilotTrips.tripId) != null;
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
          tripsProvider.overrideWithValue(trips),
          tripEditsProvider.overrideWithValue(trips),
          discoveryProvider.overrideWithValue(const LanPilotPlaces()),
        ],
        child: const TripMateShellApp(),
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
                'Start with a sample trip',
                style: Theme.of(context).textTheme.displaySmall,
              ),
              const SizedBox(height: Editorial.medium),
              StatePanel(
                'Lumen Harbor',
                message: busy ? 'Checking offline storage…' : error ?? 'Open a two-day itinerary, find an address, and try editing an activity. Edits are saved on this device.',
                action: FilledButton.icon(
                  onPressed: busy ? null : () => open(prepare: true),
                  icon: const Icon(Icons.download_outlined),
                  label: const Text('Prepare demo trip'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
