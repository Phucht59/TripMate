import 'dart:js_interop';
import 'dart:typed_data';

import 'package:material_ui/material_ui.dart';
import 'package:web/web.dart' as web;

class TravelVideo extends StatefulWidget {
  const TravelVideo(this.bytes, {super.key, this.contentType = 'video/mp4'});

  final Uint8List bytes;
  final String contentType;

  @override
  State<TravelVideo> createState() => _TravelVideoState();
}

class _TravelVideoState extends State<TravelVideo> {
  web.HTMLVideoElement? _video;
  String? _source;

  @override
  void dispose() {
    final video = _video;
    if (video != null) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
    if (_source case final url?) web.URL.revokeObjectURL(url);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => HtmlElementView.fromTagName(
    tagName: 'video',
    onElementCreated: (element) {
      if (!mounted) return;
      final blob = web.Blob(
        [widget.bytes.toJS].toJS,
        web.BlobPropertyBag(type: widget.contentType),
      );
      final url = web.URL.createObjectURL(blob);
      final video = element as web.HTMLVideoElement;
      video
        ..src = url
        ..controls = true
        ..playsInline = true
        ..preload = 'metadata';
      video.setAttribute('aria-label', 'Travel story video');
      video.style
        ..width = '100%'
        ..height = '100%'
        ..backgroundColor = '#1f2430'
        ..objectFit = 'contain';
      _source = url;
      _video = video;
    },
  );
}
