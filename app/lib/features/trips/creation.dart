import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/design.dart';
import '../../app/afterglow.dart';
import '../../app/afterglow_language.dart';
import '../../app/afterglow_navigation.dart';
import '../../app/account.dart';
import '../../app/session_controls.dart';
import '../discovery/afterglow_media.dart';
import '../discovery/afterglow_search.dart';
import '../discovery/repository.dart';
import '../discovery/views.dart';
import 'repository.dart';
import 'unload_guard.dart';

final tripRefreshProvider = NotifierProvider<TripRefresh, int>(TripRefresh.new);
final tripReviewEnabledProvider = Provider<bool>((ref) => afterglowEnabled);
final tripDesktopHeaderProvider = Provider<bool>((ref) => afterglowEnabled);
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
  String? initialDestinationId,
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
        initialDestinationId: pending == null ? initialDestinationId : null,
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
        () => setState(() {
          source = widget.repo.preview(widget.sourceKey);
        }),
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
    AfterglowDates.format(context, date);

class _CreationForm extends ConsumerStatefulWidget {
  const _CreationForm(
    this.repo,
    this.source,
    this.pending, {
    this.initialDestinationId,
  });
  final TripRepository repo;
  final TripSource? source;
  final PendingTrip? pending;
  final String? initialDestinationId;

  @override
  ConsumerState<_CreationForm> createState() => _CreationFormState();
}

class _CreationFormState extends ConsumerState<_CreationForm> {
  String t(String value) => afterglowText(context, value);
  final form = GlobalKey<FormState>();
  late final title = TextEditingController(
    text: draft?.title ?? widget.source?.title ?? '',
  );
  late Future<List<DestinationChoice>> places = switch (destination ??
      widget.source?.destination) {
    final fixed? => Future.value([fixed]),
    null => loadDestinations(),
  };
  DestinationChoice? destination;
  String? zone;
  DateTime? start;
  DateTime? end;
  bool dated = false;
  bool busy = false;
  TripOperation? operation;
  TripDraft? draft;
  TripCommandStatus? status;
  bool reviewing = false;
  bool dateRequired = false;
  bool dirty = false;
  late final TripUnloadGuard unloadGuard;
  GoRouter? observedRouter;
  Uri? originRoute;
  bool handlingNavigation = false;
  bool canceling = false;
  bool exiting = false;

  Future<List<DestinationChoice>> loadDestinations() async {
    final options = await widget.repo.destinations();
    final id = widget.initialDestinationId;
    if (mounted &&
        widget.pending == null &&
        widget.source == null &&
        destination == null &&
        id != null) {
      final matching = options.where((option) => option.id == id).firstOrNull;
      if (matching != null) setState(() => destination = matching);
    }
    return options;
  }

  @override
  void initState() {
    super.initState();
    unloadGuard = TripUnloadGuard(
      () =>
          mounted &&
          ref.read(tripReviewEnabledProvider) &&
          ((dirty && draft == null) ||
              busy ||
              status == TripCommandStatus.unknown),
    );
    destination = widget.source?.destination;
    if (afterglowEnabled &&
        zones.contains(AfterglowAccountPreferences.timeZone.value)) {
      zone = AfterglowAccountPreferences.timeZone.value;
    }
    if (widget.pending case final pending?) {
      operation = pending.operation;
      draft = pending.draft;
      destination = draft!.destination;
      zone = draft!.zone;
      final day = draft!.startDay;
      if (day != null) {
        start = civilDate(day);
        end = civilDate(
          day + (draft!.source?.days.length ?? draft!.dayCount) - 1,
        );
        dated = true;
      }
      status = TripCommandStatus.unknown;
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (observedRouter == null && ref.read(tripReviewEnabledProvider)) {
      observedRouter = GoRouter.of(context);
      originRoute = observedRouter!.routerDelegate.currentConfiguration.uri;
      observedRouter!.routerDelegate.addListener(routeChanged);
    }
  }

  void routeChanged() {
    final router = observedRouter;
    if (!mounted ||
        exiting ||
        router == null ||
        handlingNavigation ||
        router.routerDelegate.currentConfiguration.uri == originRoute) {
      return;
    }
    handlingNavigation = true;
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      if (!mounted || exiting) return;
      if (!busy && status != TripCommandStatus.unknown) await cancel();
      if (mounted && !exiting && originRoute != null) {
        router.go(originRoute.toString());
      }
      handlingNavigation = false;
    });
  }

  @override
  void dispose() {
    observedRouter?.routerDelegate.removeListener(routeChanged);
    unloadGuard.dispose();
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
      if (!reviewing && !(form.currentState?.validate() ?? false)) return;
      if (dated && start == null) {
        if (ref.read(tripReviewEnabledProvider)) {
          setState(() => dateRequired = true);
          return;
        }
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(const SnackBar(content: Text('Choose a start date.')));
        return;
      }
      if (ref.read(tripReviewEnabledProvider) && !reviewing) {
        setState(() => reviewing = true);
        return;
      }
      draft = TripDraft(
        title.text.trim(),
        destination!,
        zone!,
        dated ? civilDay(start!) : null,
        source: widget.source,
        dayCount: dated && widget.source == null
            ? civilDay(end ?? start!) - civilDay(start!) + 1
            : 1,
      );
      operation = widget.repo.newCreation();
    }
    setState(() => busy = true);
    TripCommandStatus result;
    try {
      result = await widget.repo.create(operation!, draft!);
    } catch (_) {
      // The request may have committed before its response was lost.
      result = TripCommandStatus.unknown;
    }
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
      exiting = true;
      ref.read(tripRefreshProvider.notifier).changed();
      Navigator.of(context).pop(operation!.targetId);
    }
  }

  Future<bool> confirmDiscard() async {
    if (dirty && draft == null && ref.read(tripReviewEnabledProvider)) {
      final discard = await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          title: Text(t('Discard trip details?')),
          content: Text(t('Your changes have not been saved.')),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(context).pop(false),
              child: Text(t('Keep editing')),
            ),
            FilledButton(
              onPressed: () => Navigator.of(context).pop(true),
              child: Text(t('Discard changes')),
            ),
          ],
        ),
      );
      if (discard != true || !mounted) return false;
    }
    return mounted;
  }

  Future<bool> cancel() async {
    if (busy || canceling || status == TripCommandStatus.unknown) return false;
    canceling = true;
    if (!await confirmDiscard()) {
      canceling = false;
      return false;
    }
    if (!mounted) return false;
    exiting = true;
    final messenger = ScaffoldMessenger.of(context);
    Navigator.of(context).pop();
    if (draft == null) {
      messenger.showSnackBar(
        const SnackBar(content: Text('Trip creation canceled.')),
      );
    }
    return true;
  }

  Future<void> navigateFromCreation(String route) async {
    final router = GoRouter.of(context);
    final navigator = Navigator.of(context, rootNavigator: true);
    if (!await cancel() || !navigator.mounted) return;
    navigator.popUntil((route) => route.isFirst);
    router.go(route);
  }

  Future<void> signOutFromCreation(VoidCallback signOut) async {
    if (busy || canceling || status == TripCommandStatus.unknown) return;
    canceling = true;
    final discard = await confirmDiscard();
    canceling = false;
    if (discard && mounted) signOut();
  }

  void leaveAndCheckTrips() {
    exiting = true;
    ref.read(tripRefreshProvider.notifier).changed();
    if (ref.read(tripDesktopHeaderProvider)) {
      final router = GoRouter.of(context);
      final navigator = Navigator.of(context, rootNavigator: true);
      navigator.popUntil((route) => route.isFirst);
      router.go('/trips');
    } else {
      Navigator.of(context).pop();
    }
  }

  Widget creationColumns(Widget fields, List<DestinationChoice> options) {
    if (!ref.watch(tripReviewEnabledProvider) || draft != null) return fields;
    final choice = destination ?? (options.length == 1 ? options.first : null);
    final singapore = choice?.name == 'Singapore';
    final theme = Theme.of(context);
    final visual = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        AspectRatio(
          aspectRatio: 1.84,
          child: ClipRRect(
            borderRadius: BorderRadius.circular(14),
            child: Stack(
              fit: StackFit.expand,
              children: [
                if (singapore)
                  SingaporePhoto.marina.image(height: double.infinity)
                else
                  ColoredBox(color: theme.colorScheme.surfaceContainerHighest),
                if (singapore)
                  const DecoratedBox(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        colors: [Color(0xb91f2430), Color(0x001f2430)],
                        begin: Alignment.centerLeft,
                        end: Alignment.centerRight,
                      ),
                    ),
                  ),
                Padding(
                  padding: const EdgeInsets.all(28),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      DecoratedBox(
                        decoration: BoxDecoration(
                          color: theme.colorScheme.secondaryContainer,
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 5,
                          ),
                          child: Text(
                            t('NEW JOURNEY'),
                            style: theme.textTheme.labelSmall?.copyWith(
                              color: theme.colorScheme.onSecondaryContainer,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 12),
                      Text(
                        t(
                          singapore ? 'Singapore awaits.' : 'Your next journey',
                        ),
                        style: theme.textTheme.headlineMedium?.copyWith(
                          fontWeight: FontWeight.w700,
                          color: singapore
                              ? Colors.white
                              : theme.colorScheme.onSurface,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        t('Plan at your own pace.'),
                        style: theme.textTheme.bodyMedium?.copyWith(
                          color: singapore
                              ? Colors.white
                              : theme.colorScheme.onSurface,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        if (singapore) SingaporePhoto.marina.credits(context),
      ],
    );
    return LayoutBuilder(
      builder: (context, constraints) {
        if (constraints.maxWidth < 700) {
          return Column(children: [visual, const SizedBox(height: 20), fields]);
        }
        return Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(child: visual),
            const SizedBox(width: 28),
            Expanded(child: fields),
          ],
        );
      },
    );
  }

  Widget reviewContent(BuildContext context) {
    final theme = Theme.of(context);
    final singapore = destination!.name == 'Singapore';
    final image = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        AspectRatio(
          aspectRatio: 1.73,
          child: singapore
              ? SingaporePhoto.marina.image(height: double.infinity)
              : Container(
                  decoration: BoxDecoration(
                    color: theme.colorScheme.surfaceContainerHighest,
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Icon(
                    Icons.luggage_outlined,
                    size: 48,
                    color: theme.colorScheme.onSurfaceVariant,
                  ),
                ),
        ),
        if (singapore) SingaporePhoto.marina.credits(context),
      ],
    );
    final details = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(title.text.trim(), style: theme.textTheme.titleLarge),
        const SizedBox(height: 6),
        Text(t('New private trip'), style: theme.textTheme.bodySmall),
        const SizedBox(height: 20),
        ListTile(
          contentPadding: EdgeInsets.zero,
          leading: const Icon(Icons.place_outlined),
          title: Text(t('Destination')),
          subtitle: Text(destination!.name),
        ),
        const Divider(),
        ListTile(
          contentPadding: EdgeInsets.zero,
          leading: const Icon(Icons.calendar_today_outlined),
          title: Text(t('Start date')),
          subtitle: Text(dated ? dateLabel(context, start!) : t('Undated')),
        ),
        if (dated) ...[
          const Divider(),
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: const Icon(Icons.event_outlined),
            title: Text(t('End date')),
            subtitle: Text(dateLabel(context, end ?? start!)),
          ),
        ],
        const Divider(),
        ListTile(
          contentPadding: EdgeInsets.zero,
          leading: const Icon(Icons.schedule),
          title: Text(t('Trip timezone')),
          subtitle: Text(zone!),
        ),
        if (widget.source case final source?)
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: const Icon(Icons.menu_book_outlined),
            title: Text(t('Source')),
            subtitle: Text('${source.title} · ${source.version}'),
          ),
        const SizedBox(height: 20),
        Wrap(
          alignment: WrapAlignment.end,
          spacing: 10,
          runSpacing: 10,
          children: [
            OutlinedButton(
              onPressed: busy ? null : () => setState(() => reviewing = false),
              child: Text(t('Back to trip details')),
            ),
            FilledButton.icon(
              onPressed: busy ? null : submit,
              icon: const Icon(Icons.check),
              label: Text(t('Create private trip')),
            ),
          ],
        ),
      ],
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(t('Review your trip'), style: theme.textTheme.headlineLarge),
        const SizedBox(height: 6),
        Text(
          t('Confirm the details before creating your itinerary.'),
          style: theme.textTheme.bodyMedium?.copyWith(
            color: theme.colorScheme.onSurfaceVariant,
          ),
        ),
        const SizedBox(height: 24),
        LayoutBuilder(
          builder: (context, constraints) {
            if (constraints.maxWidth < 700) {
              return Column(
                children: [image, const SizedBox(height: 20), details],
              );
            }
            return Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(child: image),
                const SizedBox(width: 28),
                Expanded(child: details),
              ],
            );
          },
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final locked = draft != null;
    final desktopHeader = ref.watch(tripDesktopHeaderProvider);
    final navigationEnabled = !busy && status != TripCommandStatus.unknown;
    final discovery = ref.watch(discoveryProvider);
    final signOut = SessionControls.maybeOf(context)?.signOut;
    return PopScope(
      canPop:
          !busy &&
          status != TripCommandStatus.unknown &&
          !(dirty && draft == null && ref.watch(tripReviewEnabledProvider)),
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop && !busy && status != TripCommandStatus.unknown) cancel();
      },
      child: Scaffold(
        appBar: desktopHeader
            ? PreferredSize(
                preferredSize: const Size.fromHeight(64),
                child: AfterglowNavigation(
                  enabled: navigationEnabled,
                  index: 2,
                  destinations: const [
                    'Today',
                    'Explore',
                    'Trips',
                    'Community',
                    'Saved',
                  ],
                  onSelect: (index) => navigateFromCreation(
                    const [
                      '/today',
                      '/explore',
                      '/trips',
                      '/community',
                      '/saved',
                    ][index],
                  ),
                  search: discovery == null
                      ? null
                      : AfterglowSearch(
                          discovery,
                          onNavigate: navigateFromCreation,
                          enabled: navigationEnabled,
                        ),
                  create: null,
                  actions: [
                    if (discovery != null)
                      IconButton(
                        tooltip: t('Inbox'),
                        onPressed: navigationEnabled
                            ? () => navigateFromCreation('/inbox')
                            : null,
                        icon: const AfterglowGlyph('message'),
                      ),
                    if (discovery != null && signOut != null)
                      IconButton(
                        tooltip: t('Account'),
                        onPressed: !navigationEnabled
                            ? null
                            : () => openAccount(
                                context,
                                discovery,
                                () => signOutFromCreation(signOut),
                              ),
                        icon: const Icon(Icons.account_circle_outlined),
                      ),
                  ],
                ),
              )
            : AppBar(
                leading: IconButton(
                  icon: const Icon(Icons.close),
                  tooltip: 'Cancel creation',
                  onPressed: busy || status == TripCommandStatus.unknown
                      ? null
                      : cancel,
                ),
                title: const Text('New private trip'),
              ),
        body: PrimaryScrollController.none(
          child: PageFrame(
            maxWidth: ref.watch(tripReviewEnabledProvider) && !locked
                ? 1200
                : 630,
            children: [
              if (desktopHeader)
                Align(
                  alignment: Alignment.centerLeft,
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      IconButton(
                        icon: const Icon(Icons.chevron_left),
                        tooltip: t('Cancel creation'),
                        onPressed: busy || status == TripCommandStatus.unknown
                            ? null
                            : cancel,
                      ),
                      TextButton(
                        onPressed: busy || status == TripCommandStatus.unknown
                            ? null
                            : () => navigateFromCreation('/trips'),
                        child: Text(t('My trips')),
                      ),
                    ],
                  ),
                ),
              if (reviewing && !locked) ...[
                reviewContent(context),
              ] else ...[
                Text(
                  t(
                    desktopHeader && locked
                        ? busy
                              ? 'Creating your trip'
                              : 'Trip request'
                        : ref.watch(tripReviewEnabledProvider) && !locked
                        ? 'Create your trip'
                        : widget.source == null
                        ? 'Start from scratch'
                        : 'Make it yours',
                  ),
                  style: Theme.of(context).textTheme.headlineLarge,
                ),
                if (ref.watch(tripReviewEnabledProvider) && !locked)
                  Text(
                    t('Every journey starts with a small plan.'),
                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                      color: Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                  ),
                if (widget.source case final source?)
                  Text('${source.title} · ${source.kind} ${source.version}'),
                const SizedBox(height: 18),
                loadContent(
                  places,
                  () => setState(() {
                    places = loadDestinations();
                  }),
                  (options) {
                    if (options.isEmpty) {
                      return const StatePanel('Destinations unavailable');
                    }
                    return creationColumns(
                      Form(
                        key: form,
                        autovalidateMode: AutovalidateMode.onUserInteraction,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            TextFormField(
                              controller: title,
                              onChanged: (_) => setState(() => dirty = true),
                              enabled: !locked,
                              maxLength: 120,
                              decoration: InputDecoration(
                                labelText: t('Trip name'),
                              ),
                              validator: (value) =>
                                  (value?.trim().isEmpty ?? true)
                                  ? t('Enter a trip name.')
                                  : null,
                            ),
                            const SizedBox(height: 10),
                            DropdownButtonFormField<String>(
                              initialValue:
                                  destination?.id ?? draft?.destination.id,
                              decoration: InputDecoration(
                                labelText: t('Destination'),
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
                                  : (id) => setState(() {
                                      destination = options.firstWhere(
                                        (option) => option.id == id,
                                      );
                                      dirty = true;
                                    }),
                              validator: (value) => value == null
                                  ? t('Choose a destination.')
                                  : null,
                            ),
                            const SizedBox(height: 12),
                            DropdownButtonFormField<String>(
                              initialValue: zone ?? draft?.zone,
                              decoration: InputDecoration(
                                labelText: t('Trip timezone'),
                              ),
                              isExpanded: true,
                              items: [
                                for (final value in zones)
                                  DropdownMenuItem(
                                    value: value,
                                    child: Text(value),
                                  ),
                              ],
                              onChanged: locked
                                  ? null
                                  : (value) => setState(() {
                                      zone = value;
                                      dirty = true;
                                    }),
                              validator: (value) => value == null
                                  ? t('Choose a timezone.')
                                  : null,
                            ),
                            const SizedBox(height: 12),
                            SwitchListTile(
                              title: Text(t('Set trip dates')),
                              contentPadding: EdgeInsets.zero,
                              subtitle: dated
                                  ? null
                                  : Text(
                                      t('Plan by day without calendar dates.'),
                                    ),
                              value: dated,
                              onChanged: locked
                                  ? null
                                  : (value) => setState(() {
                                      dated = value;
                                      dateRequired = false;
                                      dirty = true;
                                    }),
                            ),
                            if (dated)
                              if (ref.watch(tripReviewEnabledProvider) &&
                                  !locked)
                                _StartDatePicker(
                                  value: start,
                                  onChanged: (value) => setState(() {
                                    start = value;
                                    final first = civilDay(value);
                                    final sourceDays =
                                        widget.source?.days.length;
                                    if (sourceDays != null) {
                                      end = civilDate(first + sourceDays - 1);
                                    } else {
                                      final previous = end == null
                                          ? first
                                          : civilDay(end!);
                                      end = civilDate(
                                        previous.clamp(first, first + 6),
                                      );
                                    }
                                    dateRequired = false;
                                    dirty = true;
                                  }),
                                )
                              else
                                OutlinedButton.icon(
                                  onPressed: locked ? null : selectDate,
                                  icon: const Icon(
                                    Icons.calendar_today_outlined,
                                  ),
                                  label: Text(
                                    start == null
                                        ? 'Choose start date'
                                        : dateLabel(context, start!),
                                  ),
                                ),
                            if (dated &&
                                start != null &&
                                ref.watch(tripReviewEnabledProvider) &&
                                !locked) ...[
                              const SizedBox(height: 8),
                              if (widget.source == null)
                                _StartDatePicker(
                                  value: end ?? start,
                                  label: 'End date',
                                  first: start,
                                  last: civilDate(civilDay(start!) + 6),
                                  onChanged: (value) => setState(() {
                                    end = value;
                                    dirty = true;
                                  }),
                                )
                              else
                                Text(
                                  Localizations.localeOf(context)
                                              .languageCode ==
                                          'vi'
                                      ? 'Ngày về · ${dateLabel(context, end ?? start!)} · ${widget.source!.days.length} ngày từ cẩm nang'
                                      : 'End · ${dateLabel(context, end ?? start!)} · ${widget.source!.days.length} days from source',
                                ),
                            ],
                            if (dated && dateRequired)
                              Padding(
                                padding: const EdgeInsets.only(
                                  top: 6,
                                  left: 12,
                                ),
                                child: Text(
                                  t('Choose a start date.'),
                                  style: Theme.of(context).textTheme.bodySmall
                                      ?.copyWith(
                                        color: Theme.of(context)
                                            .colorScheme
                                            .error,
                                      ),
                                ),
                              ),
                            const SizedBox(height: 16),
                            if (busy) ...[
                              Semantics(
                                liveRegion: true,
                                child: Text(t('Creating trip…')),
                              ),
                              loadingContent(),
                            ],
                            if (status != null &&
                                status != TripCommandStatus.confirmed)
                              tripCommandFeedback(status!, submit, busy: busy),
                            if (!locked && ref.watch(tripReviewEnabledProvider))
                              Wrap(
                                alignment: WrapAlignment.end,
                                spacing: 10,
                                runSpacing: 10,
                                children: [
                                  OutlinedButton(
                                    onPressed: busy ? null : cancel,
                                    child: Text(t('Cancel')),
                                  ),
                                  FilledButton.icon(
                                    onPressed: busy ? null : submit,
                                    icon: const Icon(Icons.chevron_right),
                                    label: Text(t('Review trip')),
                                  ),
                                ],
                              )
                            else if (!locked)
                              FilledButton.icon(
                                onPressed: submit,
                                icon: const Icon(Icons.add),
                                label: Text(
                                  ref.watch(tripReviewEnabledProvider)
                                      ? 'Review trip'
                                      : 'Create private trip',
                                ),
                              ),
                            if (!busy && status == TripCommandStatus.unknown)
                              TextButton(
                                onPressed: leaveAndCheckTrips,
                                child: Text(t('Leave and check Trips')),
                              ),
                            if (!busy &&
                                status != TripCommandStatus.unknown &&
                                (locked ||
                                    !ref.watch(tripReviewEnabledProvider)))
                              TextButton(
                                onPressed: cancel,
                                child: Text(t('Cancel')),
                              ),
                          ],
                        ),
                      ),
                      options,
                    );
                  },
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _StartDatePicker extends StatefulWidget {
  const _StartDatePicker({
    required this.value,
    required this.onChanged,
    this.label = 'Start date',
    this.first,
    this.last,
  });
  final DateTime? value;
  final ValueChanged<DateTime> onChanged;
  final String label;
  final DateTime? first;
  final DateTime? last;

  @override
  State<_StartDatePicker> createState() => _StartDatePickerState();
}

class _StartDatePickerState extends State<_StartDatePicker> {
  final menu = MenuController();
  final anchor = FocusNode(debugLabel: 'Start date');
  DateTime? selection;

  @override
  void didUpdateWidget(covariant _StartDatePicker oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.first != widget.first || oldWidget.last != widget.last) {
      selection = null;
      if (menu.isOpen) menu.close();
    }
  }

  @override
  void dispose() {
    anchor.dispose();
    super.dispose();
  }

  DateTime initialDate() {
    final first = widget.first ?? civilDate(earliestTripDay);
    final last = widget.last ?? civilDate(latestTripStartDay);
    final today = DateUtils.dateOnly(DateTime.now());
    return widget.value ??
        (today.isBefore(first)
            ? first
            : today.isAfter(last)
            ? last
            : today);
  }

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return PrimaryScrollController.none(
      child: ScrollConfiguration(
        behavior: ScrollConfiguration.of(context).copyWith(scrollbars: false),
        child: MenuAnchor(
          controller: menu,
          childFocusNode: anchor,
          useRootOverlay: false,
          consumeOutsideTap: false,
          reservedPadding: const EdgeInsets.all(8),
          alignmentOffset: const Offset(0, 6),
          style: MenuStyle(
            alignment: AlignmentDirectional.bottomStart,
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
          onOpen: () => setState(() {
            selection = initialDate();
          }),
          menuChildren: [
            SizedBox(
              width: (MediaQuery.sizeOf(context).width - 32)
                  .clamp(0, 320)
                  .toDouble(),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 4, 4, 0),
                    child: Row(
                      children: [
                        Expanded(
                          child: Text(
                            afterglowText(
                              context,
                              'Choose ${widget.label.toLowerCase()}',
                            ),
                            style: Theme.of(context).textTheme.titleSmall,
                          ),
                        ),
                        IconButton(
                          tooltip: afterglowText(context, 'Close calendar'),
                          onPressed: menu.close,
                          icon: const Icon(Icons.close),
                        ),
                      ],
                    ),
                  ),
                  SizedBox(
                    height: 310,
                    child: PrimaryScrollController.none(
                      child: CalendarDatePicker(
                        initialDate: selection ?? initialDate(),
                        firstDate: widget.first ?? civilDate(earliestTripDay),
                        lastDate: widget.last ?? civilDate(latestTripStartDay),
                        onDateChanged: (value) =>
                            setState(() => selection = value),
                      ),
                    ),
                  ),
                  const Divider(height: 1),
                  Padding(
                    padding: const EdgeInsets.all(8),
                    child: Wrap(
                      alignment: WrapAlignment.end,
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        TextButton(
                          onPressed: menu.close,
                          child: Text(afterglowText(context, 'Cancel date')),
                        ),
                        FilledButton(
                          onPressed: () {
                            widget.onChanged(selection ?? initialDate());
                            menu.close();
                          },
                          child: Text(afterglowText(context, 'Select date')),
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
            onPressed: () =>
                controller.isOpen ? controller.close() : controller.open(),
            icon: const Icon(Icons.calendar_today_outlined),
            label: Text(
              widget.value == null
                  ? afterglowText(
                      context,
                      'Choose ${widget.label.toLowerCase()}',
                    )
                  : widget.label == 'Start date'
                  ? dateLabel(context, widget.value!)
                  : '${afterglowText(context, widget.label)} · ${dateLabel(context, widget.value!)}',
            ),
          ),
        ),
      ),
    );
  }
}

Widget tripCommandFeedback(
  TripCommandStatus status,
  VoidCallback retry, {
  bool busy = false,
}) => Builder(
  builder: (context) => switch (status) {
    TripCommandStatus.unknown => StatePanel(
      afterglowText(context, 'Confirmation unavailable'),
      message: afterglowText(
        context,
        'This request may have committed. Retry checks the same operation.',
      ),
      action: OutlinedButton(
        onPressed: busy ? null : retry,
        child: Text(afterglowText(context, 'Check and retry')),
      ),
    ),
    TripCommandStatus.unavailable => StatePanel(
      afterglowText(context, 'Trip or source unavailable'),
      message: afterglowText(
        context,
        'Return to the current source or Trips before starting again.',
      ),
    ),
    TripCommandStatus.conflict => StatePanel(
      afterglowText(context, 'Request changed'),
      message: afterglowText(
        context,
        'Review the current Trip before submitting another request.',
      ),
    ),
    TripCommandStatus.expired => StatePanel(
      afterglowText(context, 'Retry window expired'),
      message: afterglowText(
        context,
        'Check Trips for an existing result before starting again.',
      ),
    ),
    TripCommandStatus.confirmed => const SizedBox.shrink(),
  },
);
