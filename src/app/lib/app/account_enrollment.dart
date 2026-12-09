import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';

class AccountEnrollment {
  const AccountEnrollment(this.auth, this.db);

  final FirebaseAuth auth;
  final FirebaseFirestore db;

  static final RegExp _handlePattern = RegExp(
    r'^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$',
  );
  static final RegExp _control = RegExp(r'[\u0000-\u001f\u007f]');

  static String normalizeHandle(String value) => value.trim().toLowerCase();

  static String? validateName(String value) {
    final name = value.trim().replaceAll(RegExp(r'\s+'), ' ');
    if (name.isEmpty ||
        name.length > 48 ||
        name.codeUnits.length > 120 ||
        _control.hasMatch(name)) {
      return null;
    }
    return name;
  }

  static String? validateHandle(String value) {
    final handle = normalizeHandle(value);
    return _handlePattern.hasMatch(handle) ? handle : null;
  }

  Future<void> createProfile({
    required String name,
    required String handle,
  }) async {
    final user = auth.currentUser;
    if (user == null) throw StateError('Sign in again to finish registration.');
    await user.reload();
    final confirmed = auth.currentUser;
    if (confirmed == null ||
        confirmed.uid != user.uid ||
        !confirmed.emailVerified) {
      throw StateError('Verify your email before creating your profile.');
    }
    await confirmed.getIdToken(true);

    final normalizedName = validateName(name);
    final normalizedHandle = validateHandle(handle);
    if (normalizedName == null || normalizedHandle == null) {
      throw const FormatException('Enter a display name and a valid handle.');
    }

    final member = db.doc('members/${confirmed.uid}');
    final profile = db.doc('profiles/$normalizedHandle');
    final directory = db.doc('recipientDirectory/$normalizedHandle');
    final batch = db.batch();
    batch.set(member, {
      'enabled': true,
      'status': 'active',
      'profileId': normalizedHandle,
      'createdAt': FieldValue.serverTimestamp(),
    });
    batch.set(profile, {
      'schema': 1,
      'status': 'active',
      'name': normalizedName,
      'bio': '',
      'userAccount': true,
      'createdAt': FieldValue.serverTimestamp(),
    });
    batch.set(directory, {
      'name': normalizedName,
      'lookupName': normalizedName.toLowerCase(),
      'active': true,
      'userAccount': true,
      'createdAt': FieldValue.serverTimestamp(),
    });

    try {
      await batch.commit().timeout(const Duration(seconds: 12));
    } catch (_) {
      // A lost commit response is reconciled from the server before retrying.
      try {
        final result = await member.get(
          const GetOptions(source: Source.server),
        );
        final row = result.data();
        if (row?['enabled'] == true && row?['profileId'] == normalizedHandle) {
          final profileResult = await profile.get(
            const GetOptions(source: Source.server),
          );
          final directoryResult = await directory.get(
            const GetOptions(source: Source.server),
          );
          if (profileResult.data()?['name'] == normalizedName &&
              directoryResult.data()?['name'] == normalizedName &&
              directoryResult.data()?['active'] == true) {
            return;
          }
        }
      } catch (_) {
        // Preserve the original error when the server cannot confirm the commit.
      }
      rethrow;
    }
  }
}
