import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:tripmate/app/production_session_guard.dart';

void main() {
  late StreamController<String?> identity;
  late StreamController<bool?> membership;
  late int invalidations;
  late ProductionSessionGuard guard;

  setUp(() {
    identity = StreamController<String?>.broadcast(sync: true);
    membership = StreamController<bool?>.broadcast(sync: true);
    invalidations = 0;
    guard = ProductionSessionGuard(
      uid: 'owner',
      identityChanges: identity.stream,
      membershipChanges: membership.stream,
      isAuthorizationFailure: (error) => error == 'permission-denied',
      onInvalidated: () => invalidations += 1,
    )..start();
  });

  tearDown(() async {
    await guard.dispose();
    await identity.close();
    await membership.close();
  });

  test('keeps the session while the same identity and active membership persist', () {
    identity.add('owner');
    membership.add(true);
    membership.add(null);
    expect(invalidations, 0);
  });

  test('waits for a server-confirmed membership snapshot', () {
    membership.add(null);
    expect(invalidations, 0);
    membership.add(true);
    expect(invalidations, 0);
  });

  test('closes once when Auth changes or signs out', () async {
    identity.add('other');
    identity.add(null);
    membership.add(false);
    expect(invalidations, 1);

    await guard.dispose();
    identity.add('owner');
    expect(invalidations, 1);
  });

  test('closes when the member is disabled', () {
    membership.add(false);
    expect(invalidations, 1);
  });

  test('closes on authorization denial but keeps transient network errors retryable', () {
    membership.addError('unavailable', StackTrace.current);
    expect(invalidations, 0);
    membership.addError('permission-denied', StackTrace.current);
    expect(invalidations, 1);
  });
}
