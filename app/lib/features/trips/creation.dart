import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/design.dart';
import '../discovery/views.dart';
import 'repository.dart';

final tripRefreshProvider = NotifierProvider<TripRefresh, int>(TripRefresh.new);
typedef PendingTrip = ({TripOperation operation, TripDraft draft});

final pendingTripProvider = NotifierProvider<PendingCreation, PendingTrip?>(
  PendingCreation.new,
);

class PendingCreation extends Notifier<PendingTrip?> {
  @override
  PendingTrip? build() => null;
  void retain(PendingTrip? pending) => state = pending;
}

class TripRefresh extends Notifier<int> {
  @override
  int build() => 0;
  void changed() => state++;
}

Future<void> openTripCreation(
  BuildContext context,
  TripRepository repo, {
  TripSource? source,
  void Function(String)? onCreated,
}) async {
  final navigator = Navigator.of(context, rootNavigator: true);
  final router = GoRouter.of(context);
  final pending = ProviderScope.containerOf(
    context,
    listen: false,
  ).read(pendingTripProvider);
  final result = await navigator.push<String>(
    MaterialPageRoute(
      fullscreenDialog: true,
      builder: (_) => _CreationForm(
        repo,
        pending == null ? source : pending.draft.source,
        pending,
      ),
    ),
  );
  if (result != null && navigator.mounted) {
    onCreated?.call(result);
    navigator.popUntil((route) => route.isFirst);
    router.go('/trips/$result');
  }
}

class TripSourceAction extends ConsumerWidget {
  const TripSourceAction(this.sourceKey, {required this.template, super.key});
  final String sourceKey;
  final bool template;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final repo = ref.watch(tripsProvider);
    if (repo == null) return const SizedBox.shrink();
    return FilledButton.icon(
      onPressed: () => openPanel(
        context,
        template ? 'Itinerary template' : 'Guide copy',
        _SourceReview(repo, sourceKey),
      ),
      icon: const Icon(Icons.playlist_add),
      label: Text(template ? 'Preview itinerary template' : 'Use this guide'),
    );
  }
}

class _SourceReview extends StatefulWidget {
  const _SourceReview(this.repo, this.sourceKey);
  final TripRepository repo;
  final String sourceKey;

  @override
  State<_SourceReview> createState() => _SourceReviewState();
}

class _SourceReviewState extends State<_SourceReview> {
  late Future<TripSource?> source = widget.repo.preview(widget.sourceKey);

  @override
  Widget build(BuildContext context) => PageFrame(
    maxWidth: 620,
    children: [
      loadContent(
        source,
        () => setState(() => source = widget.repo.preview(widget.sourceKey)),
        (value) {
          if (value == null) {
            return const StatePanel(
              'Source unavailable',
              message:
                  'Return to Explore or Community to review what is available.',
            );
          }
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                value.title,
                style: Theme.of(context).textTheme.headlineLarge,
              ),
              Text(
                '${value.kind == 'guide' ? 'Guide' : 'Template'} version ${value.version}',
              ),
              Text('${value.destination.name} · ${value.data['attribution']}'),
              const SizedBox(height: 16),
              FilledButton(
                onPressed: () =>
                    openTripCreation(context, widget.repo, source: value),
                child: const Text('Set up private trip'),
              ),
              const SizedBox(height: 18),
              for (final (index, day) in value.days.indexed) ...[
                Text(
                  day['label'] == 'Day ${index + 1}'
                      ? 'Day ${index + 1}'
                      : 'Day ${index + 1} · ${day['label']}',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                for (final stop in day['stops'] as List)
                  Padding(
                    padding: const EdgeInsets.only(top: 5),
                    child: Text(stop['title'] as String),
                  ),
                const Divider(height: 24),
              ],
            ],
          );
        },
      ),
    ],
  );
}

String dateLabel(BuildContext context, DateTime date) =>
    MaterialLocalizations.of(context).formatMediumDate(date);

class _CreationForm extends ConsumerStatefulWidget {
  const _CreationForm(this.repo, this.source, this.pending);
  final TripRepository repo;
  final TripSource? source;
  final PendingTrip? pending;

  @override
  ConsumerState<_CreationForm> createState() => _CreationFormState();
}

class _CreationFormState extends ConsumerState<_CreationForm> {
  final form = GlobalKey<FormState>();
  late final title = TextEditingController(
    text: draft?.title ?? widget.source?.title ?? '',
  );
  late Future<List<DestinationChoice>> places = switch (destination ??
      widget.source?.destination) {
    final fixed? => Future.value([fixed]),
    null => widget.repo.destinations(),
  };
  DestinationChoice? destination;
  String? zone;
  DateTime? start;
  bool dated = false;
  bool busy = false;
  TripOperation? operation;
  TripDraft? draft;
  TripCommandStatus? status;

  @override
  void initState() {
    super.initState();
    if (widget.pending case final pending?) {
      operation = pending.operation;
      draft = pending.draft;
      destination = draft!.destination;
      zone = draft!.zone;
      final day = draft!.startDay;
      if (day != null) {
        start = civilDate(day);
        dated = true;
      }
      status = TripCommandStatus.unknown;
    }
  }

  @override
  void dispose() {
    title.dispose();
    super.dispose();
  }

  Future<void> selectDate() async {
    final last = civilDate(latestTripStartDay);
    final now = DateTime.now();
    final value = await showDatePicker(
      context: context,
      initialDate:
          start ??
          (now.isAfter(last)
              ? last
              : now.isBefore(civilDate(earliestTripDay))
              ? civilDate(earliestTripDay)
              : now),
      firstDate: civilDate(earliestTripDay),
      lastDate: last,
    );
    if (mounted && value != null) setState(() => start = value);
  }

  Future<void> submit() async {
    if (busy) return;
    if (draft == null) {
      if (!(form.currentState?.validate() ?? false)) return;
      if (dated && start == null) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(const SnackBar(content: Text('Choose a start date.')));
        return;
      }
      draft = TripDraft(
        title.text.trim(),
        destination!,
        zone!,
        dated ? civilDay(start!) : null,
        source: widget.source,
      );
      operation = widget.repo.newCreation();
    }
    setState(() => busy = true);
    final result = await widget.repo.create(operation!, draft!);
    if (!mounted) return;
    setState(() {
      status = result;
      busy = false;
    });
    ref
        .read(pendingTripProvider.notifier)
        .retain(
          result == TripCommandStatus.unknown
              ? (operation: operation!, draft: draft!)
              : null,
        );
    if (result == TripCommandStatus.confirmed) {
      ref.read(tripRefreshProvider.notifier).changed();
      Navigator.of(context).pop(operation!.targetId);
    }
  }

  void cancel() {
    if (busy) return;
    final messenger = ScaffoldMessenger.of(context);
    Navigator.of(context).pop();
    if (draft == null) {
      messenger.showSnackBar(
        const SnackBar(content: Text('Trip creation canceled.')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final locked = draft != null;
    return PopScope(
      canPop: !busy && status != TripCommandStatus.unknown,
      child: Scaffold(
        appBar: AppBar(
          leading: IconButton(
            icon: const Icon(Icons.close),
            tooltip: 'Cancel creation',
            onPressed: busy || status == TripCommandStatus.unknown
                ? null
                : cancel,
          ),
          title: const Text('New private trip'),
        ),
        body: PageFrame(
          maxWidth: 630,
          children: [
            Text(
              widget.source == null ? 'Start from scratch' : 'Make it yours',
              style: Theme.of(context).textTheme.headlineLarge,
            ),
            if (widget.source case final source?)
              Text('${source.title} · ${source.kind} ${source.version}'),
            const SizedBox(height: 18),
            loadContent(
              places,
              () => setState(() => places = widget.repo.destinations()),
              (options) {
                if (options.isEmpty) {
                  return const StatePanel('Destinations unavailable');
                }
                return Form(
                  key: form,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      TextFormField(
                        controller: title,
                        enabled: !locked,
                        maxLength: 120,
                        decoration: const InputDecoration(
                          labelText: 'Trip name',
                        ),
                        validator: (value) => (value?.trim().isEmpty ?? true)
                            ? 'Enter a trip name.'
                            : null,
                      ),
                      const SizedBox(height: 10),
                      DropdownButtonFormField<String>(
                        initialValue: draft?.destination.id,
                        decoration: const InputDecoration(
                          labelText: 'Destination',
                        ),
                        isExpanded: true,
                        items: [
                          for (final option in options)
                            DropdownMenuItem(
                              value: option.id,
                              child: Text(option.name),
                            ),
                        ],
                        onChanged: locked
                            ? null
                            : (id) => setState(
                                () => destination = options.firstWhere(
                                  (option) => option.id == id,
                                ),
                              ),
                        validator: (value) =>
                            value == null ? 'Choose a destination.' : null,
                      ),
                      const SizedBox(height: 12),
                      DropdownButtonFormField<String>(
                        initialValue: draft?.zone,
                        decoration: const InputDecoration(
                          labelText: 'Trip timezone',
                        ),
                        isExpanded: true,
                        items: [
                          for (final value in zones)
                            DropdownMenuItem(value: value, child: Text(value)),
                        ],
                        onChanged: locked
                            ? null
                            : (value) => setState(() => zone = value),
                        validator: (value) =>
                            value == null ? 'Choose a timezone.' : null,
                      ),
                      const SizedBox(height: 12),
                      SwitchListTile(
                        title: const Text('Set trip dates'),
                        contentPadding: EdgeInsets.zero,
                        subtitle: dated
                            ? null
                            : const Text('Plan by day without calendar dates.'),
                        value: dated,
                        onChanged: locked
                            ? null
                            : (value) => setState(() => dated = value),
                      ),
                      if (dated)
                        OutlinedButton.icon(
                          onPressed: locked ? null : selectDate,
                          icon: const Icon(Icons.calendar_today_outlined),
                          label: Text(
                            start == null
                                ? 'Choose start date'
                                : dateLabel(context, start!),
                          ),
                        ),
                      const SizedBox(height: 16),
                      if (busy) loadingContent(),
                      if (status != null &&
                          status != TripCommandStatus.confirmed)
                        tripCommandFeedback(status!, submit),
                      if (!locked)
                        FilledButton.icon(
                          onPressed: submit,
                          icon: const Icon(Icons.add),
                          label: const Text('Create private trip'),
                        ),
                      if (!busy && status == TripCommandStatus.unknown)
                        TextButton(
                          onPressed: () {
                            ref.read(tripRefreshProvider.notifier).changed();
                            Navigator.of(context).pop();
                          },
                          child: const Text('Leave and check Trips'),
                        ),
                      if (!busy && status != TripCommandStatus.unknown)
                        TextButton(
                          onPressed: cancel,
                          child: const Text('Cancel'),
                        ),
                    ],
                  ),
                );
              },
            ),
          ],
        ),
      ),
    );
  }
}

Widget tripCommandFeedback(TripCommandStatus status, VoidCallback retry) =>
    switch (status) {
      TripCommandStatus.unknown => StatePanel(
        'Confirmation unavailable',
        message:
            'This request may have committed. Retry checks the same operation.',
        action: OutlinedButton(
          onPressed: retry,
          child: const Text('Check and retry'),
        ),
      ),
      TripCommandStatus.unavailable => const StatePanel(
        'Trip or source unavailable',
        message: 'Return to the current source or Trips before starting again.',
      ),
      TripCommandStatus.conflict => const StatePanel(
        'Request changed',
        message: 'Review the current Trip before submitting another request.',
      ),
      TripCommandStatus.expired => const StatePanel(
        'Retry window expired',
        message: 'Check Trips for an existing result before starting again.',
      ),
      TripCommandStatus.confirmed => const SizedBox.shrink(),
    };
