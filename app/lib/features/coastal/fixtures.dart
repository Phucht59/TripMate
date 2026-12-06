import 'models.dart';

abstract final class CoastalFixtures {
  static final today = DateTime.utc(2026, 12, 3);
  static const nowMinute = 9 * 60 + 20;

  // Ordered suggestions for the sample photos. A meal photo has no landmark
  // suggestion even when its story is tagged with a venue.
  static const recognitionCandidates = <String, List<String>>{
    'gardens': ['gardens', 'bay'],
    'grove': ['gardens', 'bay'],
    'gallery': ['gallery'],
    'gallery-evening': ['gallery'],
    'chinatown': ['chinatown'],
    'kampong': ['mosque'],
    'bay': ['bay', 'gardens'],
  };

  static const travelers = [
    Traveler(
      'owner',
      'Theo Nguyen',
      'theo',
      'City walks, local food and places worth returning to.',
      'sage',
    ),
    Traveler(
      'member',
      'Mira Vale',
      'mira',
      'Slow travel and mornings in the city.',
      'peach',
      cover: 'gardens',
    ),
    Traveler(
      'other',
      'Daniel Tan',
      'daniel',
      'Always looking for the next hawker lunch.',
      'sand',
      cover: 'bay',
    ),
    Traveler(
      'outsider',
      'Jun Lee',
      'jun',
      '',
      'sage',
      showCity: false,
      cover: 'kampong',
    ),
  ];

  static const places = [
    Place(
      'gardens',
      'Gardens by the Bay',
      'Marina Bay',
      'Nature',
      'gardens',
      '18 Marina Gardens Drive, Singapore',
      'Follow the paths between the Supertrees and take time for the waterfront gardens.',
      120,
      gallery: ['grove'],
    ),
    Place(
      'gallery',
      'National Gallery Singapore',
      'Civic District',
      'Culture',
      'gallery',
      '1 St Andrew’s Road, Singapore',
      'Art from Singapore and Southeast Asia fills the former City Hall and Supreme Court. Take a slower afternoon to explore both wings.',
      120,
      gallery: ['gallery-evening'],
    ),
    Place(
      'chinatown',
      'Chinatown',
      'Outram',
      'City walks',
      'chinatown',
      'Pagoda Street, Singapore',
      'Explore shophouses, side streets and neighborhood food stops at your own pace.',
      90,
    ),
    Place(
      'mosque',
      'Sultan Mosque',
      'Kampong Glam',
      'Culture',
      'kampong',
      '3 Muscat Street, Singapore',
      'The gold dome anchors a walk through the lanes and shophouses of Kampong Glam.',
      45,
    ),
    Place(
      'bay',
      'Marina Bay',
      'Downtown Core',
      'City walks',
      'bay',
      'Marina Bay waterfront, Singapore',
      'Walk the promenade for a changing view of the water, bridges and skyline.',
      60,
    ),
    Place(
      'food',
      'Maxwell Food Centre',
      'Chinatown',
      'Food & drink',
      'food',
      '1 Kadayanallur Street, Singapore',
      'Pause for a hawker lunch in a busy neighborhood gathering spot.',
      60,
    ),
  ];

  static const cityDay = [
    Activity(
      'gallery-stop',
      'National Gallery Singapore',
      placeId: 'gallery',
      minute: 600,
      duration: 120,
    ),
    Activity('lunch-stop', 'Lunch in Chinatown', placeId: 'food', minute: 750),
    Activity(
      'gardens-stop',
      'Gardens by the Bay',
      placeId: 'gardens',
      minute: 900,
      duration: 120,
    ),
  ];
  static const guides = [
    Guide(
      'three-days',
      'Three days in Singapore',
      'A balanced first visit with art, food, gardens and time to wander.',
      'chinatown',
      [
        cityDay,
        [
          Activity(
            'mosque-stop',
            'Sultan Mosque',
            placeId: 'mosque',
            minute: 630,
            duration: 45,
          ),
          Activity(
            'pagoda-stop',
            'Pagoda Street walk',
            placeId: 'chinatown',
            minute: 855,
          ),
        ],
        [
          Activity(
            'bay-stop',
            'Marina Bay waterfront walk',
            placeId: 'bay',
            minute: 960,
          ),
        ],
      ],
    ),
    Guide(
      'culture',
      'A weekend of food & culture',
      'Two relaxed days around the Civic District and Chinatown.',
      'gallery',
      [
        [
          Activity(
            'art-stop',
            'National Gallery Singapore',
            placeId: 'gallery',
            minute: 660,
            duration: 120,
          ),
        ],
        [
          Activity(
            'food-stop',
            'Maxwell Food Centre',
            placeId: 'food',
            minute: 720,
          ),
        ],
      ],
    ),
    Guide(
      'waterfront',
      'Singapore by the waterfront',
      'The best of a day along the bay, from the promenade to the gardens.',
      'bay',
      [
        [
          Activity('walk-stop', 'Marina Bay', placeId: 'bay', minute: 540),
          Activity(
            'tree-stop',
            'Gardens by the Bay',
            placeId: 'gardens',
            minute: 960,
          ),
        ],
      ],
    ),
  ];
  static const stories = [
    Story(
      id: 'supertrees',
      author: 'member',
      title: 'A morning under the Supertrees',
      caption: 'The city feels so different when you slow down. I spent the morning wandering around the gardens.',
      photos: ['gardens', 'grove'],
      placeId: 'gardens',
      guideId: 'three-days',
    ),
    Story(
      id: 'pagoda',
      author: 'owner',
      title: 'An afternoon in Chinatown',
      caption: 'Shophouses, side streets and a long lunch. One of my favorite walks in Singapore.',
      photos: ['chinatown', 'food'],
      placeId: 'chinatown',
      guideId: 'culture',
    ),
    Story(
      id: 'hawker',
      author: 'owner',
      title: 'A lunch worth slowing down for',
      caption: 'A plate of chicken rice before the afternoon crowds.',
      photos: ['food'],
      placeId: 'food',
    ),
    Story(
      id: 'lanes',
      author: 'other',
      title: 'Wandering Kampong Glam',
      caption: 'The late morning light in the lanes around Sultan Mosque.',
      photos: ['kampong'],
      placeId: 'mosque',
    ),
    Story(
      id: 'water',
      author: 'owner',
      title: 'A walk around the bay',
      caption: 'My favorite way to end a day in the city.',
      photos: ['bay'],
      placeId: 'bay',
      guideId: 'waterfront',
    ),
    Story(
      id: 'art',
      author: 'member',
      title: 'A morning at the National Gallery',
      caption: 'I left an entire morning open for the galleries.',
      photos: ['gallery'],
      placeId: 'gallery',
      guideId: 'culture',
    ),
  ];

  static Map<String, CoastalTrip> trips() {
    CoastalTrip example(
      String id,
      String name,
      String owner,
      String photo,
      int start,
      int length, {
      List<List<Activity>>? days,
      bool archived = false,
    }) => CoastalTrip(
      id: id,
      owner: owner,
      name: name,
      destination: 'Singapore',
      photo: photo,
      start: today.add(Duration(days: start)),
      end: today.add(Duration(days: start + length - 1)),
      days: days ?? List.generate(length, (_) => const <Activity>[]),
      archived: archived,
    );
    final examples = [
      example(
        'city-break',
        'Singapore City Break',
        'owner',
        'bay',
        0,
        4,
        days: [cityDay, guides.first.days[1], guides.first.days[2], []],
      ),
      example('culture-weekend', 'A culture weekend', 'owner', 'kampong', 9, 2),
      example('green-escape', 'A green city escape', 'owner', 'gardens', 16, 2),
      example(
        'neighborhoods',
        'Food & neighborhood walks',
        'owner',
        'chinatown',
        23,
        2,
      ),
      example(
        'last-visit',
        'A weekend by the bay',
        'owner',
        'bay',
        -12,
        2,
        archived: true,
      ),
      example(
        'mira-weekend',
        'Mira’s waterfront weekend',
        'member',
        'grove',
        8,
        1,
      ),
    ];
    return {for (final trip in examples) trip.id: trip};
  }

  static const zones = [
    'Asia/Singapore',
    'Asia/Ho_Chi_Minh',
    'Asia/Bangkok',
    'Asia/Tokyo',
    'Europe/London',
    'America/Los_Angeles',
    'UTC',
  ];
}
