import 'dart:async';
import 'dart:js_interop';

import 'package:flutter/foundation.dart';

import 'package.dart';
import 'platform.dart';
import 'service.dart';
import 'store.dart';

@JS('tripMateOpenPreparedVault')
external JSPromise<_Vault> _openVault(String environment);

@JS('tripMateOfflineShellReady')
external JSPromise<JSBoolean> _offlineShellReady();

extension type _Vault(JSObject _) implements JSObject {
  external String get id;
  external set onInvalidation(JSFunction callback);
  external JSPromise<JSNumber> freeBytes();
  external JSPromise<_Snapshot> snapshot();
  external JSPromise<JSAny?> unlock(String passphrase);
  external JSPromise<JSUint8Array> seal(String purpose, String plaintext);
  external JSPromise<JSString> unseal(String purpose, JSUint8Array sealed);
  external JSPromise<JSAny?> promote(
    String revision,
    String id,
    String tag,
    JSUint8Array grant,
    JSUint8Array sealed,
  );
  external JSPromise<JSAny?> mark(
    String tag,
    String id,
    JSUint8Array? expected,
    int status,
  );
  external JSPromise<JSAny?> remove(String tag, String id);
  external JSPromise<JSAny?> clear();
  external void lock();
  external void close();
}

extension type _Snapshot(JSObject _) implements JSObject {
  external String get revision;
  external _Grant? get grant;
  external JSArray<_Download> get downloads;
}

extension type _Grant(JSObject _) implements JSObject {
  external String get tag;
  external JSUint8Array get bytes;
}

extension type _Download(JSObject _) implements JSObject {
  external String get id;
  external int get status;
  external JSUint8Array? get bytes;
}

Future<PreparedDownloads?> openPreparedDownloads(String environment) async {
  const admitted = kIsWeb && bool.fromEnvironment('TRIPMATE_AFTERGLOW');
  if (!admitted) return null;
  final vault = await _openVault(environment).toDart;
  final storage = _BrowserPreparedStore(vault);
  return PreparedDownloads(environment, _BrowserPreparedDevice(vault), storage);
}

Future<T> _write<T>(Future<T> action) async {
  try {
    return await action;
  } catch (error) {
    final detail = error.toString();
    final issue = switch (detail) {
      final text when text.endsWith('changed') => DownloadIssue.changed,
      final text when text.endsWith('locked') => DownloadIssue.deviceLocked,
      final text when text.endsWith('restricted') => DownloadIssue.restricted,
      final text when text.endsWith('limit') => DownloadIssue.limit,
      final text when text.contains('QuotaExceededError') =>
        DownloadIssue.noSpace,
      _ => DownloadIssue.invalid,
    };
    throw DownloadFailure(issue);
  }
}

class _BrowserPreparedDevice
    implements PreparedDevice, PreparedDeviceInvalidation {
  _BrowserPreparedDevice(this.vault) {
    vault.onInvalidation = (() => _invalidated.add(null)).toJS;
  }

  final _Vault vault;
  final _invalidated = StreamController<void>.broadcast();

  @override
  Stream<void> get invalidations => _invalidated.stream;

  @override
  String get id => vault.id;

  @override
  Future<void> authenticate({PreparedPrompt? prompt}) async {
    if (prompt == null) throw const DownloadFailure(DownloadIssue.passphrase);
    final snapshot = await vault.snapshot().toDart;
    if (snapshot.grant == null && !(await _offlineShellReady().toDart).toDart) {
      throw const DownloadFailure(DownloadIssue.connection);
    }
    final entered = await prompt(initial: snapshot.grant == null);
    if (entered == null) throw const DownloadFailure(DownloadIssue.passphrase);
    try {
      await vault.unlock(entered).toDart;
    } catch (_) {
      throw const DownloadFailure(DownloadIssue.passphrase);
    }
  }

  @override
  Future<int> freeBytes() async => (await vault.freeBytes().toDart).toDartInt;

  @override
  Future<Uint8List> seal(String purpose, String clearText) async =>
      (await _write(vault.seal(purpose, clearText).toDart)).toDart;

  @override
  Future<String> unseal(String purpose, Uint8List sealed) async =>
      (await _write(vault.unseal(purpose, sealed.toJS).toDart)).toDart;

  @override
  Future<void> lock() async => vault.lock();

  @override
  Future<void> revoke() async => vault.lock();
}

class _BrowserPreparedStore implements PreparedStorage {
  _BrowserPreparedStore(this.vault);
  final _Vault vault;

  Future<_Snapshot> _snapshot() => _write(vault.snapshot().toDart);

  @override
  Future<SealedGrant?> grant() async => _grant(await _snapshot());

  SealedGrant? _grant(_Snapshot snapshot) {
    final value = snapshot.grant;
    return value == null ? null : (tag: value.tag, bytes: value.bytes.toDart);
  }

  @override
  Future<List<SealedDownload>> downloads() async =>
      _downloads(await _snapshot());

  List<SealedDownload> _downloads(_Snapshot snapshot) => [
    for (final row in snapshot.downloads.toDart)
      (
        id: row.id,
        status: SavedDownloadStatus.values[row.status],
        bytes: row.bytes?.toDart,
      ),
  ]..sort((left, right) => left.id.compareTo(right.id));

  @override
  Future<PreparedRecords> inventory() async {
    final snapshot = await _snapshot();
    return (grant: _grant(snapshot), downloads: _downloads(snapshot));
  }

  @override
  Future<bool> containsDownload(String id) async =>
      (await _snapshot()).downloads.toDart.any((row) => row.id == id);

  @override
  Future<void> promote({
    required String id,
    required SealedGrant owner,
    required Uint8List sealed,
    required Future<void> Function(Uint8List staged) validateBeforeCommit,
  }) async {
    final snapshot = await _snapshot();
    await validateBeforeCommit(sealed);
    await _write(
      vault
          .promote(
            snapshot.revision,
            id,
            owner.tag,
            owner.bytes.toJS,
            sealed.toJS,
          )
          .toDart,
    );
  }

  @override
  Future<void> mark({
    required String tag,
    required SealedDownload expected,
    required SavedDownloadStatus status,
  }) async => _write(
    vault.mark(tag, expected.id, expected.bytes?.toJS, status.index).toDart,
  );

  @override
  Future<void> remove(String tag, String id) async =>
      _write(vault.remove(tag, id).toDart);

  @override
  Future<void> clear() async => _write(vault.clear().toDart);

  @override
  Future<void> close() async => vault.close();
}
