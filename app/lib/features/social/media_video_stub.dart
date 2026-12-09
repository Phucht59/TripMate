import 'dart:typed_data';

import 'package:material_ui/material_ui.dart';

class TravelVideo extends StatelessWidget {
  const TravelVideo(Uint8List bytes, {super.key, String contentType = 'video/mp4'});

  @override
  Widget build(BuildContext context) =>
      const Text('Video playback is unavailable.');
}
