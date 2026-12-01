import 'dart:typed_data';

import 'platform_stub.dart'
    if (dart.library.io) 'platform_native.dart'
    as implementation;
import 'service.dart';

abstract interface class PreparedDevice {
  String get id;
  Future<int> freeBytes();
  Future<void> authenticate();
  Future<Uint8List> seal(String purpose, String clearText);
  Future<String> unseal(String purpose, Uint8List sealed);
  Future<void> lock();
  Future<void> revoke();
}

Future<PreparedDownloads?> openPreparedDownloads(String environment) =>
    implementation.openPreparedDownloads(environment);
