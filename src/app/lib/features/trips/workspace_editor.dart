part of 'workspace.dart';

mixin _WorkspaceEditing on ConsumerState<TripDetail> {
  EditDraft? draft;
  EditSubmission? pending;
  bool saving = false;
  bool confirmedView = false;
  String? outcome;
  String? inspectedPlace;

  void selectBucket(int index);
  void publishTrip(TripPlan next);
  Future<void> reread();

  void stage(TripPlan confirmed, TripData command) {
    if (saving || pending != null) return;
    setState(() {
      final candidate = draft ?? EditDraft(confirmed);
      if (candidate.apply(command)) {
        draft = candidate;
        outcome = null;
        retainWorkspaceDraft();
      } else {
        outcome = 'invalid-edit';
      }
    });
  }

  Future<void> showItem(
    TripPlan confirmed,
    String bucket, {
    TripData? item,
    PlaceForPlan? place,
    bool titleOnly = false,
  }) async {
    final result = await editorSheet<TripData>(
      context,
      (_) => ItemEditor(
        draft: draft ?? EditDraft(confirmed),
        bucket: bucket,
        item: item,
        place: place,
        discovery: ref.read(discoveryProvider),
        titleOnly: titleOnly,
      ),
    );
    if (mounted && result != null) stage(confirmed, result);
  }

  Future<void> showSchedule(TripPlan confirmed) async {
    final result = await editorSheet<TripData>(
      context,
      (_) => ScheduleEditor(draft ?? EditDraft(confirmed)),
    );
    if (mounted && result != null) stage(confirmed, result);
  }

  Future<void> showPrivateNotes(
    TripPlan confirmed,
    TripNoteRepository repository, {
    required bool editable,
    String? itemId,
  }) async {
    final current = confirmedView ? null : draft;
    final plan = current?.projection ?? confirmed;
    final result = await editorSheet<List<TripData>>(
      context,
      (_) => _TripNotesEditor(
        read: () =>
            repository.readPrivateNotes(current?.base.trip ?? confirmed.trip),
        plan: plan,
        initialItemId: itemId,
        changes: current?.changes ?? const [],
        editable: editable,
      ),
    );
    if (mounted && result != null) {
      for (final change in result) {
        stage(confirmed, change);
      }
    }
  }

  Future<void> removeDay(TripPlan confirmed, String id, bool occupied) async {
    final handling = await editorSheet<String>(
      context,
      (dialog) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            'Remove this day?',
            style: Theme.of(context).textTheme.headlineSmall,
          ),
          const SizedBox(height: 8),
          const Text(
            'Later days shift. Commitments that no longer match their date stay intact in Unscheduled.',
          ),
          const SizedBox(height: 14),
          if (occupied)
            FilledButton(
              onPressed: () => Navigator.pop(dialog, 'unscheduled'),
              child: const Text('Move activities to Unscheduled'),
            ),
          OutlinedButton(
            onPressed: () => Navigator.pop(dialog, 'discard'),
            child: Text(
              occupied ? 'Remove day and its activities' : 'Remove day',
            ),
          ),
          TextButton(
            onPressed: () => Navigator.pop(dialog),
            child: const Text('Cancel'),
          ),
        ],
      ),
    );
    if (!mounted || handling == null) return;
    stage(confirmed, {
      'type': 'remove-day',
      'id': id,
      'handling': handling,
      'resolution': 'keep',
    });
    selectBucket(0);
  }

  Future<void> moveItem(
    TripPlan confirmed,
    TripData item,
    String bucket,
  ) async {
    final result = await editorSheet<TripData>(
      context,
      (_) => _MoveEditor(draft ?? EditDraft(confirmed), item, bucket),
    );
    if (mounted && result != null) stage(confirmed, result);
  }

  Future<void> removeItem(TripPlan confirmed, TripData item) async {
    final remove = await showDialog<bool>(
      context: context,
      builder: (dialog) => AlertDialog(
        title: Text(afterglowText(context, 'Remove activity?')),
        content: Text(item['title'] as String),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialog, false),
            child: Text(afterglowText(context, 'Cancel')),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialog, true),
            child: Text(afterglowText(context, 'Remove activity')),
          ),
        ],
      ),
    );
    if (mounted && remove == true) {
      stage(confirmed, {'type': 'remove-item', 'id': item['id']});
    }
  }

  void reorder(
    TripPlan confirmed,
    String bucket,
    List<TripData> stops,
    int from,
    int to,
  ) {
    if (from == to || to < 0 || to >= stops.length) return;
    final afterRemoval = [...stops]..removeAt(from);
    stage(confirmed, {
      'type': 'move-item',
      'id': stops[from]['id'],
      'bucket': bucket,
      'before': to < afterRemoval.length ? afterRemoval[to]['id'] : null,
      'resolution': 'reject',
    });
  }

  Future<void> saveEdit() async {
    final repo = ref.read(tripEditsProvider);
    final active = draft;
    if (repo == null || active == null || active.changes.isEmpty || saving) {
      return;
    }
    final request = pending ?? repo.begin(active);
    final retained = ref.read(pendingEditsProvider.notifier);
    retained.retain(widget.id, (intent: request, draft: active));
    setState(() {
      pending = request;
      saving = true;
      outcome = null;
    });
    final EditOutcome result;
    try {
      result = await repo
          .submit(request)
          .timeout(
            const Duration(seconds: 17),
            onTimeout: () => const EditOutcome('unknown'),
          );
    } catch (_) {
      // The SDK can report a transport failure without a Firebase error code.
      if (mounted) {
        setState(() {
          saving = false;
          outcome = 'unknown';
        });
      }
      return;
    }
    if (!mounted) return;
    if (result.code != 'unknown') retained.retain(widget.id, null);
    setState(() {
      saving = false;
      outcome = result.code;
      pending = result.code == 'unknown' ? request : null;
      if (result.code == 'confirmed') {
        draft = null;
        confirmedView = false;
      }
      if (result.code != 'unknown') retainWorkspaceDraft();
    });
    if (result.code == 'confirmed') {
      ref.read(tripRefreshProvider.notifier).changed();
      if (!ref.read(localWorkspaceProvider)) await reread();
    }
  }

  void restorePending() {
    final active = ref.read(pendingEditsProvider)[widget.id];
    if (active != null) {
      draft = active.draft;
      pending = active.intent;
      outcome = pending == null ? null : 'unknown';
    }
  }

  void retainWorkspaceDraft() {
    final workspace =
        ref.read(localWorkspaceProvider) ||
        ref.read(runtimeProvider)?.fixture == true;
    if (!workspace || pending != null) return;
    final current = draft;
    ref
        .read(pendingEditsProvider.notifier)
        .retain(
          widget.id,
          current == null ? null : (intent: null, draft: current),
        );
  }

  void discard() => setState(() {
    draft = null;
    outcome = null;
    confirmedView = false;
    retainWorkspaceDraft();
  });

  Future<void> reviewDraft() async {
    final current = draft;
    if (current == null) return;
    final selected = await editorSheet<Set<int>>(
      context,
      (_) => _ReapplyPicker(current.changes, review: true),
    );
    if (!mounted || selected == null) return;
    replaceDraft(current, current.base, selected);
  }

  void replaceDraft(EditDraft current, TripPlan base, Set<int> selection) {
    final replacement = EditDraft(base);
    var skipped = 0;
    for (final index in selection.toList()..sort()) {
      if (!replacement.apply(current.changes[index])) skipped++;
    }
    setState(() {
      draft = replacement.changes.isEmpty ? null : replacement;
      outcome = skipped > 0 ? 'some-skipped' : null;
      confirmedView = false;
      retainWorkspaceDraft();
    });
  }

  Future<void> reapply() async {
    final currentDraft = draft;
    if (currentDraft == null) return;
    final TripPlan? newer;
    try {
      newer = await widget.repo?.read(widget.id);
    } catch (_) {
      if (mounted) setState(() => outcome = 'reload-failed');
      return;
    }
    if (!mounted) return;
    if (newer == null || newer.trip.closed) {
      setState(() => outcome = 'unavailable');
      return;
    }
    final selected = await editorSheet<Set<int>>(
      context,
      (_) => _ReapplyPicker(currentDraft.changes),
    );
    if (!mounted || selected == null) return;
    publishTrip(newer);
    replaceDraft(currentDraft, newer, selected);
  }

  Widget editStatus(TripPlan confirmed) {
    final found = outcome;
    final count = draft?.changes.length ?? 0;
    final localPwa = ref.watch(localPwaProvider);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (afterglowEnabled && count > 0) ...[
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            decoration: BoxDecoration(
              color: Theme.of(context).colorScheme.secondaryContainer,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Row(
              children: [
                Icon(
                  Icons.edit_note,
                  size: 18,
                  color: Theme.of(context).colorScheme.primary,
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    afterglowVietnamese(context)
                        ? '${saving || pending != null ? 'Bản nháp đang chờ xác nhận' : 'Bản nháp chưa lưu'} · $count thay đổi'
                        : '${saving || pending != null ? 'Draft awaiting confirmation' : 'Unsaved draft'} · $count ${count == 1 ? 'change' : 'changes'}',
                    style: TextStyle(
                      color: Theme.of(context).colorScheme.onSecondaryContainer,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 8),
        ],
        if (localPwa || count > 0 || found != null)
          Wrap(
            spacing: 10,
            runSpacing: 6,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Text(
                afterglowVietnamese(context)
                    ? '${localPwa ? 'Phiên bản trên thiết bị' : 'Phiên bản đã xác nhận'} ${confirmed.trip.revision}'
                    : '${localPwa ? 'Local' : 'Confirmed'} revision ${confirmed.trip.revision}',
              ),
              if (count != 0 && !afterglowEnabled)
                Text('$count draft ${count == 1 ? 'change' : 'changes'}'),
              if (saving)
                Text(
                  afterglowText(
                    context,
                    localPwa ? 'Saving on this device…' : 'Confirming changes…',
                  ),
                ),
              if (pending != null && !saving)
                OutlinedButton(
                  onPressed: saveEdit,
                  child: Text(afterglowText(context, 'Check and retry')),
                ),
              if (pending != null && !saving)
                TextButton(
                  onPressed: () =>
                      setState(() => confirmedView = !confirmedView),
                  child: Text(
                    afterglowText(
                      context,
                      confirmedView
                          ? 'Show submitted draft'
                          : 'Show confirmed itinerary',
                    ),
                  ),
                ),
              if (pending == null && count > 0) ...[
                FilledButton(
                  onPressed: found == 'conflict' || found == 'reload-failed'
                      ? null
                      : saveEdit,
                  child: Text(afterglowText(context, 'Save changes')),
                ),
                TextButton(
                  onPressed: discard,
                  child: Text(afterglowText(context, 'Cancel draft')),
                ),
                if (found != 'conflict' && found != 'reload-failed')
                  TextButton(
                    onPressed: reviewDraft,
                    child: Text(afterglowText(context, 'Review draft')),
                  ),
              ],
              if (found == 'conflict' || found == 'reload-failed')
                OutlinedButton(
                  onPressed: reapply,
                  child: Text(afterglowText(context, 'Review and reapply')),
                ),
            ],
          ),
        if (found != null)
          Padding(
            padding: const EdgeInsets.only(top: 5),
            child: Semantics(
              liveRegion: true,
              child: Text(
                afterglowText(context, switch (found) {
                  'confirmed' =>
                    localPwa ? 'Saved on this device.' : 'Changes saved.',
                  'unknown' => 'Confirmation unavailable. Check the same submission before editing again.',
                  'conflict' => 'The trip changed elsewhere. Review the latest revision and choose changes to reapply.',
                  'reload-failed' =>
                    'Could not load the latest revision. Try reviewing again.',
                  'some-skipped' =>
                    'Some selected changes no longer have a valid target.',
                  'source-unavailable' => 'A selected place is no longer eligible. Remove the draft or choose another source.',
                  'planner-unavailable' => 'Could not load the planning tools. Reopen TripMate to try again.',
                  'catalog-unavailable' => 'Could not check the selected place. Keep the draft and retry when the catalog is available.',
                  'ambiguous-time' => 'The local time is ambiguous or does not exist in that zone. Choose another time or an explicit UTC instant.',
                  'anchor-resolution' =>
                    'Resolve the affected fixed commitments before saving.',
                  'range-activities' => 'Confirm where to keep the activities from the removed days.',
                  'fixed-date' =>
                    'The commitment does not match the selected itinerary day.',
                  'duplicate-advisory' => 'This visit already exists. Confirm a separate visit on the current itinerary.',
                  'unavailable' =>
                    'The trip is closed or unavailable for editing.',
                  'expired' =>
                    'The request expired. Reload the trip before trying again.',
                  _ => 'The draft could not be applied. Review its activities and dates.',
                }),
              ),
            ),
          ),
      ],
    );
  }

  Widget agendaItems(
    TripPlan confirmed,
    String bucket,
    List<TripData> stops,
    bool enabled, {
    required bool titleOnly,
    required bool timeline,
    ValueChanged<String>? openNote,
  }) {
    if (stops.isEmpty) {
      return StatePanel(afterglowText(context, 'No stops planned'));
    }
    Widget tile(int index) {
      final item = stops[index];
      final id = item['id'] as String;
      final minute = (item['displayMinute'] ?? item['minute']) as int?;
      final photo = SingaporePhoto.places[item['placeId']];
      final showTimelinePhoto =
          afterglowEnabled && MediaQuery.sizeOf(context).width >= 700;
      final content = Column(
        children: [
          ListTile(
            contentPadding: const EdgeInsets.symmetric(horizontal: 2),
            leading: timeline
                ? SizedBox(
                    width: showTimelinePhoto ? 126 : 58,
                    child: Row(
                      children: [
                        SizedBox(
                          width: 58,
                          child: Row(
                            spacing: 7,
                            children: [
                              Icon(
                                Icons.circle,
                                size: 8,
                                color: Theme.of(context).colorScheme.primary,
                              ),
                              if (minute != null) Text(clockLabel(minute)),
                            ],
                          ),
                        ),
                        if (showTimelinePhoto) ...[
                          const SizedBox(width: 8),
                          SizedBox(
                            width: 56,
                            child:
                                photo?.image(height: 56, thumbnail: true) ??
                                Container(
                                  height: 56,
                                  decoration: BoxDecoration(
                                    color: Theme.of(context)
                                        .colorScheme
                                        .surfaceContainerHighest,
                                    borderRadius: BorderRadius.circular(14),
                                  ),
                                  child: Icon(
                                    item['placeId'] == null
                                        ? Icons.event_note_outlined
                                        : Icons.place_outlined,
                                    color: Theme.of(context)
                                        .colorScheme
                                        .onSurfaceVariant,
                                  ),
                                ),
                          ),
                        ],
                      ],
                    ),
                  )
                : CircleAvatar(
                    radius: 15,
                    backgroundColor: Theme.of(context)
                        .colorScheme
                        .secondaryContainer,
                    foregroundColor: Theme.of(context).colorScheme.onSurface,
                    child: Text('${index + 1}'),
                  ),
            title: Text(
              item['title'] as String,
              style: timeline
                  ? const TextStyle(fontWeight: FontWeight.w600)
                  : null,
            ),
            subtitle: Text(itemTiming(item, bucket, showClock: !timeline)),
            onTap: item['placeId'] == null
                ? null
                : () => setState(
                    () => inspectedPlace = item['placeId'] as String,
                  ),
            trailing: !enabled
                ? null
                : titleOnly
                ? IconButton(
                    tooltip: 'Edit title for ${item['title']}',
                    icon: const Icon(Icons.edit_outlined),
                    onPressed: () => showItem(
                      confirmed,
                      bucket,
                      item: item,
                      titleOnly: true,
                    ),
                  )
                : Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      ReorderableDragStartListener(
                        index: index,
                        child: Tooltip(
                          message: afterglowText(context, 'Drag to reorder'),
                          child: Semantics(
                            label: afterglowText(context, 'Drag to reorder'),
                            child: const Padding(
                              padding: EdgeInsets.all(8),
                              child: Icon(Icons.drag_indicator),
                            ),
                          ),
                        ),
                      ),
                      _EscapePopupMenu<String>(
                        tooltip:
                            '${afterglowVietnamese(context) ? 'Tác vụ cho' : 'Actions for'} ${item['title']}',
                        onSelected: (action) {
                          switch (action) {
                            case 'edit':
                              showItem(confirmed, bucket, item: item);
                            case 'note':
                              openNote?.call(id);
                            case 'move':
                              moveItem(confirmed, item, bucket);
                            case 'remove':
                              removeItem(confirmed, item);
                            case 'up':
                              reorder(
                                confirmed,
                                bucket,
                                stops,
                                index,
                                index - 1,
                              );
                            case 'down':
                              reorder(
                                confirmed,
                                bucket,
                                stops,
                                index,
                                index + 1,
                              );
                          }
                        },
                        itemBuilder: (_) => [
                          PopupMenuItem(
                            value: 'edit',
                            child: Text(
                              afterglowText(context, 'Edit activity'),
                            ),
                          ),
                          if (openNote != null)
                            PopupMenuItem(
                              value: 'note',
                              child: Text(
                                afterglowText(context, 'Private note'),
                              ),
                            ),
                          PopupMenuItem(
                            value: 'move',
                            child: Text(
                              afterglowText(context, 'Move activity'),
                            ),
                          ),
                          if (index > 0)
                            PopupMenuItem(
                              value: 'up',
                              child: Text(afterglowText(context, 'Move up')),
                            ),
                          if (index + 1 < stops.length)
                            PopupMenuItem(
                              value: 'down',
                              child: Text(afterglowText(context, 'Move down')),
                            ),
                          PopupMenuItem(
                            value: 'remove',
                            child: Text(
                              afterglowText(context, 'Remove activity'),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
          ),
          const Divider(height: 1),
        ],
      );
      return Material(
        key: ValueKey(id),
        type: MaterialType.transparency,
        child: timeline
            ? Stack(
                children: [
                  PositionedDirectional(
                    start: 5,
                    top: 0,
                    bottom: 1,
                    child: SizedBox(
                      width: 1,
                      child: ColoredBox(
                        color: Theme.of(context).colorScheme.outlineVariant,
                      ),
                    ),
                  ),
                  content,
                ],
              )
            : content,
      );
    }

    if (!enabled || titleOnly) {
      return Column(
        children: [
          for (var index = 0; index < stops.length; index++) tile(index),
        ],
      );
    }
    return ReorderableListView.builder(
      shrinkWrap: true,
      primary: false,
      physics: const NeverScrollableScrollPhysics(),
      buildDefaultDragHandles: false,
      itemCount: stops.length,
      itemBuilder: (_, index) => tile(index),
      onReorderItem: (from, to) => reorder(confirmed, bucket, stops, from, to),
    );
  }

  String itemTiming(TripData item, String bucket, {required bool showClock}) {
    final mode = item['mode'] as String? ?? 'UNSCHEDULED';
    final progress = switch (item['progress']) {
      'COMPLETED' => 'Completed',
      'SKIPPED' => 'Skipped',
      _ => null,
    };
    if (mode == 'UNSCHEDULED') {
      return [
        afterglowText(context, 'Time to be planned'),
        if (progress != null) afterglowText(context, progress),
      ].join(' · ');
    }
    final duration = item['duration'] as int?;
    final minute = (item['displayMinute'] ?? item['minute']) as int?;
    final anchor = switch (mode) {
      'FIXED_LOCAL'
          when bucket == unscheduledBucket && item['anchorDay'] is int =>
        '${dateLabel(context, civilDate(item['anchorDay'] as int))} · ${item['anchorZone']}',
      'FIXED_INSTANT' when item['instant'] is int => utcLabel(
        item['instant'] as int,
      ),
      _ => afterglowText(context, timingModes[mode] ?? mode),
    };
    return [
      if (progress != null) afterglowText(context, progress),
      if (showClock && minute != null) clockLabel(minute),
      anchor,
      duration == null
          ? afterglowText(context, 'Duration unknown')
          : duration == 0
          ? afterglowText(context, 'Point marker')
          : afterglowVietnamese(context)
          ? '$duration phút'
          : '$duration min',
      if (item['draftTiming'] == true) afterglowText(context, 'Draft timing'),
    ].join(' · ');
  }

  Widget planningContext(
    TripPlan confirmed,
    Widget calendar,
    DateTime? date,
    String bucket,
    bool enabled,
  ) {
    final discovery = ref.watch(discoveryProvider);
    final savedInspector = discovery != null && enabled
        ? _PlanningSaved(
            discovery,
            (place) => showItem(confirmed, bucket, place: place),
          )
        : null;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (afterglowEnabled && savedInspector != null && inspectedPlace == null) ...[
          savedInspector,
          const SizedBox(height: 16),
        ],
        calendar,
        if (discovery != null && inspectedPlace != null) ...[
          const Divider(height: 24),
          Row(
            children: [
              Expanded(
                child: Text(
                  afterglowText(context, 'Place details'),
                  style: Theme.of(context).textTheme.titleMedium,
                ),
              ),
              IconButton(
                tooltip: afterglowText(context, 'Close place details'),
                icon: const Icon(Icons.close),
                onPressed: () => setState(() => inspectedPlace = null),
              ),
            ],
          ),
          PlacePlanningDetails(
            discovery,
            inspectedPlace!,
            date,
            key: ValueKey((inspectedPlace, date, confirmed.trip.revision)),
          ),
        ] else if (!afterglowEnabled && savedInspector != null) ...[
          const Divider(height: 24),
          savedInspector,
        ],
      ],
    );
  }
}

class _MoveEditor extends StatefulWidget {
  const _MoveEditor(this.draft, this.item, this.current);
  final EditDraft draft;
  final TripData item;
  final String current;
  @override
  State<_MoveEditor> createState() => _MoveEditorState();
}

class _MoveEditorState extends State<_MoveEditor> {
  late String bucket = widget.current;
  String resolution = 'reject';

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Text('Move activity', style: Theme.of(context).textTheme.headlineSmall),
      const SizedBox(height: 12),
      DropdownButtonFormField<String>(
        initialValue: bucket,
        isExpanded: true,
        decoration: const InputDecoration(labelText: 'Move to'),
        items: bucketChoices(context, widget.draft),
        onChanged: (value) => setState(() => bucket = value!),
      ),
      if (widget.draft.fixed(widget.item) && bucket != unscheduledBucket) ...[
        const SizedBox(height: 12),
        resolvePicker(
          resolution,
          (value) => setState(() => resolution = value),
          moving: true,
        ),
      ],
      const SizedBox(height: 12),
      FilledButton(
        onPressed: bucket == widget.current
            ? null
            : () => Navigator.pop(context, {
                'type': 'move-item',
                'id': widget.item['id'],
                'bucket': bucket,
                'before': null,
                'resolution': resolution,
              }),
        child: const Text('Move in draft'),
      ),
      TextButton(
        onPressed: () => Navigator.pop(context),
        child: const Text('Cancel'),
      ),
    ],
  );
}

class _ReapplyPicker extends StatefulWidget {
  const _ReapplyPicker(this.changes, {this.review = false});
  final List<TripData> changes;
  final bool review;
  @override
  State<_ReapplyPicker> createState() => _ReapplyPickerState();
}

class _ReapplyPickerState extends State<_ReapplyPicker> {
  late final selected = {
    if (widget.review)
      for (var i = 0; i < widget.changes.length; i++) i,
  };
  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Text(
        widget.review ? 'Review draft changes' : 'Reapply selected changes',
        style: Theme.of(context).textTheme.headlineSmall,
      ),
      Text(
        widget.review
            ? 'Keep the changes you want to save.'
            : 'Selections become a new draft on the latest revision.',
      ),
      for (final (index, change) in widget.changes.indexed)
        CheckboxListTile(
          contentPadding: EdgeInsets.zero,
          title: Text(editDescription(change)),
          value: selected.contains(index),
          onChanged: (on) => setState(() {
            if (on == true) {
              selected.add(index);
            } else {
              selected.remove(index);
            }
          }),
        ),
      FilledButton(
        onPressed: () => Navigator.pop(context, selected),
        child: Text(
          widget.review
              ? 'Update draft'
              : selected.isEmpty
              ? 'Use latest itinerary'
              : 'Reapply to draft',
        ),
      ),
      TextButton(
        onPressed: () => Navigator.pop(context),
        child: const Text('Cancel'),
      ),
    ],
  );
}

class _PlanningSaved extends StatefulWidget {
  const _PlanningSaved(this.repo, this.add);
  final DiscoveryRepository repo;
  final ValueChanged<PlaceForPlan> add;
  @override
  State<_PlanningSaved> createState() => _PlanningSavedState();
}

class _PlanningSavedState extends State<_PlanningSaved> {
  late Future<ContentPage<SavedItem>> places = widget.repo.bookmarks(
    kind: ContentKind.place,
  );
  void refresh() => setState(() {
    places = widget.repo.bookmarks(kind: ContentKind.place);
  });
  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    return EditorialPanel(
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  afterglowText(context, 'Saved places'),
                  style: theme.textTheme.titleLarge?.copyWith(fontSize: 19),
                ),
              ),
              IconButton(
                tooltip: afterglowText(context, 'Refresh Saved'),
                icon: const Icon(Icons.refresh, size: 18),
                onPressed: refresh,
              ),
            ],
          ),
          const SizedBox(height: 10),
          loadContent(places, refresh, (result) {
            final available = result.items
                .where((row) => row.target.status == TargetStatus.available)
                .take(4)
                .toList();
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (available.isEmpty)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    child: Text(
                      afterglowText(context, 'Places you save appear here.'),
                      style: theme.textTheme.bodySmall,
                    ),
                  ),
                for (var i = 0; i < available.length; i++) ...[
                  if (i > 0) const Divider(height: 16),
                  Row(
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(10),
                        child: SizedBox(
                          width: 48,
                          height: 48,
                          child: (SingaporePhoto.places[available[i].ref.id] ??
                                  SingaporePhoto.marina)
                              .image(height: 48, thumbnail: true),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              available[i].target.card!.title,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: theme.textTheme.titleSmall?.copyWith(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            if (available[i].target.card!.category.isNotEmpty)
                              Text(
                                afterglowText(
                                  context,
                                  available[i].target.card!.category,
                                ),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: theme.textTheme.bodySmall,
                              ),
                          ],
                        ),
                      ),
                      IconButton(
                        tooltip: afterglowVietnamese(context)
                            ? 'Thêm ${available[i].target.card!.title} vào lịch trình'
                            : 'Add ${available[i].target.card!.title} to itinerary',
                        onPressed: () => widget.add((
                          id: available[i].ref.id,
                          title: available[i].target.card!.title,
                        )),
                        icon: Icon(Icons.add, size: 20, color: colors.primary),
                      ),
                    ],
                  ),
                ],
                const SizedBox(height: 14),
                OutlinedButton(
                  onPressed: () => openSaved(context, widget.repo),
                  child: Text(afterglowText(context, 'See all')),
                ),
              ],
            );
          }),
        ],
      ),
    );
  }
}
