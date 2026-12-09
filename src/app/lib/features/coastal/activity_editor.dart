part of 'app.dart';

typedef ActivityEdit = ({int? day, Activity? activity});

class ActivityDrawer extends StatefulWidget {
  const ActivityDrawer({
    required this.trip,
    required this.day,
    this.existing,
    this.place,
    super.key,
  });
  final CoastalTrip trip;
  final int? day;
  final Activity? existing;
  final Place? place;

  @override
  State<ActivityDrawer> createState() => _ActivityDrawerState();
}

class _ActivityDrawerState extends State<ActivityDrawer> {
  final form = GlobalKey<FormState>();
  String get initialTitle =>
      widget.existing?.title ?? widget.place?.title ?? '';
  int get initialDuration =>
      widget.existing?.duration ?? widget.place?.duration ?? 60;
  String get initialPlace => widget.existing?.placeId ?? widget.place?.id ?? '';
  late final name = TextEditingController(text: initialTitle);
  late final notes = TextEditingController(text: widget.existing?.notes ?? '');
  final query = TextEditingController();
  late final minutes = TextEditingController(text: initialDuration.toString());
  late int selectedDay = widget.day ?? -1;
  late String placeId = initialPlace;
  late int? minute = widget.existing?.minute;
  late ActivityStatus status =
      widget.existing?.status ?? ActivityStatus.planned;
  String tab = 'Places';
  bool confirmingDiscard = false;
  bool get editing => widget.existing != null;
  bool get changed =>
      name.text.trim() != initialTitle.trim() ||
      notes.text.trim() != (widget.existing?.notes ?? '').trim() ||
      int.tryParse(minutes.text.trim()) != initialDuration ||
      selectedDay != (widget.day ?? -1) ||
      placeId != initialPlace ||
      (selectedDay != -1 && minute != widget.existing?.minute) ||
      status != (widget.existing?.status ?? ActivityStatus.planned);

  Future<void> requestClose() async {
    if (confirmingDiscard) return;
    if (!changed) {
      Navigator.pop(context);
      return;
    }
    confirmingDiscard = true;
    final discard = await confirm(
      context,
      'Discard activity edits?',
      'The activity will stay as it was before you opened this panel.',
      'Discard changes',
    );
    if (!mounted) return;
    confirmingDiscard = false;
    if (discard) Navigator.pop(context);
  }

  @override
  void dispose() {
    name.dispose();
    notes.dispose();
    query.dispose();
    minutes.dispose();
    super.dispose();
  }

  void select(Place place) => setState(() {
    placeId = place.id;
    name.text = place.title;
    minutes.text = (place.duration ?? 60).toString();
  });

  void updateFields(String _) => setState(() {});

  Future<void> pickStartTime() async {
    final start = minute ?? 600;
    final picked = await showDialog<TimeOfDay>(
      context: context,
      animationStyle: CoastalMotion.dialogStyle(context),
      builder: (_) => TimePickerDialog(
        initialTime: TimeOfDay(hour: start ~/ 60, minute: start % 60),
      ),
    );
    if (picked != null && mounted) {
      setState(() => minute = picked.hour * 60 + picked.minute);
    }
  }

  Future<void> submit() async {
    if (!form.currentState!.validate()) return;
    final day = selectedDay == -1 ? null : selectedDay;
    final title = name.text.trim();
    final conflict = widget.trip
        .items(day)
        .any(
          (item) =>
              item.id != widget.existing?.id &&
              (placeId.isNotEmpty
                  ? item.placeId == placeId
                  : item.title.toLowerCase() == title.toLowerCase()),
        );
    if (conflict &&
        !await confirm(
          context,
          day == null
              ? 'This activity is already unscheduled'
              : 'This activity is already on this day',
          'You can add another visit if you want to return.',
          'Add anyway',
        )) {
      return;
    }
    if (!mounted) return;
    Navigator.pop<ActivityEdit>(context, (
      day: day,
      activity: Activity(
        widget.existing?.id ?? demo(context).nextId('activity'),
        title,
        placeId: placeId.isEmpty ? null : placeId,
        minute: day == null ? null : minute,
        duration: int.parse(minutes.text.trim()),
        notes: notes.text.trim(),
        status: status,
      ),
    ));
  }

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) =>
        _buildEditor(context, constraints.maxHeight),
  );

  Widget _buildEditor(BuildContext context, double availableHeight) {
    final repo = demo(context);
    final picked = repo.place(placeId);
    final candidates = repo.places
        .where(
          (place) =>
              (tab != 'Saved' || repo.saved.contains(place.key)) &&
              matchesSearch(query.text, [
                place.title,
                place.area,
                place.address,
                ...place.aliases,
              ]),
        )
        .toList();
    final label = editing ? 'Edit activity' : 'Add activity';
    final compactPanel =
        availableHeight < MediaQuery.textScalerOf(context).scale(245);
    final tripName = Text(
      widget.trip.name,
      style: Theme.of(context).textTheme.bodySmall,
    );
    final actions = Wrap(
      spacing: 6,
      runSpacing: 5,
      alignment: WrapAlignment.end,
      children: [
        if (editing)
          TextButton(
            style: TextButton.styleFrom(foregroundColor: scheme(context).error),
            onPressed: () async {
              if (await confirm(
                    context,
                    'Remove this activity?',
                    'It will be removed from the itinerary draft.',
                    'Remove activity',
                  ) &&
                  context.mounted) {
                Navigator.pop<ActivityEdit>(context, (
                  day: widget.day,
                  activity: null,
                ));
              }
            },
            child: const CoastalText('Remove'),
          ),
        TextButton(
          onPressed: () => Navigator.maybePop(context),
          child: const CoastalText('Cancel'),
        ),
        primary(
          editing ? 'Apply to draft' : 'Add to itinerary',
          !editing || changed ? submit : null,
        ),
      ],
    );
    return PopScope<ActivityEdit>(
      // A close request can arrive before the frame that follows a text edit.
      // Read the live form values before deciding whether to close the panel.
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) requestClose();
      },
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(18, 12, 10, 2),
            child: Row(
              children: [
                Expanded(
                  child: Semantics(
                    header: true,
                    child: CoastalText(
                      label,
                      style: Theme.of(context).textTheme.headlineSmall,
                    ),
                  ),
                ),
                IconButton(
                  tooltip: coastalLabel(context, 'Close activity panel'),
                  autofocus: true,
                  icon: const Icon(Icons.close),
                  onPressed: () => Navigator.maybePop(context),
                ),
              ],
            ),
          ),
          if (!compactPanel)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 18),
              child: tripName,
            ),
          const Divider(),
          Expanded(
            child: Form(
              key: form,
              autovalidateMode: AutovalidateMode.onUserInteraction,
              child: ListView(
                padding: const EdgeInsets.symmetric(
                  horizontal: 18,
                  vertical: 5,
                ),
                children: [
                  if (compactPanel)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: tripName,
                    ),
                  if (!editing) ...[
                    CoastalTabs(
                      const ['Places', 'Saved', 'Custom'],
                      tab,
                      (value) => setState(() {
                        tab = value;
                        if (value == 'Custom') {
                          placeId = '';
                          name.clear();
                        }
                      }),
                    ),
                    const SizedBox(height: 12),
                    if (tab != 'Custom')
                      _TabBody(
                        tab,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            coastField(
                              'Find a place',
                              query,
                              hint: 'Search by name or neighborhood',
                              onChanged: (_) => setState(() {}),
                            ),
                            if (candidates.isEmpty)
                              const CoastalState(
                                Icons.search_off,
                                'No matching places',
                                message: 'Try another search or choose Custom.',
                              ),
                            for (final place in candidates.take(4))
                              ListTile(
                                dense: true,
                                contentPadding: const EdgeInsets.symmetric(
                                  horizontal: 4,
                                ),
                                leading: SizedBox(
                                  width: 56,
                                  child: CoastPhoto(
                                    place.photo,
                                    height: 38,
                                    small: true,
                                  ),
                                ),
                                title: Text(place.title),
                                subtitle: Text(place.area),
                                selected: picked == place,
                                selectedTileColor: selection(context),
                                trailing: Icon(
                                  picked == place
                                      ? Icons.check_circle
                                      : Icons.add_circle_outline,
                                  size: 19,
                                ),
                                onTap: () => select(place),
                              ),
                            if (candidates.length > 4)
                              const Padding(
                                padding: EdgeInsets.only(top: 6),
                                child: CoastalText(
                                  'Search to narrow the list.',
                                ),
                              ),
                          ],
                        ),
                      ),
                    const SizedBox(height: 12),
                  ],
                  if (picked != null)
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      leading: SizedBox(
                        width: 66,
                        child: CoastPhoto(
                          picked.photo,
                          height: 40,
                          small: true,
                        ),
                      ),
                      title: Text(picked.title),
                      subtitle: Text(picked.address),
                    ),
                  if (!editing) ...[
                    CoastalText(
                      'Schedule',
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                    const SizedBox(height: 8),
                  ],
                  coastField(
                    'Activity title',
                    name,
                    validate: requiredText,
                    maxLength: 120,
                    onChanged: updateFields,
                  ),
                  if (editing)
                    coastSelect('Location', placeId, {
                      '': coastalLabel(context, 'Custom location'),
                      for (final place in repo.places) place.id: place.title,
                    }, (value) => setState(() => placeId = value)),
                  coastSelect('Day', selectedDay, {
                    -1: coastalLabel(context, 'Unscheduled'),
                    for (
                      var index = 0;
                      index < widget.trip.days.length;
                      index++
                    )
                      index:
                          '${plannerDayLabel(context, index)} · ${dateText(context, widget.trip.date(index))}',
                  }, (value) => setState(() => selectedDay = value)),
                  if (selectedDay != -1)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: Stack(
                        children: [
                          Semantics(
                            button: true,
                            child: InkWell(
                              borderRadius: BorderRadius.circular(8),
                              onTap: pickStartTime,
                              child: InputDecorator(
                                decoration: InputDecoration(
                                  labelText: coastalLabel(
                                    context,
                                    'Start time',
                                  ),
                                  suffixIcon: minute == null
                                      ? const Icon(Icons.schedule)
                                      : const SizedBox(width: 44),
                                ),
                                child: Text(
                                  clockText(context, minute),
                                  style: Coastal.clock,
                                ),
                              ),
                            ),
                          ),
                          if (minute != null)
                            PositionedDirectional(
                              top: 0,
                              bottom: 0,
                              end: 2,
                              child: IconButton(
                                tooltip: coastalLabel(
                                  context,
                                  'Clear start time',
                                ),
                                onPressed: () => setState(() => minute = null),
                                icon: const Icon(Icons.close),
                              ),
                            ),
                        ],
                      ),
                    ),
                  coastField(
                    'Duration in minutes',
                    minutes,
                    keyboardType: TextInputType.number,
                    onChanged: updateFields,
                    validate: (value) {
                      final number = int.tryParse(value?.trim() ?? '');
                      return number == null || number < 5 || number > 1440
                          ? 'Enter 5–1440 minutes.'
                          : null;
                    },
                  ),
                  if (editing)
                    coastSelect('Status', status, {
                      for (final value in ActivityStatus.values)
                        value: activityStatusLabel(context, value),
                    }, (value) => setState(() => status = value)),
                  coastField(
                    'Personal notes',
                    notes,
                    lines: 3,
                    maxLength: 500,
                    onChanged: updateFields,
                  ),
                  if (compactPanel)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: actions,
                    ),
                ],
              ),
            ),
          ),
          if (!compactPanel) ...[
            const Divider(height: 1),
            Padding(padding: const EdgeInsets.all(12), child: actions),
          ],
        ],
      ),
    );
  }
}

class TripSettingsPage extends StatefulWidget {
  const TripSettingsPage(this.id, {super.key});
  final String id;
  @override
  State<TripSettingsPage> createState() => _TripSettingsPageState();
}

class _TripSettingsPageState extends State<TripSettingsPage> {
  final form = GlobalKey<FormState>();
  final name = TextEditingController();
  final notes = TextEditingController();
  late DateTime start, end;
  late String zone, pace;
  bool initialized = false;
  String? error;
  _CoastalAppState? preview;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (initialized) return;
    final trip = demo(context).trip(widget.id);
    if (trip == null) return;
    initialized = true;
    preview = context.findAncestorStateOfType<_CoastalAppState>();
    preview?.tripSettings.putIfAbsent(widget.id, () => []).add(this);
    loadSavedSettings(trip);
  }

  void loadSavedSettings(CoastalTrip trip) {
    start = trip.start;
    end = trip.end;
    zone = trip.zone;
    pace = trip.pace;
    name.text = trip.name;
    notes.text = trip.notes;
    error = null;
  }

  @override
  void dispose() {
    final pages = preview?.tripSettings[widget.id];
    pages?.remove(this);
    if (pages?.isEmpty == true) preview?.tripSettings.remove(widget.id);
    name.dispose();
    notes.dispose();
    super.dispose();
  }

  bool hasUnsavedChanges(CoastalTrip trip) =>
      trip.name != name.text.trim() ||
      trip.notes != notes.text.trim() ||
      trip.start != start ||
      trip.end != end ||
      trip.zone != zone ||
      trip.pace != pace;

  Future<bool> discardBeforeLeaving() async {
    final repo = demo(context);
    final trip = repo.trip(widget.id);
    if (!initialized || trip == null || !repo.owns(trip.id)) return true;
    if (!hasUnsavedChanges(trip)) return true;
    return confirm(
      context,
      'Discard unsaved trip settings?',
      'The last saved notes and trip details will be kept.',
      'Discard changes',
    );
  }

  Future<void> toggleArchive(CoastalTrip trip) async {
    final restore = trip.archived;
    final message = restore
        ? 'You can edit this trip again.'
        : hasUnsavedChanges(trip)
        ? 'Unsaved edits will be discarded, the trip will become read-only, and viewer access will be removed.'
        : 'The itinerary becomes read-only and viewer access is removed.';
    final confirmed = await confirm(
      context,
      restore ? 'Restore this trip?' : 'Archive this trip?',
      message,
      restore ? 'Restore trip' : 'Archive trip',
    );
    if (!mounted || !confirmed) return;
    setState(() => loadSavedSettings(trip));
    demo(context).saveTrip(trip.copyWith(archived: !restore));
    notice(context, restore ? 'Demo trip restored' : 'Demo trip archived');
  }

  Future<void> save(CoastalTrip trip) async {
    if (!form.currentState!.validate()) return;
    final count = end.difference(start).inDays + 1;
    if (count > 14) {
      setState(() => error = 'Choose up to 14 days.');
      return;
    }
    final changed = trip.start != start || trip.end != end || trip.zone != zone;
    final overflow = trip.days.skip(count).expand((day) => day).toList();
    if (changed &&
        !await confirm(
          context,
          'Update the trip schedule?',
          overflow.isEmpty
              ? 'Activities will keep their local times on the updated dates.'
              : coastalLabel(
                  context,
                  '{count} activities from removed days will move to Unscheduled.',
                ).replaceFirst('{count}', '${overflow.length}'),
          'Update schedule',
        )) {
      return;
    }
    if (!mounted) return;
    demo(context).saveTrip(
      trip.copyWith(
        name: name.text.trim(),
        start: start,
        end: end,
        zone: zone,
        pace: pace,
        days: List.generate(
          count,
          (index) => index < trip.days.length ? trip.days[index] : const [],
        ),
        unscheduled: [...trip.unscheduled, ...overflow],
      ),
    );
    setState(() => error = null);
    notice(context, 'Trip settings saved');
  }

  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    final trip = repo.trip(widget.id);
    if (trip == null || !repo.owns(trip.id)) {
      return unavailable(
        context,
        '/trips',
        title: 'Only the trip owner can edit these settings',
      );
    }
    if (repo.offline) {
      return offlineItineraryUnavailable(
        context,
        'Reconnect to edit trip settings',
      );
    }
    return Frame(
      'trip-settings',
      maxWidth: 1060,
      children: [
        PageHeading(
          trip.name,
          subtitle: '${tripDates(context, trip)} · ${trip.destination}',
          parent: 'Back to itinerary',
          onBack: () => backOr(context, '/trip/${trip.id}'),
        ),
        if (trip.archived)
          const Padding(
            padding: EdgeInsets.only(bottom: 16),
            child: CoastalText(
              'This trip is archived. Restore it to edit notes and details.',
            ),
          ),
        Form(
          key: form,
          child: Split(
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                CoastalText(
                  'Trip notes',
                  style: Theme.of(context).textTheme.headlineSmall,
                ),
                const CoastalText(
                  'Keep details and reminders in your private workspace.',
                ),
                const SizedBox(height: 12),
                coastField(
                  'Notes',
                  notes,
                  lines: 7,
                  maxLength: 1200,
                  readOnly: trip.archived,
                ),
                primary(
                  'Save notes',
                  trip.archived
                      ? null
                      : () {
                          repo.saveTrip(
                            trip.copyWith(notes: notes.text.trim()),
                          );
                          notice(context, 'Notes saved');
                        },
                ),
                Section(
                  coastalLabel(
                    context,
                    repo.isSample ? 'Trip access' : 'Trip copy',
                  ),
                  actionLink(
                    repo.isSample ? 'Manage sharing' : 'Copy itinerary',
                    () => context.push('/trip/${trip.id}/sharing'),
                  ),
                ),
              ],
            ),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                CoastalText(
                  'Trip settings',
                  style: Theme.of(context).textTheme.headlineSmall,
                ),
                const SizedBox(height: 12),
                coastField(
                  'Trip name',
                  name,
                  validate: requiredText,
                  maxLength: 120,
                  readOnly: trip.archived,
                ),
                Split(
                  CalendarField(
                    'Start date',
                    start,
                    trip.archived
                        ? null
                        : (value) => setState(() {
                            final span = end.difference(start);
                            start = value;
                            end = value.add(span);
                          }),
                  ),
                  CalendarField(
                    'End date',
                    end,
                    trip.archived
                        ? null
                        : (value) => setState(() => end = value),
                    minimum: start,
                  ),
                  breakpoint: 400,
                  gap: 12,
                ),
                coastSelect<String>(
                  'Trip time zone',
                  zone,
                  {for (final value in CoastalFixtures.zones) value: value},
                  trip.archived
                      ? null
                      : (value) => setState(() => zone = value),
                ),
                coastSelect<String>(
                  'Travel pace',
                  pace,
                  const {
                    'Relaxed': 'Relaxed',
                    'Balanced': 'Balanced',
                    'Full days': 'Full days',
                  },
                  trip.archived
                      ? null
                      : (value) => setState(() => pace = value),
                  localizeChoices: true,
                ),
                if (error != null)
                  CoastalText(
                    error!,
                    style: TextStyle(color: scheme(context).error),
                  ),
                primary(
                  'Save details',
                  trip.archived ? null : () => save(trip),
                ),
                Section(
                  coastalLabel(context, 'Manage trip'),
                  Wrap(
                    spacing: 8,
                    children: [
                      OutlinedButton(
                        onPressed: () => toggleArchive(trip),
                        child: CoastalText(
                          trip.archived ? 'Restore trip' : 'Archive trip',
                        ),
                      ),
                      TextButton(
                        onPressed: () async {
                          if (await confirm(
                                context,
                                'Delete this demo trip?',
                                'This removes the itinerary and its shared access from the session.',
                                'Delete trip',
                              ) &&
                              context.mounted) {
                            repo.deleteTrip(trip.id);
                            context.go('/trips');
                            notice(context, 'Demo trip deleted');
                          }
                        },
                        child: const CoastalText('Delete trip'),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            gap: 30,
          ),
        ),
      ],
    );
  }
}
