import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/design.dart';
import '../../app/pilot_diagnostics.dart';
import '../trips/calendar.dart';
import '../trips/editing.dart';
import '../trips/repository.dart';
import 'repository.dart';

class TripsVisibility extends InheritedWidget {
  const TripsVisibility(this.active, {required super.child, super.key});
  final bool active;
  static bool of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<TripsVisibility>()?.active ??
      true;
  @override
  bool updateShouldNotify(TripsVisibility oldWidget) =>
      oldWidget.active != active;
}

class SharedTrips extends StatefulWidget {
  const SharedTrips(this.repo, {super.key});
  final ShareRepository repo;
  @override
  State<SharedTrips> createState() => _SharedTripsState();
}

class _SharedTripsState extends State<SharedTrips> {
  final pages = <Object?>[null];
  @override
  Widget build(BuildContext context) => _OnlineProjection<SharedPage>(
    key: ValueKey(pages.length),
    heading: 'Shared with me',
    back: '/trips',
    read: () => widget.repo.list(after: pages.last),
    render: (page) => [
      if (page.trips.isEmpty)
        const StatePanel(
          'No shared itineraries available',
          message: 'An owner can grant view access to your sandbox identity.',
        ),
      for (final trip in page.trips)
        ListTile(
          contentPadding: EdgeInsets.zero,
          leading: const Icon(Icons.visibility_outlined, color: Editorial.clay),
          title: Text(trip.destination),
          subtitle: Text(
            trip.start == null
                ? 'Undated · View only'
                : '${MaterialLocalizations.of(context).formatMediumDate(civilDate(trip.start!))} · View only',
          ),
          trailing: const Icon(Icons.chevron_right),
          onTap: () => context.go('/trips/shared/${trip.id}'),
        ),
      if (pages.length > 1 || page.next != null)
        Wrap(
          spacing: 8,
          children: [
            if (pages.length > 1)
              TextButton(
                onPressed: () => setState(() {
                  pages.removeLast();
                }),
                child: const Text('Previous page'),
              ),
            if (page.next != null)
              TextButton(
                onPressed: () => setState(() {
                  pages.add(page.next);
                }),
                child: const Text('Next page'),
              ),
          ],
        ),
    ],
  );
}

class SharedItinerary extends StatelessWidget {
  const SharedItinerary(this.repo, this.id, {super.key});
  final ShareRepository repo;
  final String id;
  @override
  Widget build(BuildContext context) => _OnlineProjection<SharedView>(
    key: ValueKey(id),
    heading: 'Shared itinerary',
    back: '/trips/shared',
    fixtureRefresh:
        repo is! FirestoreSharing || (repo as FirestoreSharing).fixture,
    read: () => repo.view(id),
    render: (value) => [
      Text(
        'View only · ${repo is FirestoreSharing && !(repo as FirestoreSharing).fixture ? 'Last server check, revision' : 'Confirmed revision'} ${value.revision}',
        style: const TextStyle(color: Editorial.quiet),
      ),
      const SizedBox(height: 12),
      ViewerPlan(value),
    ],
  );
}

class _OnlineProjection<T> extends StatefulWidget {
  const _OnlineProjection({
    required this.heading,
    required this.back,
    required this.read,
    required this.render,
    this.fixtureRefresh = false,
    super.key,
  });
  final String heading;
  final String back;
  final Future<T?> Function() read;
  final List<Widget> Function(T data) render;
  final bool fixtureRefresh;
  @override
  State<_OnlineProjection<T>> createState() => _OnlineProjectionState<T>();
}

class _OnlineProjectionState<T> extends State<_OnlineProjection<T>>
    with WidgetsBindingObserver {
  Timer? timer;
  Timer? authorizationWindow;
  bool observing = false;
  bool visible = false;
  bool foreground = true;
  bool checking = false;
  bool loaded = false;
  Object? failure;
  int generation = 0;
  T? data;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    visible =
        TripsVisibility.of(context) &&
        (ModalRoute.of(context)?.isCurrent ?? true);
    observe();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.inactive) return;
    foreground = state == AppLifecycleState.resumed;
    setState(observe);
  }

  void observe() {
    if (visible && foreground) {
      if (observing) return;
      observing = true;
      pilotTrace('viewer', 'visible');
      if (widget.fixtureRefresh) {
        timer = Timer.periodic(const Duration(seconds: 3), (_) => verify());
      }
      unawaited(verify());
    } else {
      if (observing) pilotTrace('viewer', 'hidden');
      generation++;
      timer?.cancel();
      timer = null;
      authorizationWindow?.cancel();
      observing = false;
      checking = false;
      loaded = false;
      data = null;
    }
  }

  Future<void> verify() async {
    if (checking || !visible || !foreground) return;
    final token = generation;
    checking = true;
    if (!widget.fixtureRefresh && data != null) {
      authorizationWindow?.cancel();
      setState(() {
        data = null;
        loaded = false;
      });
    }
    try {
      final confirmed = await widget.read();
      if (mounted && token == generation) {
        pilotTrace('viewer', confirmed == null ? 'denied' : 'ready',
            revision: confirmed is SharedView ? confirmed.revision : null);
        authorizationWindow?.cancel();
        if (confirmed != null) {
          authorizationWindow = Timer(
            Duration(seconds: widget.fixtureRefresh ? 6 : 10),
            () {
              pilotTrace('viewer', 'expired');
              setState(() => data = null);
            },
          );
        }
        setState(() {
          data = confirmed;
          failure = null;
          loaded = true;
        });
      }
    } catch (error) {
      if (mounted && token == generation) {
        pilotTrace('viewer', 'error', error: error);
        if (error is FirebaseException && error.code == 'resource-exhausted') {
          timer?.cancel();
          timer = null;
        }
        setState(() {
          data = null;
          failure = error;
          loaded = true;
        });
      }
    } finally {
      if (token == generation) checking = false;
    }
  }

  @override
  void dispose() {
    generation++;
    timer?.cancel();
    authorizationWindow?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (!visible || !foreground) return const SizedBox.shrink();
    return PageFrame(
      maxWidth: 1180,
      children: [
        Row(
          children: [
            IconButton(
              tooltip: 'Back',
              onPressed: () => context.go(widget.back),
              icon: const Icon(Icons.arrow_back),
            ),
            Expanded(
              child: Text(
                widget.heading,
                style: Theme.of(context).textTheme.headlineSmall,
              ),
            ),
            IconButton(
              tooltip: 'Refresh shared access',
              onPressed: verify,
              icon: const Icon(Icons.refresh),
            ),
          ],
        ),
        const SizedBox(height: 12),
        if (data case final value?)
          ...widget.render(value)
        else if (!loaded)
          const StatePanel('Checking shared access…')
        else
          StatePanel(
            failure is FirebaseException &&
                    (failure as FirebaseException).code == 'resource-exhausted'
                ? 'Quota unavailable'
                : 'Shared access unavailable',
            message: failure != null
                ? 'Connect to verify your access. Shared trips are online only.'
                : 'This itinerary cannot be viewed with your current access.',
            action: TextButton(
              onPressed: verify,
              child: const Text('Check again'),
            ),
          ),
      ],
    );
  }
}

class ViewerPlan extends StatefulWidget {
  const ViewerPlan(this.value, {this.showCalendar = true, super.key});
  final SharedView value;
  final bool showCalendar;
  @override
  State<ViewerPlan> createState() => _ViewerPlanState();
}

class _ViewerPlanState extends State<ViewerPlan> {
  int selected = 0;
  @override
  Widget build(BuildContext context) {
    final view = widget.value;
    final days = view.days;
    final day = selected.clamp(0, days.length - 1);
    final stops = days[day]['stops'] as List;
    final date = view.calendar.dateAt(day);
    final agenda = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          spacing: 6,
          runSpacing: 4,
          children: [
            for (final (index, _) in days.indexed)
              ChoiceChip(
                label: Text('Day ${index + 1}'),
                selected: day == index,
                onSelected: (_) => setState(() => selected = index),
              ),
          ],
        ),
        const SizedBox(height: 12),
        Text(
          'Itinerary · Day ${day + 1}',
          style: Theme.of(context).textTheme.headlineSmall,
        ),
        if (date != null)
          Text(MaterialLocalizations.of(context).formatFullDate(date)),
        if (stops.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 8),
            child: Text('No eligible venues for this day.'),
          ),
        for (final row in stops) _venue(row),
        if (view.unscheduled.isNotEmpty) ...[
          const SizedBox(height: 14),
          Text(
            'Unscheduled venues',
            style: Theme.of(context).textTheme.titleLarge,
          ),
          for (final row in view.unscheduled) _venue(row),
        ],
      ],
    );
    final calendar = TripCalendar(
      view.calendar,
      day,
      (index) => setState(() => selected = index),
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          view.destination,
          style: Theme.of(context).textTheme.headlineLarge,
        ),
        Text(
          '${date == null ? 'Undated · ' : ''}${view.zone}',
          style: const TextStyle(color: Editorial.quiet),
        ),
        const SizedBox(height: 14),
        if (!widget.showCalendar)
          agenda
        else
          LayoutBuilder(
            builder: (_, size) => size.maxWidth >= 680
                ? Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(child: agenda),
                      const SizedBox(width: 26),
                      SizedBox(width: 310, child: calendar),
                    ],
                  )
                : Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      agenda,
                      if (date != null) ...[
                        const SizedBox(height: 14),
                        calendar,
                      ],
                    ],
                  ),
          ),
      ],
    );
  }

  Widget _venue(dynamic row) => ListTile(
    contentPadding: EdgeInsets.zero,
    title: Text(row['name'] as String),
    subtitle: Text(
      [
        if (row['minute'] case final int minute)
          'Flexible · ${clockLabel(minute)}'
        else
          'No time shared',
        if (row['address'] case final String address) address,
        row['attribution'] as String,
      ].join('\n'),
    ),
  );
}
