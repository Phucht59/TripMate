import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/foundation.dart';

typedef GoogleSignInRunner = Future<UserCredential?> Function(
  FirebaseAuth auth,
);

abstract final class GoogleAuthService {
  static GoogleAuthProvider buildProvider() {
    final provider = GoogleAuthProvider();
    provider.addScope('email');
    provider.addScope('profile');
    provider.setCustomParameters({'prompt': 'select_account'});
    return provider;
  }

  /// Signs in with Google across Web and Mobile (Android/iOS).
  ///
  /// On Web, opens a popup first and falls back to a full-page redirect if
  /// the browser blocks popups (returning `null` while redirecting).
  /// On Android/iOS, invokes Firebase Auth's built-in OAuth provider flow
  /// (Chrome Custom Tabs / ASWebAuthenticationSession).
  static Future<UserCredential?> signIn(FirebaseAuth auth) async {
    final provider = buildProvider();
    if (kIsWeb) {
      try {
        return await auth
            .signInWithPopup(provider)
            .timeout(const Duration(seconds: 45));
      } on FirebaseAuthException catch (error) {
        if (error.code == 'popup-blocked' ||
            error.code == 'operation-not-supported-in-this-environment') {
          await auth.signInWithRedirect(provider);
          return null;
        }
        rethrow;
      }
    }
    return auth.signInWithProvider(provider);
  }

  /// Completes a pending Web OAuth redirect result if one exists.
  static Future<UserCredential?> checkRedirectResult(FirebaseAuth auth) async {
    if (!kIsWeb) return null;
    try {
      final result = await auth.getRedirectResult().timeout(
        const Duration(seconds: 8),
      );
      return result.user == null ? null : result;
    } catch (_) {
      return null;
    }
  }
}

abstract final class FacebookAuthService {
  static Future<UserCredential?> signIn(FirebaseAuth auth) async {
    final provider = FacebookAuthProvider()..addScope('email');
    if (kIsWeb) {
      try {
        return await auth
            .signInWithPopup(provider)
            .timeout(const Duration(seconds: 45));
      } on FirebaseAuthException catch (error) {
        if (error.code == 'popup-blocked' ||
            error.code == 'operation-not-supported-in-this-environment') {
          await auth.signInWithRedirect(provider);
          return null;
        }
        rethrow;
      }
    }
    return auth.signInWithProvider(provider);
  }
}
