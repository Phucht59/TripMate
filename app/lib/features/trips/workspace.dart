import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/design.dart';
import '../discovery/repository.dart';
import '../discovery/views.dart';
import 'creation.dart';
import 'editing.dart';
import 'edit_repository.dart';
import 'editor_panels.dart';
import 'repository.dart';

part 'workspace_editor.dart';

class TripsScreen extends ConsumerStatefulWidget {
  const TripsScreen(this.repo, {super.key});
  final TripRepository repo;
  @override
  ConsumerState<TripsScreen> createState() => _TripsScreenState();
}

class _TripsScreenState extends ConsumerState<TripsScreen> {
  late Future<TripPage> page = widget.repo.list();
  bool loadingMore = false;
  void refresh() => setState(() {
    loadingMore = false;
    page = widget.repo.list();
  });

  Future<void> more(TripPage previous) async {
    final current = page;
    setState(() => loadingMore = true);
    try {
      final result = await widget.repo.list(after: previous.next);
      if (mounted && identical(current, page)) {
        setState(() {
          page = Future.value(
            TripPage([...previous.trips, ...result.trips], result.next),
          );
          loadingMore = false;
        });
      }
    } catch (_) {
      if (mounted && identical(current, page)) {
        setState(() => loadingMore = false);
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Could not load more trips. Try again.'),
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    ref.listen(tripRefreshProvider, (_, _) => refresh());
    final pending = ref.watch(pendingTripProvider);
    return PageFrame(
      children: [
        Wrap(
          spacing: 14,
          runSpacing: 8,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            Text(
              'Trips',
              key: const ValueKey('page-Trips'),
              style: Theme.of(context).textTheme.displaySmall,
            ),
            FilledButton.icon(
              onPressed: () => openTripCreation(context, widget.repo),
              icon: const Icon(Icons.add),
              label: Text(
                pending == null ? 'New trip' : 'Review pending creation',
              ),
            ),
            IconButton(
              onPressed: refresh,
              tooltip: 'Refresh Trips',
              icon: const Icon(Icons.refresh),
            ),
          ],
        ),
        const SizedBox(height: 18),
        loadContent(
          page,
          refresh,
          (value) => value.trips.isEmpty
              ? const StatePanel(
                  'No trips yet',
                  message: 'Start a blank trip or use a guide from Explore.',
                )
              : Column(
                  children: [
                    for (final trip in value.trips) ...[
                      Material(
                        type: MaterialType.transparency,
                        child: ListTile(
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 4,
                          ),
                          leading: Icon(
                            trip.closed
                                ? Icons.lock_outline
                                : Icons.luggage_outlined,
                            color: Editorial.clay,
                          ),
                          title: Text(trip.title),
                          subtitle: Text(
                            '${trip.destination} · ${trip.startDay == null ? 'Undated' : dateLabel(context, civilDate(trip.startDay!))}${trip.closed ? ' · Closed' : ''}',
                          ),
                          trailing: const Icon(Icons.chevron_right),
                          onTap: () => context.go('/trips/${trip.id}'),
                        ),
                      ),
                      const Divider(height: 1),
                    ],
                    if (value.next != null)
                      TextButton(
                        onPressed: loadingMore ? null : () => more(value),
                        child: Text(loadingMore ? 'Loading…' : 'More trips'),
                      ),
                  ],
                ),
        ),
      ],
    );
  }
}

class TripDetail extends ConsumerStatefulWidget {
  const TripDetail(this.repo, this.id, {super.key});
  final TripRepository? repo;
  final String id;

  @override
  ConsumerState<TripDetail> createState() => _TripDetailState();
}

class _TripDetailState extends ConsumerState<TripDetail>
    with _WorkspaceEditing {
  late Future<TripPlan?> trip = widget.repo?.read(widget.id) ?? Future.value();
  final itinerary = GlobalKey();
  int selected = 0;
  @override
  void initState() {
    super.initState();
    restorePending();
  }

  @override
  void selectBucket(int index) => choose(index);

  @override
  void publishTrip(TripPlan next) => setState(() {
    trip = Future.value(next);
  });

  @override
  Future<void> reread() async => refresh();

  Future<void> leaveWorkspace() async {
    if (draft != null && pending == null) {
      final leave = await showDialog<bool>(
        context: context,
        builder: (dialog) => AlertDialog(
          title: const Text('Discard this draft?'),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialog, false),
              child: const Text('Keep editing'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(dialog, true),
              child: const Text('Discard draft'),
            ),
          ],
        ),
      );
      if (leave != true || !mounted) return;
    }
    if (mounted) context.go('/trips');
  }

  void refresh() => setState(() {
    trip = widget.repo?.read(widget.id) ?? Future.value();
  });

  void choose(int index, {bool reveal = false}) {
    setState(() => selected = index);
    if (reveal) {
      final target = itinerary.currentContext;
      if (target != null) Scrollable.ensureVisible(target);
    }
  }

  Future<void> lifecycle(TripSummary trip, {required bool remove}) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialog) => AlertDialog(
        title: Text(remove ? 'Delete this trip?' : 'Close this trip?'),
        content: Text(
          remove
              ? 'The itinerary and trip details will be removed.'
              : 'The trip will remain in your list for read-only reference.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialog, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialog, true),
            child: Text(remove ? 'Delete trip' : 'Close trip'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    final operation = widget.repo!.newLifecycle(trip, remove: remove);
    final result = await showDialog<bool>(
      context: context,
      barrierDismissible: false,
      builder: (_) => _LifecycleRequest(widget.repo!, operation),
    );
    if (!mounted) return;
    if (result == true) {
      ref.read(tripRefreshProvider.notifier).changed();
      if (remove) {
        context.go('/trips');
        return;
      }
    }
    refresh();
  }

  @override
  Widget build(BuildContext context) => PageFrame(
    maxWidth: 1400,
    children: [
      Align(
        alignment: Alignment.centerLeft,
        child: TextButton.icon(
          onPressed: leaveWorkspace,
          icon: const Icon(Icons.arrow_back),
          label: const Text('All trips'),
        ),
      ),
      loadContent(trip, refresh, (confirmed) {
        if (confirmed == null) return const StatePanel('Trip unavailable');
        final planning = ref.watch(tripEditsProvider) != null;
        final canEdit =
            planning && !confirmed.trip.closed && pending == null && !saving;
        final plan = confirmedView ? confirmed : draft?.projection ?? confirmed;
        final header = plan.trip;
        final active = selected < plan.days.length
            ? selected
            : plan.days.length - 1;
        final day = active < 0 ? null : plan.days[active] as Map;
        final date = active < 0 ? null : plan.dateAt(active);
        final bucket = active < 0 ? unscheduledBucket : plan.dayId(active);
        final first = plan.dateAt(0);
        final last = plan.dateAt(plan.days.length - 1);
        final stops = active < 0
            ? asRows(plan.unscheduled)
            : [
                for (final (ordinal, item) in (day!['stops'] as List).indexed)
                  {...asRow(item), 'id': plan.itemId(active, ordinal)},
              ];
        final requested = ref.watch(requestedPlaceProvider);
        final place = requested?.tripId == confirmed.trip.id
            ? requested?.place
            : null;
        final review = reviewTiming([
          for (final day in confirmed.days) ...asRows(day['stops']),
          ...asRows(confirmed.unscheduled),
        ]);
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Text(
                    header.title,
                    style: Theme.of(context).textTheme.displaySmall,
                  ),
                ),
                if (draft == null && pending == null)
                  PopupMenuButton<bool>(
                    tooltip: 'Trip actions',
                    onSelected: (remove) => lifecycle(header, remove: remove),
                    itemBuilder: (_) => [
                      if (!header.closed)
                        const PopupMenuItem(
                          value: false,
                          child: Text('Close trip'),
                        ),
                      const PopupMenuItem(
                        value: true,
                        child: Text('Delete trip'),
                      ),
                    ],
                  ),
              ],
            ),
            Wrap(
              spacing: 14,
              runSpacing: 6,
              children: [
                _TripDatum(Icons.place_outlined, header.destination),
                _TripDatum(
                  Icons.calendar_today_outlined,
                  first == null
                      ? 'Undated trip'
                      : first == last
                      ? dateLabel(context, first)
                      : '${dateLabel(context, first)} – ${dateLabel(context, last!)}',
                ),
                _TripDatum(Icons.schedule, header.zone),
                _TripDatum(
                  header.closed ? Icons.lock_outline : Icons.person_outline,
                  header.closed ? 'Closed · private' : 'Private trip',
                ),
              ],
            ),
            if (header.origin case final source?) ...[
              const SizedBox(height: 10),
              Text(
                'From ${source['title']} · ${source['version']} · ${source['attribution']}',
                style: const TextStyle(color: Editorial.quiet),
              ),
            ],
            if (planning) ...[
              const SizedBox(height: 12),
              editStatus(confirmed),
              if (canEdit)
                OutlinedButton.icon(
                  onPressed: () => showSchedule(confirmed),
                  icon: const Icon(Icons.edit_calendar_outlined),
                  label: const Text('Change dates and timezone'),
                ),
              if (canEdit && place != null)
                Wrap(
                  spacing: 8,
                  children: [
                    FilledButton.icon(
                      onPressed: () async {
                        await showItem(confirmed, bucket, place: place);
                        if (mounted) {
                          ref
                              .read(requestedPlaceProvider.notifier)
                              .select(null);
                        }
                      },
                      icon: const Icon(Icons.add),
                      label: Text('Add ${place.title}'),
                    ),
                    TextButton(
                      onPressed: () => ref
                          .read(requestedPlaceProvider.notifier)
                          .select(null),
                      child: const Text('Dismiss place'),
                    ),
                  ],
                ),
            ],
            const Divider(height: 34),
            LayoutBuilder(
              builder: (_, size) {
                final agenda = Column(
                  key: itinerary,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Itinerary',
                      style: Theme.of(context).textTheme.headlineSmall,
                    ),
                    const SizedBox(height: 10),
                    Wrap(
                      spacing: 8,
                      runSpacing: 4,
                      children: [
                        for (final (index, _) in plan.days.indexed)
                          ChoiceChip(
                            label: Text('Day ${index + 1}'),
                            selected: active == index,
                            onSelected: (_) => choose(index),
                          ),
                        if (planning || plan.unscheduled.isNotEmpty)
                          ChoiceChip(
                            label: const Text('Unscheduled'),
                            selected: active < 0,
                            onSelected: (_) => choose(-1),
                          ),
                        if (canEdit && plan.days.length < 7)
                          TextButton.icon(
                            icon: const Icon(Icons.add),
                            label: const Text('Add day'),
                            onPressed: () {
                              stage(confirmed, {
                                'type': 'add-day',
                                'id': freshPlanId(header.id, 'd'),
                                'label': 'Planning',
                              });
                              choose(plan.days.length);
                            },
                          ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    Text(
                      active < 0
                          ? 'Unscheduled activities'
                          : 'Day ${active + 1} · ${day!['label']}',
                      key: ValueKey(bucket),
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                    if (date != null) Text(dateLabel(context, date)),
                    const SizedBox(height: 8),
                    agendaItems(confirmed, bucket, stops, canEdit),
                    if (canEdit) ...[
                      const SizedBox(height: 10),
                      Wrap(
                        spacing: 8,
                        children: [
                          FilledButton.icon(
                            onPressed: () => showItem(confirmed, bucket),
                            icon: const Icon(Icons.add),
                            label: const Text('Add activity'),
                          ),
                          if (active >= 0 && plan.days.length > 1)
                            TextButton(
                              onPressed: () => removeDay(
                                confirmed,
                                bucket,
                                stops.isNotEmpty,
                              ),
                              child: const Text('Remove day'),
                            ),
                        ],
                      ),
                    ],
                    if (planning) ...[
                      const Divider(height: 24),
                      Text(
                        draft == null
                            ? 'Timing review'
                            : 'Timing review · confirmed itinerary',
                        style: Theme.of(context).textTheme.titleMedium,
                      ),
                      if (draft?.anchorsPending == true)
                        const Text(
                          'Fixed commitments will be checked against the new dates when you save.',
                        ),
                      if (review.conflicts.isEmpty && review.checked >= 2)
                        const Text('No overlaps among known intervals.'),
                      if (review.checked < 2)
                        const Text(
                          'Fewer than two known intervals to compare.',
                        ),
                      for (final conflict in review.conflicts) Text(conflict),
                      if (review.unknown != 0)
                        Text(
                          review.unknown == 1
                              ? '1 activity has unresolved time or duration.'
                              : '${review.unknown} activities have unresolved time or duration.',
                        ),
                    ],
                  ],
                );
                final calendar = _TripCalendar(
                  plan,
                  active,
                  (index) => choose(index, reveal: true),
                );
                if (size.maxWidth >= 700) {
                  return Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(child: agenda),
                      const SizedBox(width: 28),
                      SizedBox(
                        width: 330,
                        child: planningContext(
                          confirmed,
                          calendar,
                          date,
                          bucket,
                          canEdit,
                        ),
                      ),
                    ],
                  );
                }
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    agenda,
                    const SizedBox(height: 22),
                    planningContext(confirmed, calendar, date, bucket, canEdit),
                  ],
                );
              },
            ),
          ],
        );
      }),
    ],
  );
}

class _TripDatum extends StatelessWidget {
  const _TripDatum(this.icon, this.label);
  final IconData icon;
  final String label;
  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      Icon(icon, color: Editorial.quiet, size: 17),
      const SizedBox(width: 6),
      Flexible(child: Text(label)),
    ],
  );
}

class _TripCalendar extends StatefulWidget {
  const _TripCalendar(this.plan, this.selected, this.select);
  final TripPlan plan;
  final int selected;
  final ValueChanged<int> select;
  @override
  State<_TripCalendar> createState() => _TripCalendarState();
}

class _TripCalendarState extends State<_TripCalendar> {
  DateTime? month;
  DateTime monthOf(DateTime date) => DateTime.utc(date.year, date.month);

  @override
  void didUpdateWidget(covariant _TripCalendar oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.selected != widget.selected ||
        oldWidget.plan.trip.id != widget.plan.trip.id ||
        oldWidget.plan.trip.startDay != widget.plan.trip.startDay) {
      month = null;
    }
  }

  @override
  Widget build(BuildContext context) {
    final plan = widget.plan;
    final selected = plan.dateAt(widget.selected < 0 ? 0 : widget.selected);
    if (selected == null) {
      return const StatePanel(
        'Trip calendar',
        message: 'Calendar dates appear on dated trips. Use the itinerary to browse relative days.',
      );
    }
    final shown = month ?? monthOf(selected);
    final format = MaterialLocalizations.of(context);
    final offset = shown.weekday - DateTime.monday;
    final length = DateTime.utc(shown.year, shown.month + 1, 0).day;
    final first = monthOf(plan.dateAt(0)!);
    final last = monthOf(plan.dateAt(plan.days.length - 1)!);
    return EditorialPanel(
      padding: const EdgeInsets.all(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 6),
            child: Text(
              'Trip calendar',
              style: Theme.of(context).textTheme.headlineSmall,
            ),
          ),
          Row(
            children: [
              IconButton(
                tooltip: 'Previous month',
                onPressed: shown.isAfter(first)
                    ? () => setState(
                        () => month = DateTime.utc(shown.year, shown.month - 1),
                      )
                    : null,
                icon: const Icon(Icons.chevron_left),
              ),
              Expanded(
                child: Text(
                  format.formatMonthYear(shown),
                  textAlign: TextAlign.center,
                ),
              ),
              IconButton(
                tooltip: 'Next month',
                onPressed: shown.isBefore(last)
                    ? () => setState(
                        () => month = DateTime.utc(shown.year, shown.month + 1),
                      )
                    : null,
                icon: const Icon(Icons.chevron_right),
              ),
            ],
          ),
          Row(
            children: [
              for (var index = 1; index <= 7; index++)
                Expanded(
                  child: Text(
                    format.narrowWeekdays[index % 7],
                    textAlign: TextAlign.center,
                    style: const TextStyle(color: Editorial.quiet),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 4),
          GridView.count(
            crossAxisCount: 7,
            shrinkWrap: true,
            primary: false,
            physics: const NeverScrollableScrollPhysics(),
            childAspectRatio: 1.06,
            children: [
              for (var i = 0; i < offset; i++) const SizedBox.shrink(),
              for (var day = 1; day <= length; day++)
                calendarDay(shown, day, format),
            ],
          ),
        ],
      ),
    );
  }

  Widget calendarDay(DateTime shown, int day, MaterialLocalizations format) {
    final date = DateTime.utc(shown.year, shown.month, day);
    final index = civilDay(date) - widget.plan.trip.startDay!;
    if (index < 0 || index >= widget.plan.days.length) {
      return Center(
        child: Text('$day', style: const TextStyle(color: Editorial.quiet)),
      );
    }
    final selected = index == widget.selected;
    return Padding(
      padding: const EdgeInsets.all(1),
      child: Semantics(
        selected: selected,
        child: IconButton(
          tooltip:
              'Go to itinerary day ${index + 1}, ${format.formatFullDate(date)}',
          style: IconButton.styleFrom(
            backgroundColor: selected ? Editorial.clay : Editorial.tint,
          ),
          onPressed: () => widget.select(index),
          icon: Text(
            '$day',
            style: TextStyle(color: selected ? Colors.white : Editorial.ink),
          ),
        ),
      ),
    );
  }
}

class _LifecycleRequest extends StatefulWidget {
  const _LifecycleRequest(this.repo, this.operation);
  final TripRepository repo;
  final TripOperation operation;
  @override
  State<_LifecycleRequest> createState() => _LifecycleRequestState();
}

class _LifecycleRequestState extends State<_LifecycleRequest> {
  TripCommandStatus? result;
  @override
  void initState() {
    super.initState();
    run();
  }

  Future<void> run() async {
    setState(() => result = null);
    final status = await widget.repo.changeLifecycle(widget.operation);
    if (!mounted) return;
    if (status == TripCommandStatus.confirmed) {
      Navigator.of(context).pop(true);
    } else {
      setState(() => result = status);
    }
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: result != null,
    child: AlertDialog(
      title: const Text('Trip status'),
      content: result == null
          ? loadingContent()
          : tripCommandFeedback(result!, run),
      actions: [
        if (result != null)
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(
              result == TripCommandStatus.unknown ? 'Return to trip' : 'Done',
            ),
          ),
      ],
    ),
  );
}
