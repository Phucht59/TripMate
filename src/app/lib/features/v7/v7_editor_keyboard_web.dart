import 'dart:js_interop';

import 'package:web/web.dart' as web;

void Function() listenForEditorEscape(bool Function() close) {
  final listener = ((web.Event event) {
    final key = event as web.KeyboardEvent;
    if (key.key != 'Escape' || key.isComposing) return;
    if (!key.repeat && close()) {
      key.preventDefault();
      key.stopImmediatePropagation();
    }
  }).toJS;
  web.window.addEventListener('keydown', listener, true.toJS);
  return () => web.window.removeEventListener('keydown', listener, true.toJS);
}
