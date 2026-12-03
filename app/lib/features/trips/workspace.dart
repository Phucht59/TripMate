import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/design.dart';
import '../../app/runtime.dart';
import '../discovery/repository.dart';
import '../discovery/screens.dart' show openContent, openSaved;
import '../discovery/views.dart';
import '../offline/service.dart' show DownloadState;
import '../offline/status.dart';
import '../social/composer.dart';
import '../social/repository.dart';
import '../sharing/owner.dart';
import '../sharing/repository.dart';
import '../sharing/viewer.dart' show TripsVisibility;
import '../today/travel_activity.dart';
import '../today/travel_day.dart';
import 'calendar.dart';
import 'creation.dart';
import 'editing.dart';
import 'edit_repository.dart';
import 'editor_panels.dart';
import 'repository.dart';
import 'sync.dart';

part 'workspace_editor.dart';
part 'workspace_presentation.dart';
part 'workspace_notes.dart';
part 'workspace_trip_actions.dart';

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
    final offline = ref.watch(preparedAccessProvider)?.offline == true;
    final localPwa = ref.watch(localPwaProvider);
    final localWorkspace = ref.watch(localWorkspaceProvider);
    final sharing = ref.watch(sharingProvider);
    return PageFrame(
      children: [
        Wrap(
          spacing: 14,
          runSpacing: 8,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            Text(
              offline ? 'Prepared trips' : 'Trips',
              key: const ValueKey('page-Trips'),
              style: Theme.of(context).textTheme.displaySmall,
            ),
            if (!offline && (!localPwa || localWorkspace))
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
        if (sharing != null)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: Row(
              children: [
                const Expanded(
                  child: Text(
                    'My trips',
                    style: TextStyle(fontWeight: FontWeight.w600),
                  ),
                ),
                OutlinedButton.icon(
                  onPressed: () => context.go('/trips/shared'),
                  icon: const Icon(Icons.people_outline),
                  label: const Text('Shared with me'),
                ),
              ],
            ),
          ),
        loadContent(
          page,
          refresh,
          (value) => value.trips.isEmpty
              ? StatePanel(
                  offline ? 'No prepared trips' : 'No trips yet',
                  message: offline
                      ? 'Sign in online to prepare a trip.'
                      : 'Start a blank trip or use a guide from Explore.',
                )
              : Column(
                  children: [
                    for (final trip in value.trips)
                      Card(
                        margin: const EdgeInsets.only(bottom: Editorial.small),
                        color: Editorial.white,
                        elevation: 0,
                        clipBehavior: Clip.antiAlias,
                        shape: RoundedRectangleBorder(
                          side: const BorderSide(color: Editorial.line),
                          borderRadius: BorderRadius.circular(Editorial.radius),
                        ),
                        child: ListTile(
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: Editorial.medium,
                            vertical: Editorial.small,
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
  const TripDetail(this.repo, this.id, {this.initialDay = 0, super.key});
  final TripRepository? repo;
  final String id;
  final int initialDay;

  @override
  ConsumerState<TripDetail> createState() => _TripDetailState();
}

class _TripDetailState extends ConsumerState<TripDetail>
    with _WorkspaceEditing {
  late Future<TripPlan?> trip = widget.repo?.read(widget.id) ?? Future.value();
  final itinerary = GlobalKey();
  late int selected = widget.initialDay;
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
      discard();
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
              ? 'Online access ends as soon as deletion is accepted. Check cleanup progress in Privacy & Data.'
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
        final prepared = ref.read(preparedAccessProvider);
        try {
          if (prepared != null &&
              await prepared.downloads.status(prepared.principal, trip.id) !=
                  DownloadState.absent) {
            await prepared.downloads.remove(prepared.principal, trip.id);
          }
        } catch (_) {
          // Reconnection rechecks authoritative deletion before a new online session.
        }
        if (!mounted) return;
        context.go('/trips');
        return;
      }
    }
    refresh();
  }

  @override
  Widget build(BuildContext context) {
    final prepared = ref.watch(preparedAccessProvider);
    final offline = prepared?.offline == true;
    final runtime = ref.watch(runtimeProvider);
    final fixture = runtime?.fixture ?? true;
    final localPwa = ref.watch(localPwaProvider);
    final localWorkspace = ref.watch(localWorkspaceProvider);
    final fixtureWeb = kIsWeb && runtime?.fixture == true && !offline;
    final editorialWorkspace = localWorkspace || fixtureWeb;
    final social = ref.watch(socialProvider);
    final discovery = ref.watch(discoveryProvider);
    final sharing = ref.watch(sharingProvider);
    final notes =
        (localWorkspace || fixtureWeb) && widget.repo is TripNoteRepository
        ? widget.repo as TripNoteRepository
        : null;
    if (offline || localWorkspace) {
      ref.listen(tripRefreshProvider, (_, _) => refresh());
    }
    return PageFrame(
      maxWidth: fixtureWeb ? 1540 : 1400,
      children: [
        Align(
          alignment: Alignment.centerLeft,
          child: TextButton.icon(
            onPressed: leaveWorkspace,
            icon: const Icon(Icons.arrow_back),
            label: const Text('All trips'),
          ),
        ),
        if (widget.repo case final FirestoreTrips repo)
          FutureBuilder<TripPlan?>(
            future: trip,
            builder: (_, snapshot) => TripSync(
              id: widget.id,
              visible:
                  TripsVisibility.of(context) &&
                  (ModalRoute.of(context)?.isCurrent ?? true),
              observe: repo.watchRevision,
              confirmed: snapshot.data?.trip.revision,
              reload: refresh,
            ),
          ),
        loadContent(trip, refresh, (confirmed) {
          if (confirmed == null) return const StatePanel('Trip unavailable');
          final planning = ref.watch(tripEditsProvider) != null;
          final titleOnly =
              localPwa && !localWorkspace ||
              runtime?.environment == RuntimeEnvironment.cloudSandbox;
          final canEdit =
              planning && !confirmed.trip.closed && pending == null && !saving;
          final canPlan = canEdit && !titleOnly;
          final plan = confirmedView
              ? confirmed
              : draft?.projection ?? confirmed;
          final header = plan.trip;
          final active = selected < plan.days.length
              ? selected
              : plan.days.length - 1;
          final day = active < 0 ? null : plan.days[active] as Map;
          final dayNumber = 'Day ${active + 1}';
          final dayLabel = day?['label'] as String? ?? '';
          final agendaTitle = day == null
              ? 'Unscheduled activities'
              : dayLabel.isEmpty ||
                    dayLabel.toLowerCase() == dayNumber.toLowerCase()
              ? dayNumber
              : '$dayNumber · $dayLabel';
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
          final heading = Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Text(
                      header.title,
                      style: Theme.of(context).textTheme.displaySmall?.copyWith(
                        color: editorialWorkspace ? TripCover.foreground : null,
                      ),
                    ),
                  ),
                  if (sharing != null &&
                      fixture &&
                      !offline &&
                      draft == null &&
                      pending == null)
                    IconButton(
                      tooltip: 'Share trip',
                      onPressed: () =>
                          openShareAccess(context, sharing, confirmed.trip.id),
                      color: editorialWorkspace ? TripCover.foreground : null,
                      icon: const Icon(Icons.share_outlined),
                    ),
                  if (!offline &&
                      (!localPwa || localWorkspace) &&
                      !saving &&
                      pending == null &&
                      (canPlan ||
                          draft == null &&
                              (!header.closed || fixture && !localPwa)))
                    PopupMenuButton<_TripAction>(
                      tooltip: 'Trip actions',
                      iconColor: editorialWorkspace
                          ? TripCover.foreground
                          : null,
                      onSelected: (action) => tripAction(action, confirmed),
                      itemBuilder: (_) => [
                        if (canPlan)
                          const PopupMenuItem(
                            value: _TripAction.edit,
                            child: Text('Edit trip details'),
                          ),
                        if (canPlan && draft == null)
                          PopupMenuItem(
                            value: _TripAction.duplicate,
                            child: Text(
                              ref.read(_pendingCopies).containsKey(widget.id)
                                  ? 'Check copy request'
                                  : 'Duplicate trip',
                            ),
                          ),
                        if (draft == null && !header.closed)
                          const PopupMenuItem(
                            value: _TripAction.close,
                            child: Text('Close trip'),
                          ),
                        if (draft == null && fixture && !localPwa)
                          const PopupMenuItem(
                            value: _TripAction.delete,
                            child: Text('Delete trip'),
                          ),
                      ],
                    ),
                ],
              ),
              const SizedBox(height: 6),
              Wrap(
                spacing: 14,
                runSpacing: 6,
                children: [
                  _TripDatum(
                    Icons.place_outlined,
                    header.destination,
                    cover: editorialWorkspace,
                  ),
                  _TripDatum(
                    Icons.calendar_today_outlined,
                    first == null
                        ? 'Undated trip'
                        : first == last
                        ? dateLabel(context, first)
                        : '${dateLabel(context, first)} – ${dateLabel(context, last!)}',
                    cover: editorialWorkspace,
                  ),
                  _TripDatum(
                    Icons.schedule,
                    header.zone,
                    cover: editorialWorkspace,
                  ),
                  _TripDatum(
                    header.closed ? Icons.lock_outline : Icons.person_outline,
                    header.closed
                        ? 'Closed · private'
                        : localPwa
                        ? 'On this device'
                        : 'Private trip',
                    cover: editorialWorkspace,
                  ),
                  if (editorialWorkspace) _TripProgress(confirmed),
                ],
              ),
            ],
          );
          final workspace = Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (editorialWorkspace)
                TripCover(
                  imageAsset: header.data['destinationId'] == 'singapore'
                      ? 'assets/trips/singapore-cover.jpg'
                      : null,
                  child: heading,
                )
              else
                heading,
              if (header.description.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: Editorial.small),
                  child: Text(header.description),
                ),
              if (header.origin case final source?)
                ExpansionTile(
                  tilePadding: EdgeInsets.zero,
                  childrenPadding: const EdgeInsets.only(bottom: 8),
                  expandedCrossAxisAlignment: CrossAxisAlignment.start,
                  title: Text('From ${source['title']} · ${source['version']}'),
                  children: [
                    SelectableText(
                      source['attribution'] as String? ?? '',
                      style: const TextStyle(color: Editorial.quiet),
                    ),
                  ],
                ),
              if (planning)
                Padding(
                  padding: const EdgeInsets.only(top: 6),
                  child: editStatus(confirmed),
                ),
              if (notes != null ||
                  canPlan ||
                  social != null &&
                      !offline &&
                      draft == null &&
                      pending == null) ...[
                const SizedBox(height: 12),
                Wrap(
                  spacing: 8,
                  runSpacing: 4,
                  children: [
                    if (canPlan)
                      OutlinedButton.icon(
                        onPressed: () => showSchedule(confirmed),
                        icon: const Icon(Icons.edit_calendar_outlined),
                        label: const Text('Change dates and timezone'),
                      ),
                    if (notes != null)
                      OutlinedButton.icon(
                        onPressed: () => showPrivateNotes(
                          confirmed,
                          notes,
                          editable: canPlan,
                        ),
                        icon: const Icon(Icons.notes_outlined),
                        label: const Text('Notes'),
                      ),
                    if (!offline &&
                        draft == null &&
                        pending == null &&
                        social != null &&
                        discovery != null &&
                        widget.repo != null)
                      TextButton.icon(
                        icon: const Icon(Icons.edit_note),
                        label: const Text('Create travel story'),
                        onPressed: () async {
                          final result = await composePost(
                            context,
                            social,
                            discovery,
                            widget.repo!,
                            source: confirmed,
                          );
                          if (mounted && result == true) {
                            ref.read(socialRefreshProvider.notifier).changed();
                          }
                        },
                      ),
                  ],
                ),
                if (canPlan && place != null)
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
              const Divider(height: 24),
              LayoutBuilder(
                builder: (_, size) {
                  final sideDays = editorialWorkspace && size.maxWidth >= 898;
                  final dayActions = <Widget>[
                    for (final (index, _) in plan.days.indexed)
                      if (sideDays)
                        _TripDayButton(
                          label: 'Day ${index + 1}',
                          date: plan.dateAt(index),
                          selected: active == index,
                          onSelect: () => choose(index),
                        )
                      else
                        ChoiceChip(
                          label: Text('Day ${index + 1}'),
                          selected: active == index,
                          onSelected: (_) => choose(index),
                        ),
                    if ((planning && !titleOnly) || plan.unscheduled.isNotEmpty)
                      ChoiceChip(
                        label: const Text('Unscheduled'),
                        selected: active < 0,
                        onSelected: (_) => choose(-1),
                      ),
                    if (canPlan && plan.days.length < 7)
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
                  ];
                  final agenda = Column(
                    key: itinerary,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Itinerary',
                        style: Theme.of(context).textTheme.headlineSmall,
                      ),
                      const SizedBox(height: 10),
                      if (!sideDays)
                        editorialWorkspace
                            ? SingleChildScrollView(
                                scrollDirection: Axis.horizontal,
                                child: Row(spacing: 8, children: dayActions),
                              )
                            : Wrap(
                                spacing: 8,
                                runSpacing: 4,
                                children: dayActions,
                              ),
                      const SizedBox(height: 14),
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              agendaTitle,
                              key: ValueKey(bucket),
                              style: Theme.of(context).textTheme.titleLarge,
                            ),
                          ),
                          if (editorialWorkspace &&
                              active >= 0 &&
                              plan.days.length > 1) ...[
                            IconButton(
                              tooltip: 'Previous trip day',
                              icon: const Icon(Icons.chevron_left),
                              onPressed: active == 0
                                  ? null
                                  : () => choose(active - 1),
                            ),
                            IconButton(
                              tooltip: 'Next trip day',
                              icon: const Icon(Icons.chevron_right),
                              onPressed: active + 1 == plan.days.length
                                  ? null
                                  : () => choose(active + 1),
                            ),
                          ],
                        ],
                      ),
                      if (date != null) Text(dateLabel(context, date)),
                      const SizedBox(height: 8),
                      if (offline) ...[
                        if (stops.isEmpty)
                          const Text('No planned activities for this day.'),
                        for (final item in travelActivities(
                          plan,
                          active < 0 ? null : active,
                        ))
                          TravelActivityRow(
                            item,
                            plan,
                            (ref) => prepared!.resolve(plan.trip.id, ref),
                            date,
                            prepared: true,
                            key: ValueKey(item.id),
                          ),
                      ] else
                        agendaItems(
                          confirmed,
                          bucket,
                          stops,
                          titleOnly
                              ? canEdit && active >= 0 && draft == null
                              : canEdit,
                          titleOnly: titleOnly,
                          timeline: editorialWorkspace,
                          openNote: notes == null
                              ? null
                              : (id) => showPrivateNotes(
                                  confirmed,
                                  notes,
                                  editable: canPlan,
                                  itemId: id,
                                ),
                        ),
                      if (canPlan) ...[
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
                      if (planning && !titleOnly) ...[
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
                  final calendar = TripCalendar(
                    plan,
                    active,
                    (index) => choose(index, reveal: true),
                  );
                  final status =
                      draft == null && pending == null && !localWorkspace
                      ? OfflineTripStatus(header.id)
                      : null;
                  final details = offline
                      ? calendar
                      : planningContext(
                          confirmed,
                          calendar,
                          date,
                          bucket,
                          canPlan,
                        );
                  if (size.maxWidth >= 700) {
                    return Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        if (sideDays) ...[
                          SizedBox(
                            width: 122,
                            child: Column(
                              spacing: 6,
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: dayActions,
                            ),
                          ),
                          const SizedBox(width: 16),
                        ],
                        Expanded(child: agenda),
                        const SizedBox(width: 28),
                        SizedBox(
                          width: editorialWorkspace ? 268 : 330,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              if (status != null && offline) ...[
                                status,
                                const SizedBox(height: 12),
                              ],
                              details,
                              if (status != null && !offline) ...[
                                const SizedBox(height: 12),
                                status,
                              ],
                            ],
                          ),
                        ),
                      ],
                    );
                  }
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      if (status != null && offline) ...[
                        status,
                        const SizedBox(height: 12),
                      ],
                      agenda,
                      const SizedBox(height: 22),
                      details,
                      if (status != null && !offline) ...[
                        const SizedBox(height: 12),
                        status,
                      ],
                    ],
                  );
                },
              ),
            ],
          );
          if (!fixtureWeb || discovery is! FirestoreDiscovery) return workspace;
          return LayoutBuilder(
            builder: (_, constraints) {
              if (constraints.maxWidth < 1160) return workspace;
              return Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(child: workspace),
                  const SizedBox(width: 24),
                  SizedBox(width: 258, child: _WorkspaceStories(discovery)),
                ],
              );
            },
          );
        }),
      ],
    );
  }
}

class _TripDatum extends StatelessWidget {
  const _TripDatum(this.icon, this.label, {this.cover = false});
  final IconData icon;
  final String label;
  final bool cover;
  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      Icon(
        icon,
        color: cover ? TripCover.foreground : Editorial.quiet,
        size: 17,
      ),
      const SizedBox(width: 6),
      Flexible(child: Text(label)),
    ],
  );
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
