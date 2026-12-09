import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tripmate/features/discovery/repository.dart';
import 'package:tripmate/features/offline/authority.dart';
import 'package:tripmate/features/offline/package.dart';
import 'package:tripmate/features/today/travel_day.dart';

import 'b04_discovery_test.dart' show FakeDiscovery, start, tapText;

const reference = ContentRef(ContentKind.place, 'stb-1001');
const card = ContentCard(reference, {
  'name': 'National Gallery Singapore',
  'zone': 'Asia/Singapore',
  'category': 'Culture',
  'destinationId': 'singapore',
  'searchAliases': ['gallery editorial alias'],
  'observedOn': '2018-06-19',
  'freshness': 'stale',
  'address': 'Fixture civic address',
});
const notice = 'Tourist Attractions · Singapore Open Data Licence v1.0';

class SingaporeDiscovery extends FakeDiscovery {
  @override
  Future<Catalog> catalog() async => const Catalog(
    [
      {
        'id': 'singapore',
        'name': 'Singapore',
        'area': 'Southeast Asia',
        'description': 'Test destination',
      },
    ],
    [card],
    [],
    notice: notice,
  );

  @override
  Future<TargetResult> resolve(ContentRef ref) async => ref.key == reference.key
      ? const TargetResult(
          TargetStatus.available,
          card: card,
          source: {'attribution': notice, 'version': 'fixture'},
        )
      : const TargetResult(TargetStatus.unavailable);
}

void main() {
  test(
    'B11-U01 Singapore civil boundary and synthetic-only prepared admission',
    () {
      final before = DateTime.utc(2026, 12, 1, 15, 59);
      final at = DateTime.utc(2026, 12, 1, 16, 0);
      expect(
        travelLocalDay(at, 'Asia/Singapore'),
        travelLocalDay(before, 'Asia/Singapore')! + 1,
      );
      expect(
        admitsPreparedCatalog({
          'synthetic': false,
          'edition': 'singapore-reviewed',
        }),
        isFalse,
      );
      expect(admitsPreparedCatalog({'synthetic': true}), isTrue);
      expect(
        () => projectPreparedPlace(card.data, {'preparedPlaceFields': []}),
        throwsA(isA<DownloadFailure>()),
      );
    },
  );

  testWidgets(
    'B11-W01 text-first catalog, aliases and historical place details',
    (tester) async {
      await start(tester, SingaporeDiscovery());
      await tapText(tester, 'Explore');
      expect(find.text(notice), findsOneWidget);
      expect(find.byType(Image), findsNothing);
      await tester.enterText(find.byType(TextField).first, 'editorial alias');
      await tester.pumpAndSettle();
      await tapText(tester, 'National Gallery Singapore');
      expect(
        find.textContaining('Historical catalog record · 2018-06-19'),
        findsOneWidget,
      );
      expect(find.text('Practical details unavailable'), findsOneWidget);
    },
  );
}
