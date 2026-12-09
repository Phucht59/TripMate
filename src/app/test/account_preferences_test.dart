import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tripmate/features/settings/account_preferences.dart';

void main() {
  group('AccountPreferences', () {
    test('uses account defaults when no record exists', () {
      const preferences = AccountPreferences();

      expect(preferences.timeZone, 'Asia/Singapore');
      expect(preferences.tripReminders, isTrue);
    });

    test('parses only a validated server record', () {
      final preferences = AccountPreferences.fromFirestore({
        'schema': 1,
        'timeZone': 'Asia/Tokyo',
        'tripReminders': false,
        'updatedAt': Timestamp.fromDate(DateTime.utc(2026, 12, 6)),
      });

      expect(
        preferences,
        const AccountPreferences(timeZone: 'Asia/Tokyo', tripReminders: false),
      );
    });

    test('rejects unsupported, missing, and extra fields', () {
      final updatedAt = Timestamp.fromDate(DateTime.utc(2026, 12, 6));
      final row = <String, Object?>{
        'schema': 1,
        'timeZone': 'Asia/Singapore',
        'tripReminders': true,
        'updatedAt': updatedAt,
      };

      expect(
        () => AccountPreferences.fromFirestore({...row, 'timeZone': 'Etc/UTC'}),
        throwsFormatException,
      );
      expect(
        () =>
            AccountPreferences.fromFirestore({...row}..remove('tripReminders')),
        throwsFormatException,
      );
      expect(
        () => AccountPreferences.fromFirestore({
          ...row,
          'email': 'private@example.test',
        }),
        throwsFormatException,
      );
    });
  });
}
