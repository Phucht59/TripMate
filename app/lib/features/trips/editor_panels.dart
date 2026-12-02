import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/design.dart';
import '../../app/runtime.dart';
import '../discovery/repository.dart';
import '../discovery/views.dart';
import 'creation.dart';
import 'edit_repository.dart';
import 'editing.dart';
import 'repository.dart';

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
    return OutlinedButton.icon(
      icon: const Icon(Icons.playlist_add),
      label: const Text('Add to trip'),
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
    this.titleOnly = false,
    super.key,
  });
  final EditDraft draft;
  final String bucket;
  final TripData? item;
  final PlaceForPlan? place;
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
  bool duplicate = false;
  String? error;
  bool get repeated =>
      widget.place != null && widget.draft.repeated(widget.place!.id);

  @override
  void dispose() {
    for (final controller in [title, clock, instant, duration]) {
      controller.dispose();
    }
    super.dispose();
  }

  void accept() {
    final name = title.text.trim();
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
    if (name.isEmpty ||
        name.length > 120 ||
        (repeated && !duplicate) ||
        (scheduled &&
            duration.text.trim().isNotEmpty &&
            (minutes == null || minutes < 0 || minutes > 10080)) ||
        (scheduled && (mode == 'FIXED_INSTANT' ? utc == null : time == null))) {
      setState(
        () => error = repeated && !duplicate
            ? 'Confirm the separate visit.'
            : 'Enter a title and valid timing. Duration can be blank.',
      );
      return;
    }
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
              'placeId': widget.place?.id,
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
        widget.item == null ? 'Add activity' : 'Edit activity',
        style: Theme.of(context).textTheme.headlineSmall,
      ),
      const SizedBox(height: 14),
      TextField(
        controller: title,
        readOnly: widget.place != null,
        maxLength: 120,
        decoration: const InputDecoration(labelText: 'Activity title'),
      ),
      if (widget.item == null) ...[
        const SizedBox(height: 10),
        DropdownButtonFormField<String>(
          initialValue: bucket,
          isExpanded: true,
          decoration: const InputDecoration(labelText: 'Itinerary day'),
          items: bucketChoices(widget.draft),
          onChanged: (value) => setState(() => bucket = value!),
        ),
      ],
      if (!widget.titleOnly) ...[
        const SizedBox(height: 10),
        DropdownButtonFormField<String>(
          initialValue: mode,
          isExpanded: true,
          decoration: const InputDecoration(labelText: 'Timing'),
          items: [
            for (final entry in timingModes.entries)
              DropdownMenuItem(value: entry.key, child: Text(entry.value)),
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
              decoration: const InputDecoration(
                labelText: 'UTC instant',
                hintText: '2026-12-01T13:30Z',
              ),
            )
          else
            TextField(
              controller: clock,
              decoration: const InputDecoration(
                labelText: 'Local time',
                hintText: '09:30',
              ),
            ),
          const SizedBox(height: 10),
          TextField(
            controller: duration,
            keyboardType: TextInputType.number,
            decoration: const InputDecoration(
              labelText: 'Duration in minutes',
              helperText: 'Blank means unknown. Zero is a point marker.',
            ),
          ),
        ],
      ],
      if (repeated)
        CheckboxListTile(
          contentPadding: EdgeInsets.zero,
          value: duplicate,
          title: const Text('Add a separate visit'),
          subtitle: const Text('This place is already in your itinerary.'),
          onChanged: (value) => setState(() => duplicate = value == true),
        ),
      if (error case final warning?)
        Text(
          warning,
          style: TextStyle(color: Theme.of(context).colorScheme.error),
        ),
      const SizedBox(height: 14),
      FilledButton(onPressed: accept, child: const Text('Apply to draft')),
      TextButton(
        onPressed: () => Navigator.pop(context),
        child: const Text('Cancel'),
      ),
    ],
  );
}

List<DropdownMenuItem<String>> bucketChoices(EditDraft draft) => [
  for (final (index, day) in draft.days.indexed)
    DropdownMenuItem(
      value: day['id'] as String,
      child: Text(
        'Day ${index + 1} · ${day['label']}',
        overflow: TextOverflow.ellipsis,
      ),
    ),
  const DropdownMenuItem(value: unscheduledBucket, child: Text('Unscheduled')),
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
  String resolution = 'reject';

  Future<void> pick() async {
    final value = await showDatePicker(
      context: context,
      initialDate: date ?? DateTime.now(),
      firstDate: civilDate(earliestTripDay),
      lastDate: civilDate(latestTripStartDay),
    );
    if (mounted && value != null) setState(() => date = value);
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
          date == null ? 'Choose start date' : dateLabel(context, date!),
        ),
      ),
      if (date != null)
        TextButton(
          onPressed: () => setState(() => date = null),
          child: const Text('Make undated'),
        ),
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
        onPressed: () => Navigator.pop(context, {
          'type': 'schedule',
          'zone': zone,
          'startDay': date == null ? null : civilDay(date!),
          'resolution': resolution,
        }),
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
