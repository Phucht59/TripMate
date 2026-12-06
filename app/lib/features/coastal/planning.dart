part of 'app.dart';

bool tripActive(CoastalTrip trip, DateTime today) =>
    !trip.archived && !today.isBefore(trip.start) && !today.isAfter(trip.end);

class TripsPage extends StatefulWidget {
  const TripsPage({super.key});
  @override
  State<TripsPage> createState() => _TripsPageState();
}

class _TripsPageState extends State<TripsPage> {
  String tab = 'All trips';
  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    final available = repo.offline
        ? repo.preparedTrips.toList()
        : repo.ownTrips;
    if (repo.offline && available.isEmpty) {
      return offlineItineraryUnavailable(context, 'No prepared trips yet');
    }
    final current = available
        .where((trip) => tripActive(trip, repo.today))
        .toList();
    final upcoming = available
        .where((trip) => !trip.archived && trip.start.isAfter(repo.today))
        .toList();
    final completed = available
        .where((trip) => trip.archived || trip.end.isBefore(repo.today))
        .toList();
    final groups = {
      'Upcoming': upcoming,
      'Completed': completed,
      if (repo.isSample && !repo.offline) 'Shared with me': repo.sharedTrips,
    };
    final activeTab = groups.containsKey(tab) ? tab : 'All trips';
    Widget tripTile(CoastalTrip trip) => Tile(
      title: trip.name,
      meta: '${tripDates(context, trip)} · ${trip.destination}',
      photo: trip.photo,
      onOpen: () => context.push('/trip/${trip.id}'),
    );
    return Frame(
      'trips',
      children: [
        PageHeading(
          coastalLabel(context, 'My trips'),
          subtitle: coastalLabel(
            context,
            repo.offline
                ? 'Prepared copies are available to view.'
                : 'Your plans and memories, in one place.',
          ),
          action: repo.offline
              ? actionLink('See prepared trips', () => context.go('/downloads'))
              : primary(
                  'New trip',
                  () => context.push('/create-trip'),
                  icon: Icons.add,
                ),
        ),
        CoastalTabs(
          ['All trips', ...groups.keys],
          activeTab,
          (value) => setState(() => tab = value),
        ),
        _TabBody(
          activeTab,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (activeTab == 'All trips' && current.isNotEmpty)
                Section(
                  coastalLabel(context, 'In progress'),
                  Column(
                    children: [
                      for (final trip in current)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 13),
                          child: EditorialFeature(
                            title: trip.name,
                            photo: trip.photo,
                            reverse: true,
                            kicker: coastalLabel(
                              context,
                              'Your current journey',
                            ),
                            copy: tripDates(context, trip),
                            height: 220,
                            actions: [
                              FilledButton(
                                style: FilledButton.styleFrom(
                                  backgroundColor: Colors.white,
                                  foregroundColor: Coastal.petrol,
                                ),
                                onPressed: () =>
                                    context.push('/trip/${trip.id}'),
                                child: const CoastalText('Open itinerary'),
                              ),
                              if (!repo.offline)
                                TextButton(
                                  style: TextButton.styleFrom(
                                    foregroundColor: Colors.white,
                                  ),
                                  onPressed: () =>
                                      context.push('/trip/${trip.id}/settings'),
                                  child: const CoastalText('Trip settings'),
                                ),
                            ],
                          ),
                        ),
                    ],
                  ),
                ),
              for (final group in groups.entries)
                if (activeTab == group.key ||
                    (activeTab == 'All trips' && group.value.isNotEmpty))
                  Section(
                    coastalLabel(
                      context,
                      group.key == 'Upcoming' ? 'Upcoming trips' : group.key,
                    ),
                    group.value.isEmpty
                        ? CoastalState(
                            Icons.luggage_outlined,
                            'Nothing here yet',
                            message: group.key == 'Shared with me'
                                ? 'Trips shared by other demo travelers appear here.'
                                : null,
                          )
                        : PhotoGrid([
                            for (final trip in group.value) tripTile(trip),
                          ]),
                  ),
              if (activeTab == 'All trips' &&
                  available.isEmpty &&
                  repo.sharedTrips.isEmpty)
                Section(
                  coastalLabel(context, 'Start a trip'),
                  CoastalState(
                    Icons.map_outlined,
                    'Your plans start here',
                    action: primary(
                      'Create your first trip',
                      () => context.push('/create-trip'),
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

enum TripSource { scratch, guide, saved }

class CreateTripPage extends StatefulWidget {
  const CreateTripPage({
    this.guide,
    this.fromSaved = false,
    this.initialPlace,
    super.key,
  });
  final String? guide, initialPlace;
  final bool fromSaved;
  @override
  State<CreateTripPage> createState() => _CreateTripPageState();
}

class _CreateTripPageState extends State<CreateTripPage> {
  final form = GlobalKey<FormState>();
  final name = TextEditingController();
  final destination = TextEditingController(text: 'Singapore');
  late TripSource source = widget.guide != null
      ? TripSource.guide
      : widget.fromSaved || widget.initialPlace != null
      ? TripSource.saved
      : TripSource.scratch;
  late String selectedGuide;
  late DateTime start, end;
  String zone = 'Asia/Singapore';
  bool review = false;
  String? error;
  final selectedPlaces = <String>{};
  bool initialized = false;
  bool _created = false;
  _CoastalAppState? _app;
  late final (String, String, TripSource, String, DateTime, DateTime, String)
  _defaultDetails;
  late final Set<String> _defaultPlaces;

  (String, String, TripSource, String, DateTime, DateTime, String)
  get _draftDetails => (
    name.text.trim(),
    destination.text.trim(),
    source,
    selectedGuide,
    start,
    end,
    zone,
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (initialized) return;
    initialized = true;
    _app = context.findAncestorStateOfType<_CoastalAppState>();
    _app?.tripCreators.add(this);
    final repo = demo(context);
    selectedGuide = widget.guide ?? repo.guides.first.id;
    start = repo.today;
    end = start.add(
      Duration(
        days: widget.guide == null
            ? 2
            : (repo.guide(selectedGuide)?.days.length ?? 1) - 1,
      ),
    );
    if (source == TripSource.guide) {
      name.text = repo.guide(selectedGuide)?.title ?? '';
    }
    if (repo.place(widget.initialPlace) case final place?) {
      selectedPlaces.add(place.id);
    } else {
      selectedPlaces.addAll(
        repo.saved
            .where((key) => key.kind == ContentKind.place)
            .map((key) => key.id),
      );
    }
    _defaultDetails = _draftDetails;
    _defaultPlaces = Set.of(selectedPlaces);
  }

  @override
  void dispose() {
    _app?.tripCreators.remove(this);
    name.dispose();
    destination.dispose();
    super.dispose();
  }

  Future<bool> discardBeforeLeaving() async {
    if (!initialized || _created) return true;
    if (_draftDetails == _defaultDetails &&
        setEquals(selectedPlaces, _defaultPlaces)) {
      return true;
    }
    return confirm(
      context,
      'Discard this trip draft?',
      'Your trip hasn’t been created. The details you entered will be lost.',
      'Discard changes',
    );
  }

  Iterable<Place> _availablePlaces(CoastalDemoRepository repo) =>
      repo.places.where(
        (item) =>
            item.id == widget.initialPlace || repo.saved.contains(item.key),
      );

  Iterable<Place> _chosenPlaces(CoastalDemoRepository repo) =>
      _availablePlaces(repo)
          .where((place) => selectedPlaces.contains(place.id));

  int get dayCount => end.difference(start).inDays + 1;
  void changeStart(DateTime value) => setState(() {
    final count = dayCount;
    start = value;
    end = start.add(Duration(days: count - 1));
  });

  void reviewDetails() {
    if (!form.currentState!.validate()) return;
    final repo = demo(context);
    final guide = repo.guide(selectedGuide);
    final message = dayCount > 14
        ? 'Choose a date range of up to 14 days.'
        : source == TripSource.guide &&
              (guide == null || dayCount < guide.days.length)
        ? 'Choose enough days for the selected guide.'
        : source == TripSource.saved && _chosenPlaces(repo).isEmpty
        ? 'Select at least one saved place.'
        : null;
    setState(() {
      error = message;
      review = message == null;
    });
  }

  void create() {
    if (_created) return;
    final repo = demo(context);
    final guide = source == TripSource.guide ? repo.guide(selectedGuide) : null;
    final chosenPlaces = _chosenPlaces(repo);
    if (source == TripSource.saved && chosenPlaces.isEmpty) {
      setState(() {
        error = 'Select at least one saved place.';
        review = false;
      });
      return;
    }
    final trip = CoastalTrip(
      id: repo.nextId('trip'),
      owner: repo.account!,
      name: name.text.trim(),
      destination: destination.text.trim(),
      start: start,
      end: end,
      zone: zone,
      photo:
          guide?.photo ??
          (destination.text.trim().toLowerCase() == 'singapore' ? 'bay' : ''),
      sourceGuide: guide?.id,
      days: List.generate(
        dayCount,
        (index) => guide != null && index < guide.days.length
            ? [
                for (final item in guide.days[index])
                  Activity(
                    repo.nextId('activity'),
                    item.title,
                    minute: item.minute,
                    duration: item.duration,
                    placeId: item.placeId,
                  ),
              ]
            : const [],
      ),
      unscheduled: [
        if (source == TripSource.saved)
          for (final place in chosenPlaces)
            Activity(
              repo.nextId('activity'),
              place.title,
              placeId: place.id,
              duration: place.duration ?? 60,
            ),
      ],
    );
    _created = true;
    repo.saveTrip(trip);
    final planner = '/trip/${trip.id}';
    context.go(
      source == TripSource.saved ? '$planner?day=unscheduled' : planner,
    );
    notice(
      context,
      repo.isSample
          ? 'Trip created in the sample workspace'
          : 'Trip added to your workspace',
    );
  }

  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    final guide = repo.guide(selectedGuide);
    if (repo.offline) {
      return offlineItineraryUnavailable(context, 'Reconnect to create a trip');
    }
    final tripPlaces = _availablePlaces(repo);
    void chooseSource(TripSource value) => setState(() {
      source = value;
      error = null;
      if (value == TripSource.guide && guide != null) {
        if (name.text.isEmpty) name.text = guide.title;
        if (dayCount < guide.days.length) {
          end = start.add(Duration(days: guide.days.length - 1));
        }
      }
    });

    return Frame(
      'create-trip',
      maxWidth: 1070,
      children: [
        if (review) ...[
          PageHeading(
            coastalLabel(context, 'Review your trip'),
            editorial: true,
            parent: 'Edit details',
            onBack: () => setState(() => review = false),
          ),
          CoastalState(
            Icons.luggage_outlined,
            name.text.trim(),
            message:
                '${destination.text.trim()} · ${dateText(context, start)} – ${dateText(context, end)} · $zone',
          ),
          if (source == TripSource.guide && guide != null)
            Section(
              coastalLabel(
                context,
                'From {guide}',
              ).replaceFirst('{guide}', guide.title),
              Column(
                children: [
                  for (final (index, day) in guide.days.indexed)
                    ListTile(
                      title: Text(plannerDayLabel(context, index)),
                      subtitle: Text(day.map((item) => item.title).join(' · ')),
                    ),
                ],
              ),
            ),
          if (source == TripSource.saved)
            Section(
              coastalLabel(
                context,
                widget.initialPlace == null ? 'Saved places' : 'Places to plan',
              ),
              Column(
                children: [
                  for (final place in _chosenPlaces(repo))
                    ListTile(
                      title: Text(place.title),
                      subtitle: const CoastalText('Unscheduled'),
                    ),
                ],
              ),
            ),
          const SizedBox(height: 14),
          Wrap(
            spacing: 8,
            children: [
              OutlinedButton(
                onPressed: () => backOr(context, '/trips'),
                child: const CoastalText('Cancel'),
              ),
              primary(
                repo.isSample ? 'Create demo trip' : 'Create trip',
                create,
              ),
            ],
          ),
        ] else
          Split(
            LayoutBuilder(
              builder: (context, constraints) {
                final compact = MediaQuery.sizeOf(context).width < 760;
                return ClipRRect(
                  borderRadius: BorderRadius.circular(16),
                  child: Stack(
                    alignment: Alignment.bottomLeft,
                    children: [
                      CoastPhoto(
                        'bay',
                        height: compact ? 142 : 520,
                        radius: 0,
                        label: 'Marina Bay waterfront, Singapore',
                      ),
                      Positioned(
                        left: 0,
                        right: 0,
                        bottom: 0,
                        child: DecoratedBox(
                          decoration: const BoxDecoration(
                            gradient: LinearGradient(
                              begin: Alignment.topCenter,
                              end: Alignment.bottomCenter,
                              colors: [Colors.transparent, Color(0xd014302e)],
                            ),
                          ),
                          child: Padding(
                            padding: EdgeInsets.fromLTRB(
                              22,
                              34,
                              20,
                              compact ? 15 : 26,
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Text(
                                  'Marina Bay',
                                  style: TextStyle(color: Colors.white),
                                ),
                                Text(
                                  'Singapore',
                                  style: Theme.of(context)
                                      .textTheme
                                      .displaySmall!
                                      .copyWith(
                                        color: Colors.white,
                                        fontSize: 38,
                                      ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                );
              },
            ),
            Form(
              key: form,
              autovalidateMode: AutovalidateMode.onUserInteraction,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  PageHeading(
                    coastalLabel(context, 'Create a trip'),
                    editorial: true,
                    parent: 'My trips',
                    onBack: () => backOr(context, '/trips'),
                  ),
                  coastField(
                    'Trip name',
                    name,
                    validate: requiredText,
                    maxLength: 120,
                  ),
                  coastField(
                    'Destination',
                    destination,
                    validate: requiredText,
                    maxLength: 80,
                  ),
                  Split(
                    CalendarField('Start date', start, changeStart),
                    CalendarField(
                      'End date',
                      end,
                      (value) => setState(() => end = value),
                      minimum: start,
                    ),
                    breakpoint: 410,
                    gap: 12,
                  ),
                  coastSelect('Time zone', zone, {
                    for (final zone in CoastalFixtures.zones) zone: zone,
                  }, (value) => setState(() => zone = value)),
                  coastSelect(
                    'Starting point',
                    source,
                    {
                      TripSource.scratch: 'Start from scratch',
                      TripSource.guide: 'Use a travel guide',
                      TripSource.saved: widget.initialPlace == null
                          ? 'Start from saved places'
                          : 'Start from this place',
                    },
                    chooseSource,
                    localizeChoices: true,
                  ),
                  if (source == TripSource.guide)
                    coastSelect(
                      'Travel guide',
                      guide?.id ?? repo.guides.first.id,
                      {for (final guide in repo.guides) guide.id: guide.title},
                      (value) => setState(() {
                        selectedGuide = value;
                        final count = repo.guide(value)!.days.length;
                        if (dayCount < count) {
                          end = start.add(Duration(days: count - 1));
                        }
                      }),
                    ),
                  if (source == TripSource.saved)
                    for (final place in tripPlaces)
                      CheckboxListTile(
                        contentPadding: EdgeInsets.zero,
                        title: Text(place.title),
                        value: selectedPlaces.contains(place.id),
                        onChanged: (checked) => setState(() {
                          if (checked == true) {
                            selectedPlaces.add(place.id);
                          } else {
                            selectedPlaces.remove(place.id);
                          }
                        }),
                      ),
                  if (source == TripSource.saved && tripPlaces.isEmpty)
                    actionLink(
                      'Find places to save',
                      () => context.push('/explore'),
                    ),
                  if (error != null)
                    CoastalText(
                      error!,
                      style: TextStyle(color: scheme(context).error),
                    ),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 8,
                    children: [
                      OutlinedButton(
                        onPressed: () => backOr(context, '/trips'),
                        child: const CoastalText('Cancel'),
                      ),
                      primary('Review trip', reviewDetails),
                    ],
                  ),
                ],
              ),
            ),
            gap: 42,
            breakpoint: 735,
          ),
      ],
    );
  }
}

class PlannerPage extends StatefulWidget {
  const PlannerPage(
    this.id, {
    this.initialPlace,
    this.initialActivity,
    this.openUnscheduled = false,
    this.viewPreparedCopy = false,
    super.key,
  });
  final String id;
  final String? initialPlace, initialActivity;
  final bool openUnscheduled, viewPreparedCopy;
  @override
  State<PlannerPage> createState() => _PlannerPageState();
}

class _PlannerPageState extends State<PlannerPage> {
  CoastalTrip? draft;
  late int? day = widget.openUnscheduled ? null : 0;
  bool placesOpen = true;
  bool calendarOpen = false;
  bool initial = true;
  _CoastalAppState? preview;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!initial) return;
    initial = false;
    preview = context.findAncestorStateOfType<_CoastalAppState>();
    preview?.planners.putIfAbsent(widget.id, () => []).add(this);
    final repo = demo(context);
    final trip = repo.trip(widget.id);
    if (trip == null ||
        !repo.owns(widget.id) ||
        trip.archived ||
        repo.offline ||
        widget.viewPreparedCopy) {
      return;
    }
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      if (widget.initialPlace case final id?) {
        edit(trip, place: repo.place(id));
      } else if (widget.initialActivity case final id?) {
        for (final (index, entries) in trip.days.indexed) {
          final item = entries.where((item) => item.id == id).firstOrNull;
          if (item != null) {
            setState(() => day = index);
            edit(trip, existing: item);
            return;
          }
        }
      }
    });
  }

  Future<void> edit(
    CoastalTrip trip, {
    Activity? existing,
    Place? place,
  }) async {
    final result = await openDrawer<ActivityEdit>(
      context,
      existing == null ? 'Add activity' : 'Edit activity',
      ActivityDrawer(trip: trip, day: day, existing: existing, place: place),
    );
    if (!mounted || result == null) return;
    final dayLists = [
      for (final list in trip.days) [...list],
    ];
    final unscheduled = [...trip.unscheduled];
    List<Activity> at(int? index) =>
        index == null ? unscheduled : dayLists[index];
    final oldIndex = existing == null
        ? -1
        : at(day).indexWhere((item) => item.id == existing.id);
    if (oldIndex >= 0) at(day).removeAt(oldIndex);
    if (result.activity case final activity?) {
      final list = at(result.day);
      if (oldIndex >= 0 && result.day == day) {
        list.insert(oldIndex, activity);
      } else {
        list.add(activity);
      }
    }
    setState(() {
      draft = trip.copyWith(days: dayLists, unscheduled: unscheduled);
      day = result.day;
    });
    notice(
      context,
      result.activity == null
          ? 'Activity removed from draft'
          : existing != null
          ? 'Activity updated in your draft'
          : 'Activity added to your draft',
    );
  }

  @override
  void dispose() {
    final pages = preview?.planners[widget.id];
    pages?.remove(this);
    if (pages?.isEmpty == true) preview?.planners.remove(widget.id);
    super.dispose();
  }

  void reorder(CoastalTrip trip, int oldIndex, int newIndex) {
    final items = [...trip.items(day)];
    items.insert(newIndex, items.removeAt(oldIndex));
    final days = [...trip.days];
    if (day != null) days[day!] = items;
    setState(
      () => draft = trip.copyWith(
        days: days,
        unscheduled: day == null ? items : null,
      ),
    );
  }

  Widget dragPreview(Widget child, int _, Animation<double> progress) {
    Widget card(double elevation) => Material(
      color: selection(context),
      elevation: elevation,
      animationDuration: Duration.zero,
      child: child,
    );
    if (MediaQuery.disableAnimationsOf(context)) return card(0);
    return AnimatedBuilder(
      animation: progress,
      builder: (_, _) =>
          card(4 * CoastalMotion.curve.transform(progress.value)),
    );
  }

  Future<bool> discardBeforeLeaving() async {
    if (draft == null) return true;
    final discard = await confirm(
      context,
      'Discard itinerary edits?',
      'Your last saved itinerary will be kept.',
      'Discard changes',
    );
    if (!mounted || !discard) return false;
    setState(() => draft = null);
    return true;
  }

  Future<void> openTripDetails(String route) async {
    if (await discardBeforeLeaving() && mounted) {
      context.push('/trip/${widget.id}/$route');
    }
  }

  void _addDay(CoastalTrip trip) {
    setState(() {
      draft = trip.copyWith(
        end: trip.end.add(const Duration(days: 1)),
        days: [...trip.days, []],
      );
      day = trip.days.length;
    });
  }

  Widget _activityRow(
    BuildContext context,
    CoastalTrip trip,
    Activity item,
    int index,
    int count,
    bool editable,
    double width,
  ) {
    final repo = demo(context);
    final place = repo.place(item.placeId);
    final isViewer = !repo.owns(trip.id);
    final compact = width < 480;
    final metadata = [
      if (item.duration > 0) durationText(context, item.duration),
      if (item.status != ActivityStatus.planned)
        activityStatusLabel(context, item.status),
      if (isViewer && place != null && place.address.isNotEmpty) place.address,
    ].join(' · ');
    return Container(
      key: ValueKey(item.id),
      padding: EdgeInsets.symmetric(
        horizontal: compact ? 12 : 18,
        vertical: 10,
      ),
      decoration: BoxDecoration(
        border: index + 1 == count
            ? null
            : Border(bottom: BorderSide(color: line(context))),
      ),
      child: Row(
        children: [
          SizedBox(
            width: compact ? 58 : 76,
            child: Text(
              clockText(context, item.minute),
              style: item.minute == null
                  ? Theme.of(context).textTheme.bodySmall
                  : Theme.of(context).textTheme.labelLarge
                        ?.merge(Coastal.clock),
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: InkWell(
              onTap: editable
                  ? () => edit(trip, existing: item)
                  : isViewer && place != null
                  ? () => openContent(context, place.key)
                  : null,
              borderRadius: BorderRadius.circular(10),
              child: Row(
                children: [
                  if (!compact && place != null && place.photo.isNotEmpty) ...[
                    SizedBox(
                      width: 48,
                      child: CoastPhoto(
                        place.photo,
                        height: 44,
                        small: true,
                        radius: 8,
                      ),
                    ),
                    const SizedBox(width: 11),
                  ],
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 4),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            item.title,
                            style: Theme.of(context).textTheme.titleMedium,
                          ),
                          if (metadata.isNotEmpty) ...[
                            const SizedBox(height: 3),
                            Text(
                              metadata,
                              style: Theme.of(context).textTheme.bodySmall,
                            ),
                          ],
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          if (editable) ...[
            PopupMenuButton<String>(
              tooltip: coastalLabel(
                context,
                'Actions for {activity}',
              ).replaceFirst('{activity}', item.title),
              popUpAnimationStyle: CoastalMotion.popoverStyle(context),
              onSelected: (value) {
                switch (value) {
                  case 'up':
                    reorder(trip, index, index - 1);
                  case 'down':
                    reorder(trip, index, index + 1);
                  default:
                    edit(trip, existing: item);
                }
              },
              itemBuilder: (_) => [
                const PopupMenuItem(
                  value: 'edit',
                  child: CoastalText('Edit or move to another day'),
                ),
                if (index > 0)
                  const PopupMenuItem(
                    value: 'up',
                    child: CoastalText('Move up'),
                  ),
                if (index + 1 < count)
                  const PopupMenuItem(
                    value: 'down',
                    child: CoastalText('Move down'),
                  ),
              ],
            ),
            if (!compact && count > 1)
              ReorderableDragStartListener(
                index: index,
                child: Tooltip(
                  message: coastalLabel(context, 'Drag to reorder'),
                  child: const Padding(
                    padding: EdgeInsets.all(8),
                    child: Icon(Icons.drag_indicator, size: 20),
                  ),
                ),
              ),
          ],
        ],
      ),
    );
  }

  Widget _contextPanel(
    BuildContext context,
    CoastalTrip trip,
    int? activeDay,
    List<Place> available,
    bool editable,
  ) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      if (calendarOpen)
        Container(
          margin: const EdgeInsets.only(bottom: 12),
          decoration: BoxDecoration(
            border: Border.all(color: line(context)),
            borderRadius: BorderRadius.circular(14),
          ),
          child: SizedBox(
            height: 298,
            child: CalendarDatePicker(
              key: ValueKey(activeDay),
              initialDate: trip.date(activeDay ?? 0),
              firstDate: trip.start,
              lastDate: trip.end,
              onDateChanged: (date) => setState(
                () => day = DateTime.utc(
                  date.year,
                  date.month,
                  date.day,
                ).difference(trip.start).inDays,
              ),
            ),
          ),
        ),
      if (editable && placesOpen)
        Container(
          padding: const EdgeInsets.fromLTRB(15, 10, 12, 14),
          decoration: BoxDecoration(
            color: paper(context),
            borderRadius: BorderRadius.circular(14),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: CoastalText(
                      'Saved places',
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                  ),
                  IconButton(
                    tooltip: coastalLabel(context, 'Hide saved places'),
                    onPressed: () => setState(() => placesOpen = false),
                    icon: const Icon(Icons.close, size: 18),
                  ),
                ],
              ),
              if (available.isEmpty)
                Padding(
                  padding: const EdgeInsets.only(bottom: 3),
                  child: CoastalText(
                    demo(context).saved
                            .any((key) => key.kind == ContentKind.place)
                        ? 'Your saved places are already on this day.'
                        : 'Save places in Explore to add them from here.',
                    style: Theme.of(context).textTheme.bodySmall,
                  ),
                )
              else
                for (final place in available.take(4))
                  Material(
                    color: Colors.transparent,
                    child: ListTile(
                      contentPadding: EdgeInsets.zero,
                      onTap: () => edit(trip, place: place),
                      leading: place.photo.isEmpty
                          ? const Icon(Icons.place_outlined)
                          : SizedBox(
                              width: 43,
                              child: CoastPhoto(
                                place.photo,
                                height: 40,
                                small: true,
                                radius: 8,
                              ),
                            ),
                      title: Text(
                        place.title,
                        style: Theme.of(context).textTheme.titleMedium,
                      ),
                      trailing: const Icon(Icons.add, size: 17),
                    ),
                  ),
              actionLink('Open Saved', () => context.push('/saved')),
            ],
          ),
        ),
    ],
  );

  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    final current = repo.trip(widget.id);
    if (current == null) {
      return unavailable(
        context,
        '/trips',
        title: 'You don’t have access to this trip',
      );
    }
    final readCopy = repo.offline || widget.viewPreparedCopy;
    final trip = readCopy ? repo.preparedTrip(widget.id) : draft ?? current;
    if (trip == null) {
      return offlineItineraryUnavailable(
        context,
        'This itinerary isn’t available offline',
      );
    }
    final owner = repo.owns(trip.id);
    final editable = owner && !trip.archived && !readCopy;
    if (!owner && day == null) day = 0;
    final activeDay = day != null && day! >= trip.days.length
        ? trip.days.length - 1
        : day;
    day = activeDay;
    final items = trip.items(activeDay);
    final used = items.map((item) => item.placeId).toSet();
    final saved = repo.places
        .where(
          (place) => repo.saved.contains(place.key) && !used.contains(place.id),
        )
        .toList();
    final showPanel = calendarOpen || editable && placesOpen;
    final name = activeDay == null
        ? coastalLabel(context, 'Unscheduled activities')
        : coastalLabel(
            context,
            'Day {number} · Itinerary',
          ).replaceFirst('{number}', '${activeDay + 1}');

    return Frame(
      'planner-${trip.id}',
      children: [
        Align(
          alignment: Alignment.centerLeft,
          child: TextButton.icon(
            onPressed: () => backOr(context, '/trips'),
            icon: const Icon(Icons.arrow_back, size: 17),
            label: const CoastalText('My trips'),
          ),
        ),
        const SizedBox(height: 8),
        Row(
          children: [
            if (trip.photo.isNotEmpty) ...[
              SizedBox(
                width: 70,
                child: CoastPhoto(trip.photo, height: 62, small: true),
              ),
              const SizedBox(width: 13),
            ],
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Semantics(
                    header: true,
                    child: Text(
                      trip.name,
                      style: Theme.of(context).textTheme.headlineSmall,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    '${tripDates(context, trip)} · ${trip.destination}',
                    style: Theme.of(context).textTheme.bodySmall,
                  ),
                  if (trip.archived || !owner || readCopy)
                    CoastalText(
                      readCopy
                          ? 'Prepared copy · view only'
                          : trip.archived
                          ? 'Archived'
                          : 'Shared · view only',
                      style: Theme.of(context).textTheme.bodySmall,
                    ),
                ],
              ),
            ),
            if (owner && !readCopy && repo.isSample)
              IconButton(
                tooltip: coastalLabel(context, 'Share trip'),
                icon: const Icon(Icons.person_add_alt_1_outlined, size: 20),
                onPressed: () => openTripDetails('sharing'),
              ),
            if (owner && !readCopy)
              PopupMenuButton<String>(
                tooltip: coastalLabel(context, 'Trip actions'),
                popUpAnimationStyle: CoastalMotion.popoverStyle(context),
                onSelected: openTripDetails,
                itemBuilder: (_) => [
                  const PopupMenuItem(
                    value: 'settings',
                    child: CoastalText('Notes & settings'),
                  ),
                  PopupMenuItem(
                    value: 'sharing',
                    child: CoastalText(
                      repo.isSample ? 'Sharing & access' : 'Copy itinerary',
                    ),
                  ),
                ],
              ),
          ],
        ),
        const SizedBox(height: 16),
        const Divider(height: 1),
        const SizedBox(height: 12),
        Wrap(
          spacing: 8,
          runSpacing: 3,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            for (final (index, _) in trip.days.indexed)
              ChoiceChip(
                chipAnimationStyle: CoastalMotion.chipStyle(context),
                label: Text(plannerDayLabel(context, index)),
                selected: day == index,
                onSelected: (_) => setState(() => day = index),
              ),
            if (owner)
              ChoiceChip(
                chipAnimationStyle: CoastalMotion.chipStyle(context),
                label: const CoastalText('Unscheduled'),
                selected: day == null,
                onSelected: (_) => setState(() => day = null),
              ),
            if (editable)
              TextButton.icon(
                onPressed: trip.dayCount < 14 ? () => _addDay(trip) : null,
                icon: const Icon(Icons.add, size: 17),
                label: const CoastalText('Add day'),
              ),
            IconButton(
              tooltip: coastalLabel(
                context,
                calendarOpen ? 'Hide calendar' : 'Calendar',
              ),
              isSelected: calendarOpen,
              onPressed: () => setState(() => calendarOpen = !calendarOpen),
              icon: const Icon(Icons.calendar_month_outlined),
            ),
            if (editable && !placesOpen)
              IconButton(
                tooltip: coastalLabel(context, 'Show saved places'),
                onPressed: () => setState(() => placesOpen = true),
                icon: const Icon(Icons.bookmark_border),
              ),
          ],
        ),
        const SizedBox(height: 13),
        if (draft != null && editable) ...[
          Container(
            padding: const EdgeInsets.all(9),
            color: selection(context),
            child: Wrap(
              spacing: 9,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                const CoastalText('Unsaved itinerary changes'),
                primary('Save changes', () {
                  repo.saveTrip(draft!);
                  setState(() => draft = null);
                  notice(
                    context,
                    repo.storageAvailable
                        ? 'Itinerary saved'
                        : 'Itinerary kept in this tab',
                  );
                }),
                TextButton(
                  onPressed: discardBeforeLeaving,
                  child: const CoastalText('Discard'),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
        ],
        LayoutBuilder(
          builder: (context, box) {
            final timeline = Container(
              decoration: BoxDecoration(
                border: Border.all(color: line(context)),
                borderRadius: BorderRadius.circular(14),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 14, 16, 12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Eyebrow(
                          activeDay == null
                              ? coastalLabel(context, 'Flexible plans')
                              : dateText(context, trip.date(activeDay)),
                        ),
                        const SizedBox(height: 4),
                        Row(
                          children: [
                            Expanded(
                              child: Semantics(
                                header: true,
                                child: Text(
                                  name,
                                  style: Theme.of(context).textTheme.titleLarge,
                                ),
                              ),
                            ),
                            if (editable)
                              primary(
                                'Add activity',
                                () => edit(trip),
                                icon: Icons.add,
                              ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  Divider(height: 1, color: line(context)),
                  LayoutBuilder(
                    builder: (context, column) => AnimatedSize(
                      alignment: Alignment.topCenter,
                      duration: durationOf(context, CoastalMotion.toggle),
                      curve: CoastalMotion.curve,
                      child: AnimatedSwitcher(
                        duration: durationOf(context, CoastalMotion.toggle),
                        switchInCurve: CoastalMotion.curve,
                        switchOutCurve: CoastalMotion.curve.flipped,
                        layoutBuilder: _motionLayers,
                        child: items.isEmpty
                            ? Padding(
                                key: ValueKey((activeDay, 0)),
                                padding: const EdgeInsets.all(18),
                                child: CoastalText(
                                  editable
                                      ? 'No stops yet. Add a place or a custom activity.'
                                      : 'No stops planned.',
                                  style: Theme.of(context).textTheme.bodySmall,
                                ),
                              )
                            : ReorderableListView.builder(
                                key: ValueKey(activeDay),
                                shrinkWrap: true,
                                physics: const NeverScrollableScrollPhysics(),
                                buildDefaultDragHandles: false,
                                proxyDecorator: dragPreview,
                                itemCount: items.length,
                                onReorderItem: (oldIndex, newIndex) =>
                                    reorder(trip, oldIndex, newIndex),
                                itemBuilder: (context, index) => _activityRow(
                                  context,
                                  trip,
                                  items[index],
                                  index,
                                  items.length,
                                  editable,
                                  column.maxWidth,
                                ),
                              ),
                      ),
                    ),
                  ),
                ],
              ),
            );
            if (!showPanel) {
              return Align(
                alignment: Alignment.topLeft,
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 840),
                  child: timeline,
                ),
              );
            }
            final panel = _contextPanel(
              context,
              trip,
              activeDay,
              saved,
              editable,
            );
            return box.maxWidth >= 860
                ? Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(child: timeline),
                      const SizedBox(width: 22),
                      SizedBox(width: 300, child: panel),
                    ],
                  )
                : Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [timeline, const SizedBox(height: 17), panel],
                  );
          },
        ),
      ],
    );
  }
}
