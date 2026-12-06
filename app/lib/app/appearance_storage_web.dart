import 'dart:js_interop';

const _key = 'tripmate.afterglow.appearance.v1';
const _languageKey = 'tripmate.afterglow.language.v1';
const _preferencePrefix = 'tripmate.afterglow.preference.v1.';

@JS('window.localStorage')
external _Storage get _storage;

extension type _Storage(JSObject _) implements JSObject {
  external String? getItem(String key);
  external void setItem(String key, String value);
}

String? readAppearance() => _storage.getItem(_key);

void writeAppearance(String mode) => _storage.setItem(_key, mode);

String? readLanguage() => _storage.getItem(_languageKey);
void writeLanguage(String language) => _storage.setItem(_languageKey, language);

String? readPreference(String key) => _storage.getItem('$_preferencePrefix$key');
void writePreference(String key, String value) =>
    _storage.setItem('$_preferencePrefix$key', value);
