import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/rendering.dart' show ScrollDirection;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/design.dart';
import '../../app/afterglow.dart';
import '../../app/afterglow_language.dart';
import '../../app/runtime.dart';
import '../discovery/repository.dart';
import '../discovery/screens.dart';
import '../discovery/afterglow_media.dart';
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
  final scrollController = ScrollController();
  Future<AsyncValue<TravelSnapshot>>? progressRefreshRequest;
  bool progressRefreshPending = false;
  double? progressStartOffset;
  double? progressRestoreOffset;
  bool progressUserScrolled = false;
  bool progressRestoreReady = false;
  bool progressNeedsDiscovery = false;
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
      progressNeedsDiscovery =
          afterglowEnabled &&
          !ref.read(localPwaProvider) &&
          ref.read(preparedAccessProvider)?.offline != true &&
          widget.discovery != null &&
          plan.trip.data['destinationId'] == 'singapore' &&
          travelPhase(plan, travelLocalDay(now, plan.trip.zone)) ==
              TravelPhase.active;
      submitProgress(repo, repo.begin(draft));
    }
  }

  Future<void> submitProgress(
    TripEditRepository repo,
    EditSubmission change,
  ) async {
    if (progressSaving) return;
    final tripRepo = widget.trips;
    final selectedTrip = widget.session.trip;
    progressStartOffset = scrollController.hasClients
        ? scrollController.offset
        : null;
    progressRestoreOffset = null;
    progressUserScrolled = false;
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
    if (widget.trips != tripRepo || ref.read(tripEditsProvider) != repo) {
      if (progressIntent == change) {
        setState(() {
          progressIntent = null;
          progressSaving = false;
          progressMessage = null;
        });
      }
      return;
    }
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
      progressRefreshPending = visible && widget.session.trip == selectedTrip;
      if (progressRefreshPending && !progressUserScrolled) {
        progressRestoreOffset = progressStartOffset;
      }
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
    if (oldWidget.trips != widget.trips) {
      progressRefreshPending = false;
      progressRefreshRequest = null;
      progressRestoreOffset = null;
      progressIntent = null;
      progressSaving = false;
      progressMessage = null;
      if (visible) request = load();
    }
  }

  Future<AsyncValue<TravelSnapshot>> load() => AsyncValue.guard(
    () => readTravelSnapshot(
      widget.trips,
      widget.session.trip,
      now,
    ).timeout(const Duration(seconds: 15)),
  );

  void refresh({bool keepProgressSnapshot = false}) {
    if (!visible || !mounted) return;
    setState(() {
      request = load();
      progressRefreshRequest = keepProgressSnapshot ? request : null;
    });
    if (keepProgressSnapshot && progressRestoreOffset != null) {
      final pending = request!;
      progressRestoreReady = false;
      unawaited(
        pending.then((result) {
          if (!mounted || !visible || request != pending || result.hasError) {
            return;
          }
          progressRestoreReady = true;
          WidgetsBinding.instance.addPostFrameCallback((_) {
            restoreProgressScroll(finalize: !progressNeedsDiscovery);
          });
        }),
      );
    }
  }

  void restoreProgressScroll({required bool finalize}) {
    final offset = progressRestoreOffset;
    if (!mounted ||
        !visible ||
        !progressRestoreReady ||
        offset == null ||
        progressUserScrolled ||
        !scrollController.hasClients ||
        request != progressRefreshRequest) {
      return;
    }
    scrollController.jumpTo(
      offset.clamp(0, scrollController.position.maxScrollExtent).toDouble(),
    );
    if (finalize) progressRestoreOffset = null;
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
      showConfirmedStatus: false,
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
    scrollController.dispose();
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
    ref.listen(tripRefreshProvider, (_, _) {
      final keep = progressRefreshPending;
      progressRefreshPending = false;
      refresh(keepProgressSnapshot: keep);
    });
    if (!visible) return const SizedBox.shrink();
    final prepared = ref.watch(preparedAccessProvider);
    final localPwa = ref.watch(localPwaProvider);
    final pendingCreation = ref.watch(pendingTripProvider) != null;
    return FutureBuilder(
      future: request,
      builder: (context, snapshot) {
        final progressRefreshing =
            request != null &&
            request == progressRefreshRequest &&
            snapshot.connectionState == ConnectionState.waiting &&
            snapshot.data?.value != null;
        final firstTrip =
            afterglowEnabled &&
            !localPwa &&
            prepared?.offline != true &&
            snapshot.connectionState == ConnectionState.done &&
            snapshot.data?.value?.choices.isEmpty == true &&
            widget.session.trip == null;
        final selectedPlan =
            snapshot.connectionState == ConnectionState.done ||
                progressRefreshing
            ? snapshot.data?.value?.selected
            : null;
        final contextualDiscovery =
            afterglowEnabled &&
            !localPwa &&
            prepared?.offline != true &&
            widget.discovery != null &&
            selectedPlan != null &&
            selectedPlan.trip.data['destinationId'] == 'singapore' &&
            travelPhase(
                  selectedPlan,
                  travelLocalDay(now, selectedPlan.trip.zone),
                ) ==
                TravelPhase.active;
        return NotificationListener<UserScrollNotification>(
          onNotification: (event) {
            if (event.direction != ScrollDirection.idle &&
                (progressSaving || progressRestoreOffset != null)) {
              progressUserScrolled = true;
              progressRestoreOffset = null;
            }
            return false;
          },
          child: PageFrame(
            maxWidth: 1200,
            controller: scrollController,
            children: [
              if (contextualDiscovery) const SizedBox(height: 5),
              LayoutBuilder(
                builder: (context, constraints) {
                  final compactHeader = constraints.maxWidth < 520;
                  final headingText = Text(
                    firstTrip
                        ? afterglowText(context, 'Welcome to TripMate')
                        : contextualDiscovery
                        ? afterglowVietnamese(context)
                              ? 'Một ngày của bạn tại ${selectedPlan.trip.destination}.'
                              : 'Your day in ${selectedPlan.trip.destination}.'
                        : afterglowText(context, 'Today'),
                    key: const ValueKey('page-Today'),
                    style: compactHeader
                        ? Theme.of(context).textTheme.headlineMedium?.copyWith(
                            fontSize: 28,
                            height: 1.14,
                            fontWeight: FontWeight.w800,
                          )
                        : Theme.of(context).textTheme.displaySmall,
                  );
                  final headerActions = Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      if (contextualDiscovery)
                        OutlinedButton.icon(
                          onPressed: () => context.go('/trips'),
                          icon: const Icon(Icons.luggage_outlined, size: 18),
                          label: Text(afterglowText(context, 'My trips')),
                        ),
                      IconButton(
                        onPressed:
                            snapshot.connectionState == ConnectionState.waiting
                            ? null
                            : refresh,
                        tooltip: afterglowText(context, 'Refresh Today'),
                        icon: const Icon(Icons.refresh),
                      ),
                    ],
                  );
                  if (compactHeader) {
                    return Row(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        Expanded(
                          child: Text(
                            contextualDiscovery
                                ? afterglowText(context, 'Today')
                                : headingText.data ?? '',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: Theme.of(context).textTheme.headlineMedium,
                          ),
                        ),
                        if (contextualDiscovery)
                          IconButton(
                            onPressed: () => context.go('/trips'),
                            tooltip: afterglowText(context, 'My trips'),
                            icon: const Icon(Icons.luggage_outlined, size: 20),
                          ),
                        IconButton(
                          onPressed:
                              snapshot.connectionState ==
                                  ConnectionState.waiting
                              ? null
                              : refresh,
                          tooltip: afterglowText(context, 'Refresh Today'),
                          icon: const Icon(Icons.refresh, size: 20),
                        ),
                      ],
                    );
                  }
                  return Row(
                    crossAxisAlignment: CrossAxisAlignment.center,
                    children: [
                      Expanded(child: headingText),
                      const SizedBox(width: 12),
                      headerActions,
                    ],
                  );
                },
              ),
              if (firstTrip)
                Text(
                  afterglowText(context, 'Start your journey your way.'),
                  style: Theme.of(context).textTheme.bodyMedium,
                ),
              if (contextualDiscovery)
                Text(
                  '${AfterglowDates.format(context, civilDate(travelLocalDay(now, selectedPlan.trip.zone)!), length: AfterglowDateLength.full)} · ${afterglowText(context, 'Trip in progress')}',
                  style: Theme.of(context).textTheme.bodyMedium,
                ),
              // FutureBuilder retains the previous result while a new request is
              // pending. Do not keep observing that trip through a replacement
              // repository or while the current selection is being reloaded.
              syncStatus(
                snapshot.connectionState == ConnectionState.done
                    ? snapshot.data
                    : null,
              ),
              if (progressMessage case final message?)
                Semantics(
                  liveRegion: true,
                  child: Text(afterglowText(context, message)),
                ),
              if (progressSaving || progressRefreshing)
                const LinearProgressIndicator(),
              if (ref.read(tripEditsProvider) case final repo?
                  when !progressSaving && progressIntent != null)
                OutlinedButton(
                  onPressed: () => submitProgress(repo, progressIntent!),
                  child: Text(afterglowText(context, 'Check progress request')),
                ),
              SizedBox(height: contextualDiscovery ? 28 : 14),
              if (snapshot.connectionState != ConnectionState.done &&
                  !progressRefreshing)
                StatePanel(
                  localPwa
                      ? 'Loading your local trip…'
                      : afterglowText(
                          context,
                          'Checking your confirmed trips…',
                        ),
                )
              else if (snapshot.requireData.hasError)
                _readError(snapshot.requireData.error!)
              else ...[
                ..._content(
                  context,
                  snapshot.requireData.requireValue,
                  prepared,
                  pendingCreation,
                  contextualDiscovery,
                  progressRefreshing,
                ),
                if (afterglowEnabled &&
                    prepared?.offline != true &&
                    widget.discovery != null &&
                    !contextualDiscovery)
                  TodayDiscovery(widget.discovery!, firstTrip: firstTrip),
              ],
            ],
          ),
        );
      },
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
    bool pendingCreation,
    bool contextualDiscovery,
    bool progressRefreshing,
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
      if (afterglowEnabled && !localPwa) {
        return [
          _FirstTripHero(
            onCreate: () => openTripCreation(context, widget.trips),
            pending: pendingCreation,
          ),
          const SizedBox(height: 18),
          Wrap(
            spacing: 12,
            runSpacing: 12,
            children: [
              OutlinedButton.icon(
                style: OutlinedButton.styleFrom(
                  shape: const StadiumBorder(),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 18,
                    vertical: 12,
                  ),
                ),
                onPressed: () => context.go('/explore'),
                icon: const Icon(Icons.explore_outlined, size: 18),
                label: Text(afterglowText(context, 'Explore')),
              ),
              OutlinedButton.icon(
                style: OutlinedButton.styleFrom(
                  shape: const StadiumBorder(),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 18,
                    vertical: 12,
                  ),
                ),
                onPressed: () => context.go('/community'),
                icon: const Icon(Icons.people_outline, size: 18),
                label: Text(afterglowText(context, 'Community')),
              ),
              OutlinedButton.icon(
                style: OutlinedButton.styleFrom(
                  shape: const StadiumBorder(),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 18,
                    vertical: 12,
                  ),
                ),
                onPressed: () => context.go('/saved'),
                icon: const Icon(Icons.bookmark_border_rounded, size: 18),
                label: Text(afterglowText(context, 'Saved')),
              ),
            ],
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
        Text(
          'Prepared offline · Saved itinerary',
          style: TextStyle(color: Theme.of(context).colorScheme.primary),
        ),
        const SizedBox(height: 8),
      ],
      if (snapshot.active.length > 1)
        Padding(
          padding: const EdgeInsets.only(bottom: 8),
          child: Text(
            afterglowVietnamese(context)
                ? 'Có ${snapshot.active.length} chuyến đi đang diễn ra. Chọn lịch trình để xem.'
                : '${snapshot.active.length} active trips. Choose which itinerary to view.',
            style: Theme.of(context).textTheme.bodyLarge,
          ),
        ),
      if (snapshot.more)
        TextButton(
          onPressed: () => context.go('/trips'),
          child: Text(afterglowText(context, 'Browse all trips')),
        ),
      if (choices.isNotEmpty &&
          (!localPwa || choices.length > 1 || plan == null) &&
          (!contextualDiscovery || choices.length > 1 || plan == null))
        Align(
          alignment: Alignment.centerLeft,
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 360),
            child: InputDecorator(
              decoration: InputDecoration(
                labelText: afterglowText(context, 'Trip context'),
              ),
              child: DropdownButtonHideUnderline(
                child: DropdownButton<String>(
                  isDense: true,
                  isExpanded: true,
                  value: choices.any((trip) => trip.id == plan?.trip.id)
                      ? plan?.trip.id
                      : null,
                  hint: Text(afterglowText(context, 'Choose a trip')),
                  items: [
                    for (final trip in choices)
                      DropdownMenuItem(
                        value: trip.id,
                        child: Text(
                          trip.title +
                              (snapshot.active.contains(trip.id)
                                  ? ' · ${afterglowText(context, 'Active')}'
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
        list.add(StatePanel(afterglowText(context, 'Choose an active trip')));
        return list;
      }
      list.add(
        StatePanel(
          afterglowText(context, 'Selected trip unavailable'),
          message: afterglowText(
            context,
            'It may have been removed or access may have changed.',
          ),
          action: TextButton(
            onPressed: () {
              widget.session.select(null);
              refresh();
            },
            child: Text(afterglowText(context, 'Reset trip selection')),
          ),
        ),
      );
      return list;
    }
    if (plan.days.isEmpty) {
      list.add(StatePanel(afterglowText(context, 'Itinerary unavailable')));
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
    final actual = local == null
        ? null
        : AfterglowDates.format(
            context,
            civilDate(local),
            length: AfterglowDateLength.full,
          );
    final date = plan.dateAt(day);
    final next = switch (phase) {
      TravelPhase.active ||
      TravelPhase.upcoming => nextTravelActivity(plan, instant),
      _ => null,
    };
    final status = switch (phase) {
      TravelPhase.undated => afterglowText(context, 'Undated trip'),
      TravelPhase.upcoming =>
        afterglowVietnamese(context)
            ? 'Bắt đầu sau ${trip.startDay! - local!} ngày'
            : local! + 1 == trip.startDay
            ? 'Starts in 1 day'
            : 'Starts in ${trip.startDay! - local} days',
      TravelPhase.active =>
        afterglowVietnamese(context)
            ? 'Chuyến đi đang diễn ra · Ngày ${current! + 1}/${plan.days.length}'
            : 'Active trip · Day ${current! + 1} of ${plan.days.length}',
      TravelPhase.past => afterglowText(
        context,
        'Trip dates have passed · Still open',
      ),
      TravelPhase.closed => afterglowText(context, 'Closed trip · Read-only'),
      TravelPhase.dateUnavailable => afterglowText(
        context,
        'Current travel date unavailable',
      ),
    };
    final showNextStop =
        afterglowEnabled &&
        !offline &&
        phase == TravelPhase.active &&
        next != null;

    final schedule = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (wanted != null && selected == null)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: Text(
              afterglowText(
                context,
                'The previously selected day is outside this itinerary.',
              ),
            ),
          ),
        if (plan.days.length > 1)
          Container(
            margin: const EdgeInsets.only(bottom: 16),
            decoration: BoxDecoration(
              border: Border(
                bottom: BorderSide(
                  color: Theme.of(context).colorScheme.outlineVariant,
                ),
              ),
            ),
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  for (var i = 0; i < plan.days.length; i++) ...[
                    if (i > 0) const SizedBox(width: 24),
                    _TodayUnderlineTab(
                      label: afterglowVietnamese(context)
                          ? 'Ngày ${i + 1}'
                          : 'Day ${i + 1}',
                      selected: day == i,
                      onTap: () => chooseDay(plan, i),
                    ),
                  ],
                ],
              ),
            ),
          ),
        Text(
          current == day
              ? afterglowText(context, 'Today’s itinerary')
              : afterglowVietnamese(context)
              ? 'Lịch trình · Ngày ${day + 1}'
              : 'Itinerary · Day ${day + 1}',
          key: timelineKey,
          style: Theme.of(context).textTheme.headlineSmall,
        ),
        Text(
          date == null
              ? afterglowText(context, 'Relative day · Dates unassigned')
              : '${afterglowText(context, current == day ? 'Travel today' : 'Planning day')} · ${AfterglowDates.format(context, date, length: AfterglowDateLength.full)}',
        ),
        const SizedBox(height: 10),
        _activities(plan, day, local, prepared, progressRefreshing),
        const SizedBox(height: 22),
        Text(
          afterglowText(context, 'Unscheduled activities'),
          style: Theme.of(context).textTheme.headlineSmall,
        ),
        const SizedBox(height: 6),
        _activities(plan, null, local, prepared, progressRefreshing),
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
            style: TextStyle(
              color: Theme.of(context).colorScheme.onSurfaceVariant,
            ),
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
      if (showNextStop) ...[
        NextStopSummary(
          plan: plan,
          activity: next,
          currentDay: current!,
          onOpen: () {
            widget.session.select(trip.id);
            context.go('/trips/${trip.id}?day=${next.day}');
          },
        ),
        const SizedBox(height: Editorial.medium),
      ] else if (contextualDiscovery) ...[
        EditorialPanel(
          child: _NextActivity(
            plan,
            next,
            onOpen: (day) => chooseDay(plan, day, reveal: true),
          ),
        ),
        const SizedBox(height: Editorial.medium),
      ],
      if (!contextualDiscovery)
        EditorialPanel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                status,
                style: Theme.of(context).textTheme.labelLarge
                    ?.copyWith(color: Theme.of(context).colorScheme.primary),
              ),
              const SizedBox(height: 4),
              Text(
                trip.title,
                style: Theme.of(context).textTheme.headlineLarge,
              ),
              Text(
                '${trip.destination} · ${trip.zone}',
                style: TextStyle(
                  color: Theme.of(context).colorScheme.onSurfaceVariant,
                ),
              ),
              if (actual != null && trip.startDay != null)
                Text(
                  'Travel-local date · $actual',
                  style: Theme.of(context).textTheme.bodySmall,
                ),
              if (!showNextStop &&
                  (phase == TravelPhase.active ||
                      phase == TravelPhase.upcoming)) ...[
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
                    afterglowText(
                      context,
                      offline
                          ? 'View prepared trip'
                          : trip.closed
                          ? 'Open trip details'
                          : 'Open Trip Editor',
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      if (contextualDiscovery && !showNextStop)
        TodayDiscovery(
          widget.discovery!,
          featuredDestination: true,
          onReady: () => restoreProgressScroll(finalize: true),
          key: const ValueKey('contextual-discovery'),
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
      if (contextualDiscovery && showNextStop) ...[
        const SizedBox(height: Editorial.section),
        TodayDiscovery(
          widget.discovery!,
          featuredDestination: false,
          onReady: () => restoreProgressScroll(finalize: true),
          key: const ValueKey('contextual-discovery'),
        ),
      ],
      if (contextualDiscovery) ...[
        const SizedBox(height: Editorial.section),
        TodayGuideSuggestions(
          widget.discovery!,
          trip.data['destinationId'] as String,
        ),
        const SizedBox(height: Editorial.section),
        TodayCommunitySuggestions(widget.discovery!),
      ],
    ]);
    return list;
  }

  Widget _activities(
    TripPlan plan,
    int? day,
    int? local,
    PreparedAccess? prepared,
    bool progressRefreshing,
  ) {
    final rows = travelActivities(plan, day).toList();
    if (rows.isEmpty) {
      return Text(
        afterglowText(
          context,
          day == null
              ? 'No activities in this bucket.'
              : 'No planned activities for this day.',
        ),
      );
    }
    final date = day == null ? null : plan.dateAt(day);
    final canMark =
        !progressRefreshing &&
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

class _FirstTripHero extends StatelessWidget {
  const _FirstTripHero({required this.onCreate, required this.pending});
  final VoidCallback onCreate;
  final bool pending;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    final photo = SingaporePhoto.marina;
    final width = MediaQuery.sizeOf(context).width;
    final compact = AfterglowLayout.isCompact(width);
    final vi = afterglowVietnamese(context);
    final headline = vi
        ? 'Đi một nơi mới.\nTheo cách của bạn.'
        : 'Go somewhere new.\nYour way.';
    final body = vi
        ? 'Lập chuyến đi từ cẩm nang hoặc bắt đầu với lịch trình trống.'
        : 'Save places you love and plan a trip of your own.';
    final actions = Wrap(
      spacing: 10,
      runSpacing: 8,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        FilledButton.icon(
          onPressed: onCreate,
          icon: const Icon(Icons.add, size: 18),
          label: Text(
            afterglowText(
              context,
              pending ? 'Review pending creation' : 'Create a trip',
            ),
          ),
        ),
        OutlinedButton.icon(
          onPressed: () => context.go('/explore'),
          icon: const Icon(Icons.explore_outlined, size: 18),
          label: Text(afterglowText(context, 'Explore')),
        ),
      ],
    );
    final copy = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Text(
          afterglowText(context, 'YOUR FIRST TRIP'),
          style: theme.textTheme.labelMedium?.copyWith(
            color: colors.primary,
            fontWeight: FontWeight.w700,
            letterSpacing: 1.2,
          ),
        ),
        const SizedBox(height: 10),
        Text(
          headline,
          style: theme.textTheme.displaySmall?.copyWith(
            fontSize: compact ? 28 : 36,
            height: 1.08,
            fontWeight: FontWeight.w800,
          ),
        ),
        const SizedBox(height: 10),
        Text(
          body,
          style: theme.textTheme.bodyLarge?.copyWith(
            color: colors.onSurfaceVariant,
          ),
        ),
        const SizedBox(height: 20),
        actions,
      ],
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          decoration: BoxDecoration(
            color: colors.secondaryContainer.withValues(
              alpha: theme.brightness == Brightness.dark ? 0.55 : 0.72,
            ),
            borderRadius: BorderRadius.circular(AfterglowRadii.card),
            border: Border.all(color: colors.outlineVariant),
          ),
          clipBehavior: Clip.antiAlias,
          child: compact
              ? Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    photo.image(height: 184),
                    Padding(padding: const EdgeInsets.all(18), child: copy),
                  ],
                )
              : SizedBox(
                  height: 296,
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Expanded(
                        flex: 5,
                        child: Padding(
                          padding: const EdgeInsets.all(32),
                          child: copy,
                        ),
                      ),
                      Expanded(flex: 6, child: photo.image(height: 296)),
                    ],
                  ),
                ),
        ),
        const SizedBox(height: 6),
        Align(alignment: Alignment.centerRight, child: photo.credits(context)),
      ],
    );
  }
}

/// A confirmed next stop; the caller only supplies timed, actionable items.
class NextStopSummary extends StatelessWidget {
  const NextStopSummary({
    required this.plan,
    required this.activity,
    required this.currentDay,
    required this.onOpen,
    super.key,
  });
  final TripPlan plan;
  final TravelActivity activity;
  final int currentDay;
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    final photo = SingaporePhoto.places[activity.place];
    final coverPhoto = SingaporePhoto.marina;
    final timeStr = afterglowTravelTime(context, activity.timeLabel(plan));
    Widget buildTripCard(double height) => ClipRRect(
      borderRadius: BorderRadius.circular(AfterglowRadii.card),
      child: SizedBox(
        height: height,
        child: Stack(
          fit: StackFit.expand,
          children: [
            coverPhoto.image(height: height),
            Positioned.fill(
              child: DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [
                      Colors.black.withValues(alpha: 0.02),
                      Colors.black.withValues(alpha: 0.16),
                      Colors.black.withValues(alpha: 0.72),
                    ],
                    stops: const [0.0, 0.5, 1.0],
                  ),
                ),
              ),
            ),
            Positioned(
              left: 18,
              right: 18,
              bottom: 14,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    plan.trip.title,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.headlineSmall?.copyWith(
                      color: Colors.white,
                      fontWeight: FontWeight.w800,
                      fontSize: height < 180 ? 20 : 24,
                    ),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    '${plan.trip.destination} · ${plan.trip.zone}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: Colors.white.withValues(alpha: 0.9),
                      fontSize: 13,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
    final desktopNextPanel = SizedBox(
      height: 228,
      child: EditorialPanel(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(
              activity.day == currentDay
                  ? afterglowText(context, 'NEXT · TODAY')
                  : afterglowVietnamese(context)
                  ? 'TIẾP THEO · NGÀY ${activity.day! + 1}'
                  : 'NEXT · DAY ${activity.day! + 1}',
              style: theme.textTheme.labelSmall?.copyWith(
                color: colors.primary,
                fontWeight: FontWeight.w700,
                letterSpacing: 1.0,
              ),
            ),
            Row(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                Text(
                  timeStr,
                  style: theme.textTheme.displaySmall?.copyWith(
                    color: colors.primary,
                    fontSize: 32,
                    fontWeight: FontWeight.w800,
                    fontFeatures: const [FontFeature.tabularFigures()],
                  ),
                ),
                const SizedBox(width: 16),
                if (photo != null) ...[
                  ClipRRect(
                    borderRadius: BorderRadius.circular(12),
                    child: SizedBox(
                      width: 82,
                      child: photo.image(height: 68, thumbnail: true),
                    ),
                  ),
                  const SizedBox(width: 14),
                ],
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        activity.title,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: theme.textTheme.titleMedium?.copyWith(
                          fontSize: 17,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        [
                          plan.trip.title,
                          if (activity.duration case final minutes?)
                            afterglowVietnamese(context)
                                ? '$minutes phút'
                                : '$minutes min',
                        ].join(' · '),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: theme.textTheme.bodySmall,
                      ),
                    ],
                  ),
                ),
              ],
            ),
            FilledButton.icon(
              onPressed: onOpen,
              icon: const Icon(Icons.route_outlined, size: 18),
              label: Text(afterglowText(context, 'View itinerary')),
            ),
          ],
        ),
      ),
    );
    return LayoutBuilder(
      builder: (context, constraints) {
        if (constraints.maxWidth >= 760) {
          return Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(flex: 528, child: buildTripCard(228)),
              const SizedBox(width: 24),
              Expanded(flex: 663, child: desktopNextPanel),
            ],
          );
        }
        final narrow = constraints.maxWidth < 340;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            buildTripCard(153),
            const SizedBox(height: 14),
            Text(
              activity.day == currentDay
                  ? afterglowText(context, 'NEXT · TODAY')
                  : afterglowVietnamese(context)
                  ? 'TIẾP THEO · NGÀY ${activity.day! + 1}'
                  : 'NEXT · DAY ${activity.day! + 1}',
              style: theme.textTheme.labelMedium?.copyWith(
                color: colors.primary,
                fontWeight: FontWeight.w700,
                letterSpacing: 0.9,
              ),
            ),
            const SizedBox(height: 8),
            InkWell(
              onTap: onOpen,
              borderRadius: BorderRadius.circular(AfterglowRadii.card),
              child: EditorialPanel(
                padding: const EdgeInsets.all(12),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    if (photo != null) ...[
                      ClipRRect(
                        borderRadius: BorderRadius.circular(12),
                        child: SizedBox(
                          width: narrow ? 60 : 76,
                          height: narrow ? 60 : 72,
                          child: photo.image(
                            height: narrow ? 60 : 72,
                            thumbnail: true,
                          ),
                        ),
                      ),
                      const SizedBox(width: 12),
                    ],
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            timeStr,
                            style: theme.textTheme.labelMedium?.copyWith(
                              color: colors.primary,
                              fontWeight: FontWeight.w700,
                              fontFeatures: const [
                                FontFeature.tabularFigures(),
                              ],
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            activity.title,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: theme.textTheme.titleMedium?.copyWith(
                              fontSize: 15.5,
                              height: 1.25,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            [
                              plan.trip.title,
                              if (activity.duration case final minutes?)
                                afterglowVietnamese(context)
                                    ? '$minutes phút'
                                    : '$minutes min',
                            ].join(' · '),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: theme.textTheme.bodySmall,
                          ),
                          const SizedBox(height: 6),
                          TextButton.icon(
                            onPressed: onOpen,
                            style: TextButton.styleFrom(
                              padding: EdgeInsets.zero,
                              minimumSize: const Size(0, 32),
                              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                              alignment: Alignment.centerLeft,
                            ),
                            icon: const Icon(Icons.route_outlined, size: 16),
                            label: Text(afterglowText(context, 'View itinerary')),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 4),
                    Icon(
                      Icons.arrow_forward,
                      size: 18,
                      color: colors.primary,
                    ),
                  ],
                ),
              ),
            ),
          ],
        );
      },
    );
  }
}

class _TodayUnderlineTab extends StatelessWidget {
  const _TodayUnderlineTab({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Semantics(
      button: true,
      selected: selected,
      label: label,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(8),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 10),
          decoration: BoxDecoration(
            border: Border(
              bottom: BorderSide(
                color: selected ? colors.primary : Colors.transparent,
                width: 2.5,
              ),
            ),
          ),
          child: Text(
            label,
            style: Theme.of(context).textTheme.titleSmall?.copyWith(
              color: selected ? colors.primary : colors.onSurfaceVariant,
              fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
            ),
          ),
        ),
      ),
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
      Text(
        afterglowText(context, 'Next planned'),
        style: Theme.of(context).textTheme.labelLarge,
      ),
      if (item case final activity?)
        Material(
          type: MaterialType.transparency,
          child: ListTile(
            contentPadding: EdgeInsets.zero,
            minTileHeight: Editorial.touch,
            title: Text(activity.title),
            subtitle: Text(
              '${afterglowTravelTime(context, activity.timeLabel(plan))} · ${afterglowVietnamese(context) ? 'Ngày' : 'Day'} ${activity.day! + 1}',
              style: afterglowEnabled
                  ? const TextStyle(
                      fontFeatures: [FontFeature.tabularFigures()],
                    )
                  : null,
            ),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => onOpen(activity.day!),
          ),
        )
      else
        Text(
          afterglowText(
            context,
            'No timed activity ahead in the confirmed plan.',
          ),
        ),
    ],
  );
}
