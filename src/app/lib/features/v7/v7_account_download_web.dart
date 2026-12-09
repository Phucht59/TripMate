import 'dart:async';
import 'dart:js_interop';

import 'package:web/web.dart' as web;

const v7CanDownloadJson = true;

void downloadV7Json(String fileName, String json) {
  final body = web.document.body;
  if (body == null) throw StateError('Document body is not available');
  final blob = web.Blob(
    [json.toJS].toJS,
    web.BlobPropertyBag(type: 'application/json;charset=utf-8'),
  );
  final url = web.URL.createObjectURL(blob);
  final link = web.HTMLAnchorElement()
    ..href = url
    ..download = fileName;
  try {
    body.appendChild(link);
    link.click();
  } finally {
    link.remove();
    Timer(const Duration(seconds: 1), () => web.URL.revokeObjectURL(url));
  }
}
