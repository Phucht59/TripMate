import 'dart:async';

/// Ends a live account scope when Auth identity or server membership changes.
class ProductionSessionGuard {
  ProductionSessionGuard({
    required this.uid,
    required this.identityChanges,
    required this.membershipChanges,
    required this.isAuthorizationFailure,
    required this.onInvalidated,
  });

  final String uid;
  final Stream<String?> identityChanges;
  final Stream<bool?> membershipChanges;
  final bool Function(Object error) isAuthorizationFailure;
  final void Function() onInvalidated;

  StreamSubscription<String?>? _identitySubscription;
  StreamSubscription<bool?>? _membershipSubscription;
  bool _invalidated = false;
  bool _disposed = false;

  void start() {
    if (_disposed || _identitySubscription != null) {
      throw StateError('Production session guard is already started or disposed.');
    }
    _identitySubscription = identityChanges.listen(
      (uid) {
        if (uid != this.uid) _invalidate();
      },
      onError: (Object _) => _invalidate(),
    );
    _membershipSubscription = membershipChanges.listen(
      (enabled) {
        if (enabled == false) _invalidate();
      },
      onError: (Object error) {
        if (isAuthorizationFailure(error)) _invalidate();
      },
    );
  }

  void _invalidate() {
    if (_disposed || _invalidated) return;
    _invalidated = true;
    onInvalidated();
  }

  Future<void> dispose() async {
    if (_disposed) return;
    _disposed = true;
    await Future.wait([
      if (_identitySubscription case final subscription?)
        subscription.cancel(),
      if (_membershipSubscription case final subscription?)
        subscription.cancel(),
    ]);
    _identitySubscription = null;
    _membershipSubscription = null;
  }
}
