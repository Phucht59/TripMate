import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/design.dart';
import '../../app/pilot_diagnostics.dart';

enum TripSyncState {
  checking,
  cached,
  pending,
  confirmed,
  rejected,
  quota,
  unavailable,
}

typedef TripRevision = ({TripSyncState state, int? revision});

TripSyncState tripSyncFailure(Object error) => switch (error) {
  FirebaseException(code: 'resource-exhausted') => TripSyncState.quota,
  FirebaseException(code: 'permission-denied' || 'unauthenticated') =>
    TripSyncState.rejected,
  _ => TripSyncState.unavailable,
};

TripRevision tripRevisionFromSnapshot({
  required bool cached,
  required bool pending,
  required int? revision,
}) => (
  state: pending
      ? TripSyncState.pending
      : cached
      ? TripSyncState.cached
      : TripSyncState.confirmed,
  revision: cached || pending ? null : revision,
);

/// Observes only the selected Trip header; callers re-read the authorized plan.
/// No snapshot payload from a listener becomes a displayed itinerary.
class TripSync extends StatefulWidget {
  const TripSync({
    required this.visible,
    required this.id,
    required this.observe,
    required this.confirmed,
    required this.reload,
    super.key,
  });
  final bool visible;
  final String id;
  final Stream<TripRevision> Function(String) observe;
  final int? confirmed;
  final VoidCallback reload;

  @override
  State<TripSync> createState() => _TripSyncState();
}

class _TripSyncState extends State<TripSync> with WidgetsBindingObserver {
  StreamSubscription<TripRevision>? subscription;
  TripRevision event = (state: TripSyncState.checking, revision: null);
  bool get foreground =>
      WidgetsBinding.instance.lifecycleState == null ||
      WidgetsBinding.instance.lifecycleState == AppLifecycleState.resumed;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    observe();
  }

  @override
  void didUpdateWidget(covariant TripSync oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.id != oldWidget.id || widget.observe != oldWidget.observe) {
      stop();
    }
    observe();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    setState(observe);
  }

  void stop() {
    if (subscription != null) pilotTrace('tripSync', 'unlisten');
    unawaited(subscription?.cancel());
    subscription = null;
    event = (state: TripSyncState.checking, revision: null);
  }

  void observe() {
    if (!widget.visible || !foreground) {
      stop();
      return;
    }
    if (subscription == null) pilotTrace('tripSync', 'listen');
    subscription ??= widget
        .observe(widget.id)
        .listen(
          (next) {
            if (!mounted || next == event) return;
            pilotTrace('tripSync', next.state.name, revision: next.revision);
            setState(() => event = next);
            if (next.state == TripSyncState.confirmed &&
                (widget.confirmed == null ||
                    next.revision != widget.confirmed)) {
              widget.reload();
            }
          },
          onError: (Object error) {
            if (!mounted) return;
            pilotTrace('tripSync', 'error', error: error);
            setState(
              () => event = (state: tripSyncFailure(error), revision: null),
            );
            if (event.state == TripSyncState.rejected) widget.reload();
          },
        );
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    stop();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (!widget.visible || !foreground) return const SizedBox.shrink();
    final revision = widget.confirmed;
    final state = event.state;
    final current =
        state == TripSyncState.confirmed &&
        revision != null &&
        event.revision == revision;
    final label = switch (state) {
      TripSyncState.checking => 'Checking sync',
      TripSyncState.cached => 'Connection unconfirmed',
      TripSyncState.pending => 'Pending server confirmation',
      TripSyncState.confirmed =>
        current ? 'Synced' : 'Checking latest revision',
      TripSyncState.rejected => 'Access rejected',
      TripSyncState.quota => 'Quota unavailable',
      TripSyncState.unavailable => 'Connection unavailable',
    };
    return Wrap(
      crossAxisAlignment: WrapCrossAlignment.center,
      spacing: 10,
      children: [
        Text(
          revision == null
              ? label
              : '$label · ${current ? 'Confirmed' : 'Last confirmed'} revision $revision',
          key: const ValueKey('trip-sync-status'),
          style: const TextStyle(color: Editorial.quiet, fontSize: 13),
        ),
        if (state == TripSyncState.unavailable ||
            state == TripSyncState.rejected ||
            state == TripSyncState.cached ||
            (state == TripSyncState.confirmed && !current))
          TextButton(
            onPressed: () {
              setState(() {
                stop();
                observe();
              });
              widget.reload();
            },
            child: const Text('Recheck sync'),
          ),
      ],
    );
  }
}
