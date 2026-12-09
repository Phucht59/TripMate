part of 'app.dart';

class TravelHome extends StatelessWidget {
  const TravelHome({super.key});

  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    final today = repo.today;
    final future =
        repo.ownTrips
            .where((trip) => !trip.archived && !trip.end.isBefore(today))
            .toList()
          ..sort((a, b) => a.start.compareTo(b.start));
    final trip = future.firstOrNull;
    final active = trip != null && tripActive(trip, today);
    final currentStops = active
        ? trip.items(today.difference(trip.start).inDays)
        : const <Activity>[];
    final timed =
        currentStops
            .where(
              (item) =>
                  item.status == ActivityStatus.planned &&
                  item.minute != null &&
                  item.minute! >= repo.nowMinute,
            )
            .toList()
          ..sort((a, b) => a.minute!.compareTo(b.minute!));
    final next = timed.firstOrNull;
    final flexible = currentStops
        .where(
          (item) =>
              item.status == ActivityStatus.planned && item.minute == null,
        )
        .length;
    final saved = repo.places
        .where((place) => repo.saved.contains(place.key))
        .toList();
    final discovery = repo.places
        .where((place) => place.photo.isNotEmpty)
        .take(3);
    return Frame(
      'travel-home',
      children: [
        PageHeading(
          (repo.me?.name == 'Traveler')
              ? coastalLabel(context, 'Your travel space')
              : coastalLabel(
                  context,
                  'Hey, {name}!',
                ).replaceFirst('{name}', repo.me!.name.split(' ').first),
          subtitle: dateText(context, today),
          action: trip == null
              ? null
              : OutlinedButton.icon(
                  onPressed: () => context.push('/create-trip'),
                  icon: const Icon(Icons.add, size: 18),
                  label: const CoastalText('New trip'),
                ),
        ),
        if (trip != null) ...[
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: selection(context),
              borderRadius: BorderRadius.circular(16),
            ),
            child: Split(
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Eyebrow(
                    coastalLabel(
                      context,
                      active ? 'Today on your trip' : 'Your next trip',
                    ),
                  ),
                  const SizedBox(height: 5),
                  Text(
                    trip.name,
                    style: Theme.of(context).textTheme.headlineSmall,
                  ),
                  const SizedBox(height: 4),
                  Text(
                    next != null
                        ? '${clockText(context, next.minute)} · ${next.title}'
                        : active
                        ? flexible > 0
                              ? coastalLabel(
                                  context,
                                  flexible == 1
                                      ? '{count} stop without a start time'
                                      : '{count} stops without a start time',
                                ).replaceFirst('{count}', '$flexible')
                              : coastalLabel(
                                  context,
                                  'No timed plans left today.',
                                )
                        : tripDates(context, trip),
                  ),
                ],
              ),
              Align(
                alignment: Alignment.centerLeft,
                child: primary(
                  'Open itinerary',
                  () => context.push('/trip/${trip.id}'),
                  icon: Icons.arrow_forward,
                ),
              ),
              leftFlex: 3,
              rightFlex: 1,
              gap: 14,
              breakpoint: 580,
            ),
          ),
          if (currentStops.isEmpty) const SizedBox(height: 19),
        ],
        if (currentStops.isNotEmpty)
          Section(
            coastalLabel(context, 'Your stops today'),
            Column(
              children: [
                for (final stop in currentStops)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: SizedBox(
                      width: 72,
                      child: Text(
                        clockText(context, stop.minute),
                        style: Coastal.clock,
                      ),
                    ),
                    title: Text(stop.title),
                    subtitle: Text(
                      '${durationText(context, stop.duration)} · ${activityStatusLabel(context, stop.status)}',
                    ),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () =>
                        context.push('/trip/${trip!.id}?edit=${stop.id}'),
                  ),
              ],
            ),
          ),
        if (currentStops.isNotEmpty) const SizedBox(height: 24),
        EditorialFeature(
          title: coastalLabel(
            context,
            trip == null
                ? 'Go where you’re curious.'
                : 'A little more Singapore.',
          ),
          photo: 'bay',
          kicker: 'Singapore',
          copy: coastalLabel(
            context,
            trip == null
                ? 'Save a place that catches your eye. Build a day around it whenever you’re ready.'
                : 'Find a garden, a waterfront walk or a food stop for a free afternoon.',
          ),
          height: 286,
          actions: [
            FilledButton.icon(
              style: FilledButton.styleFrom(
                backgroundColor: Coastal.sun,
                foregroundColor: Coastal.night,
              ),
              onPressed: () => context.go('/explore'),
              icon: const Icon(Icons.arrow_outward, size: 17),
              label: const CoastalText('Find a place'),
            ),
            if (trip == null)
              TextButton(
                style: TextButton.styleFrom(foregroundColor: Colors.white),
                onPressed: () => context.push('/create-trip'),
                child: const CoastalText('Start a trip'),
              ),
          ],
        ),
        if (saved.isNotEmpty)
          Section(
            coastalLabel(context, 'Saved for later'),
            PhotoGrid([
              for (final place in saved.take(3)) placeTile(context, place),
            ]),
            action: actionLink(
              'Open Saved',
              () => context.go('/saved'),
              icon: Icons.bookmark_border,
            ),
          ),
        Section(
          coastalLabel(
            context,
            saved.isNotEmpty ? 'Find something new' : 'Start with a place',
          ),
          PhotoGrid([for (final place in discovery) placeTile(context, place)]),
          action: actionLink(
            'Browse all places',
            () => context.push(searchPath('', category: 'Places')),
          ),
        ),
        Section(
          coastalLabel(context, 'Plans you can make your own'),
          PhotoGrid([
            for (final guide in repo.guides.take(3)) guideTile(context, guide),
          ]),
          action: actionLink(
            'See all guides',
            () => context.push(searchPath('', category: 'Guides')),
          ),
        ),
      ],
    );
  }
}
