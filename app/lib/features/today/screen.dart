import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/design.dart';
import '../../app/runtime.dart';
import '../discovery/repository.dart';
import '../offline/status.dart';
import '../trips/calendar.dart';
import '../trips/creation.dart';
import '../trips/edit_repository.dart';
import '../trips/editing.dart';
import '../trips/repository.dart';
import '../trips/sync.dart';
import 'travel_activity.dart';
import 'travel_day.dart';

/// Kept by the authenticated shell and discarded when that shell signs out.
class TodaySession {
  TodaySession({this.onChanged});
  final void Function(TodaySession)? onChanged;
  String? trip;
  final days = <String, TravelSelection>{};

  void select(String? id, {TravelSelection? day}) {
    trip = id;
    if (id != null && day != null) days[id] = day;
    onChanged?.call(this);
  }
}

class TodayTabVisibility extends InheritedWidget {
  const TodayTabVisibility(this.active, {required super.child, super.key});
  final bool active;

  static bool of(BuildContext context) =>
      context
          .dependOnInheritedWidgetOfExactType<TodayTabVisibility>()
          ?.active ??
      true;

  @override
  bool updateShouldNotify(TodayTabVisibility oldWidget) =>
      oldWidget.active != active;
}

class TodayScreen extends ConsumerStatefulWidget {
  const TodayScreen(this.trips, this.discovery, this.session, {super.key});
  final TripRepository trips;
  final DiscoveryRepository? discovery;
  final TodaySession session;

  @override
  ConsumerState<TodayScreen> createState() => _TodayScreenState();
}

class _TodayScreenState extends ConsumerState<TodayScreen>
    with WidgetsBindingObserver {
  Future<AsyncValue<TravelSnapshot>>? request;
  bool visible = false;
  bool background = false;
  Timer? ticker;
  DateTime? lastTick;
  final timelineKey = GlobalKey();
  EditSubmission? progressIntent;
  bool progressSaving = false;
  String? progressMessage;

  DateTime get now => ref.read(travelClockProvider)();

  void changeProgress(TripPlan plan, TravelActivity item, String progress) {
    final repo = ref.read(tripEditsProvider);
    if (repo == null || progressIntent != null || progressSaving) return;
    final draft = EditDraft(plan);
    if (draft.apply({
      'type': 'set-progress',
      'id': item.id,
      'progress': progress,
    })) {
      submitProgress(repo, repo.begin(draft));
    }
  }

  Future<void> submitProgress(
    TripEditRepository repo,
    EditSubmission change,
  ) async {
    if (progressSaving) return;
    setState(() {
      progressIntent = change;
      progressSaving = true;
      progressMessage = null;
    });
    EditOutcome result;
    try {
      result = await repo.submit(change).timeout(const Duration(seconds: 17));
    } catch (_) {
      result = const EditOutcome('unknown');
    }
    if (!mounted) return;
    setState(() {
      progressSaving = false;
      if (result.code != 'unknown') progressIntent = null;
      progressMessage = switch (result.code) {
        'confirmed' => 'Activity progress saved.',
        'unknown' => 'Progress unconfirmed. Check the same request.',
        'conflict' => 'The itinerary changed. Check the current activity before trying again.',
        _ =>
          'Activity progress could not be saved. Check the current itinerary.',
      };
    });
    if (result.code == 'confirmed') {
      ref.read(tripRefreshProvider.notifier).changed();
    } else if (result.code != 'unknown') {
      refresh();
    }
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final active = TodayTabVisibility.of(context);
    if (visible == active) return;
    visible = active;
    if (active) {
      lastTick = now;
      request = load();
      ticker = Timer.periodic(const Duration(seconds: 15), (_) {
        if (background) return;
        final instant = now;
        final previous = lastTick!;
        lastTick = instant;
        setState(() {
          if (zones.any(
            (zone) =>
                travelLocalDay(instant, zone) != travelLocalDay(previous, zone),
          )) {
            request = load();
          }
        });
      });
    } else {
      ticker?.cancel();
      request = null;
    }
  }

  @override
  void didUpdateWidget(covariant TodayScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (visible && oldWidget.trips != widget.trips) request = load();
  }

  Future<AsyncValue<TravelSnapshot>> load() => AsyncValue.guard(
    () => readTravelSnapshot(
      widget.trips,
      widget.session.trip,
      now,
    ).timeout(const Duration(seconds: 15)),
  );

  void refresh() {
    if (!visible || !mounted) return;
    setState(() {
      request = load();
    });
  }

  void reloadSelected(TravelSnapshot snapshot, String id) {
    if (!visible ||
        !mounted ||
        (widget.session.trip != null && widget.session.trip != id)) {
      return;
    }
    setState(() {
      request = AsyncValue.guard(() async {
        final plan = await widget.trips
            .read(id)
            .timeout(const Duration(seconds: 15));
        return TravelSnapshot(
          [
            for (final choice in snapshot.choices)
              if (choice.id != id) choice else if (plan != null) plan.trip,
          ],
          [
            for (final active in snapshot.active)
              if (active != id) active,
            if (plan != null &&
                travelPhase(plan, travelLocalDay(now, plan.trip.zone)) ==
                    TravelPhase.active)
              id,
          ],
          plan,
          more: snapshot.more,
        );
      });
    });
  }

  Widget syncStatus(AsyncValue<TravelSnapshot>? value) {
    final trips = widget.trips;
    final current = value?.value;
    final plan = current?.selected;
    if (trips is! FirestoreTrips || current == null || plan == null) {
      return const SizedBox.shrink();
    }
    final id = plan.trip.id;
    return TripSync(
      id: id,
      visible:
          (widget.session.trip == null || widget.session.trip == id) &&
          (ModalRoute.of(context)?.isCurrent ?? true),
      observe: trips.watchRevision,
      confirmed: plan.trip.revision,
      reload: () => reloadSelected(current, id),
    );
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    background = state != AppLifecycleState.resumed;
    if (state == AppLifecycleState.resumed) refresh();
  }

  @override
  void dispose() {
    ticker?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  void chooseDay(TripPlan plan, int day, {bool reveal = false}) {
    setState(() {
      widget.session.select(
        plan.trip.id,
        day: TravelSelection.fromDay(plan, day),
      );
    });
    if (reveal) {
      final target = timelineKey.currentContext;
      if (target != null) Scrollable.ensureVisible(target);
    }
  }

  @override
  Widget build(BuildContext context) {
    ref.listen(tripRefreshProvider, (_, _) => refresh());
    if (!visible) return const SizedBox.shrink();
    final prepared = ref.watch(preparedAccessProvider);
    final localPwa = ref.watch(localPwaProvider);
    return FutureBuilder(
      future: request,
      builder: (context, snapshot) => PageFrame(
        maxWidth: 1280,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  'Today',
                  key: const ValueKey('page-Today'),
                  style: Theme.of(context).textTheme.displaySmall,
                ),
              ),
              IconButton(
                onPressed: snapshot.connectionState == ConnectionState.waiting
                    ? null
                    : refresh,
                tooltip: 'Refresh Today',
                icon: const Icon(Icons.refresh),
              ),
            ],
          ),
          syncStatus(snapshot.data),
          if (progressMessage case final message?)
            Semantics(liveRegion: true, child: Text(message)),
          if (progressSaving) const LinearProgressIndicator(),
          if (ref.read(tripEditsProvider) case final repo?
              when !progressSaving && progressIntent != null)
            OutlinedButton(
              onPressed: () => submitProgress(repo, progressIntent!),
              child: const Text('Check progress request'),
            ),
          const SizedBox(height: 14),
          if (snapshot.connectionState != ConnectionState.done)
            StatePanel(
              localPwa
                  ? 'Loading your local trip…'
                  : 'Checking your confirmed trips…',
            )
          else if (snapshot.requireData.hasError)
            _readError(snapshot.requireData.error!)
          else
            ..._content(context, snapshot.requireData.requireValue, prepared),
        ],
      ),
    );
  }

  Widget _readError(Object error) {
    if (ref.read(localPwaProvider)) {
      return StatePanel(
        'Could not read the local trip',
        action: OutlinedButton(onPressed: refresh, child: const Text('Retry')),
      );
    }
    if (tripSyncFailure(error) == TripSyncState.quota) {
      return const StatePanel(
        'Quota unavailable',
        message: 'Try again after service access resets.',
      );
    }
    final denied =
        error is FirebaseException &&
        (error.code == 'permission-denied' || error.code == 'unauthenticated');
    return StatePanel(
      denied
          ? 'Trip access unavailable'
          : error is TripSnapshotStale
          ? 'Trip revision needs a refresh'
          : 'Could not reach your confirmed trips',
      message: denied ? 'Your current account could not verify access.' : 'Reconnect or retry to read the confirmed plan. Offline preparation is unavailable.',
      action: OutlinedButton(
        onPressed: refresh,
        child: const Text('Retry Today'),
      ),
    );
  }

  List<Widget> _content(
    BuildContext context,
    TravelSnapshot snapshot,
    PreparedAccess? prepared,
  ) {
    final offline = prepared?.offline == true;
    final localPwa = ref.read(localPwaProvider);
    final plan = snapshot.selected;
    final choices = snapshot.choices;
    if (choices.isEmpty && widget.session.trip == null) {
      if (offline) {
        return [
          const StatePanel(
            'No prepared trips',
            message: 'Sign in online to prepare an itinerary.',
          ),
        ];
      }
      return [
        StatePanel(
          'No active trip',
          message: 'Create a private trip or preview a guide in Explore.',
          action: Wrap(
            spacing: 10,
            runSpacing: 8,
            children: [
              FilledButton(
                onPressed: () => context.go('/trips'),
                child: const Text('Open Trips'),
              ),
              TextButton(
                onPressed: () => context.go('/explore'),
                child: const Text('Browse Explore'),
              ),
            ],
          ),
        ),
      ];
    }

    final instant = now;
    final list = <Widget>[
      if (offline) ...[
        const Text(
          'Prepared offline · Saved itinerary',
          style: TextStyle(color: Editorial.clay),
        ),
        const SizedBox(height: 8),
      ],
      if (snapshot.active.length > 1)
        Padding(
          padding: const EdgeInsets.only(bottom: 8),
          child: Text(
            '${snapshot.active.length} active trips. Choose which itinerary to view.',
            style: Theme.of(context).textTheme.bodyLarge,
          ),
        ),
      if (snapshot.more)
        TextButton(
          onPressed: () => context.go('/trips'),
          child: const Text('Browse all trips'),
        ),
      if (choices.isNotEmpty &&
          (!localPwa || choices.length > 1 || plan == null))
        Align(
          alignment: Alignment.centerLeft,
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 360),
            child: InputDecorator(
              decoration: const InputDecoration(labelText: 'Trip context'),
              child: DropdownButtonHideUnderline(
                child: DropdownButton<String>(
                  isDense: true,
                  isExpanded: true,
                  value: choices.any((trip) => trip.id == plan?.trip.id)
                      ? plan?.trip.id
                      : null,
                  hint: const Text('Choose a trip'),
                  items: [
                    for (final trip in choices)
                      DropdownMenuItem(
                        value: trip.id,
                        child: Text(
                          trip.title +
                              (snapshot.active.contains(trip.id)
                                  ? ' · Active'
                                  : ''),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                  ],
                  onChanged: (id) {
                    widget.session.select(id);
                    refresh();
                  },
                ),
              ),
            ),
          ),
        ),
    ];
    if (plan == null) {
      if (widget.session.trip == null && snapshot.active.length > 1) {
        list.add(const StatePanel('Choose an active trip'));
        return list;
      }
      list.add(
        StatePanel(
          'Selected trip unavailable',
          message: 'It may have been removed or access may have changed.',
          action: TextButton(
            onPressed: () {
              widget.session.select(null);
              refresh();
            },
            child: const Text('Reset trip selection'),
          ),
        ),
      );
      return list;
    }
    if (plan.days.isEmpty) {
      list.add(const StatePanel('Itinerary unavailable'));
      return list;
    }

    final trip = plan.trip;
    final local = travelLocalDay(instant, trip.zone);
    final phase = travelPhase(plan, local);
    final current = phase == TravelPhase.active
        ? local! - trip.startDay!
        : null;
    final wanted = widget.session.days[trip.id];
    final selected = wanted?.resolve(plan);
    final day = selected ?? current ?? 0;
    final format = MaterialLocalizations.of(context);
    final actual = local == null
        ? null
        : format.formatFullDate(civilDate(local));
    final date = plan.dateAt(day);
    final next = switch (phase) {
      TravelPhase.active ||
      TravelPhase.upcoming => nextTravelActivity(plan, instant),
      _ => null,
    };
    final status = switch (phase) {
      TravelPhase.undated => 'Undated trip',
      TravelPhase.upcoming =>
        local! + 1 == trip.startDay
            ? 'Starts in 1 day'
            : 'Starts in ${trip.startDay! - local} days',
      TravelPhase.active =>
        'Active trip · Day ${current! + 1} of ${plan.days.length}',
      TravelPhase.past => 'Trip dates have passed · Still open',
      TravelPhase.closed => 'Closed trip · Read-only',
      TravelPhase.dateUnavailable => 'Current travel date unavailable',
    };

    final schedule = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (wanted != null && selected == null)
          const Padding(
            padding: EdgeInsets.only(bottom: 12),
            child: Text(
              'The previously selected day is outside this itinerary.',
            ),
          ),
        if (plan.days.length > 1)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: Wrap(
              spacing: 6,
              runSpacing: 4,
              children: [
                for (var i = 0; i < plan.days.length; i++)
                  ChoiceChip(
                    label: Text('Day ${i + 1}'),
                    selected: day == i,
                    onSelected: (_) => chooseDay(plan, i),
                  ),
              ],
            ),
          ),
        Text(
          current == day ? 'Today’s itinerary' : 'Itinerary · Day ${day + 1}',
          key: timelineKey,
          style: Theme.of(context).textTheme.headlineSmall,
        ),
        Text(
          date == null
              ? 'Relative day · Dates unassigned'
              : '${current == day ? 'Travel today' : 'Planning day'} · ${format.formatFullDate(date)}',
        ),
        const SizedBox(height: 10),
        _activities(plan, day, local, prepared),
        const SizedBox(height: 22),
        Text(
          'Unscheduled activities',
          style: Theme.of(context).textTheme.headlineSmall,
        ),
        const SizedBox(height: 6),
        _activities(plan, null, local, prepared),
      ],
    );
    final downloadSummary = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        OfflineTripStatus(trip.id),
        if (!offline && widget.trips is! FirestoreTrips) ...[
          const SizedBox(height: 4),
          Text(
            '${localPwa ? 'Local' : 'Confirmed'} revision ${trip.revision}',
            style: const TextStyle(color: Editorial.quiet),
          ),
        ],
      ],
    );
    final calendar = date == null
        ? null
        : TripCalendar(
            plan,
            day,
            (index) => chooseDay(plan, index, reveal: true),
            currentDay: current,
          );
    list.addAll([
      if (list.isNotEmpty) const SizedBox(height: Editorial.medium),
      EditorialPanel(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              status,
              style: Theme.of(context).textTheme.labelLarge
                  ?.copyWith(color: Editorial.clay),
            ),
            const SizedBox(height: 4),
            Text(trip.title, style: Theme.of(context).textTheme.headlineLarge),
            Text(
              '${trip.destination} · ${trip.zone}',
              style: const TextStyle(color: Editorial.quiet),
            ),
            if (actual != null && trip.startDay != null)
              Text(
                'Travel-local date · $actual',
                style: Theme.of(context).textTheme.bodySmall,
              ),
            if (phase == TravelPhase.active ||
                phase == TravelPhase.upcoming) ...[
              const Divider(height: Editorial.large),
              _NextActivity(
                plan,
                next,
                onOpen: (day) => chooseDay(plan, day, reveal: true),
              ),
            ],
            const SizedBox(height: Editorial.medium),
            Align(
              alignment: Alignment.centerLeft,
              child: FilledButton.icon(
                onPressed: () {
                  widget.session.select(trip.id);
                  context.go('/trips/${trip.id}?day=$day');
                },
                icon: Icon(
                  offline || trip.closed
                      ? Icons.arrow_forward
                      : Icons.edit_outlined,
                  size: 18,
                ),
                label: Text(
                  offline
                      ? 'View prepared trip'
                      : trip.closed
                      ? 'Open trip details'
                      : 'Open Trip Editor',
                ),
              ),
            ),
          ],
        ),
      ),
      const SizedBox(height: Editorial.medium),
      LayoutBuilder(
        builder: (context, constraints) {
          if (constraints.maxWidth < 740) {
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (!localPwa) ...[
                  downloadSummary,
                  const SizedBox(height: Editorial.medium),
                ],
                schedule,
                if (localPwa) ...[
                  const SizedBox(height: Editorial.medium),
                  downloadSummary,
                ],
                if (calendar != null) ...[const SizedBox(height: 24), calendar],
              ],
            );
          }
          return Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(child: schedule),
              const SizedBox(width: 36),
              SizedBox(
                width: 308,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    downloadSummary,
                    if (calendar != null) ...[
                      const SizedBox(height: 14),
                      calendar,
                    ],
                  ],
                ),
              ),
            ],
          );
        },
      ),
    ]);
    return list;
  }

  Widget _activities(
    TripPlan plan,
    int? day,
    int? local,
    PreparedAccess? prepared,
  ) {
    final rows = travelActivities(plan, day).toList();
    if (rows.isEmpty) {
      return Text(
        day == null
            ? 'No activities in this bucket.'
            : 'No planned activities for this day.',
      );
    }
    final date = day == null ? null : plan.dateAt(day);
    final canMark =
        progressIntent == null &&
        !plan.trip.closed &&
        ref.read(tripEditsProvider) != null &&
        (ref.read(localWorkspaceProvider) ||
            ref.read(runtimeProvider)?.fixture == true);
    final reviewDate = local == null
        ? null
        : civilDate(
            date != null && civilDay(date) > local ? civilDay(date) : local,
          );
    return Column(
      children: [
        for (final item in rows)
          TravelActivityRow(
            item,
            plan,
            prepared?.offline == true
                ? (ref) => prepared!.resolve(plan.trip.id, ref)
                : widget.discovery?.resolve,
            reviewDate,
            prepared: prepared?.offline == true,
            onProgress: canMark
                ? (value) => changeProgress(plan, item, value)
                : null,
            key: ValueKey((request, plan.trip.id, plan.trip.revision, item.id)),
          ),
      ],
    );
  }
}

class _NextActivity extends StatelessWidget {
  const _NextActivity(this.plan, this.item, {required this.onOpen});
  final TripPlan plan;
  final TravelActivity? item;
  final ValueChanged<int> onOpen;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text('Next planned', style: Theme.of(context).textTheme.labelLarge),
      if (item case final activity?)
        Material(
          type: MaterialType.transparency,
          child: ListTile(
            contentPadding: EdgeInsets.zero,
            minTileHeight: Editorial.touch,
            title: Text(activity.title),
            subtitle: Text(
              '${activity.timeLabel(plan)} · Day ${activity.day! + 1}',
            ),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => onOpen(activity.day!),
          ),
        )
      else
        const Text('No timed activity ahead in the confirmed plan.'),
    ],
  );
}
