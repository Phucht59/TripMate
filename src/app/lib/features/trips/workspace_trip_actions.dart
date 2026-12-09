part of 'workspace.dart';

enum _TripAction { edit, duplicate, close, delete }

final _pendingCopies = Provider<Map<String, EditSubmission>>((_) => {});

extension _TripActions on _TripDetailState {
  Future<void> tripAction(_TripAction action, TripPlan confirmed) async {
    switch (action) {
      case _TripAction.close:
      case _TripAction.delete:
        await lifecycle(confirmed.trip, remove: action == _TripAction.delete);
      case _TripAction.edit:
        final command = await editorSheet<TripData>(
          context,
          (_) => _TripDetailsEditor(draft?.projection.trip ?? confirmed.trip),
        );
        if (mounted && command != null) stage(confirmed, command);
      case _TripAction.duplicate:
        final repo = widget.repo;
        final editor = ref.read(tripEditsProvider);
        if (repo == null || editor == null) return;
        final pending = ref.read(_pendingCopies);
        final source = confirmed.trip;
        final copyId = await showDialog<String>(
          context: context,
          barrierDismissible: false,
          builder: (_) => _DuplicateTripDialog(repo, editor, source, pending),
        );
        if (!mounted) return;
        if (copyId != null) {
          ref.read(tripRefreshProvider.notifier).changed();
          context.go('/trips/$copyId');
        } else {
          refresh();
        }
    }
  }
}

String? _checkTripTitle(String? value) {
  final name = value?.trim() ?? '';
  if (name.isEmpty) return 'Enter a trip name.';
  if (name.length > 120) return 'Shorten the trip name.';
  return null;
}

class _TripDetailsEditor extends StatefulWidget {
  const _TripDetailsEditor(this.trip);
  final TripSummary trip;

  @override
  State<_TripDetailsEditor> createState() => _TripDetailsEditorState();
}

class _TripDetailsEditorState extends State<_TripDetailsEditor> {
  final form = GlobalKey<FormState>();
  late final title = TextEditingController(text: widget.trip.title);
  late final description = TextEditingController(text: widget.trip.description);

  @override
  void dispose() {
    title.dispose();
    description.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Form(
    key: form,
    child: Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          afterglowText(context, 'Edit trip details'),
          style: Theme.of(context).textTheme.headlineSmall,
        ),
        const SizedBox(height: Editorial.medium),
        TextFormField(
          controller: title,
          maxLength: 120,
          textInputAction: TextInputAction.next,
          decoration: InputDecoration(
            labelText: afterglowText(context, 'Trip name'),
          ),
          validator: (value) {
            final error = _checkTripTitle(value);
            return error == null ? null : afterglowText(context, error);
          },
        ),
        const SizedBox(height: Editorial.small),
        TextFormField(
          controller: description,
          maxLength: tripDescriptionLimit,
          minLines: 2,
          maxLines: 4,
          decoration: InputDecoration(
            labelText: afterglowText(context, 'Description (optional)'),
          ),
          validator: (value) =>
              (value ?? '').trim().length > tripDescriptionLimit
              ? afterglowText(context, 'Shorten the description.')
              : null,
        ),
        const SizedBox(height: Editorial.medium),
        FilledButton(
          onPressed: () {
            if (!form.currentState!.validate()) return;
            final name = title.text.trim();
            final details = description.text.trim();
            if (name == widget.trip.title &&
                details == widget.trip.description) {
              Navigator.pop(context);
              return;
            }
            Navigator.pop(context, {
              'type': 'set-trip-details',
              'title': name == widget.trip.title ? null : name,
              'description': details == widget.trip.description
                  ? null
                  : details,
            });
          },
          child: Text(afterglowText(context, 'Apply to draft')),
        ),
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: Text(afterglowText(context, 'Cancel')),
        ),
      ],
    ),
  );
}

class _DuplicateTripDialog extends StatefulWidget {
  const _DuplicateTripDialog(this.repo, this.editor, this.source, this.pending);
  final TripRepository repo;
  final TripEditRepository editor;
  final TripSummary source;
  final Map<String, EditSubmission> pending;

  @override
  State<_DuplicateTripDialog> createState() => _DuplicateTripDialogState();
}

class _DuplicateTripDialogState extends State<_DuplicateTripDialog> {
  final form = GlobalKey<FormState>();
  late EditSubmission? request = widget.pending[widget.source.id];
  late final title = TextEditingController(
    text:
        request?.changes.single['title'] as String? ??
        (widget.source.title.length <= 113
            ? '${widget.source.title} (copy)'
            : widget.source.title),
  );
  bool saving = false;
  String? result;

  @override
  void dispose() {
    title.dispose();
    super.dispose();
  }

  Future<void> submit() async {
    if (saving || (request == null && !form.currentState!.validate())) return;
    final operation = request ??= EditSubmission.duplicate(
      widget.repo.newCreation(),
      widget.source,
      title.text.trim(),
    );
    widget.pending[widget.source.id] = operation;
    setState(() {
      saving = true;
      result = null;
    });
    EditOutcome response;
    try {
      response = await widget.editor.submit(operation);
    } catch (_) {
      response = const EditOutcome('unknown');
    }
    if (response.code != 'unknown') widget.pending.remove(widget.source.id);
    if (!mounted) return;
    if (response.code == 'confirmed') {
      Navigator.pop(context, operation.duplicateTarget);
      return;
    }
    setState(() {
      saving = false;
      result = response.code;
    });
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: !saving,
    child: AlertDialog(
      scrollable: true,
      title: const Text('Duplicate trip'),
      content: Form(
        key: form,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text(
              'Create a private copy of the saved itinerary, dates, and description. Progress resets. Private notes and access grants stay with the original.',
            ),
            const SizedBox(height: Editorial.medium),
            TextFormField(
              controller: title,
              enabled: request == null,
              maxLength: 120,
              decoration: const InputDecoration(labelText: 'Trip name'),
              validator: _checkTripTitle,
            ),
            if (result != null)
              Semantics(
                liveRegion: true,
                child: Text(switch (result) {
                  'unknown' =>
                    'Confirmation unavailable. Check the same copy request.',
                  'conflict' => 'The original trip changed. Reopen the copy dialog to use the latest itinerary.',
                  'source-unavailable' => 'A catalog source in this trip is no longer available for new copies.',
                  'expired' => 'This copy request expired. Close the dialog to start again.',
                  'catalog-unavailable' || 'planner-unavailable' => 'Trip data is unavailable. Open the dialog again when the catalog is ready.',
                  _ => 'This trip could not be copied.',
                }),
              ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: saving ? null : () => Navigator.pop(context),
          child: Text(request == null ? 'Cancel' : 'Return to trip'),
        ),
        if (result == null || result == 'unknown')
          FilledButton(
            onPressed: saving ? null : submit,
            child: Text(
              saving
                  ? 'Copying…'
                  : request == null
                  ? 'Create private copy'
                  : 'Check and retry',
            ),
          ),
      ],
    ),
  );
}
