import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tripmate/app/shell.dart';
import 'package:tripmate/core/local_commands.dart';
import 'package:tripmate/features/sharing/owner.dart';
import 'package:tripmate/features/sharing/repository.dart';
import 'package:tripmate/features/trips/repository.dart';

import 'b05_trips_test.dart' show FixtureTrips;

const trip = 'PrivateTrip000000001';
const viewId = 'OpaqueView0000000001';
const projected = <String, dynamic>{
  'destination': 'Porto Vela',
  'zone': 'Europe/Lisbon',
  'startDay': 20788,
  'revision': 2,
  'days': [
    {
      'ordinal': 1,
      'stops': [
        {
          'name': 'Amber Quay',
          'minute': 750,
          'address': '76 Amber Walk',
          'attribution': 'Synthetic venue',
        },
      ],
    },
    {
      'ordinal': 2,
      'stops': [
        {
          'name': 'Cedar Terrace',
          'minute': null,
          'address': null,
          'attribution': 'Synthetic venue',
        },
      ],
    },
  ],
  'unscheduled': [],
};

class FixtureShareCommands implements LocalCommands {
  final requests = <LocalCommand>[];
  bool uncertain = true;
  int revision = 0;

  @override
  LocalCommand begin(String kind, TripData payload) =>
      LocalCommand('request-${requests.length}', kind, payload, 0);

  @override
  Future<TripData> submit(LocalCommand command) async {
    requests.add(command);
    if (command.kind == 'inspect') {
      return {
        'status': 'confirmed',
        'base': revision,
        'lifecycle': 'OPEN',
        'grants': [
          if (revision != 0)
            {
              'name': 'Theo Rowan',
              'handle': 'theo',
              'state': 'active',
              'expires': null,
              'revocable': true,
            },
        ],
      };
    }
    if (command.kind == 'preview') {
      return {
        'status': 'ready',
        'name': 'Theo Rowan',
        'handle': 'theo',
        'expires': null,
        'digest': 'fixed-review',
        'projected': projected,
        'regrant': false,
      };
    }
    if (uncertain) {
      uncertain = false;
      return {'status': 'unknown'};
    }
    revision++;
    return {'status': 'confirmed', 'accessRevision': revision};
  }
}

class FixtureSharing implements ShareRepository {
  @override
  final commands = FixtureShareCommands();
  bool allowed = true;
  bool online = true;
  int reads = 0;

  @override
  Future<SharedView?> view(String id) async {
    reads++;
    if (!online) throw StateError('disconnected');
    return allowed ? const SharedView(viewId, projected) : null;
  }

  @override
  Future<SharedPage> list({Object? after}) async {
    final result = await view(viewId);
    return (trips: result == null ? <SharedView>[] : [result], next: null);
  }
}

class SparseSharing extends FixtureSharing {
  @override
  Future<SharedPage> list({Object? after}) async => after == null
      ? (trips: <SharedView>[], next: 'next')
      : (trips: [const SharedView(viewId, projected)], next: null);
}

Future<void> tap(WidgetTester tester, Finder finder) async {
  await tester.ensureVisible(finder.last);
  await tester.tap(finder.last);
  await tester.pumpAndSettle();
}

void resize(WidgetTester tester, double width) {
  tester.view.devicePixelRatio = 1;
  tester.view.physicalSize = Size(width, 1240);
  addTearDown(tester.view.resetDevicePixelRatio);
  addTearDown(tester.view.resetPhysicalSize);
}

void main() {
  testWidgets('Shared list retains navigation past an empty authorized page', (
    tester,
  ) async {
    resize(tester, 1440);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          tripsProvider.overrideWithValue(FixtureTrips()),
          sharingProvider.overrideWithValue(SparseSharing()),
        ],
        child: const TripMateShellApp(),
      ),
    );
    await tester.pumpAndSettle();
    await tap(tester, find.text('Trips'));
    await tap(tester, find.text('Shared with me'));
    expect(find.text('No available itineraries on this page'), findsOneWidget);
    expect(find.text('No shared itineraries available'), findsNothing);
    await tap(tester, find.text('Next page'));
    expect(find.text('Porto Vela'), findsOneWidget);
    await tap(tester, find.text('Previous page'));
    expect(find.text('No available itineraries on this page'), findsOneWidget);
  });
  testWidgets(
    'B10-W01 exact recipient and preview, canceled grant and same-operation retry',
    (tester) async {
      resize(tester, 390);
      final commands = FixtureShareCommands();
      await tester.pumpWidget(MaterialApp(home: ShareAccess(commands, trip)));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField).first, 'theo');
      await tap(tester, find.text('Preview view access'));
      expect(
        find.text('Choose no expiry or enter a UTC date and time.'),
        findsOneWidget,
      );
      await tap(tester, find.byType(DropdownButtonFormField<String>));
      await tap(tester, find.text('No expiry'));
      await tap(tester, find.text('Preview view access'));
      expect(find.text('Theo Rowan · @theo · View only'), findsOneWidget);
      expect(find.text('Amber Quay'), findsOneWidget);
      await tap(tester, find.text('Cancel preview'));
      expect(
        commands.requests.where((entry) => entry.kind == 'grant'),
        isEmpty,
      );
      await tap(tester, find.text('Preview view access'));
      await tap(tester, find.text('Confirm view grant'));
      expect(find.textContaining('Result unconfirmed'), findsOneWidget);
      final request = commands.requests.last;
      await tap(tester, find.text('Check same access request'));
      expect(
        commands.requests.where((entry) => entry.kind == 'grant').last,
        same(request),
      );
      expect(find.text('active · View only\nNo expiry'), findsOneWidget);
    },
  );

  testWidgets(
    'B10-W02 shared list and day navigation suppress old data on loss',
    (tester) async {
      resize(tester, 1440);
      final sharing = FixtureSharing();
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            tripsProvider.overrideWithValue(FixtureTrips()),
            sharingProvider.overrideWithValue(sharing),
          ],
          child: const TripMateShellApp(),
        ),
      );
      await tester.pumpAndSettle();
      await tap(tester, find.text('Trips'));
      expect(find.text('My trips'), findsOneWidget);
      await tap(tester, find.text('Shared with me'));
      await tap(tester, find.text('Porto Vela'));
      expect(find.text('View only · Confirmed revision 2'), findsOneWidget);
      expect(find.text('Amber Quay'), findsOneWidget);
      expect(find.text('Prepare offline'), findsNothing);
      expect(find.text('Add activity'), findsNothing);
      await tap(tester, find.byTooltip(RegExp(r'^Go to itinerary day 2')));
      expect(find.text('Cedar Terrace'), findsOneWidget);
      sharing.online = false;
      await tester.pump(const Duration(seconds: 3));
      await tester.pumpAndSettle();
      expect(find.text('Shared access unavailable'), findsOneWidget);
      expect(find.text('Cedar Terrace'), findsNothing);
      sharing.online = true;
      sharing.allowed = false;
      await tap(tester, find.text('Check again'));
      expect(
        find.text('This itinerary cannot be viewed with your current access.'),
        findsOneWidget,
      );
    },
  );
}
