import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/design.dart';
import '../discovery/repository.dart';
import '../trips/calendar.dart';
import '../trips/creation.dart';
import '../trips/editing.dart';
import '../trips/repository.dart';
import 'travel_day.dart';

/// Kept by the authenticated shell and discarded when that shell signs out.
class TodaySession {
  String? trip;
  final days = <String, TravelSelection>{};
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
  Timer? ticker;
  DateTime? lastTick;
  final timelineKey = GlobalKey();

  DateTime get now => ref.read(travelClockProvider)();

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

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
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
      widget.session.trip = plan.trip.id;
      widget.session.days[plan.trip.id] = TravelSelection.fromDay(plan, day);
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
          const SizedBox(height: 14),
          if (snapshot.connectionState != ConnectionState.done)
            const StatePanel('Checking your confirmed trips…')
          else if (snapshot.requireData.hasError)
            _readError(snapshot.requireData.error!)
          else
            ..._content(context, snapshot.requireData.requireValue),
        ],
      ),
    );
  }

  Widget _readError(Object error) {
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

  List<Widget> _content(BuildContext context, TravelSnapshot snapshot) {
    final plan = snapshot.selected;
    final choices = snapshot.choices;
    if (choices.isEmpty && widget.session.trip == null) {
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
      if (snapshot.active.length > 1)
        Padding(
          padding: const EdgeInsets.only(bottom: 8),
          child: Text(
            '${snapshot.active.length} active trips. Choose which itinerary to view.',
            style: Theme.of(context).textTheme.bodyLarge,
          ),
        ),
      if (choices.isNotEmpty)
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
                    widget.session.trip = id;
                    refresh();
                  },
                ),
              ),
            ),
          ),
        ),
      const SizedBox(height: 16),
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
              widget.session.trip = null;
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
      TravelPhase.undated => 'Undated draft',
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
        if (phase == TravelPhase.active || phase == TravelPhase.upcoming)
          _NextActivity(
            plan,
            next,
            onOpen: (day) => chooseDay(plan, day, reveal: true),
          ),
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
        _activities(plan, day, local),
        const SizedBox(height: 22),
        Text(
          'Unscheduled activities',
          style: Theme.of(context).textTheme.headlineSmall,
        ),
        const SizedBox(height: 6),
        _activities(plan, null, local),
      ],
    );
    final sidebar = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (date != null) ...[
          TripCalendar(
            plan,
            day,
            (index) => chooseDay(plan, index, reveal: true),
            currentDay: current,
          ),
          const SizedBox(height: 14),
        ],
        const Text('Offline preparation unavailable'),
        const SizedBox(height: 4),
        Text(
          'Confirmed revision ${trip.revision}',
          style: const TextStyle(color: Editorial.quiet),
        ),
      ],
    );
    list.addAll([
      Text(trip.title, style: Theme.of(context).textTheme.headlineLarge),
      const SizedBox(height: 4),
      Text(
        '${trip.destination} · ${trip.zone}',
        style: const TextStyle(color: Editorial.quiet),
      ),
      const SizedBox(height: 7),
      Text(status, style: Theme.of(context).textTheme.titleMedium),
      if (actual != null && trip.startDay != null)
        Text('Travel-local date · $actual'),
      TextButton.icon(
        onPressed: () {
          widget.session.trip = trip.id;
          context.go('/trips/${trip.id}?day=$day');
        },
        icon: Icon(trip.closed ? Icons.arrow_forward : Icons.edit_outlined),
        label: Text(trip.closed ? 'Open trip details' : 'Open Trip Editor'),
      ),
      const Divider(),
      const SizedBox(height: 12),
      LayoutBuilder(
        builder: (context, constraints) {
          if (constraints.maxWidth < 740) {
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [schedule, const SizedBox(height: 24), sidebar],
            );
          }
          return Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(child: schedule),
              const SizedBox(width: 36),
              SizedBox(width: 308, child: sidebar),
            ],
          );
        },
      ),
    ]);
    return list;
  }

  Widget _activities(TripPlan plan, int? day, int? local) {
    final rows = travelActivities(plan, day).toList();
    if (rows.isEmpty) {
      return Text(
        day == null
            ? 'No activities in this bucket.'
            : 'No planned activities for this day.',
      );
    }
    final date = day == null ? null : plan.dateAt(day);
    final reviewDate = local == null
        ? null
        : civilDate(
            date != null && civilDay(date) > local ? civilDay(date) : local,
          );
    return Column(
      children: [
        for (final item in rows)
          _TravelRow(
            item,
            plan,
            widget.discovery,
            reviewDate,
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
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 18),
    child: EditorialPanel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('Next planned', style: TextStyle(color: Editorial.clay)),
          if (item case final activity?) ...[
            Text(activity.title, style: Theme.of(context).textTheme.titleLarge),
            Text('${activity.timeLabel(plan)} · Day ${activity.day! + 1}'),
            TextButton(
              onPressed: () => onOpen(activity.day!),
              child: const Text('View itinerary day'),
            ),
          ] else
            const Text('No timed activity ahead in the confirmed plan.'),
        ],
      ),
    ),
  );
}

class _TravelRow extends StatelessWidget {
  const _TravelRow(
    this.item,
    this.plan,
    this.repo,
    this.reviewDate, {
    super.key,
  });
  final TravelActivity item;
  final TripPlan plan;
  final DiscoveryRepository? repo;
  final DateTime? reviewDate;

  @override
  Widget build(BuildContext context) => ExpansionTile(
    tilePadding: EdgeInsets.zero,
    childrenPadding: const EdgeInsets.fromLTRB(12, 0, 12, 14),
    expandedCrossAxisAlignment: CrossAxisAlignment.start,
    expandedAlignment: Alignment.centerLeft,
    dense: true,
    title: Text(item.title),
    subtitle: Text(item.timeLabel(plan)),
    children: [
      if (item.unresolved(plan))
        const Text('This timing cannot be placed on the dated itinerary.'),
      Text(
        item.duration == null
            ? 'Duration unknown'
            : 'Planned duration · ${item.duration} min',
      ),
      if (item.place case final id?)
        if (repo case final discovery?)
          _TravelPlace(discovery, id, reviewDate)
        else
          const Text('Place details unavailable.'),
    ],
  );
}

class _TravelPlace extends StatefulWidget {
  const _TravelPlace(this.repo, this.place, this.reviewDate);
  final DiscoveryRepository repo;
  final String place;
  final DateTime? reviewDate;

  @override
  State<_TravelPlace> createState() => _TravelPlaceState();
}

class _TravelPlaceState extends State<_TravelPlace> {
  late Future<AsyncValue<TargetResult>> request = resolve();
  bool copying = false;
  Future<AsyncValue<TargetResult>> resolve() => AsyncValue.guard(
    () => widget.repo
        .resolve(ContentRef(ContentKind.place, widget.place))
        .timeout(const Duration(seconds: 12)),
  );

  String? copyableText(TargetResult result) {
    final card = result.card;
    final allowed = result.source?['placeTextCopy'] as List?;
    if (result.status != TargetStatus.available ||
        card == null ||
        allowed == null) {
      return null;
    }
    final lines = [
      if (allowed.contains('name')) card.title,
      if (allowed.contains('address')) ?(card.data['address'] as String?),
    ];
    return lines.isEmpty ? null : lines.join('\n');
  }

  Future<void> copy() async {
    setState(() => copying = true);
    final current = await resolve();
    if (!mounted) return;
    final value = current.value;
    final text = value == null ? null : copyableText(value);
    var feedback = 'Place text no longer available to copy';
    try {
      if (text != null) {
        await Clipboard.setData(ClipboardData(text: text));
        feedback = 'Place text copied';
      }
    } catch (_) {
      feedback = 'Clipboard unavailable';
    }
    if (!mounted) return;
    setState(() {
      copying = false;
      if (text == null) request = Future.value(current);
    });
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(feedback)));
  }

  @override
  Widget build(BuildContext context) => FutureBuilder(
    future: request,
    builder: (context, snapshot) {
      if (snapshot.connectionState != ConnectionState.done) {
        return const Text('Checking eligible place details…');
      }
      if (snapshot.requireData.hasError) {
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Place details could not be verified.'),
            TextButton(
              onPressed: () => setState(() {
                request = resolve();
              }),
              child: const Text('Retry place details'),
            ),
          ],
        );
      }
      final value = snapshot.requireData.requireValue;
      final card = value.card;
      if (value.status != TargetStatus.available ||
          card == null ||
          value.source == null) {
        return const Text(
          'Place details unavailable. Your activity remains in the itinerary.',
        );
      }
      final address = card.data['address'] as String?;
      final source = value.source?['attribution'] as String?;
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const SizedBox(height: 8),
          Text(card.title, style: Theme.of(context).textTheme.titleSmall),
          Text(address ?? 'Address unavailable'),
          Text(
            source == null
                ? 'Current catalog source'
                : 'Current catalog source · $source',
          ),
          for (final fact in card.data['facts'] as List? ?? const [])
            Text(
              '${fact['label']} · ${widget.reviewDate == null ? 'Date unconfirmed' : factStatusFor(asRow(fact), widget.reviewDate!)}',
            ),
          if (copyableText(value) != null)
            TextButton.icon(
              onPressed: copying ? null : copy,
              icon: const Icon(Icons.copy_outlined),
              label: const Text('Copy place text'),
            ),
          const Text('Map and directions unavailable'),
        ],
      );
    },
  );
}
