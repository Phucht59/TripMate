import 'package:flutter/foundation.dart';

import 'platform_stub.dart'
    if (dart.library.io) 'platform_native.dart'
    if (dart.library.js_interop) 'platform_web.dart'
    as implementation;
import 'service.dart';

typedef PreparedPrompt = Future<String?> Function({required bool initial});

abstract interface class PreparedDevice {
  String get id;
  Future<int> freeBytes();
  Future<void> authenticate({PreparedPrompt? prompt});
  Future<Uint8List> seal(String purpose, String clearText);
  Future<String> unseal(String purpose, Uint8List sealed);
  Future<void> lock();
  Future<void> revoke();
}

abstract interface class PreparedDeviceInvalidation {
  Stream<void> get invalidations;
}

Future<PreparedDownloads?> openPreparedDownloads(
  String environment, {
  bool browserEnabled = false,
}) => kIsWeb && !browserEnabled
    ? Future.value()
    : implementation.openPreparedDownloads(environment);
