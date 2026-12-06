import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:tripmate/features/coastal/catalog.dart';
import 'package:tripmate/features/coastal/demo_repository.dart';
import 'package:tripmate/features/coastal/models.dart';

void main() {
  final catalog = TravelCatalog.decode(
    File('assets/travel/catalog.json').readAsStringSync(),
  );

  test('The published STB places, routes and Commons images are linked', () {
    expect(catalog.places, hasLength(26));
    expect(catalog.guides, hasLength(8));
    expect(catalog.photos, hasLength(12));
    final gallery = catalog.places.singleWhere(
      (place) => place.id == 'stb-1001',
    );
    expect(gallery.address, "1 St Andrew's Road");
    expect(gallery.observedOn, '2018-06-19');
    expect(gallery.duration, isNull);
    final placeIds = catalog.places.map((place) => place.id).toSet();
    for (final guide in catalog.guides) {
      for (final activity in guide.days.expand((day) => day)) {
        expect(placeIds, contains(activity.placeId));
      }
    }
    for (final photo in catalog.photos.values) {
      for (final value in [photo.url, photo.thumbnail]) {
        final uri = Uri.parse(value);
        expect(uri.scheme, 'https');
        expect(uri.host, 'thumb.wikimedia.org');
      }
      expect(photo.author, isNotEmpty);
      expect(photo.licenceUrl, startsWith('https://creativecommons.org/'));
    }
  });

  test(
    'Personal trips, journal and bookmarks restore without sample content',
    () {
      String? workspace;
      final repo = CoastalDemoRepository(
        catalog: catalog,
        isSample: false,
        writeWorkspace: (value) => workspace = value,
      );
      addTearDown(repo.dispose);
      expect(repo.stories, isEmpty);
      expect(repo.ownTrips, isEmpty);
      final place = repo.places.first;
      repo.toggleSave(place.key);
      final id = repo.nextId('trip');
      repo.saveTrip(
        CoastalTrip(
          id: id,
          owner: 'owner',
          name: 'Singapore walk',
          destination: 'Singapore',
          start: repo.today,
          end: repo.today,
          days: [
            [
              Activity(
                repo.nextId('activity'),
                place.title,
                placeId: place.id,
                minute: 600,
              ),
            ],
          ],
          notes: 'Private reminder',
        ),
      );
      final review = repo.previewStory((
        title: 'Notes from Singapore',
        caption: 'Bring water',
        photos: [],
        placeId: place.id,
        tripId: id,
        sharedActivityIds: null,
        audience: Audience.onlyMe,
      ))!;
      expect(repo.publish(review), isNotNull);

      final reloaded = CoastalDemoRepository(
        catalog: catalog,
        isSample: false,
        savedWorkspace: workspace,
      );
      addTearDown(reloaded.dispose);
      expect(reloaded.saved, contains(place.key));
      expect(reloaded.trip(id)?.notes, 'Private reminder');
      expect(reloaded.trip(id)?.days.single.single.placeId, place.id);
      expect(reloaded.stories.single.itinerary.single, [place.title]);
      expect(reloaded.nextId('trip'), isNot(id));
    },
  );
}
