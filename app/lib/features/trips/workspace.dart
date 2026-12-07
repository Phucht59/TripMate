import 'dart:async';

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/afterglow.dart';
import '../../app/afterglow_language.dart';
import '../../app/design.dart';
import '../../app/runtime.dart';
import '../discovery/afterglow_media.dart';
import '../discovery/repository.dart';
import '../discovery/screens.dart' show openContent, openSaved;
import '../discovery/views.dart';
import '../offline/service.dart' show DownloadState;
import '../offline/status.dart';
import '../privacy/recovery.dart';
import '../social/composer.dart';
import '../social/repository.dart';
import '../sharing/owner.dart';
import '../sharing/repository.dart';
import '../sharing/viewer.dart' show TripsVisibility;
import '../today/travel_activity.dart';
import '../today/travel_day.dart';
import 'calendar.dart';
import 'creation.dart';
import 'creation_recovery.dart';
import 'editing.dart';
import 'edit_repository.dart';
import 'editor_panels.dart';
import 'repository.dart';
import 'list_filter.dart';
import 'gallery.dart';
import 'sync.dart';

part 'workspace_editor.dart';
part 'workspace_presentation.dart';
part 'workspace_notes.dart';
part 'workspace_trip_actions.dart';

class TripsScreen extends ConsumerStatefulWidget {
  const TripsScreen(this.repo, {this.routeFilter, super.key});
  final TripRepository repo;
  final String? routeFilter;
  @override
  ConsumerState<TripsScreen> createState() => _TripsScreenState();
}

class _TripsScreenState extends ConsumerState<TripsScreen>
    with WidgetsBindingObserver {
  late Future<TripPage> page = widget.repo.list();
  bool loadingMore = false;
  StreamSubscription<void>? listWatch;
  final List<StreamSubscription<List<TripSummary>>> additionalWatches = [];
  int watchGeneration = 0;
  int pageWatchGeneration = 0;
  bool visible = false;
  bool foreground = true;
  late TripListFilter filter = _filterFromRoute(widget.routeFilter);

  TripListFilter _filterFromRoute(String? value) => switch (value) {
    'upcoming' => TripListFilter.upcoming,
    'completed' => TripListFilter.completed,
    _ => TripListFilter.all,
  };

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    foreground =
        WidgetsBinding.instance.lifecycleState == null ||
        WidgetsBinding.instance.lifecycleState == AppLifecycleState.resumed;
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    visible =
        TripsVisibility.of(context) &&
        (ModalRoute.of(context)?.isCurrent ?? true);
    updateWatch();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    foreground = state == AppLifecycleState.resumed;
    updateWatch();
  }

  void stopWatch() {
    watchGeneration++;
    unawaited(listWatch?.cancel());
    listWatch = null;
    clearAdditionalWatches();
  }

  void clearAdditionalWatches() {
    pageWatchGeneration++;
    for (final watch in additionalWatches) {
      unawaited(watch.cancel());
    }
    additionalWatches.clear();
  }

  void watchAdditionalPage(Object cursor, List<TripSummary> expected) {
    final repo = widget.repo;
    if (!visible || !foreground || repo is! TripListWatchRepository) return;
    String fingerprint(List<TripSummary> trips) => trips
        .map(
          (trip) =>
              '${trip.id}:${trip.data['revision']}:${trip.data['planRevision']}',
        )
        .join('|');
    final expectedFingerprint = fingerprint(expected);
    final generation = watchGeneration;
    final pageGeneration = pageWatchGeneration;
    final watch = (repo as TripListWatchRepository)
        .watchTripListPage(cursor)
        .listen(
          (items) {
            if (mounted &&
                generation == watchGeneration &&
                pageGeneration == pageWatchGeneration &&
                fingerprint(items) != expectedFingerprint) {
              refresh();
            }
          },
          onError: (Object _) {
            if (mounted &&
                generation == watchGeneration &&
                pageGeneration == pageWatchGeneration) {
              refresh();
            }
          },
        );
    additionalWatches.add(watch);
  }

  void updateWatch() {
    final repo = widget.repo;
    if (!visible || !foreground || repo is! TripListWatchRepository) {
      stopWatch();
      return;
    }
    if (listWatch != null) return;
    final generation = ++watchGeneration;
    listWatch = (repo as TripListWatchRepository).watchTripListChanges().listen(
      (_) {
        if (mounted && generation == watchGeneration) refresh();
      },
      onError: (Object _) {
        if (mounted && generation == watchGeneration) refresh();
      },
    );
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    stopWatch();
    super.dispose();
  }

  @override
  void didUpdateWidget(covariant TripsScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!identical(oldWidget.repo, widget.repo)) {
      stopWatch();
      loadingMore = false;
      page = widget.repo.list();
      updateWatch();
    }
    if (oldWidget.routeFilter != widget.routeFilter) {
      filter = _filterFromRoute(widget.routeFilter);
    }
  }

  void refresh() => setState(() {
    clearAdditionalWatches();
    loadingMore = false;
    page = widget.repo.list();
  });

  Future<void> more(TripPage previous) async {
    if (loadingMore || previous.next == null) return;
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
        watchAdditionalPage(previous.next!, result.trips);
      }
    } catch (_) {
      if (mounted && identical(current, page)) {
        setState(() => loadingMore = false);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              afterglowText(context, 'Could not load more trips. Try again.'),
            ),
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    ref.listen(tripRefreshProvider, (_, _) => refresh());
    final pending = ref.watch(pendingTripProvider);
    final prepared = ref.watch(preparedAccessProvider);
    final offline = prepared?.offline == true;
    final localPwa = ref.watch(localPwaProvider);
    final localWorkspace = ref.watch(localWorkspaceProvider);
    final sharing = ref.watch(sharingProvider);
    final journal = ref.watch(operationJournalProvider);
    final now = ref.watch(travelClockProvider)();
    return PageFrame(
      children: [
        LayoutBuilder(
          builder: (context, constraints) {
            final titleBlock = Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  afterglowText(context, offline ? 'Prepared trips' : 'Trips'),
                  key: const ValueKey('page-Trips'),
                  style: Theme.of(context).textTheme.displaySmall,
                ),
                if (afterglowEnabled && !offline) ...[
                  const SizedBox(height: 4),
                  Text(
                    afterglowText(context, 'Each journey, a story.'),
                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                      color: Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                  ),
                ],
              ],
            );
            final actionBlock = Wrap(
              spacing: 8,
              runSpacing: 8,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                if (afterglowEnabled && prepared != null)
                  OutlinedButton.icon(
                    onPressed: () => context.go('/trips/offline'),
                    icon: const Icon(Icons.download_outlined, size: 18),
                    label: Text(
                      afterglowText(context, 'Offline and downloads'),
                    ),
                  ),
                IconButton(
                  onPressed: refresh,
                  tooltip: afterglowText(context, 'Refresh Trips'),
                  icon: const Icon(Icons.refresh, size: 20),
                ),
                if (!offline && (!localPwa || localWorkspace))
                  FilledButton.icon(
                    onPressed: () => openTripCreation(context, widget.repo),
                    icon: const Icon(Icons.add, size: 18),
                    label: Text(
                      afterglowText(
                        context,
                        pending == null
                            ? 'New trip'
                            : 'Review pending creation',
                      ),
                    ),
                  ),
              ],
            );
            if (constraints.maxWidth < 560) {
              return Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  titleBlock,
                  const SizedBox(height: 12),
                  actionBlock,
                ],
              );
            }
            return Row(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                Expanded(child: titleBlock),
                const SizedBox(width: 16),
                actionBlock,
              ],
            );
          },
        ),
        const SizedBox(height: 18),
        if (afterglowEnabled && !offline && journal != null)
          TripCreationRecovery(key: ObjectKey(journal), load: journal.recent),
        if (afterglowEnabled && !offline) ...[
          DecoratedBox(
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
                  for (final option in TripListFilter.values) ...[
                    _V6UnderlineTab(
                      label: afterglowText(context, switch (option) {
                        TripListFilter.all => 'All trips',
                        TripListFilter.upcoming => 'Upcoming',
                        TripListFilter.completed =>
                          afterglowVietnamese(context)
                              ? 'Completed trips'
                              : 'Completed',
                      }),
                      selected: filter == option,
                      onTap: () => context.go(
                        option == TripListFilter.all
                            ? '/trips'
                            : '/trips?filter=${option.name}',
                      ),
                    ),
                    const SizedBox(width: 8),
                  ],
                  if (sharing != null)
                    _V6UnderlineTab(
                      label: afterglowText(context, 'Shared with me'),
                      selected: false,
                      onTap: () => context.go('/trips/shared'),
                    ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 20),
          if (filter == TripListFilter.completed)
            Text(afterglowText(context, 'Trips you have closed.')),
        ],
        if (sharing != null && !afterglowEnabled)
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
          (value) => value.trips.isEmpty && value.next == null
              ? Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 28,
                    vertical: 40,
                  ),
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: [
                        Theme.of(
                          context,
                        ).colorScheme.primary.withValues(alpha: .1),
                        Theme.of(context).colorScheme.surfaceContainerLow,
                      ],
                    ),
                    borderRadius: BorderRadius.circular(22),
                    border: Border.all(
                      color: Theme.of(context).colorScheme.outlineVariant,
                    ),
                  ),
                  child: Column(
                    children: [
                      CircleAvatar(
                        radius: 28,
                        backgroundColor: Theme.of(
                          context,
                        ).colorScheme.secondaryContainer,
                        foregroundColor: Theme.of(context).colorScheme.primary,
                        child: const Icon(Icons.luggage_outlined, size: 28),
                      ),
                      const SizedBox(height: 14),
                      Text(
                        afterglowText(
                          context,
                          offline ? 'No prepared trips' : 'No trips yet',
                        ),
                        style: Theme.of(context).textTheme.titleLarge?.copyWith(
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        afterglowText(
                          context,
                          offline
                              ? 'Sign in online to prepare a trip.'
                              : 'Start a blank trip or use a guide from Explore.',
                        ),
                        textAlign: TextAlign.center,
                        style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                          color: Theme.of(context).colorScheme.onSurfaceVariant,
                        ),
                      ),
                      if (!offline && afterglowEnabled) ...[
                        const SizedBox(height: 18),
                        Wrap(
                          spacing: 10,
                          runSpacing: 10,
                          alignment: WrapAlignment.center,
                          children: [
                            FilledButton.icon(
                              style: FilledButton.styleFrom(
                                shape: const StadiumBorder(),
                                minimumSize: const Size(0, 44),
                              ),
                              onPressed: () => context.go('/trips/new'),
                              icon: const Icon(Icons.add, size: 18),
                              label: Text(afterglowText(context, 'New trip')),
                            ),
                            OutlinedButton.icon(
                              style: OutlinedButton.styleFrom(
                                shape: const StadiumBorder(),
                                minimumSize: const Size(0, 44),
                              ),
                              onPressed: () => context.go('/explore'),
                              icon: const Icon(Icons.explore_outlined, size: 18),
                              label: Text(afterglowText(context, 'Explore')),
                            ),
                          ],
                        ),
                      ],
                    ],
                  ),
                )
              : Column(
                  children: [
                    if (value.trips.isEmpty ||
                        !value.trips.any(
                          (trip) =>
                              !afterglowEnabled ||
                              offline ||
                              matchesTripFilter(trip, filter, now),
                        ))
                      Padding(
                        padding: const EdgeInsets.symmetric(vertical: 24),
                        child: Text(
                          afterglowText(
                            context,
                            value.next == null ? 'No trips match this filter.' : 'No matching trips in this page. Load more to continue.',
                          ),
                        ),
                      ),
                    if (afterglowEnabled && !offline)
                      filter == TripListFilter.all
                          ? GroupedTripGallery(
                              value.trips,
                              now,
                              repo: widget.repo,
                            )
                          : TripGallery(
                              value.trips
                                  .where(
                                    (trip) =>
                                        matchesTripFilter(trip, filter, now),
                                  )
                                  .toList(),
                            )
                    else
                      for (final trip in value.trips.where(
                        (trip) =>
                            !afterglowEnabled ||
                            offline ||
                            matchesTripFilter(trip, filter, now),
                      ))
                        Card(
                          margin: const EdgeInsets.only(
                            bottom: Editorial.small,
                          ),
                          color: Theme.of(context).colorScheme.surface,
                          elevation: 0,
                          clipBehavior: Clip.antiAlias,
                          shape: RoundedRectangleBorder(
                            side: BorderSide(
                              color: Theme.of(context)
                                  .colorScheme
                                  .outlineVariant,
                            ),
                            borderRadius: BorderRadius.circular(
                              Editorial.radius,
                            ),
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
                              color: Theme.of(context).colorScheme.primary,
                            ),
                            title: Text(trip.title),
                            subtitle: Text(
                              '${trip.destination} · ${trip.startDay == null ? afterglowText(context, 'Undated') : dateLabel(context, civilDate(trip.startDay!))}${trip.closed ? ' · ${afterglowText(context, 'Closed')}' : ''}',
                            ),
                            trailing: const Icon(Icons.chevron_right),
                            onTap: () => context.go('/trips/${trip.id}'),
                          ),
                        ),
                    if (value.next != null)
                      TextButton(
                        onPressed: loadingMore ? null : () => more(value),
                        child: Text(
                          afterglowText(
                            context,
                            loadingMore ? 'Loading…' : 'More trips',
                          ),
                        ),
                      ),
                  ],
                ),
        ),
      ],
    );
  }
}

class TripDetail extends ConsumerStatefulWidget {
  const TripDetail(
    this.repo,
    this.id, {
    this.initialDay = 0,
    this.settingsMode = false,
    super.key,
  });
  final TripRepository? repo;
  final String id;
  final int initialDay;
  final bool settingsMode;

  @override
  ConsumerState<TripDetail> createState() => _TripDetailState();
}

class _TripDetailState extends ConsumerState<TripDetail>
    with _WorkspaceEditing {
  late Future<TripPlan?> trip = widget.repo?.read(widget.id) ?? Future.value();
  final itinerary = GlobalKey();
  late int selected = widget.initialDay;
  int noteEditorEpoch = 0;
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
          title: Text(afterglowText(context, 'Discard this draft?')),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialog, false),
              child: Text(afterglowText(context, 'Keep editing')),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(dialog, true),
              child: Text(afterglowText(context, 'Discard draft')),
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
    final scratch = ref.read(tripNotesScratchProvider)[widget.id];
    if (scratch != null && scratch.isNotEmpty) {
      await showDialog<void>(
        context: context,
        builder: (dialog) => AlertDialog(
          title: const Text('Unapplied note draft'),
          content: const Text(
            'Apply or discard the note draft before closing or deleting this trip.',
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialog),
              child: const Text('OK'),
            ),
          ],
        ),
      );
      return;
    }
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialog) => AlertDialog(
        title: Text(
          afterglowText(
            context,
            remove ? 'Delete this trip?' : 'Close this trip?',
          ),
        ),
        content: Text(
          afterglowText(
            context,
            remove
                ? 'Online access ends as soon as deletion is accepted. Check cleanup progress in Privacy & Data.'
                : ref.read(localPwaProvider)
                ? 'The trip stays in your list for read-only reference.'
                : 'The trip stays in your list for read-only reference. Viewers will lose access.',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialog, false),
            child: Text(afterglowText(context, 'Cancel')),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialog, true),
            child: Text(
              afterglowText(context, remove ? 'Delete trip' : 'Close trip'),
            ),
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
      ref.read(tripNotesScratchProvider.notifier).retain(widget.id, {});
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

  String workspacePath({bool settings = false}) => Uri(
    path: '/trips/${Uri.encodeComponent(widget.id)}',
    queryParameters: {
      if (widget.initialDay != 0) 'day': '${widget.initialDay}',
      if (settings) 'view': 'settings',
    },
  ).toString();

  Widget settingsPage(
    TripNoteRepository? notes,
    ShareRepository? sharing,
    bool fixture,
  ) => PageFrame(
    maxWidth: AfterglowLayout.maxContentWidth,
    children: [
      Align(
        alignment: Alignment.centerLeft,
        child: TextButton.icon(
          onPressed: () => context.go(workspacePath()),
          icon: const Icon(Icons.chevron_left),
          label: const Text('Itinerary'),
        ),
      ),
      loadContent(trip, refresh, (confirmed) {
        if (confirmed == null) return const StatePanel('Trip unavailable');
        final planning = ref.watch(tripEditsProvider) != null;
        final canPlan =
            planning && !confirmed.trip.closed && pending == null && !saving;
        final plan = draft?.projection ?? confirmed;
        final header = plan.trip;
        final first = plan.dateAt(0);
        final last = plan.dateAt(plan.days.length - 1);
        final details = Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              'Trip information',
              style: Theme.of(context).textTheme.headlineSmall,
            ),
            ListTile(
              leading: const Icon(Icons.edit_outlined),
              title: const Text('Trip name'),
              subtitle: Text(header.title),
              trailing: canPlan ? const Icon(Icons.chevron_right) : null,
              onTap: canPlan
                  ? () => tripAction(_TripAction.edit, confirmed)
                  : null,
            ),
            ListTile(
              leading: const Icon(Icons.place_outlined),
              title: const Text('Destination'),
              subtitle: Text(header.destination),
            ),
            ListTile(
              leading: const Icon(Icons.calendar_today_outlined),
              title: const Text('Dates'),
              subtitle: Text(
                first == null
                    ? 'Undated trip'
                    : first == last
                    ? dateLabel(context, first)
                    : '${dateLabel(context, first)} – ${dateLabel(context, last!)}',
              ),
              trailing: canPlan ? const Icon(Icons.chevron_right) : null,
              onTap: canPlan ? () => showSchedule(confirmed) : null,
            ),
            ListTile(
              leading: const Icon(Icons.schedule),
              title: const Text('Time zone'),
              subtitle: Text(header.zone),
              trailing: canPlan ? const Icon(Icons.chevron_right) : null,
              onTap: canPlan ? () => showSchedule(confirmed) : null,
            ),
            const SizedBox(height: 24),
            Text(
              'Manage trip',
              style: Theme.of(context).textTheme.headlineSmall,
            ),
            if (sharing != null && fixture && draft == null && pending == null)
              ListTile(
                leading: const Icon(Icons.people_outline),
                title: const Text('Sharing and access'),
                trailing: const Icon(Icons.chevron_right),
                onTap: () =>
                    openShareAccess(context, sharing, confirmed.trip.id),
              ),
            if (widget.repo != null &&
                !header.closed &&
                draft == null &&
                pending == null &&
                !saving)
              ListTile(
                leading: const Icon(Icons.archive_outlined),
                title: const Text('Close trip'),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => lifecycle(confirmed.trip, remove: false),
              ),
          ],
        );
        final notePanel = notes == null
            ? const StatePanel('Trip notes unavailable')
            : _TripNotesEditor(
                key: ValueKey((confirmed.trip.revision, noteEditorEpoch)),
                read: () =>
                    notes.readPrivateNotes(draft?.base.trip ?? confirmed.trip),
                plan: plan,
                initialItemId: null,
                changes: draft?.changes ?? const [],
                editable: canPlan,
                scratch:
                    ref.read(tripNotesScratchProvider)[widget.id] ?? const {},
                onScratchChanged: (value) => ref
                    .read(tripNotesScratchProvider.notifier)
                    .retain(widget.id, value),
                onApply: (commands) {
                  for (final command in commands) {
                    stage(confirmed, command);
                  }
                  setState(() {
                    ref
                        .read(tripNotesScratchProvider.notifier)
                        .retain(widget.id, {});
                    noteEditorEpoch++;
                  });
                },
                onCancel: () => setState(() {
                  ref
                      .read(tripNotesScratchProvider.notifier)
                      .retain(widget.id, {});
                  noteEditorEpoch++;
                }),
              );
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Trip notes & settings',
              style: Theme.of(context).textTheme.displaySmall,
            ),
            const SizedBox(height: 4),
            Text('${header.title} · ${header.destination}'),
            const SizedBox(height: 20),
            if (planning) editStatus(confirmed),
            const SizedBox(height: 20),
            LayoutBuilder(
              builder: (_, constraints) {
                if (constraints.maxWidth < 700) {
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [notePanel, const SizedBox(height: 32), details],
                  );
                }
                return Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(child: notePanel),
                    const SizedBox(width: 32),
                    Expanded(child: details),
                  ],
                );
              },
            ),
          ],
        );
      }),
    ],
  );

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
    final referenceLayout =
        afterglowEnabled && MediaQuery.sizeOf(context).width >= 1024;
    final coverHeading = editorialWorkspace && !afterglowEnabled && !referenceLayout;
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
    if (afterglowEnabled && widget.settingsMode && !offline) {
      return settingsPage(notes, sharing, fixture);
    }
    return PageFrame(
      maxWidth: referenceLayout
          ? AfterglowLayout.maxContentWidth
          : fixtureWeb
          ? 1540
          : 1400,
      children: [
        Align(
          alignment: Alignment.centerLeft,
          child: TextButton.icon(
            onPressed: leaveWorkspace,
            icon: const Icon(Icons.arrow_back),
            label: Text(afterglowText(context, 'All trips')),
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
          if (confirmed == null) {
            return StatePanel(afterglowText(context, 'Trip unavailable'));
          }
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
          final displayedDay = afterglowVietnamese(context)
              ? 'Ngày ${active + 1}'
              : dayNumber;
          final dayLabel = day?['label'] as String? ?? '';
          final agendaTitle = day == null
              ? afterglowText(context, 'Unscheduled activities')
              : dayLabel.isEmpty ||
                    dayLabel.toLowerCase() == dayNumber.toLowerCase()
              ? displayedDay
              : '$displayedDay · $dayLabel';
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
                        color: coverHeading ? TripCover.foreground : null,
                      ),
                    ),
                  ),
                  if (sharing != null &&
                      fixture &&
                      !offline &&
                      draft == null &&
                      pending == null)
                    IconButton(
                      tooltip: afterglowText(context, 'Share trip'),
                      onPressed: () =>
                          openShareAccess(context, sharing, confirmed.trip.id),
                      color: coverHeading ? TripCover.foreground : null,
                      icon: const Icon(Icons.share_outlined),
                    ),
                  if (!offline &&
                      (!localPwa || localWorkspace) &&
                      !saving &&
                      pending == null &&
                      (canPlan ||
                          draft == null &&
                              (!header.closed || fixture && !localPwa)))
                    _EscapePopupMenu<_TripAction>(
                      tooltip: afterglowText(context, 'Trip actions'),
                      iconColor: coverHeading ? TripCover.foreground : null,
                      onSelected: (action) => tripAction(action, confirmed),
                      itemBuilder: (_) => [
                        if (canPlan)
                          PopupMenuItem(
                            value: _TripAction.edit,
                            child: Text(
                              afterglowText(context, 'Edit trip details'),
                            ),
                          ),
                        if (canPlan && draft == null)
                          PopupMenuItem(
                            value: _TripAction.duplicate,
                            child: Text(
                              afterglowText(
                                context,
                                ref.read(_pendingCopies).containsKey(widget.id)
                                    ? 'Check copy request'
                                    : 'Duplicate trip',
                              ),
                            ),
                          ),
                        if (draft == null && !header.closed)
                          PopupMenuItem(
                            value: _TripAction.close,
                            child: Text(afterglowText(context, 'Close trip')),
                          ),
                        if (draft == null && fixture && !localPwa)
                          PopupMenuItem(
                            value: _TripAction.delete,
                            child: Text(afterglowText(context, 'Delete trip')),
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
                    cover: coverHeading,
                  ),
                  _TripDatum(
                    Icons.calendar_today_outlined,
                    first == null
                        ? afterglowText(context, 'Undated trip')
                        : first == last
                        ? dateLabel(context, first)
                        : '${dateLabel(context, first)} – ${dateLabel(context, last!)}',
                    cover: coverHeading,
                  ),
                  _TripDatum(Icons.schedule, header.zone, cover: coverHeading),
                  _TripDatum(
                    header.closed ? Icons.lock_outline : Icons.person_outline,
                    afterglowText(
                      context,
                      header.closed
                          ? 'Closed · private'
                          : localPwa
                          ? 'On this device'
                          : 'Private trip',
                    ),
                    cover: coverHeading,
                  ),
                  if (editorialWorkspace)
                    _TripProgress(confirmed, cover: coverHeading),
                ],
              ),
            ],
          );
          final workspace = Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (coverHeading)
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
                      style: TextStyle(
                        color: Theme.of(context).colorScheme.onSurfaceVariant,
                      ),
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
                        label: Text(
                          afterglowText(context, 'Change dates and timezone'),
                        ),
                      ),
                    if (notes != null)
                      OutlinedButton.icon(
                        onPressed: () => referenceLayout
                            ? context.go(workspacePath(settings: true))
                            : showPrivateNotes(
                                confirmed,
                                notes,
                                editable: canPlan,
                              ),
                        icon: const Icon(Icons.notes_outlined),
                        label: Text(afterglowText(context, 'Notes')),
                      ),
                    if (!offline &&
                        draft == null &&
                        pending == null &&
                        social != null &&
                        discovery != null &&
                        widget.repo != null)
                      TextButton.icon(
                        icon: const Icon(Icons.edit_note),
                        label: Text(
                          afterglowText(context, 'Create travel story'),
                        ),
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
                        child: Text(afterglowText(context, 'Dismiss place')),
                      ),
                    ],
                  ),
              ],
              const Divider(height: 24),
              LayoutBuilder(
                builder: (_, size) {
                  final sideDays =
                      editorialWorkspace &&
                      !referenceLayout &&
                      size.maxWidth >= 898;
                  Widget dayTab(String label, bool selected, VoidCallback onTap) {
                    final colors = Theme.of(context).colorScheme;
                    return Semantics(
                      selected: selected,
                      button: true,
                      child: InkWell(
                        onTap: onTap,
                        borderRadius: BorderRadius.circular(8),
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 10,
                          ),
                          decoration: BoxDecoration(
                            border: Border(
                              bottom: BorderSide(
                                color: selected
                                    ? colors.primary
                                    : Colors.transparent,
                                width: 2.5,
                              ),
                            ),
                          ),
                          child: Text(
                            label,
                            style: TextStyle(
                              fontSize: 14.5,
                              fontWeight: selected
                                  ? FontWeight.w700
                                  : FontWeight.w500,
                              color: selected
                                  ? colors.primary
                                  : colors.onSurfaceVariant,
                            ),
                          ),
                        ),
                      ),
                    );
                  }

                  final dayActions = <Widget>[
                    for (final (index, _) in plan.days.indexed)
                      if (sideDays)
                        _TripDayButton(
                          label: afterglowVietnamese(context)
                              ? 'Ngày ${index + 1}'
                              : 'Day ${index + 1}',
                          date: plan.dateAt(index),
                          selected: active == index,
                          onSelect: () => choose(index),
                        )
                      else if (afterglowEnabled)
                        dayTab(
                          afterglowVietnamese(context)
                              ? 'Ngày ${index + 1}'
                              : 'Day ${index + 1}',
                          active == index,
                          () => choose(index),
                        )
                      else
                        ChoiceChip(
                          label: Text(
                            afterglowVietnamese(context)
                                ? 'Ngày ${index + 1}'
                                : 'Day ${index + 1}',
                          ),
                          selected: active == index,
                          onSelected: (_) => choose(index),
                        ),
                    if ((planning && !titleOnly) || plan.unscheduled.isNotEmpty)
                      if (afterglowEnabled)
                        dayTab(
                          afterglowText(context, 'Unscheduled'),
                          active < 0,
                          () => choose(-1),
                        )
                      else
                        ChoiceChip(
                          label: Text(afterglowText(context, 'Unscheduled')),
                          selected: active < 0,
                          onSelected: (_) => choose(-1),
                        ),
                    if (canPlan && plan.days.length < 7)
                      TextButton.icon(
                        icon: const Icon(Icons.add),
                        label: Text(afterglowText(context, 'Add day')),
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
                      if (!referenceLayout) ...[
                        Text(
                          afterglowText(context, 'Itinerary'),
                          style: Theme.of(context).textTheme.headlineSmall,
                        ),
                        const SizedBox(height: 10),
                      ],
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
                              tooltip: afterglowText(
                                context,
                                'Previous trip day',
                              ),
                              icon: const Icon(Icons.chevron_left),
                              onPressed: active == 0
                                  ? null
                                  : () => choose(active - 1),
                            ),
                            IconButton(
                              tooltip: afterglowText(context, 'Next trip day'),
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
                          Text(
                            afterglowText(
                              context,
                              'No planned activities for this day.',
                            ),
                          ),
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
                              label: Text(
                                afterglowText(context, 'Add activity'),
                              ),
                            ),
                            if (active >= 0 && plan.days.length > 1)
                              TextButton(
                                onPressed: () => removeDay(
                                  confirmed,
                                  bucket,
                                  stops.isNotEmpty,
                                ),
                                child: Text(
                                  afterglowText(context, 'Remove day'),
                                ),
                              ),
                          ],
                        ),
                      ],
                      if (planning && !titleOnly) ...[
                        const Divider(height: 24),
                        Text(
                          afterglowText(
                            context,
                            draft == null
                                ? 'Timing review'
                                : 'Timing review · confirmed itinerary',
                          ),
                          style: Theme.of(context).textTheme.titleMedium,
                        ),
                        if (draft?.anchorsPending == true)
                          Text(
                            afterglowText(
                              context,
                              'Fixed commitments will be checked against the new dates when you save.',
                            ),
                          ),
                        if (review.conflicts.isEmpty && review.checked >= 2)
                          Text(
                            afterglowText(
                              context,
                              'No overlaps among known intervals.',
                            ),
                          ),
                        if (review.checked < 2)
                          Text(
                            afterglowText(
                              context,
                              'Fewer than two known intervals to compare.',
                            ),
                          ),
                        for (final conflict in review.conflicts) Text(conflict),
                        if (review.unknown != 0)
                          Text(
                            afterglowVietnamese(context)
                                ? '${review.unknown} hoạt động chưa xác định được giờ hoặc thời lượng.'
                                : review.unknown == 1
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
                          width: referenceLayout
                              ? 380
                              : editorialWorkspace
                              ? 268
                              : 330,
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
          if (referenceLayout) {
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                workspace,
                const SizedBox(height: 32),
                _WorkspaceStories(discovery),
              ],
            );
          }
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
        color: cover
            ? TripCover.foreground
            : Theme.of(context).colorScheme.onSurfaceVariant,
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

class _V6UnderlineTab extends StatelessWidget {
  const _V6UnderlineTab({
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
      selected: selected,
      button: true,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(8),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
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
            style: TextStyle(
              fontSize: 14.5,
              fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
              color: selected ? colors.primary : colors.onSurfaceVariant,
            ),
          ),
        ),
      ),
    );
  }
}
