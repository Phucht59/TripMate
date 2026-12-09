import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/local_commands.dart';
import '../../app/pilot_diagnostics.dart';
import '../trips/repository.dart';

final sharingProvider = Provider<ShareRepository?>((ref) => null);

class SharedView {
  const SharedView(this.id, this.data);
  final String id;
  final TripData data;

  String get destination => data['destination'] as String;
  String get zone => data['zone'] as String;
  int? get start => data['startDay'] as int?;
  int get revision => data['revision'] as int;
  List<dynamic> get days => data['days'] as List;
  List<dynamic> get unscheduled => data['unscheduled'] as List;
  TripPlan get calendar =>
      TripPlan(TripSummary(id, {'startDay': start, 'zone': zone}), days);
}

typedef SharedPage = ({List<SharedView> trips, Object? next});

/// The current recipient's server-confirmed grant, never another member's.
typedef SharedGrant = ({int revision, DateTime? expiresAt});

abstract interface class ShareRepository {
  LocalCommands get commands;
  Future<SharedPage> list({Object? after});
  Future<SharedView?> view(String id);
}

class FirestoreSharing implements ShareRepository {
  FirestoreSharing(this.db, this.uid, {this.fixture = true})
    : commands = FirestoreCommands(db, uid, 'shareIntents');
  final FirebaseFirestore db;
  final String uid;
  final bool fixture;
  @override
  final LocalCommands commands;
  static const limit = 12;

  /// Reads the recipient's grant from the server. A denied or stale grant
  /// cannot authorize a download; transport failures remain distinguishable.
  Future<SharedGrant?> currentGrant(String id) async {
    if (!RegExp(r'^[A-Za-z0-9]{20}$').hasMatch(id)) return null;
    try {
      final snapshot = await db
          .doc('tripGrants/$id/recipients/$uid')
          .get(FirestoreTrips.server)
          .timeout(FirestoreTrips.serverReadDeadline);
      if (snapshot.metadata.isFromCache || snapshot.metadata.hasPendingWrites) {
        throw StateError('Sharing requires a current server response');
      }
      final data = snapshot.data();
      if (data == null ||
          data['role'] != 'VIEW' ||
          data['state'] != 'ACTIVE' ||
          data['accessRevision'] is! int ||
          (data['accessRevision'] as int) < 1 ||
          !(data['expiresAt'] == null || data['expiresAt'] is Timestamp)) {
        return null;
      }
      return (
        revision: data['accessRevision'] as int,
        expiresAt: (data['expiresAt'] as Timestamp?)?.toDate().toUtc(),
      );
    } on FirebaseException catch (error) {
      if (['permission-denied', 'unauthenticated'].contains(error.code)) {
        return null;
      }
      rethrow;
    }
  }

  @override
  Future<SharedView?> view(String id) => _view(id, 'viewerProjection');

  Future<SharedView?> _view(String id, String area) async {
    if (!RegExp(r'^[A-Za-z0-9]{20}$').hasMatch(id)) return null;
    try {
      final snapshot = await pilotDocument(
        area,
        db
            .doc('tripShareViews/$id')
            .get(FirestoreTrips.server)
            // A live projection did not reach CURRENT until the 3 s cutoff.
            .timeout(FirestoreTrips.serverReadDeadline),
      );
      if (snapshot.metadata.isFromCache || snapshot.metadata.hasPendingWrites) {
        throw StateError('Sharing requires a current server response');
      }
      final data = snapshot.data();
      return data == null ? null : SharedView(id, data);
    } on FirebaseException catch (error) {
      if (['permission-denied', 'unauthenticated'].contains(error.code)) {
        return null;
      }
      rethrow;
    }
  }

  @override
  Future<SharedPage> list({Object? after}) async {
    Query<TripData> query = db
        .collection('users/$uid/sharedTripIndex')
        .orderBy(FieldPath.documentId)
        .limit(limit);
    if (after != null) {
      query = query.startAfterDocument(after as DocumentSnapshot<TripData>);
    }
    final pointers = await pilotQuery(
      'sharedList',
      query
          .get(FirestoreTrips.server)
          .timeout(FirestoreTrips.serverReadDeadline),
    );
    if (pointers.metadata.isFromCache || pointers.metadata.hasPendingWrites) {
      throw StateError('Sharing requires a current server response');
    }
    final authorized = await Future.wait(
      pointers.docs.map((pointer) => _view(pointer.id, 'sharedListProjection')),
    );
    return (
      trips: authorized.whereType<SharedView>().toList(),
      next: pointers.docs.length == limit ? pointers.docs.last : null,
    );
  }
}
