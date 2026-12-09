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
    final colors = theme.colorScheme;
    final compactCover = MediaQuery.sizeOf(context).width < 420;
    final liveTitle = title.text.trim();
    final previewDestination = destination?.name ?? (singapore ? 'Singapore' : t('Flexible'));
    final previewSchedule = dated && start != null
        ? '${dateLabel(context, start!)}${end != null && end != start ? ' – ${dateLabel(context, end!)}' : ''}'
        : t('Flexible days');
    final visual = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(AfterglowRadii.card),
          child: ConstrainedBox(
            constraints: BoxConstraints(minHeight: compactCover ? 196 : 330),
            child: Stack(
              children: [
                Positioned.fill(
                  child: singapore
                      ? SingaporePhoto.marina.image(height: double.infinity)
                      : ColoredBox(
                          color: colors.surfaceContainerHighest,
                        ),
                ),
                if (singapore)
                  const Positioned.fill(
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          colors: [
                            Color(0xD61A1412),
                            Color(0x8A1A1412),
                            Color(0x281A1412),
                          ],
                          stops: [0.0, 0.55, 1.0],
                          begin: Alignment.bottomLeft,
                          end: Alignment.topRight,
                        ),
                      ),
                    ),
                  ),
                if (singapore)
                  Positioned(
                    right: 12,
                    top: 12,
                    child: SingaporePhoto.marina.infoOverlayButton(context),
                  ),
                Padding(
                  padding: EdgeInsets.all(compactCover ? 18 : 28),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.end,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      DecoratedBox(
                        decoration: BoxDecoration(
                          color: colors.secondaryContainer,
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 11,
                            vertical: 5,
                          ),
                          child: Text(
                            t('NEW JOURNEY'),
                            style: theme.textTheme.labelSmall?.copyWith(
                              color: colors.onSecondaryContainer,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 0.5,
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 12),
                      Text(
                        liveTitle.isNotEmpty
                            ? liveTitle
                            : t(
                                singapore
                                    ? 'Singapore awaits.'
                                    : 'Your next journey',
                              ),
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: theme.textTheme.headlineMedium?.copyWith(
                          fontSize: compactCover ? 24 : 30,
                          fontWeight: FontWeight.w700,
                          color: singapore ? Colors.white : colors.onSurface,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        t('Plan at your own pace.'),
                        style: theme.textTheme.bodyMedium?.copyWith(
                          color: singapore
                              ? Colors.white.withValues(alpha: 0.92)
                              : colors.onSurfaceVariant,
                        ),
                      ),
                      const SizedBox(height: 16),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: [
                          for (final item in [
                            (Icons.place_outlined, previewDestination),
                            (Icons.calendar_today_outlined, previewSchedule),
                            if (zone != null) (Icons.schedule, zone!),
                          ])
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                                vertical: 5,
                              ),
                              decoration: BoxDecoration(
                                color: singapore
                                    ? Colors.black.withValues(alpha: 0.36)
                                    : colors.surface.withValues(alpha: 0.9),
                                borderRadius: BorderRadius.circular(999),
                                border: Border.all(
                                  color: singapore
                                      ? Colors.white.withValues(alpha: 0.22)
                                      : colors.outlineVariant,
                                ),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    item.$1,
                                    size: 13,
                                    color: singapore
                                        ? Colors.white
                                        : colors.primary,
                                  ),
                                  const SizedBox(width: 5),
                                  Text(
                                    item.$2,
                                    style: theme.textTheme.labelSmall?.copyWith(
                                      color: singapore
                                          ? Colors.white
                                          : colors.onSurface,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        if (!compactCover) ...[
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: colors.surfaceContainerLow,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: colors.outlineVariant),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(Icons.lock_outline, size: 18, color: colors.primary),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    afterglowVietnamese(context)
                        ? 'Chuyến đi mới luôn ở chế độ riêng tư. Bạn có thể thêm địa điểm, điều chỉnh lịch trình hoặc chia sẻ chỉ xem bất cứ lúc nào.'
                        : 'New trips start private to your account. You can adjust dates, add places, or share view-only access anytime.',
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: colors.onSurfaceVariant,
                      height: 1.45,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ],
    );
    final framedFields = EditorialPanel(
      padding: EdgeInsets.all(compactCover ? 16 : 26),
      child: fields,
    );
    return LayoutBuilder(
      builder: (context, constraints) {
        if (constraints.maxWidth < 760) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [visual, const SizedBox(height: 18), framedFields],
          );
        }
        return Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(flex: 5, child: visual),
            const SizedBox(width: 32),
            Expanded(flex: 6, child: framedFields),
          ],
        );
      },
    );
  }

  Widget reviewContent(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    final vi = afterglowVietnamese(context);
    final singapore = destination!.name == 'Singapore';
    final compactCover = MediaQuery.sizeOf(context).width < 420;
    final daySpan = dated && start != null
        ? (civilDay(end ?? start!) - civilDay(start!) + 1)
        : widget.source?.days.length;
    Widget detailItem({
      required IconData icon,
      required String label,
      required String value,
    }) => Padding(
      padding: const EdgeInsets.symmetric(vertical: 11),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(
              color: colors.secondaryContainer,
              shape: BoxShape.circle,
            ),
            child: Icon(icon, size: 18, color: colors.primary),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  style: theme.textTheme.labelMedium?.copyWith(
                    color: colors.onSurfaceVariant,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  value,
                  style: theme.textTheme.titleSmall?.copyWith(
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
    final image = ClipRRect(
      borderRadius: BorderRadius.circular(AfterglowRadii.card),
      child: SizedBox(
        height: compactCover ? 200 : 300,
        width: double.infinity,
        child: Stack(
          children: [
            Positioned.fill(
              child: singapore
                  ? SingaporePhoto.marina.image(height: double.infinity)
                  : Container(
                      color: colors.surfaceContainerHighest,
                      child: Icon(
                        Icons.luggage_outlined,
                        size: 48,
                        color: colors.onSurfaceVariant,
                      ),
                    ),
            ),
            if (singapore)
              const Positioned.fill(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: [Color(0xD61A1412), Color(0x331A1412)],
                      begin: Alignment.bottomCenter,
                      end: Alignment.topCenter,
                    ),
                  ),
                ),
              ),
            if (singapore)
              Positioned(
                right: 12,
                top: 12,
                child: SingaporePhoto.marina.infoOverlayButton(context),
              ),
            Positioned(
              left: 22,
              right: 22,
              bottom: 20,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: colors.secondaryContainer,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      t('New private trip'),
                      style: theme.textTheme.labelSmall?.copyWith(
                        color: colors.onSecondaryContainer,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    title.text.trim(),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.headlineSmall?.copyWith(
                      color: singapore ? Colors.white : colors.onSurface,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
    final details = EditorialPanel(
      padding: EdgeInsets.all(compactCover ? 16 : 24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          detailItem(
            icon: Icons.place_outlined,
            label: t('Destination'),
            value: destination!.name,
          ),
          const Divider(height: 1),
          detailItem(
            icon: Icons.calendar_today_outlined,
            label: t('Start date'),
            value: dated
                ? '${dateLabel(context, start!)}${daySpan != null ? ' · $daySpan ${vi ? 'ngày' : (daySpan == 1 ? 'day' : 'days')}' : ''}'
                : t('Undated'),
          ),
          if (dated) ...[
            const Divider(height: 1),
            detailItem(
              icon: Icons.event_outlined,
              label: t('End date'),
              value: dateLabel(context, end ?? start!),
            ),
          ],
          const Divider(height: 1),
          detailItem(
            icon: Icons.schedule,
            label: t('Trip timezone'),
            value: zone!,
          ),
          if (widget.source case final source?) ...[
            const Divider(height: 1),
            detailItem(
              icon: Icons.menu_book_outlined,
              label: t('Source'),
              value: '${source.title} · ${source.version}',
            ),
          ],
          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: colors.surfaceContainerLow,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: colors.outlineVariant),
            ),
            child: Row(
              children: [
                Icon(Icons.verified_user_outlined, size: 18, color: colors.primary),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    vi
                        ? 'Lưu trực tiếp vào tài khoản riêng tư của bạn và mở ngay không gian lịch trình.'
                        : 'Saved privately to your account and opened directly in your itinerary workspace.',
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: colors.onSurfaceVariant,
                    ),
                  ),
                ),
              ],
            ),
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
                icon: const Icon(Icons.check, size: 18),
                label: Text(t('Create private trip')),
              ),
            ],
          ),
        ],
      ),
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(t('Review your trip'), style: theme.textTheme.headlineLarge),
        const SizedBox(height: 6),
        Text(
          t('Confirm the details before creating your itinerary.'),
          style: theme.textTheme.bodyMedium?.copyWith(
            color: colors.onSurfaceVariant,
          ),
        ),
        const SizedBox(height: 24),
        LayoutBuilder(
          builder: (context, constraints) {
            if (constraints.maxWidth < 760) {
              return Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [image, const SizedBox(height: 20), details],
              );
            }
            return Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(flex: 5, child: image),
                const SizedBox(width: 32),
                Expanded(flex: 6, child: details),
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
                            Text(
                              t('Trip name'),
                              style: Theme.of(context).textTheme.labelMedium
                                  ?.copyWith(
                                    color: Theme.of(
                                      context,
                                    ).colorScheme.onSurfaceVariant,
                                    fontWeight: FontWeight.w600,
                                  ),
                            ),
                            const SizedBox(height: 6),
                            Semantics(
                              label: t('Trip name'),
                              child: TextFormField(
                                controller: title,
                                onChanged: (_) => setState(() => dirty = true),
                                enabled: !locked,
                                maxLength: 120,
                                decoration: InputDecoration(
                                  hintText: afterglowVietnamese(context)
                                      ? 'Ví dụ: Kỳ nghỉ 3 ngày ở Singapore'
                                      : 'e.g. Singapore City Break',
                                ),
                                validator: (value) =>
                                    (value?.trim().isEmpty ?? true)
                                    ? t('Enter a trip name.')
                                    : null,
                              ),
                            ),
                            const SizedBox(height: 12),
                            Text(
                              t('Destination'),
                              style: Theme.of(context).textTheme.labelMedium
                                  ?.copyWith(
                                    color: Theme.of(
                                      context,
                                    ).colorScheme.onSurfaceVariant,
                                    fontWeight: FontWeight.w600,
                                  ),
                            ),
                            const SizedBox(height: 6),
                            DropdownButtonFormField<String>(
                              initialValue:
                                  destination?.id ?? draft?.destination.id,
                              decoration: InputDecoration(
                                hintText: afterglowVietnamese(context)
                                    ? 'Chọn điểm đến'
                                    : 'Select destination',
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
                            const SizedBox(height: 16),
                            Text(
                              t('Trip timezone'),
                              style: Theme.of(context).textTheme.labelMedium
                                  ?.copyWith(
                                    color: Theme.of(
                                      context,
                                    ).colorScheme.onSurfaceVariant,
                                    fontWeight: FontWeight.w600,
                                  ),
                            ),
                            const SizedBox(height: 6),
                            DropdownButtonFormField<String>(
                              initialValue: zone ?? draft?.zone,
                              decoration: InputDecoration(
                                hintText: afterglowVietnamese(context)
                                    ? 'Chọn múi giờ'
                                    : 'Select timezone',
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
                            const SizedBox(height: 16),
                            Material(
                              color: Theme.of(
                                context,
                              ).colorScheme.surfaceContainerLow,
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(14),
                                side: BorderSide(
                                  color: Theme.of(
                                    context,
                                  ).colorScheme.outlineVariant,
                                ),
                              ),
                              clipBehavior: Clip.antiAlias,
                              child: Padding(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 14,
                                  vertical: 8,
                                ),
                                child: SwitchListTile(
                                  title: Text(
                                    t('Set trip dates'),
                                    style: Theme.of(context)
                                        .textTheme
                                        .titleSmall
                                        ?.copyWith(fontWeight: FontWeight.w600),
                                  ),
                                  contentPadding: EdgeInsets.zero,
                                  subtitle: Text(
                                    dated
                                        ? (afterglowVietnamese(context)
                                              ? 'Chọn ngày đi và ngày về cho lịch trình.'
                                              : 'Choose start and end dates for your itinerary.')
                                        : t(
                                            'Plan by day without calendar dates.',
                                          ),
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
                              ),
                            ),
                            if (dated) const SizedBox(height: 12),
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
                                    style: OutlinedButton.styleFrom(
                                      minimumSize: const Size(0, 44),
                                    ),
                                    onPressed: busy ? null : cancel,
                                    child: Text(t('Cancel')),
                                  ),
                                  FilledButton.icon(
                                    style: FilledButton.styleFrom(
                                      minimumSize: const Size(0, 44),
                                    ),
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
