import '../trips/repository.dart';
import 'authority.dart';
import 'package.dart';
import 'platform.dart';
import 'store.dart';

enum DownloadState { absent, locked, ready, stale, invalid, restricted }

typedef PreparedEntry = ({PreparedPackage? package, DownloadState state});

class PreparedSession {
  PreparedSession(this.grant, Map<String, PreparedEntry> entries)
    : entries = Map.unmodifiable(entries);

  final PreparedGrant grant;
  final Map<String, PreparedEntry> entries;

  PreparedPackage? trip(String id) => entries[id]?.package;
  bool get hasTrips => entries.values.any((entry) => entry.package != null);
}

class PreparedDownloads {
  PreparedDownloads(
    this.environment,
    this.device,
    this.store, {
    DateTime Function()? clock,
  }) : clock = clock ?? DateTime.now;

  final String environment;
  final PreparedDevice device;
  final PreparedStore store;
  final DateTime Function() clock;

  PreparedSession? _unlocked;
  PreparedSession? get unlocked => _unlocked;
  int _generation = 0;
  bool _preparing = false;
  bool _checking = false;
  bool _verificationUnavailable = false;
  bool get verificationUnavailable => _verificationUnavailable;

  PreparedScope _scope(String principal) =>
      PreparedScope(environment, principal, device.id);
  String _grantPurpose(String tag) => '$tag/grant';
  String _packagePurpose(String tag, String id) => '$tag/trip/$id';

  void _requireGeneration(int generation) {
    if (generation != _generation) {
      throw const DownloadFailure(DownloadIssue.restricted);
    }
  }

  Future<void> _reserve() async {
    if (await device.freeBytes() < diskReserveBytes + maximumPackageBytes * 3) {
      throw const DownloadFailure(DownloadIssue.noSpace);
    }
  }

  Future<PreparedSession> _restore() async {
    final envelope = await store.grant();
    if (envelope == null) {
      throw const DownloadFailure(DownloadIssue.notPrepared);
    }
    final now = clock();
    final PreparedGrant grant;
    try {
      final clear = await device.unseal(
        _grantPurpose(envelope.tag),
        envelope.bytes,
      );
      grant = PreparedGrant.decode(clear, environment, device.id, now);
      validate(grant.scope.tag == envelope.tag);
    } catch (_) {
      throw const DownloadFailure(DownloadIssue.invalid);
    }
    final rows = await store.downloads();
    validate(rows.length <= maximumDownloads);
    final entries = <String, PreparedEntry>{};
    for (final row in rows) {
      if (row.status == SavedDownloadStatus.restricted) {
        entries[row.id] = (package: null, state: DownloadState.restricted);
        continue;
      }
      try {
        final package = await _readPackage(grant.scope, row);
        entries[row.id] = (
          package: package,
          state: row.status == SavedDownloadStatus.stale
              ? DownloadState.stale
              : DownloadState.ready,
        );
      } catch (_) {
        entries[row.id] = (package: null, state: DownloadState.invalid);
      }
    }
    return PreparedSession(grant, entries);
  }

  Future<PreparedPackage> _readPackage(
    PreparedScope scope,
    SealedDownload row,
  ) async {
    final clear = await device.unseal(
      _packagePurpose(scope.tag, row.id),
      row.bytes!,
    );
    final package = PreparedPackage.decode(clear, scope, clock());
    validate(package.tripId == row.id);
    return package;
  }

  Future<PreparedSession> unlock({String? expectedPrincipal}) async {
    final generation = ++_generation;
    final stored = await store.grant();
    if (stored == null) throw const DownloadFailure(DownloadIssue.notPrepared);
    if (expectedPrincipal != null &&
        stored.tag != _scope(expectedPrincipal).tag) {
      throw const DownloadFailure(DownloadIssue.restricted);
    }
    await device.authenticate();
    final session = await _restore();
    _requireGeneration(generation);
    if (expectedPrincipal != null &&
        session.grant.scope.principal != expectedPrincipal) {
      throw const DownloadFailure(DownloadIssue.restricted);
    }
    _unlocked = session;
    return session;
  }

  Future<DownloadState> status(String principal, String id) async {
    final scope = _scope(principal);
    final session = _unlocked;
    if (session != null &&
        session.grant.scope.tag == scope.tag &&
        validPreparedAge(session.grant.issued, clock())) {
      final entry = session.entries[id];
      if (entry != null) {
        return entry.package != null &&
                !validPreparedAge(entry.package!.savedAt, clock())
            ? DownloadState.invalid
            : entry.state;
      }
    }
    if ((await store.grant())?.tag != scope.tag ||
        !await store.containsDownload(id)) {
      return DownloadState.absent;
    }
    return DownloadState.locked;
  }

  Future<void> admitPrincipal(String principal) async {
    final stored = await store.grant();
    if (stored != null && stored.tag != _scope(principal).tag) await signOut();
  }

  Future<void> revokePrincipal(String principal) async {
    if ((await store.grant())?.tag == _scope(principal).tag) await signOut();
  }

  Future<PreparedPackage> prepare(
    PreparedAuthority authority,
    String tripId,
  ) async {
    if (_preparing) throw const DownloadFailure(DownloadIssue.changed);
    _preparing = true;
    final generation = ++_generation;
    try {
      final scope = _scope(authority.principal);
      final previous = await store.grant();
      if (previous != null && previous.tag != scope.tag) {
        throw const DownloadFailure(DownloadIssue.restricted);
      }
      await _reserve();
      await device.authenticate();
      _requireGeneration(generation);
      final captured = await authority.capture(tripId);
      final now = clock().toUtc();
      final package = PreparedPackage.capture(
        scope: scope,
        id: tripId,
        plan: captured.stamp.plan,
        places: captured.places,
        release: captured.stamp.catalog,
        policyDigest: captured.stamp.policy,
        now: now,
      );
      _requireGeneration(generation);
      final encoded = package.encode();
      final grant = await device.seal(
        _grantPurpose(scope.tag),
        PreparedGrant(scope, now).encode(),
      );
      final sealed = await device.seal(
        _packagePurpose(scope.tag, tripId),
        encoded,
      );
      _requireGeneration(generation);
      await store.promote(
        id: tripId,
        owner: (tag: scope.tag, bytes: grant),
        sealed: sealed,
        validateBeforeCommit: (staged) async {
          final row = (
            id: tripId,
            status: SavedDownloadStatus.ready,
            bytes: staged,
          );
          final restored = await _readPackage(scope, row);
          validate(restored.encode() == encoded);
          await _reserve();
          await authority.check(tripId, captured.stamp);
          _requireGeneration(generation);
        },
      );
      final session = await _restore();
      _requireGeneration(generation);
      _unlocked = session;
      return package;
    } on DownloadFailure catch (failure) {
      if (failure.issue == DownloadIssue.restricted &&
          generation == _generation &&
          await store.grant() != null) {
        try {
          final session = await _restore();
          _requireGeneration(generation);
          if (session.grant.scope.principal == authority.principal) {
            _unlocked = session;
            await reconcile(authority);
          }
        } on DownloadFailure catch (local) {
          if (local.issue != DownloadIssue.invalid) rethrow;
        }
      }
      rethrow;
    } finally {
      _preparing = false;
    }
  }

  /// Revalidate a previously unlocked session. A transient failure leaves its
  /// existing saved revision intact. A definitive denial removes its payload.
  Future<bool> reconcile(PreparedAuthority authority) async {
    if (_checking) return false;
    final session = _unlocked;
    if (session == null ||
        session.grant.scope.principal != authority.principal) {
      return false;
    }
    _checking = true;
    try {
      return await _checkSaved(authority, session);
    } finally {
      _checking = false;
    }
  }

  Future<bool> _checkSaved(
    PreparedAuthority authority,
    PreparedSession session,
  ) async {
    final generation = _generation;
    final rows = await store.downloads();
    final entries = Map<String, PreparedEntry>.of(session.entries);
    var reachable = true;
    for (final row in rows) {
      final package = entries[row.id]?.package;
      if (package == null) continue;
      try {
        final review = await authority.review(package);
        _requireGeneration(generation);
        final status = switch (review) {
          DownloadReview.current => SavedDownloadStatus.ready,
          DownloadReview.stale => SavedDownloadStatus.stale,
          DownloadReview.restricted => SavedDownloadStatus.restricted,
        };
        if (review == DownloadReview.restricted) {
          // Suppress display before the durable write, even when storage fails.
          entries[row.id] = (package: null, state: DownloadState.restricted);
          _unlocked = PreparedSession(session.grant, entries);
        }
        try {
          await store.mark(
            tag: session.grant.scope.tag,
            expected: row,
            status: status,
          );
        } catch (_) {
          if (review == DownloadReview.restricted) await signOut();
          rethrow;
        }
        entries[row.id] = switch (review) {
          DownloadReview.current => (
            package: package,
            state: DownloadState.ready,
          ),
          DownloadReview.stale => (
            package: package,
            state: DownloadState.stale,
          ),
          DownloadReview.restricted => (
            package: null,
            state: DownloadState.restricted,
          ),
        };
      } on DownloadFailure catch (failure) {
        if (![
          DownloadIssue.connection,
          DownloadIssue.changed,
        ].contains(failure.issue)) {
          rethrow;
        }
        reachable = false;
      }
    }
    _requireGeneration(generation);
    _unlocked = PreparedSession(session.grant, entries);
    _verificationUnavailable = !reachable;
    return reachable;
  }

  Future<void> remove(String principal, String tripId) async {
    final generation = ++_generation;
    await store.remove(_scope(principal).tag, tripId);
    final session = _unlocked;
    if (generation == _generation &&
        session?.grant.scope.principal == principal) {
      _unlocked = PreparedSession(
        session!.grant,
        {...session.entries}..remove(tripId),
      );
    }
  }

  Future<int> localDownloadCount(String principal) async {
    if ((await store.grant())?.tag != _scope(principal).tag) return 0;
    return (await store.downloads()).length;
  }

  Future<void> lock() async {
    _unlocked = null;
    _verificationUnavailable = false;
    _generation++;
    await device.lock();
  }

  Future<void> signOut() async {
    _unlocked = null;
    _verificationUnavailable = false;
    _generation++;
    try {
      // Revoking the key also prevents an old database image from re-opening.
      await device.revoke();
    } finally {
      await store.clear();
    }
  }
}

class PreparedTripRepository implements TripRepository {
  const PreparedTripRepository(this.downloads, this.principal);
  final PreparedDownloads downloads;
  final String principal;

  PreparedSession? get _session {
    final session = downloads.unlocked;
    if (session?.grant.scope.principal != principal ||
        !validPreparedAge(session!.grant.issued, downloads.clock())) {
      return null;
    }
    return session;
  }

  Iterable<PreparedPackage> get _packages sync* {
    for (final entry in _session?.entries.values ?? const <PreparedEntry>[]) {
      final package = entry.package;
      if (package != null &&
          validPreparedAge(package.savedAt, downloads.clock())) {
        yield package;
      }
    }
  }

  @override
  Future<TripPage> list({Object? after}) async =>
      TripPage([for (final package in _packages) package.itinerary.trip], null);

  @override
  Future<TripPlan?> read(String id) async =>
      _packages.where((package) => package.tripId == id).firstOrNull?.itinerary;

  @override
  Future<List<DestinationChoice>> destinations() async => const [];
  @override
  Future<TripSource?> preview(String key) async => null;
  @override
  TripOperation newCreation() =>
      throw UnsupportedError('Read-only prepared trip');
  @override
  TripOperation newLifecycle(TripSummary trip, {required bool remove}) =>
      throw UnsupportedError('Read-only prepared trip');
  @override
  Future<TripCommandStatus> create(
    TripOperation operation,
    TripDraft draft,
  ) async => TripCommandStatus.unavailable;
  @override
  Future<TripCommandStatus> changeLifecycle(TripOperation operation) async =>
      TripCommandStatus.unavailable;
}
