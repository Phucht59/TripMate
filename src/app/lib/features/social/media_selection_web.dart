import 'dart:async';
import 'dart:js_interop';

import 'package:web/web.dart' as web;

import 'media_repository.dart';

Future<List<SelectedPhoto>> choosePhotos(
  int limit, {
  bool imagesOnly = false,
  bool localVideo = false,
}) async {
  final allowVideo = (afterglowVideoEnabled || localVideo) && !imagesOnly;
  final picker = web.HTMLInputElement()
    ..type = 'file'
    ..accept = allowVideo
        ? 'image/jpeg,image/png,image/webp,video/mp4,video/webm,.mp4,.webm'
        : 'image/jpeg,image/png,image/webp'
    ..multiple = limit > 1;
  picker.style.display = 'none';
  web.document.body?.append(picker);
  final selection = Completer<List<web.File>>();
  final changed = ((web.Event _) {
    final files = picker.files;
    if (!selection.isCompleted) {
      selection.complete([
        if (files != null)
          for (var i = 0; i < files.length && i < limit; i++) files.item(i)!,
      ]);
    }
  }).toJS;
  final canceled = ((web.Event _) {
    if (!selection.isCompleted) selection.complete([]);
  }).toJS;
  picker.addEventListener('change', changed);
  picker.addEventListener('cancel', canceled);
  try {
    picker.click();
    final files = await selection.future;
    final selected = <SelectedPhoto>[];
    for (final file in files) {
      final mime = _selectedMime(file, allowVideo);
      if (imagesOnly &&
          !['image/jpeg', 'image/png', 'image/webp'].contains(mime)) {
        throw const MediaFailure('Choose a JPEG, PNG or WebP image.');
      }
      final video = mime.startsWith('video/');
      if (file.size >
          (video
              ? AfterglowMedia.maxVideoBytes
              : AfterglowMedia.maxImageBytes)) {
        throw MediaFailure(
          video
              ? 'Each video must be 32 MB or smaller.'
              : 'Each image must be 10 MB or smaller.',
        );
      }
      selected.add(
        SelectedPhoto(
          (await file.arrayBuffer().toDart).toDart.asUint8List(),
          mime,
        ),
      );
    }
    return selected;
  } finally {
    picker.removeEventListener('change', changed);
    picker.removeEventListener('cancel', canceled);
    picker.remove();
  }
}

String _selectedMime(web.File file, bool allowVideo) {
  if (!allowVideo || file.type.isNotEmpty) return file.type;
  final name = file.name.toLowerCase();
  if (name.endsWith('.mp4')) return 'video/mp4';
  if (name.endsWith('.webm')) return 'video/webm';
  return file.type;
}
