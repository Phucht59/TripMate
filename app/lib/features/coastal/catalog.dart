import 'dart:convert';

import 'models.dart';

typedef CatalogPhoto = ({
  String url,
  String thumbnail,
  String title,
  String author,
  String licence,
  String licenceUrl,
  String source,
});

class TravelCatalog {
  const TravelCatalog(this.places, this.guides, this.photos, this.source);

  final List<Place> places;
  final List<Guide> guides;
  final Map<String, CatalogPhoto> photos;
  final String source;

  factory TravelCatalog.decode(String source) {
    final data = jsonDecode(source) as Map<String, dynamic>;
    if (data['schema'] != 1) {
      throw const FormatException('Unsupported travel catalog');
    }
    final places = <String, Place>{};
    for (final row in data['places'] as List<dynamic>) {
      final id = row['id'] as String;
      final images = (row['photos'] as List).cast<String>();
      final category = switch (row['category']) {
        'Outdoors' => 'Nature',
        'Waterfront' => 'City walks',
        'Food' => 'Food & drink',
        _ => row['category'] as String,
      };
      places[id] = Place(
        id,
        row['name'],
        'Singapore',
        category,
        images.firstOrNull ?? '',
        row['address'] ?? '',
        '',
        null,
        gallery: images.skip(1).toList(),
        aliases: (row['searchAliases'] as List?)?.cast<String>() ?? const [],
        observedOn: row['observedOn'] as String?,
      );
    }
    final guides = <Guide>[
      for (final row in data['guides'] as List<dynamic>)
        Guide(row['id'], row['name'], row['description'], row['photo'], [
          for (final day in row['days'] as List)
            [
              for (final id in day['stops'] as List)
                Activity(id, places[id]!.title, placeId: id),
            ],
        ]),
    ];
    final photos = <String, CatalogPhoto>{
      for (final entry in (data['media'] as Map<String, dynamic>).entries)
        entry.key: (
          url: entry.value['image'] as String,
          thumbnail: entry.value['thumbnail'] as String,
          title: entry.value['title'] as String,
          author: entry.value['author'] as String,
          licence: entry.value['licence'] as String,
          licenceUrl: entry.value['licenceUrl'] as String,
          source: entry.value['source'] as String,
        ),
    };
    return TravelCatalog(
      places.values.toList(),
      guides,
      photos,
      data['source'],
    );
  }
}
