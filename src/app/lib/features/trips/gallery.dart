import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/afterglow.dart';
import '../../app/afterglow_language.dart';
import '../discovery/afterglow_media.dart';
import '../today/travel_day.dart';
import 'repository.dart';

class GroupedTripGallery extends StatefulWidget {
  const GroupedTripGallery(this.trips, this.now, {this.repo, super.key});
  final List<TripSummary> trips;
  final DateTime now;
  final TripRepository? repo;

  @override
  State<GroupedTripGallery> createState() => _GroupedTripGalleryState();
}

class _GroupedTripGalleryState extends State<GroupedTripGallery> {
  late Future<List<TripPlan>> active = readActive();

  Future<List<TripPlan>> readActive() async {
    final repo = widget.repo;
    if (repo == null) return [];
    final candidates = widget.trips.where((trip) {
      final today = travelLocalDay(widget.now, trip.zone);
      final start = trip.startDay;
      return !trip.closed &&
          today != null &&
          start != null &&
          today >= start &&
          today - start < 7;
    });
    final results = await Future.wait(
      candidates.map((trip) async {
        try {
          return await repo.read(trip.id);
        } catch (_) {
          return null;
        }
      }),
    );
    return results
        .whereType<TripPlan>()
        .where(
          (plan) =>
              travelPhase(plan, travelLocalDay(widget.now, plan.trip.zone)) ==
              TravelPhase.active,
        )
        .toList();
  }

  @override
  void didUpdateWidget(covariant GroupedTripGallery oldWidget) {
    super.didUpdateWidget(oldWidget);
    final oldKey = oldWidget.trips
        .map(
          (trip) =>
              '${trip.id}:${trip.data['revision']}:${trip.data['planRevision']}',
        )
        .join('|');
    final newKey = widget.trips
        .map(
          (trip) =>
              '${trip.id}:${trip.data['revision']}:${trip.data['planRevision']}',
        )
        .join('|');
    if (oldWidget.repo != widget.repo ||
        oldKey != newKey ||
        oldWidget.now.year != widget.now.year ||
        oldWidget.now.month != widget.now.month ||
        oldWidget.now.day != widget.now.day ||
        oldWidget.now.hour != widget.now.hour) {
      active = readActive();
    }
  }

  @override
  Widget build(BuildContext context) => FutureBuilder<List<TripPlan>>(
    future: active,
    builder: (context, snapshot) {
      final activePlans = snapshot.connectionState == ConnectionState.done
          ? snapshot.data ?? const <TripPlan>[]
          : const <TripPlan>[];
      final activeIds = activePlans.map((plan) => plan.trip.id).toSet();
      final open = <TripSummary>[];
      final upcoming = <TripSummary>[];
      final closed = <TripSummary>[];
      for (final trip in widget.trips) {
        if (activeIds.contains(trip.id)) continue;
        final today = travelLocalDay(widget.now, trip.zone);
        if (trip.closed) {
          closed.add(trip);
        } else if (today != null &&
            trip.startDay != null &&
            trip.startDay! > today) {
          upcoming.add(trip);
        } else {
          open.add(trip);
        }
      }
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (activePlans.isNotEmpty) ...[
            Text(
              afterglowText(context, 'Trip in progress'),
              style: Theme.of(context).textTheme.headlineSmall,
            ),
            const SizedBox(height: 12),
            for (final plan in activePlans) _ActiveTrip(plan),
            const SizedBox(height: 24),
          ],
          for (final group in [
            ('Open trips', open),
            ('Upcoming trips', upcoming),
            ('Closed trips', closed),
          ])
            if (group.$2.isNotEmpty) ...[
              Text(
                afterglowText(context, group.$1),
                style: Theme.of(context).textTheme.headlineSmall,
              ),
              const SizedBox(height: 12),
              TripGallery(group.$2),
              const SizedBox(height: 24),
            ],
        ],
      );
    },
  );
}

class _ActiveTrip extends StatelessWidget {
  const _ActiveTrip(this.plan);
  final TripPlan plan;
  @override
  Widget build(BuildContext context) {
    final trip = plan.trip;
    final start = trip.startDay!;
    final range =
        '${AfterglowDates.format(context, civilDate(start))} – ${AfterglowDates.format(context, civilDate(start + plan.days.length - 1))}';
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(AfterglowRadii.card),
            child: Stack(
              children: [
                Positioned.fill(
                  child: trip.destination == 'Singapore'
                      ? SingaporePhoto.marina.image(height: 218)
                      : ColoredBox(color: Theme.of(context).colorScheme.primary),
                ),
                Positioned.fill(
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [
                          Colors.black.withValues(alpha: 0.04),
                          Colors.black.withValues(alpha: 0.18),
                          Colors.black.withValues(alpha: 0.78),
                        ],
                        stops: const [0.0, 0.48, 1.0],
                      ),
                    ),
                  ),
                ),
                SizedBox(
                  width: double.infinity,
                  height: 218,
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(24, 20, 24, 20),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisAlignment: MainAxisAlignment.end,
                            children: [
                              Text(
                                trip.title,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: Theme.of(context)
                                    .textTheme
                                    .headlineMedium
                                    ?.copyWith(
                                      color: Colors.white,
                                      fontWeight: FontWeight.w800,
                                    ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                '$range · ${trip.destination}',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  color: Colors.white.withValues(alpha: 0.9),
                                  fontSize: 14,
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 16),
                        FilledButton(
                          onPressed: () => context.go('/trips/${trip.id}'),
                          child: Text(afterglowText(context, 'Open itinerary')),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
          if (trip.destination == 'Singapore')
            SingaporePhoto.marina.credits(context),
        ],
      ),
    );
  }
}

class TripGallery extends StatelessWidget {
  const TripGallery(this.trips, {super.key});
  final List<TripSummary> trips;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) {
      final columns = constraints.maxWidth >= 960
          ? 3
          : constraints.maxWidth >= 600
          ? 2
          : 1;
      final width = (constraints.maxWidth - (columns - 1) * 18) / columns;
      return Wrap(
        spacing: 18,
        runSpacing: 24,
        children: [
          for (final trip in trips)
            SizedBox(width: width, child: _TripTile(trip)),
        ],
      );
    },
  );
}

class _TripTile extends StatelessWidget {
  const _TripTile(this.trip);
  final TripSummary trip;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final singapore = trip.destination == 'Singapore';
    final date = trip.startDay == null
        ? afterglowText(context, 'Undated')
        : AfterglowDates.format(context, civilDate(trip.startDay!));
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        Semantics(
          button: true,
          onTap: () => context.go('/trips/${trip.id}'),
          label:
              '${trip.title} · ${trip.destination} · $date${trip.closed ? ' · ${afterglowText(context, 'Closed')}' : ''}',
          excludeSemantics: true,
          child: Material(
            color: Colors.transparent,
            child: InkWell(
              borderRadius: BorderRadius.circular(14),
              onTap: () => context.go('/trips/${trip.id}'),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  AspectRatio(
                    aspectRatio: 1.8,
                    child: singapore
                        ? SingaporePhoto.marina.image(height: double.infinity)
                        : DecoratedBox(
                            decoration: BoxDecoration(
                              color: theme.colorScheme.surfaceContainerHighest,
                              borderRadius: BorderRadius.circular(14),
                            ),
                            child: Icon(
                              Icons.luggage_outlined,
                              size: 36,
                              color: theme.colorScheme.onSurfaceVariant,
                            ),
                          ),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(2, 10, 2, 3),
                    child: Text(
                      trip.title,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 2),
                    child: Text(
                      '${trip.closed ? '${afterglowText(context, 'Closed')} · ' : ''}$date · ${trip.destination}',
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.bodySmall?.copyWith(
                        color: theme.colorScheme.onSurfaceVariant,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
        if (singapore)
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: SingaporePhoto.marina.credits(context),
          ),
      ],
    );
  }
}
