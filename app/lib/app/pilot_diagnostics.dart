import 'dart:async';
import 'dart:convert';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/foundation.dart';

bool pilotDiagnosticsEnabled = false;

void startPilotDiagnostics() {
  if (!kIsWeb || !const bool.fromEnvironment('TRIPMATE_PILOT_DIAGNOSTICS')) {
    return;
  }
  pilotDiagnosticsEnabled = true;
  FlutterError.onError = (details) =>
      pilotTrace('flutter', 'error', error: details.exception);
  PlatformDispatcher.instance.onError = (error, _) {
    pilotTrace('flutter', 'error', error: error);
    return true;
  };
  pilotTrace('flutter', 'ready');
}

void pilotTrace(
  String area,
  String state, {
  SnapshotMetadata? metadata,
  Object? revision,
  int? count,
  Object? error,
}) {
  if (!pilotDiagnosticsEnabled) return;
  const codes = {
    'permission-denied',
    'unauthenticated',
    'resource-exhausted',
    'unavailable',
    'failed-precondition',
    'deadline-exceeded',
    'aborted',
  };
  final code = error is FirebaseException && codes.contains(error.code)
      ? error.code
      : error is TimeoutException
      ? 'timeout'
      : 'other';
  final entry = {
    'area': area,
    'state': state,
    if (metadata != null) 'fromCache': metadata.isFromCache,
    if (metadata != null) 'hasPendingWrites': metadata.hasPendingWrites,
    if (revision is int && revision >= 0) 'revision': revision,
    'count': ?count,
    if (error != null) 'code': code,
  };
  debugPrintSynchronously('TRIPMATE_PILOT ${jsonEncode(entry)}');
}

Future<DocumentSnapshot<Map<String, dynamic>>> pilotDocument(
  String area,
  Future<DocumentSnapshot<Map<String, dynamic>>> request,
) {
  if (!pilotDiagnosticsEnabled) return request;
  pilotTrace(area, 'listen');
  return request
      .then((snapshot) {
        pilotTrace(
          area,
          'snapshot',
          metadata: snapshot.metadata,
          revision: snapshot.data()?['revision'],
          count: snapshot.exists ? 1 : 0,
        );
        return snapshot;
      })
      .whenComplete(() => pilotTrace(area, 'unlisten'))
      .catchError((Object error, StackTrace stack) {
        pilotTrace(area, 'error', error: error);
        Error.throwWithStackTrace(error, stack);
      });
}

Future<QuerySnapshot<T>> pilotQuery<T>(
  String area,
  Future<QuerySnapshot<T>> request,
) {
  if (!pilotDiagnosticsEnabled) return request;
  pilotTrace(area, 'listen');
  return request
      .then((snapshot) {
        pilotTrace(
          area,
          'snapshot',
          metadata: snapshot.metadata,
          count: snapshot.size,
        );
        return snapshot;
      })
      .whenComplete(() => pilotTrace(area, 'unlisten'))
      .catchError((Object error, StackTrace stack) {
        pilotTrace(area, 'error', error: error);
        Error.throwWithStackTrace(error, stack);
      });
}
