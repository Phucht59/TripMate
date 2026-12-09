import 'package:material_ui/material_ui.dart';

import '../../app/afterglow.dart';

class SingaporePhoto {
  const SingaporePhoto(
    this.asset,
    this.title,
    this.creator,
    this.license,
    this.source, {
    this.thumbnailOnly = false,
  });

  final String asset;
  final String title;
  final String creator;
  final String license;
  final String source;
  final bool thumbnailOnly;

  String get licenseUrl => switch (license) {
    'CC BY-SA 4.0' => 'https://creativecommons.org/licenses/by-sa/4.0/',
    'CC BY-SA 2.0' => 'https://creativecommons.org/licenses/by-sa/2.0/',
    'CC BY 2.0' => 'https://creativecommons.org/licenses/by/2.0/',
    'CC0 1.0' => 'https://creativecommons.org/publicdomain/zero/1.0/',
    _ => '',
  };

  String get attribution =>
      '$title\n$creator · $license\n$licenseUrl\n$source\n${thumbnailOnly ? '330 px source thumbnail; ' : ''}resized and encoded; display may be cropped.';

  static const marina = SingaporePhoto(
    'bay',
    'Marina Bay, Singapore',
    'Matti Blume',
    'CC BY-SA 4.0',
    'https://commons.wikimedia.org/wiki/File:Marina_Bay,_Singapore_(P1110047).jpg',
  );

  static const chinatown = SingaporePhoto(
    'chinatown',
    'Pagoda Street, Chinatown, Singapore',
    'kallerna',
    'CC BY-SA 4.0',
    'https://commons.wikimedia.org/wiki/File:Pagoda_Street_Chinatown_Singapore.jpg',
  );

  static const grove = SingaporePhoto(
    'grove',
    'Supertree Grove, Gardens by the Bay',
    'Mustang Joe',
    'CC0 1.0',
    'https://commons.wikimedia.org/wiki/File:Supertree_Grove,_Gardens_by_the_Bay,_Singapore1.jpg',
  );

  static const artScience = SingaporePhoto(
    'artscience',
    'ArtScience Museum, Marina Bay Sands, Singapore',
    'Basile Morin',
    'CC BY-SA 4.0',
    'https://commons.wikimedia.org/wiki/File:ArtScience_Museum,_Marina_Bay_Sands,_Singapore.jpg',
    thumbnailOnly: true,
  );

  static const botanic = SingaporePhoto(
    'botanic',
    'The Swan Lake Gazebo, Singapore Botanic Gardens',
    'Hugh Llewelyn',
    'CC BY-SA 2.0',
    'https://commons.wikimedia.org/wiki/File:The_Swan_Lake_Gazebo_(44659892574).jpg',
    thumbnailOnly: true,
  );

  static const henderson = SingaporePhoto(
    'henderson',
    'Henderson Waves, Singapore',
    'Schristia',
    'CC BY 2.0',
    'https://commons.wikimedia.org/wiki/File:Henderson_Waves,_Singapore.jpg',
    thumbnailOnly: true,
  );

  static const highlightOrder = [
    'stb-1016',
    'stb-1001',
    'stb-1002',
    'stb-1027',
    'stb-988',
    'stb-1034',
  ];

  static const places = {
    'stb-1001': SingaporePhoto(
      'gallery',
      'National Gallery from the Padang',
      'Orderinchaos',
      'CC BY-SA 4.0',
      'https://commons.wikimedia.org/wiki/File:National_Gallery_looking_side-on_from_Padang.jpg',
    ),
    'stb-1002': SingaporePhoto(
      'kampong',
      'Sultan Mosque, Singapore',
      'Ypsilon from Finland',
      'CC0 1.0',
      'https://commons.wikimedia.org/wiki/File:Masjid_Sultan_Singapore.JPG',
    ),
    'stb-1016': SingaporePhoto(
      'gardens',
      'Supertree Grove, Singapore',
      'Mustang Joe',
      'CC0 1.0',
      'https://commons.wikimedia.org/wiki/File:Supertree_Grove,_Singapore_(54147550238).jpg',
    ),
    'stb-1027': artScience,
    'stb-988': botanic,
    'stb-1034': henderson,
  };

  static const food = SingaporePhoto(
    'food',
    'Tian Tian Hainanese Chicken Rice, Maxwell Food Centre, Singapore',
    'bryan...',
    'CC BY-SA 2.0',
    'https://commons.wikimedia.org/wiki/File:Food_天天海南雞飯,_麥士威熟食中心,_隨拍,_新加坡,_Tian_Tian_Hainanese_Chicken_Rice,_Maxwell_Food_Centre,_Snapshot,_Singapore_(23591563750).jpg',
  );

  static final profilePresets = {
    marina.asset: marina,
    places['stb-1016']!.asset: places['stb-1016']!,
    places['stb-1001']!.asset: places['stb-1001']!,
    chinatown.asset: chinatown,
    places['stb-1002']!.asset: places['stb-1002']!,
    food.asset: food,
  };

  static SingaporePhoto forStory(String seed) {
    final lower = seed.toLowerCase();
    if (lower.contains('supertree') || lower.contains('garden')) return grove;
    if (lower.contains('chinatown') || lower.contains('pagoda')) {
      return chinatown;
    }
    if (lower.contains('gallery') || lower.contains('civic')) {
      return places['stb-1001']!;
    }
    if (lower.contains('mosque') || lower.contains('kampong')) {
      return places['stb-1002']!;
    }
    if (lower.contains('food') ||
        lower.contains('lunch') ||
        lower.contains('hawker')) {
      return food;
    }
    if (lower.contains('museum') || lower.contains('art')) return artScience;
    return marina;
  }

  // These mappings come from the reviewed guideCovers manifest.
  static final guideCovers = <String, SingaporePhoto>{
    'singapore-river-and-bay': marina,
    'singapore-civic-district-arts': places['stb-1001']!,
    'singapore-chinatown-heritage': chinatown,
    'singapore-bay-outdoors': grove,
    'singapore-neighbourhood-landmarks': places['stb-1002']!,
    'singapore-museums-and-design': artScience,
    'singapore-gardens-and-parks': botanic,
    'singapore-green-and-coastal': henderson,
  };

  Widget image({required double height, bool thumbnail = false}) => Builder(
    builder: (context) {
      final colors = Theme.of(context).colorScheme;
      final duration = AfterglowMotion.of(context, AfterglowMotion.standard);
      return SizedBox(
        height: height,
        width: double.infinity,
        child: ClipRRect(
          borderRadius: BorderRadius.circular(AfterglowRadii.media),
          child: DecoratedBox(
            decoration: BoxDecoration(
              color: colors.secondaryContainer.withValues(alpha: 0.42),
            ),
            child: Image.asset(
              'assets/coastal/$asset${thumbnail || thumbnailOnly ? '-thumb' : ''}.webp',
              fit: BoxFit.cover,
              gaplessPlayback: true,
              alignment:
                  asset == 'bay' ? Alignment.topCenter : Alignment.center,
              semanticLabel: '$title · $creator · $license',
              frameBuilder: (context, child, frame, wasSynchronouslyLoaded) {
                if (wasSynchronouslyLoaded || duration == Duration.zero) {
                  return child;
                }
                return AnimatedOpacity(
                  opacity: frame == null ? 0 : 1,
                  duration: duration,
                  curve: AfterglowMotion.curve,
                  child: child,
                );
              },
              errorBuilder: (_, _, _) => ColoredBox(
                color: colors.secondaryContainer,
                child: Center(
                  child: Icon(
                    Icons.landscape_outlined,
                    color: colors.primary,
                    size: 28,
                  ),
                ),
              ),
            ),
          ),
        ),
      );
    },
  );

  static SingaporePhoto forPlace(String id, {String? category}) {
    if (places[id] case final exact?) return exact;
    final lower = (category ?? '').toLowerCase();
    if (lower.contains('food') || lower.contains('dining')) return food;
    if (lower.contains('outdoor') || lower.contains('garden') || lower.contains('nature')) {
      return grove;
    }
    if (lower.contains('waterfront') || lower.contains('bay')) return marina;
    if (lower.contains('heritage') || lower.contains('temple') || lower.contains('culture')) {
      return chinatown;
    }
    return forStory(id);
  }

  Widget credits(BuildContext context) => const SizedBox.shrink();

  /// Compact, accessible attribution trigger overlaid in the corner of detail
  /// hero photography so license information remains reachable without
  /// cluttering cards or captions.
  Widget infoOverlayButton(BuildContext context) => Material(
    color: Colors.black.withValues(alpha: 0.48),
    shape: const CircleBorder(),
    child: IconButton(
      tooltip: 'Photo attribution: $title ($creator · $license)',
      constraints: const BoxConstraints.tightFor(width: 32, height: 32),
      padding: EdgeInsets.zero,
      iconSize: 16,
      color: Colors.white,
      icon: const Icon(Icons.info_outline),
      onPressed: () => showDialog<void>(
        context: context,
        builder: (context) => AlertDialog(
          title: const Text('Photo attribution'),
          content: SelectableText(attribution),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(context).pop(),
              child: const Text('Close'),
            ),
          ],
        ),
      ),
    ),
  );
}

class ProfilePhotoPreview extends StatelessWidget {
  const ProfilePhotoPreview({
    required this.cover,
    required this.avatar,
    this.coverHeight = 148,
    super.key,
  });

  final String cover;
  final String avatar;
  final double coverHeight;

  @override
  Widget build(BuildContext context) {
    final background = SingaporePhoto.profilePresets[cover];
    final portrait = SingaporePhoto.profilePresets[avatar];
    if (background == null && portrait == null) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Stack(
          clipBehavior: Clip.none,
          children: [
            if (background != null)
              background.image(height: coverHeight)
            else
              Container(
                height: 104,
                decoration: BoxDecoration(
                  color: Theme.of(context).colorScheme.secondaryContainer,
                  borderRadius: BorderRadius.circular(14),
                ),
              ),
            if (portrait != null)
              Positioned(
                left: 14,
                bottom: -14,
                width: 64,
                height: 64,
                child: ClipOval(
                  child: portrait.image(height: 64, thumbnail: true),
                ),
              ),
          ],
        ),
        SizedBox(height: portrait == null ? 4 : 18),
        Wrap(
          children: [
            if (background != null) background.credits(context),
            if (portrait != null && portrait != background)
              portrait.credits(context),
          ],
        ),
      ],
    );
  }
}
