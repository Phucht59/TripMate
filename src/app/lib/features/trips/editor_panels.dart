import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/afterglow.dart';
import '../../app/afterglow_language.dart';
import '../../app/design.dart';
import '../../app/runtime.dart';
import '../discovery/afterglow_media.dart';
import '../discovery/repository.dart';
import '../discovery/views.dart';
import 'creation.dart';
import 'edit_repository.dart';
import 'editing.dart';
import 'repository.dart';
import 'unload_guard.dart';

final desktopPlaceChooserProvider = Provider<bool>((ref) => afterglowEnabled);

typedef PlaceForPlan = ({String id, String title});
typedef PlaceRequest = ({String tripId, PlaceForPlan place});
final requestedPlaceProvider = NotifierProvider<RequestedPlace, PlaceRequest?>(
  RequestedPlace.new,
);

class RequestedPlace extends Notifier<PlaceRequest?> {
  @override
  PlaceRequest? build() => null;
  void select(PlaceRequest? request) => state = request;
}

final tripNotesScratchProvider =
    NotifierProvider<TripNotesScratch, Map<String, Map<String?, String>>>(
      TripNotesScratch.new,
    );

class TripNotesScratch extends Notifier<Map<String, Map<String?, String>>> {
  @override
  Map<String, Map<String?, String>> build() {
    final guard = TripUnloadGuard(() {
      if (state.isNotEmpty) return true;
      return ref
          .read(pendingEditsProvider)
          .values
          .any(
            (pending) => pending.draft.changes.any(
              (change) => change['type'] == 'set-private-note',
            ),
          );
    });
    ref.onDispose(guard.dispose);
    return {};
  }

  void retain(String tripId, Map<String?, String> scratch) {
    final next = {...state};
    if (scratch.isEmpty) {
      next.remove(tripId);
    } else {
      next[tripId] = Map.unmodifiable(scratch);
    }
    state = next;
  }
}

typedef PendingEdit = ({EditSubmission? intent, EditDraft draft});
final pendingEditsProvider =
    NotifierProvider<PendingEdits, Map<String, PendingEdit>>(PendingEdits.new);

class PendingEdits extends Notifier<Map<String, PendingEdit>> {
  @override
  Map<String, PendingEdit> build() => {};
  void retain(String trip, PendingEdit? pending) {
    final next = {...state};
    if (pending == null) {
      next.remove(trip);
    } else {
      next[trip] = pending;
    }
    state = next;
  }
}

Future<T?> editorSheet<T>(BuildContext context, WidgetBuilder content) {
  Widget body(BuildContext context) => SingleChildScrollView(
    padding: const EdgeInsets.fromLTRB(
      Editorial.large,
      Editorial.medium,
      Editorial.large,
      Editorial.large,
    ),
    child: content(context),
  );
  if (MediaQuery.sizeOf(context).width >= Editorial.wide) {
    return showDialog<T>(
      context: context,
      builder: (context) => Dialog(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 520),
          child: body(context),
        ),
      ),
    );
  }
  return showModalBottomSheet<T>(
    context: context,
    useRootNavigator: true,
    isScrollControlled: true,
    showDragHandle: true,
    useSafeArea: true,
    builder: (context) => Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SafeArea(
        top: false,
        child: ConstrainedBox(
          constraints: BoxConstraints(
            maxHeight: MediaQuery.sizeOf(context).height * .86,
          ),
          child: body(context),
        ),
      ),
    ),
  );
}

class AddPlaceToTrip extends ConsumerWidget {
  const AddPlaceToTrip(this.place, {super.key});
  final PlaceForPlan place;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final repo = ref.watch(tripsProvider);
    if (repo == null ||
        ref.watch(tripEditsProvider) == null ||
        ref.watch(runtimeProvider)?.environment ==
            RuntimeEnvironment.cloudSandbox) {
      return const SizedBox.shrink();
    }
    if (ref.watch(desktopPlaceChooserProvider) &&
        MediaQuery.sizeOf(context).width >= Editorial.wide) {
      return _PlaceTripMenu(repo, place);
    }
    return OutlinedButton.icon(
      icon: const Icon(Icons.playlist_add),
      label: Text(afterglowText(context, 'Add to trip')),
      onPressed: () async {
        final root = Navigator.of(context, rootNavigator: true);
        final router = GoRouter.of(context);
        final choice = await editorSheet<({String? tripId})>(
          context,
          (_) => _TripChooser(repo, place.title),
        );
        if (choice == null || !context.mounted || !root.mounted) return;
        final requested = ref.read(requestedPlaceProvider.notifier);
        void select(String id) => requested.select((tripId: id, place: place));
        final id = choice.tripId;
        if (id == null) {
          await openTripCreation(context, repo, onCreated: select);
          return;
        }
        select(id);
        root.popUntil((route) => route.isFirst);
        router.go('/trips/$id');
      },
    );
  }
}

class _PlaceTripMenu extends ConsumerStatefulWidget {
  const _PlaceTripMenu(this.repo, this.place);
  final TripRepository repo;
  final PlaceForPlan place;

  @override
  ConsumerState<_PlaceTripMenu> createState() => _PlaceTripMenuState();
}

class _PlaceTripMenuState extends ConsumerState<_PlaceTripMenu> {
  final menu = MenuController();
  final anchor = FocusNode(debugLabel: 'Add place to trip');
  Future<TripPage>? page;
  final previous = <TripSummary>[];
  String? selected;
  bool loadingMore = false;
  int generation = 0;

  void reset() => setState(() {
    generation++;
    previous.clear();
    selected = null;
    loadingMore = false;
    page = widget.repo.list();
  });

  @override
  void didUpdateWidget(_PlaceTripMenu oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.repo != widget.repo || oldWidget.place != widget.place) {
      final changed = ++generation;
      previous.clear();
      selected = null;
      loadingMore = false;
      page = null;
      if (menu.isOpen) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted && generation == changed && menu.isOpen) menu.close();
        });
      }
    }
  }

  Future<void> more(TripPage current) async {
    if (loadingMore || current.next == null) return;
    final requestGeneration = generation;
    final repo = widget.repo;
    bool currentRequest() =>
        mounted &&
        generation == requestGeneration &&
        widget.repo == repo &&
        menu.isOpen;
    setState(() => loadingMore = true);
    try {
      final next = await repo.list(after: current.next);
      if (!currentRequest()) return;
      setState(() {
        previous.addAll(current.trips);
        page = Future.value(next);
      });
    } catch (_) {
      if (mounted && currentRequest()) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              afterglowText(context, 'Could not load more trips. Try again.'),
            ),
          ),
        );
      }
    } finally {
      if (currentRequest()) setState(() => loadingMore = false);
    }
  }

  void continueToTrip() {
    final id = selected;
    if (id == null) return;
    final navigator = Navigator.of(context, rootNavigator: true);
    final router = GoRouter.of(context);
    ref.read(requestedPlaceProvider.notifier).select((
      tripId: id,
      place: widget.place,
    ));
    menu.close();
    navigator.popUntil((route) => route.isFirst);
    router.go('/trips/$id');
  }

  Future<void> createTrip() async {
    menu.close();
    await openTripCreation(
      context,
      widget.repo,
      onCreated: (id) => ref.read(requestedPlaceProvider.notifier).select((
        tripId: id,
        place: widget.place,
      )),
    );
  }

  @override
  void dispose() {
    anchor.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return MenuAnchor(
      controller: menu,
      childFocusNode: anchor,
      consumeOutsideTap: false,
      reservedPadding: const EdgeInsets.all(8),
      alignmentOffset: const Offset(0, 6),
      style: MenuStyle(
        alignment: AlignmentDirectional.bottomEnd,
        padding: const WidgetStatePropertyAll(EdgeInsets.zero),
        backgroundColor: WidgetStatePropertyAll(colors.surface),
        surfaceTintColor: const WidgetStatePropertyAll(Colors.transparent),
        shape: WidgetStatePropertyAll(
          RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
            side: BorderSide(color: colors.outlineVariant),
          ),
        ),
      ),
      onOpen: reset,
      onClose: () => generation++,
      menuChildren: [
        SizedBox(
          width: 320,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 4, 4, 0),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        afterglowText(context, 'Choose a trip'),
                        style: Theme.of(context).textTheme.titleSmall,
                      ),
                    ),
                    IconButton(
                      tooltip: afterglowText(context, 'Close trip chooser'),
                      onPressed: menu.close,
                      icon: const Icon(Icons.close),
                    ),
                  ],
                ),
              ),
              ConstrainedBox(
                constraints: const BoxConstraints(maxHeight: 280),
                child: SingleChildScrollView(
                  primary: false,
                  child: page == null
                      ? loadingContent()
                      : loadContent(page!, reset, (current) {
                          final trips = [
                            ...previous,
                            ...current.trips,
                          ].where((trip) => !trip.closed).toList();
                          return Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              if (trips.isEmpty)
                                Padding(
                                  padding: const EdgeInsets.all(16),
                                  child: Text(
                                    afterglowText(
                                      context,
                                      'No open trips on this page.',
                                    ),
                                  ),
                                ),
                              for (final trip in trips)
                                MenuItemButton(
                                  closeOnActivate: false,
                                  onPressed: () =>
                                      setState(() => selected = trip.id),
                                  trailingIcon: selected == trip.id
                                      ? const Icon(Icons.check, size: 18)
                                      : null,
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        trip.title,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                      ),
                                      Text(
                                        trip.destination,
                                        style: Theme.of(context)
                                            .textTheme
                                            .bodySmall,
                                      ),
                                    ],
                                  ),
                                ),
                              if (current.next != null)
                                MenuItemButton(
                                  closeOnActivate: false,
                                  onPressed: loadingMore
                                      ? null
                                      : () => more(current),
                                  child: Text(
                                    afterglowText(
                                      context,
                                      loadingMore ? 'Loading…' : 'More trips',
                                    ),
                                  ),
                                ),
                            ],
                          );
                        }),
                ),
              ),
              const Divider(height: 1),
              Padding(
                padding: const EdgeInsets.all(8),
                child: Wrap(
                  alignment: WrapAlignment.end,
                  spacing: 8,
                  children: [
                    TextButton(
                      onPressed: createTrip,
                      child: Text(afterglowText(context, 'Create a trip')),
                    ),
                    FilledButton(
                      onPressed: selected == null ? null : continueToTrip,
                      child: Text(afterglowText(context, 'Continue')),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ],
      builder: (context, controller, _) => OutlinedButton.icon(
        focusNode: anchor,
        icon: const Icon(Icons.playlist_add),
        label: Text(afterglowText(context, 'Add to trip')),
        onPressed: () =>
            controller.isOpen ? controller.close() : controller.open(),
      ),
    );
  }
}

class _TripChooser extends StatefulWidget {
  const _TripChooser(this.repo, this.title);
  final TripRepository repo;
  final String title;

  @override
  State<_TripChooser> createState() => _TripChooserState();
}

class _TripChooserState extends State<_TripChooser> {
  late Future<TripPage> page = widget.repo.list();
  final trips = <TripSummary>[];
  bool more = false;

  Future<void> loadMore(TripPage current) async {
    setState(() {
      more = true;
      trips.addAll(current.trips);
      page = widget.repo.list(after: current.next);
    });
    try {
      await page;
    } catch (_) {
      if (mounted) {
        setState(() {
          page = Future.value(TripPage([], current.next));
        });
      }
    }
    if (mounted) setState(() => more = false);
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    mainAxisSize: MainAxisSize.min,
    children: [
      Text('Choose a trip', style: Theme.of(context).textTheme.headlineSmall),
      Text(widget.title),
      const SizedBox(height: 14),
      loadContent(
        page,
        () => setState(() {
          trips.clear();
          page = widget.repo.list();
        }),
        (current) {
          final open = [
            ...trips,
            ...current.trips,
          ].where((trip) => !trip.closed);
          return Column(
            children: [
              if (open.isEmpty) ...[
                const Text('No open trips on this page.'),
                TextButton(
                  onPressed: () => Navigator.pop(context, (tripId: null)),
                  child: const Text('Create a trip'),
                ),
              ],
              for (final trip in open)
                TextButton(
                  onPressed: () => Navigator.pop(context, (tripId: trip.id)),
                  child: Text(trip.title),
                ),
              if (current.next != null)
                TextButton(
                  onPressed: more ? null : () => loadMore(current),
                  child: const Text('More trips'),
                ),
            ],
          );
        },
      ),
      TextButton(
        onPressed: () => Navigator.pop(context),
        child: const Text('Cancel'),
      ),
    ],
  );
}

class ItemEditor extends StatefulWidget {
  const ItemEditor({
    required this.draft,
    required this.bucket,
    this.item,
    this.place,
    this.discovery,
    this.titleOnly = false,
    super.key,
  });
  final EditDraft draft;
  final String bucket;
  final TripData? item;
  final PlaceForPlan? place;
  final DiscoveryRepository? discovery;
  final bool titleOnly;

  @override
  State<ItemEditor> createState() => _ItemEditorState();
}

class _ItemEditorState extends State<ItemEditor> {
  late final title = TextEditingController(
    text: widget.item?['title'] as String? ?? widget.place?.title ?? '',
  );
  late String bucket = widget.bucket;
  late String mode = widget.item?['mode'] as String? ?? 'UNSCHEDULED';
  late final clock = TextEditingController(
    text: switch (widget.item?['minute']) {
      final int value => clockLabel(value),
      _ => '',
    },
  );
  late final instant = TextEditingController(
    text:
        widget.item?['mode'] == 'FIXED_INSTANT' &&
            widget.item?['instant'] is int
        ? utcLabel(widget.item!['instant'] as int)
        : '',
  );
  late final duration = TextEditingController(
    text: widget.item?['duration']?.toString() ?? '',
  );
  final placeSearch = TextEditingController();
  late bool placeMode =
      afterglowEnabled &&
      widget.item == null &&
      widget.place == null &&
      widget.discovery != null;
  late Future<Catalog>? catalog = placeMode
      ? widget.discovery?.catalog()
      : null;
  PlaceForPlan? selectedPlace;
  bool duplicate = false;
  String? error;
  String? titleError;
  String? timeError;
  String? durationError;
  PlaceForPlan? get chosenPlace =>
      widget.place ?? (placeMode ? selectedPlace : null);
  bool get repeated =>
      chosenPlace != null && widget.draft.repeated(chosenPlace!.id);

  @override
  void dispose() {
    for (final controller in [title, clock, instant, duration, placeSearch]) {
      controller.dispose();
    }
    super.dispose();
  }

  void accept() {
    final selected = chosenPlace;
    final name = selected?.title ?? title.text.trim();
    if (widget.titleOnly) {
      final item = widget.item!;
      if (name.isEmpty || name.length > 120 || name == item['title']) {
        setState(() => error = 'Enter a different activity title.');
        return;
      }
      Navigator.pop(context, {
        'type': 'edit-item',
        'id': item['id'],
        'title': name,
        'timing': null,
      });
      return;
    }
    final minutes = duration.text.trim().isEmpty
        ? null
        : int.tryParse(duration.text.trim());
    final time = parseClock(clock.text);
    final utc = parseUtcMinute(instant.text);
    final scheduled = mode != 'UNSCHEDULED';
    final item = widget.item;
    final unchanged =
        item != null &&
        mode == (item['mode'] ?? 'UNSCHEDULED') &&
        (!scheduled ||
            (minutes == item['duration'] &&
                (mode == 'FIXED_INSTANT'
                    ? utc == item['instant']
                    : time == item['minute'])));
    final invalidTitle = name.isEmpty || name.length > 120;
    final invalidDuration =
        scheduled &&
        duration.text.trim().isNotEmpty &&
        (minutes == null || minutes < 0 || minutes > 10080);
    final invalidTiming =
        scheduled && (mode == 'FIXED_INSTANT' ? utc == null : time == null);
    if ((placeMode && selected == null) ||
        invalidTitle ||
        (repeated && !duplicate) ||
        invalidDuration ||
        invalidTiming) {
      setState(() {
        titleError = !placeMode && invalidTitle
            ? (name.isEmpty
                  ? 'Enter an activity title.'
                  : 'Use 120 characters or fewer.')
            : null;
        timeError = invalidTiming
            ? (mode == 'FIXED_INSTANT'
                  ? 'Enter a valid UTC instant (YYYY-MM-DDTHH:MMZ).'
                  : 'Enter a valid local time in HH:MM format (00:00–23:59).')
            : null;
        durationError = invalidDuration
            ? 'Enter whole minutes from 0 to 10080, or leave blank.'
            : null;
        error = placeMode && selected == null
            ? 'Choose a place from the catalog.'
            : repeated && !duplicate
            ? 'Confirm the separate visit.'
            : invalidTitle && !invalidTiming && !invalidDuration
            ? 'Enter an activity title.'
            : invalidTiming && !invalidTitle && !invalidDuration
            ? timeError
            : invalidDuration && !invalidTitle && !invalidTiming
            ? durationError
            : 'Enter a title and valid timing. Duration can be blank.';
      });
      return;
    }
    setState(() {
      titleError = null;
      timeError = null;
      durationError = null;
      error = null;
    });
    if (!unchanged &&
        mode.startsWith('FIXED') &&
        (bucket == unscheduledBucket || widget.draft.startDay == null)) {
      setState(
        () => error = 'A new fixed commitment needs a dated itinerary day.',
      );
      return;
    }
    final values = timingInput(
      mode,
      scheduled ? minutes : null,
      minute: scheduled && mode != 'FIXED_INSTANT' ? time : null,
      instant: mode == 'FIXED_INSTANT' ? utc : null,
    );
    Navigator.pop(
      context,
      item == null
          ? {
              'type': 'add-item',
              'id': freshPlanId(widget.draft.base.trip.id, 'i'),
              'bucket': bucket,
              'title': name,
              'placeId': selected?.id,
              'duplicate': duplicate,
              'timing': values,
            }
          : {
              'type': 'edit-item',
              'id': item['id'],
              'title': name,
              'timing': unchanged ? null : values,
            },
    );
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    mainAxisSize: MainAxisSize.min,
    children: [
      Text(
        afterglowText(
          context,
          widget.item == null ? 'Add activity' : 'Edit activity',
        ),
        style: Theme.of(context).textTheme.headlineSmall,
      ),
      const SizedBox(height: 14),
      if (widget.item == null &&
          widget.place == null &&
          widget.discovery != null &&
          afterglowEnabled) ...[
        Wrap(
          spacing: 8,
          children: [
            ChoiceChip(
              label: Text(afterglowText(context, 'Place')),
              selected: placeMode,
              onSelected: (_) => setState(() {
                placeMode = true;
                error = null;
              }),
            ),
            ChoiceChip(
              label: Text(afterglowText(context, 'Custom activity')),
              selected: !placeMode,
              onSelected: (_) => setState(() {
                placeMode = false;
                error = null;
              }),
            ),
          ],
        ),
        const SizedBox(height: 12),
      ],
      if (placeMode && catalog != null) ...[
        TextField(
          controller: placeSearch,
          onChanged: (_) => setState(() {}),
          decoration: InputDecoration(
            labelText: afterglowText(context, 'Find a place'),
            prefixIcon: const Icon(Icons.search),
          ),
        ),
        const SizedBox(height: 8),
        loadContent(
          catalog!,
          () => setState(() {
            catalog = widget.discovery!.catalog();
          }),
          (data) {
            final query = placeSearch.text.trim();
            final results = data.places
                .where(
                  (card) => matchesSearch(query, [
                    card.title,
                    card.category,
                    card.description,
                    if (card.data['address'] case final String address) address,
                    ...(card.data['searchAliases'] as List? ?? const [])
                        .whereType<String>(),
                  ]),
                )
                .take(5)
                .toList();
            if (results.isEmpty) {
              return Text(
                afterglowText(context, 'No matching places in the catalog.'),
              );
            }
            return Column(
              children: [
                for (final card in results)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: SizedBox(
                      width: 48,
                      child:
                          SingaporePhoto.places[card.ref.id]?.image(
                            height: 48,
                            thumbnail: true,
                          ) ??
                          const CircleAvatar(child: Icon(Icons.place_outlined)),
                    ),
                    title: Text(card.title),
                    subtitle: card.category.isEmpty
                        ? null
                        : Text(card.category),
                    trailing: selectedPlace?.id == card.ref.id
                        ? const Icon(Icons.check)
                        : const Icon(Icons.chevron_right),
                    onTap: () => setState(() {
                      selectedPlace = (id: card.ref.id, title: card.title);
                      duplicate = false;
                      error = null;
                    }),
                  ),
                if (data.places.length > results.length && query.isEmpty)
                  Text(afterglowText(context, 'Search to find more places.')),
              ],
            );
          },
        ),
      ] else
        TextField(
          controller: title,
          readOnly: widget.place != null,
          maxLength: 120,
          onChanged: (_) {
            if (titleError != null) setState(() => titleError = null);
          },
          decoration: InputDecoration(
            labelText: afterglowText(context, 'Activity title'),
            errorText: titleError == null
                ? null
                : afterglowText(context, titleError!),
          ),
        ),
      if (widget.item == null) ...[
        const SizedBox(height: 10),
        DropdownButtonFormField<String>(
          initialValue: bucket,
          isExpanded: true,
          decoration: InputDecoration(
            labelText: afterglowText(context, 'Itinerary day'),
          ),
          items: bucketChoices(context, widget.draft),
          onChanged: (value) => setState(() => bucket = value!),
        ),
      ],
      if (!widget.titleOnly) ...[
        const SizedBox(height: 10),
        DropdownButtonFormField<String>(
          initialValue: mode,
          isExpanded: true,
          decoration: InputDecoration(
            labelText: afterglowText(context, 'Timing'),
          ),
          items: [
            for (final entry in timingModes.entries)
              DropdownMenuItem(
                value: entry.key,
                child: Text(afterglowText(context, entry.value)),
              ),
          ],
          onChanged: (value) => setState(() {
            mode = value!;
            error = null;
          }),
        ),
        if (mode != 'UNSCHEDULED') ...[
          const SizedBox(height: 10),
          if (mode == 'FIXED_INSTANT')
            TextField(
              controller: instant,
              onChanged: (_) {
                if (timeError != null) setState(() => timeError = null);
              },
              decoration: InputDecoration(
                labelText: afterglowText(context, 'UTC instant'),
                hintText: '2026-12-01T13:30Z',
                errorText: timeError == null
                    ? null
                    : afterglowText(context, timeError!),
              ),
            )
          else
            TextField(
              controller: clock,
              onChanged: (_) {
                if (timeError != null) setState(() => timeError = null);
              },
              decoration: InputDecoration(
                labelText: afterglowText(context, 'Local time'),
                hintText: '09:30',
                errorText: timeError == null
                    ? null
                    : afterglowText(context, timeError!),
              ),
            ),
          const SizedBox(height: 10),
          TextField(
            controller: duration,
            keyboardType: TextInputType.number,
            onChanged: (_) {
              if (durationError != null) setState(() => durationError = null);
            },
            decoration: InputDecoration(
              labelText: afterglowText(context, 'Duration in minutes'),
              helperText: afterglowText(
                context,
                'Blank means unknown. Zero is a point marker.',
              ),
              errorText: durationError == null
                  ? null
                  : afterglowText(context, durationError!),
            ),
          ),
        ],
      ],
      if (repeated)
        CheckboxListTile(
          contentPadding: EdgeInsets.zero,
          value: duplicate,
          title: Text(afterglowText(context, 'Add a separate visit')),
          subtitle: Text(
            afterglowText(context, 'This place is already in your itinerary.'),
          ),
          onChanged: (value) => setState(() => duplicate = value == true),
        ),
      if (error case final warning?)
        Text(
          afterglowText(context, warning),
          style: TextStyle(color: Theme.of(context).colorScheme.error),
        ),
      const SizedBox(height: 14),
      FilledButton(
        onPressed: accept,
        child: Text(afterglowText(context, 'Apply to draft')),
      ),
      TextButton(
        onPressed: () => Navigator.pop(context),
        child: Text(afterglowText(context, 'Cancel')),
      ),
    ],
  );
}

List<DropdownMenuItem<String>> bucketChoices(
  BuildContext context,
  EditDraft draft,
) => [
  for (final (index, day) in draft.days.indexed)
    DropdownMenuItem(
      value: day['id'] as String,
      child: Text(
        '${afterglowVietnamese(context) ? 'Ngày' : 'Day'} ${index + 1} · ${day['label']}',
        overflow: TextOverflow.ellipsis,
      ),
    ),
  DropdownMenuItem(
    value: unscheduledBucket,
    child: Text(afterglowText(context, 'Unscheduled')),
  ),
];

const resolutions = {
  'reject': 'Review affected commitments before saving',
  'keep': 'Keep commitments in Unscheduled if needed',
  'clear': 'Clear affected commitment times',
};

Widget resolvePicker(
  String value,
  ValueChanged<String> selected, {
  bool moving = false,
}) => DropdownButtonFormField<String>(
  initialValue: value,
  isExpanded: true,
  decoration: const InputDecoration(labelText: 'Fixed commitments'),
  items: [
    for (final entry in resolutions.entries)
      if (!moving || entry.key != 'keep')
        DropdownMenuItem(
          value: entry.key,
          child: Text(entry.value, overflow: TextOverflow.ellipsis),
        ),
  ],
  onChanged: (value) => selected(value!),
);

class ScheduleEditor extends StatefulWidget {
  const ScheduleEditor(this.draft, {super.key});
  final EditDraft draft;

  @override
  State<ScheduleEditor> createState() => _ScheduleEditorState();
}

class _ScheduleEditorState extends State<ScheduleEditor> {
  late DateTime? date = switch (widget.draft.startDay) {
    final int day => civilDate(day),
    null => null,
  };
  late String zone = widget.draft.zone;
  late int dayCount = widget.draft.days.length;
  String resolution = 'reject';
  bool keepRemoved = false;

  DateTime? get end =>
      date == null ? null : civilDate(civilDay(date!) + dayCount - 1);

  int get removedCount => widget.draft.days
      .skip(dayCount)
      .fold(0, (count, day) => count + (day['stops'] as List).length);

  Future<void> pick({bool last = false}) async {
    final value = await showDatePicker(
      context: context,
      helpText: last ? 'Choose end date' : 'Choose start date',
      initialDate: last ? end : date ?? DateTime.now(),
      firstDate: last ? date! : civilDate(earliestTripDay),
      lastDate: last
          ? civilDate(civilDay(date!) + 6)
          : civilDate(latestTripStartDay),
    );
    if (mounted && value != null) {
      setState(() {
        if (last) {
          dayCount = civilDay(value) - civilDay(date!) + 1;
          keepRemoved = false;
        } else {
          date = value;
        }
      });
    }
  }

  void apply() {
    final count = widget.draft.days.length;
    final resized = date != null && dayCount != count;
    Navigator.pop(context, {
      'type': resized ? 'schedule-range' : 'schedule',
      'zone': zone,
      'startDay': date == null ? null : civilDay(date!),
      'resolution': resolution,
      if (resized) ...{
        'dayCount': dayCount,
        'append': [
          for (var index = count; index < dayCount; index++)
            freshPlanId(widget.draft.base.trip.id, 'd'),
        ],
        'keepRemoved': keepRemoved,
      },
    });
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    mainAxisSize: MainAxisSize.min,
    children: [
      Text(
        'Trip dates and timezone',
        style: Theme.of(context).textTheme.headlineSmall,
      ),
      const SizedBox(height: 12),
      OutlinedButton(
        onPressed: pick,
        child: Text(
          date == null
              ? 'Choose start date'
              : 'Start · ${dateLabel(context, date!)}',
        ),
      ),
      if (end case final last?) ...[
        const SizedBox(height: 8),
        OutlinedButton(
          onPressed: () => pick(last: true),
          child: Text('End · ${dateLabel(context, last)}'),
        ),
        TextButton(
          onPressed: () => setState(() {
            date = null;
            dayCount = widget.draft.days.length;
            keepRemoved = false;
          }),
          child: const Text('Make undated'),
        ),
      ],
      if (removedCount > 0) ...[
        CheckboxListTile(
          contentPadding: EdgeInsets.zero,
          title: Text(
            removedCount == 1
                ? 'Keep 1 activity in Unscheduled'
                : 'Keep $removedCount activities in Unscheduled',
          ),
          value: keepRemoved,
          onChanged: (value) => setState(() => keepRemoved = value == true),
        ),
        if (widget.draft.unscheduled.length + removedCount > 48)
          const Text(
            'Move or remove activities from Unscheduled to make room before shortening the trip.',
          ),
      ],
      const SizedBox(height: 10),
      DropdownButtonFormField<String>(
        initialValue: zone,
        isExpanded: true,
        decoration: const InputDecoration(labelText: 'Trip timezone'),
        items: [
          for (final zone in zones)
            DropdownMenuItem(value: zone, child: Text(zone)),
        ],
        onChanged: (value) => setState(() => zone = value!),
      ),
      if (widget.draft.all.any(widget.draft.fixed)) ...[
        const SizedBox(height: 12),
        const Text(
          'A fixed local commitment keeps its original date and zone. A fixed instant keeps its UTC time. Choose how to handle affected activities.',
        ),
        const SizedBox(height: 8),
        resolvePicker(
          resolution,
          (value) => setState(() => resolution = value),
        ),
      ],
      const SizedBox(height: 14),
      FilledButton(
        onPressed:
            (removedCount > 0 && !keepRemoved) ||
                widget.draft.unscheduled.length + removedCount > 48
            ? null
            : apply,
        child: const Text('Apply to draft'),
      ),
      TextButton(
        onPressed: () => Navigator.pop(context),
        child: const Text('Cancel'),
      ),
    ],
  );
}

class PlacePlanningDetails extends StatefulWidget {
  const PlacePlanningDetails(this.repo, this.id, this.date, {super.key});
  final DiscoveryRepository repo;
  final String id;
  final DateTime? date;

  @override
  State<PlacePlanningDetails> createState() => _PlacePlanningDetailsState();
}

class _PlacePlanningDetailsState extends State<PlacePlanningDetails> {
  late Future<TargetResult> result = fetch();
  void refresh() => setState(() {
    result = fetch();
  });
  Future<TargetResult> fetch() =>
      widget.repo.resolve(ContentRef(ContentKind.place, widget.id));

  @override
  Widget build(BuildContext context) => loadContent(result, refresh, (value) {
    final card = value.card;
    if (value.status != TargetStatus.available || card == null) {
      return const Text(
        'Place details unavailable. Your private activity remains in the itinerary.',
      );
    }
    final facts = card.data['facts'] as List? ?? const [];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(card.title, style: Theme.of(context).textTheme.titleMedium),
        if (card.data['address'] case final String address) Text(address),
        if (facts.isEmpty) const Text('Practical details unknown.'),
        for (final raw in facts) ...[
          const SizedBox(height: 8),
          Text(
            '${raw['label']} · ${widget.date == null ? 'Date unconfirmed' : factStatusFor(asRow(raw), widget.date!)}',
          ),
          if (raw['value'] case final String description) Text(description),
          if (raw['checkedOn'] case final String observed)
            Text('Observed $observed'),
        ],
        if (value.source?['attribution'] case final String attribution)
          Text(attribution),
        TextButton.icon(
          onPressed: refresh,
          icon: const Icon(Icons.refresh),
          label: const Text('Recheck facts'),
        ),
      ],
    );
  });
}
