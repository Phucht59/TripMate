import 'dart:io';

import 'package:drift/native.dart';
import 'package:flutter/services.dart';

import 'package.dart';
import 'platform.dart';
import 'service.dart';
import 'store.dart';

const _channel = MethodChannel('dev.tripmate/prepared_trips');

Future<PreparedDownloads?> openPreparedDownloads(String environment) async {
  if (!Platform.isAndroid) return null;
  final platform = await _channel.invokeMapMethod<String, String>('describe');
  if (platform == null) return null;
  final directory = platform['directory']!;
  return PreparedDownloads(
    environment,
    _AndroidDevice(platform['id']!),
    PreparedStore(
      NativeDatabase.createInBackground(
        File('$directory/prepared.sqlite'),
        setup: (db) {
          db.execute('PRAGMA journal_mode = DELETE');
          db.execute('PRAGMA synchronous = FULL');
          db.execute('PRAGMA secure_delete = ON');
          db.execute('PRAGMA max_page_count = 1024');
        },
      ),
    ),
  );
}

class _AndroidDevice implements PreparedDevice {
  const _AndroidDevice(this.id);
  @override
  final String id;

  @override
  Future<void> authenticate({PreparedPrompt? prompt}) async {
    if (await _channel.invokeMethod<bool>('authenticate') != true) {
      throw const DownloadFailure(DownloadIssue.deviceLocked);
    }
  }

  @override
  Future<int> freeBytes() async =>
      await _channel.invokeMethod<int>('freeBytes') ?? 0;

  @override
  Future<Uint8List> seal(String purpose, String clearText) async =>
      (await _channel.invokeMethod<Uint8List>('seal', {
        'purpose': purpose,
        'clear': clearText,
      }))!;

  @override
  Future<String> unseal(String purpose, Uint8List sealed) async =>
      (await _channel.invokeMethod<String>('unseal', {
        'purpose': purpose,
        'sealed': sealed,
      }))!;

  @override
  Future<void> lock() => _channel.invokeMethod<void>('lock');

  @override
  Future<void> revoke() => _channel.invokeMethod<void>('revoke');
}
