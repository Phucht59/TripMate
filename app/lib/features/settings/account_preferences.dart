import 'package:cloud_firestore/cloud_firestore.dart';

class AccountPreferences {
  const AccountPreferences({
    this.timeZone = defaultTimeZone,
    this.tripReminders = true,
  });

  static const defaultTimeZone = 'Asia/Singapore';
  static const timeZones = <String>{
    'Asia/Singapore',
    'Asia/Ho_Chi_Minh',
    'Asia/Tokyo',
    'Europe/London',
    'America/Los_Angeles',
  };

  final String timeZone;
  final bool tripReminders;

  AccountPreferences copyWith({String? timeZone, bool? tripReminders}) =>
      AccountPreferences(
        timeZone: timeZone ?? this.timeZone,
        tripReminders: tripReminders ?? this.tripReminders,
      );

  Map<String, Object> toFirestore() => {
    'schema': 1,
    'timeZone': timeZone,
    'tripReminders': tripReminders,
  };

  factory AccountPreferences.fromFirestore(Map<String, Object?> data) {
    const fields = {'schema', 'timeZone', 'tripReminders', 'updatedAt'};
    if (!data.keys.toSet().containsAll(fields) ||
        !fields.containsAll(data.keys) ||
        data['schema'] != 1 ||
        data['timeZone'] is! String ||
        !timeZones.contains(data['timeZone']) ||
        data['tripReminders'] is! bool ||
        data['updatedAt'] is! Timestamp) {
      throw const FormatException('Invalid account preferences.');
    }
    return AccountPreferences(
      timeZone: data['timeZone']! as String,
      tripReminders: data['tripReminders']! as bool,
    );
  }

  @override
  bool operator ==(Object other) =>
      other is AccountPreferences &&
      other.timeZone == timeZone &&
      other.tripReminders == tripReminders;

  @override
  int get hashCode => Object.hash(timeZone, tripReminders);
}

class FirestoreAccountPreferences {
  FirestoreAccountPreferences(this.db, this.uid) {
    if (!RegExp(r'^[A-Za-z0-9_-]{1,128}$').hasMatch(uid)) {
      throw ArgumentError.value(uid, 'uid', 'Invalid account identifier.');
    }
  }

  final FirebaseFirestore db;
  final String uid;

  DocumentReference<Map<String, dynamic>> get _reference =>
      db.doc('members/$uid/settings/preferences');

  Future<AccountPreferences> read() async {
    final snapshot = await _reference
        .get(const GetOptions(source: Source.server))
        .timeout(const Duration(seconds: 6));
    final data = snapshot.data();
    return data == null
        ? const AccountPreferences()
        : AccountPreferences.fromFirestore(data);
  }

  Future<AccountPreferences> update({String? timeZone, bool? tripReminders}) {
    if (timeZone == null && tripReminders == null) {
      throw ArgumentError('At least one account preference is required.');
    }
    if (timeZone != null && !AccountPreferences.timeZones.contains(timeZone)) {
      throw ArgumentError.value(timeZone, 'timeZone', 'Unsupported time zone.');
    }
    return db
        .runTransaction((transaction) async {
          final snapshot = await transaction.get(_reference);
          final current = snapshot.exists
              ? AccountPreferences.fromFirestore(snapshot.data()!)
              : const AccountPreferences();
          final next = current.copyWith(
            timeZone: timeZone,
            tripReminders: tripReminders,
          );
          if (next == current) return current;
          transaction.set(_reference, {
            ...next.toFirestore(),
            'updatedAt': FieldValue.serverTimestamp(),
          });
          return next;
        })
        .timeout(const Duration(seconds: 10));
  }
}
