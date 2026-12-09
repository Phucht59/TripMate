import 'dart:js_interop';

const _key = 'tripmate.travel-workspace.v1';

@JS('window.localStorage')
external _Storage get _storage;

@JS('window.open')
external void _open(String url, String target, String features);

extension type _Storage(JSObject _) implements JSObject {
  external String? getItem(String key);
  external void setItem(String key, String value);
}

String? readWorkspace() => _storage.getItem(_key);
void writeWorkspace(String value) => _storage.setItem(_key, value);
bool openCatalogSource(String url) {
  _open(url, '_blank', 'noopener,noreferrer');
  return true;
}
