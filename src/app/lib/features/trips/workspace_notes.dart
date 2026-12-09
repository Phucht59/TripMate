part of 'workspace.dart';

class _TripNotesEditor extends StatefulWidget {
  const _TripNotesEditor({
    required this.read,
    required this.plan,
    required this.initialItemId,
    required this.changes,
    required this.editable,
    this.scratch = const {},
    this.onScratchChanged,
    this.onApply,
    this.onCancel,
    super.key,
  });

  final Future<Map<String?, String>> Function() read;
  final TripPlan plan;
  final String? initialItemId;
  final List<TripData> changes;
  final bool editable;
  final Map<String?, String> scratch;
  final ValueChanged<Map<String?, String>>? onScratchChanged;
  final ValueChanged<List<TripData>>? onApply;
  final VoidCallback? onCancel;

  @override
  State<_TripNotesEditor> createState() => _TripNotesEditorState();
}

class _TripNotesEditorState extends State<_TripNotesEditor> {
  late Future<Map<String?, String>> request = load();

  Future<Map<String?, String>> load() async {
    final notes = await widget.read();
    for (final change in widget.changes) {
      if (change['type'] != 'set-private-note') continue;
      final id = change['id'] as String?;
      if (change['text'] case final String text) {
        notes[id] = text;
      } else {
        notes.remove(id);
      }
    }
    return notes;
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Text('Trip notes', style: Theme.of(context).textTheme.headlineSmall),
      const SizedBox(height: 8),
      const Text('Private to this workspace.'),
      const SizedBox(height: 16),
      FutureBuilder(
        future: request,
        builder: (context, snapshot) {
          if (snapshot.connectionState != ConnectionState.done) {
            return loadingContent();
          }
          if (snapshot.error is TripSnapshotStale) {
            return const StatePanel(
              'Trip changed. Close notes and reopen from the latest itinerary.',
            );
          }
          if (snapshot.hasError) {
            return failedContent(
              () => setState(() {
                request = load();
              }),
              error: snapshot.error,
            );
          }
          return _TripNotesForm(
            notes: snapshot.requireData,
            plan: widget.plan,
            initialItemId: widget.initialItemId,
            editable: widget.editable,
            remaining: 50 - widget.changes.length,
            scratch: widget.scratch,
            onScratchChanged: widget.onScratchChanged,
            onApply: widget.onApply,
            onCancel: widget.onCancel,
          );
        },
      ),
    ],
  );
}

class _TripNotesForm extends StatefulWidget {
  const _TripNotesForm({
    required this.notes,
    required this.plan,
    required this.initialItemId,
    required this.editable,
    required this.remaining,
    this.scratch = const {},
    this.onScratchChanged,
    this.onApply,
    this.onCancel,
  });

  final Map<String?, String> notes;
  final TripPlan plan;
  final String? initialItemId;
  final bool editable;
  final int remaining;
  final Map<String?, String> scratch;
  final ValueChanged<Map<String?, String>>? onScratchChanged;
  final ValueChanged<List<TripData>>? onApply;
  final VoidCallback? onCancel;

  @override
  State<_TripNotesForm> createState() => _TripNotesFormState();
}

class _TripNotesFormState extends State<_TripNotesForm> {
  late String? itemId = widget.initialItemId;
  late final text = TextEditingController(
    text: widget.scratch[itemId] ?? widget.notes[itemId],
  );
  late final changes = <String?, String>{...widget.scratch};

  @override
  void dispose() {
    text.dispose();
    super.dispose();
  }

  void update(String value) => setState(() {
    final note = value.trim();
    if (note == (widget.notes[itemId] ?? '')) {
      changes.remove(itemId);
    } else {
      changes[itemId] = note;
    }
    widget.onScratchChanged?.call(Map.of(changes));
  });

  @override
  Widget build(BuildContext context) {
    final plan = widget.plan;
    final invalid = changes.values.any(
      (note) => note.length > privateNoteLimit,
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        DropdownButtonFormField<String>(
          initialValue: itemId ?? '',
          isExpanded: true,
          decoration: const InputDecoration(labelText: 'Note for'),
          items: [
            const DropdownMenuItem(value: '', child: Text('Trip')),
            for (final (day, row) in plan.days.indexed)
              for (final (position, item) in (row['stops'] as List).indexed)
                DropdownMenuItem(
                  value: plan.itemId(day, position),
                  child: Text(
                    'Day ${day + 1} · ${item['title']}',
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
            for (final item in plan.unscheduled)
              DropdownMenuItem(
                value: item['id'] as String,
                child: Text(
                  'Unscheduled · ${item['title']}',
                  overflow: TextOverflow.ellipsis,
                ),
              ),
          ],
          onChanged: (value) => setState(() {
            itemId = value == '' ? null : value;
            text.text = changes[itemId] ?? widget.notes[itemId] ?? '';
          }),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: text,
          readOnly: !widget.editable,
          onChanged: update,
          minLines: 3,
          maxLines: 6,
          decoration: InputDecoration(
            labelText: 'Private note',
            errorText: text.text.trim().length > privateNoteLimit
                ? 'Shorten this note.'
                : null,
          ),
        ),
        const SizedBox(height: 12),
        if (invalid)
          const Text('Use up to $privateNoteLimit characters per note.'),
        if (changes.length > widget.remaining)
          const Text('Save the current draft before adding more changes.'),
        if (widget.editable)
          FilledButton(
            onPressed:
                changes.isEmpty || invalid || changes.length > widget.remaining
                ? null
                : () {
                    final commands = [
                      for (final entry in changes.entries)
                        <String, dynamic>{
                          'type': 'set-private-note',
                          'id': entry.key,
                          'text': entry.value.isEmpty ? null : entry.value,
                        },
                    ];
                    if (widget.onApply case final apply?) {
                      apply(commands);
                    } else {
                      Navigator.pop(context, commands);
                    }
                  },
            child: const Text('Apply to draft'),
          ),
        TextButton(
          onPressed: widget.onCancel ?? () => Navigator.pop(context),
          child: Text(widget.editable ? 'Cancel' : 'Close'),
        ),
      ],
    );
  }
}
