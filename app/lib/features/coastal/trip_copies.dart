part of 'app.dart';

class TripCopies extends StatelessWidget {
  const TripCopies(this.trips, {this.everyday = false, super.key});
  final List<CoastalTrip> trips;
  final bool everyday;

  Future<void> copy(BuildContext context, CoastalTrip trip) async {
    final output = StringBuffer(
      '${trip.name}\n${trip.destination} · ${tripDates(context, trip)}\n',
    );
    for (final (day, stops) in trip.days.indexed) {
      output.writeln('\n${dateText(context, trip.date(day))}');
      for (final stop in stops) {
        output.writeln('${clockText(context, stop.minute)} · ${stop.title}');
      }
    }
    if (trip.unscheduled.isNotEmpty) {
      output.writeln('\nUnscheduled');
      for (final item in trip.unscheduled) {
        output.writeln(item.title);
      }
    }
    try {
      await Clipboard.setData(ClipboardData(text: output.toString()));
      if (context.mounted) notice(context, 'Itinerary copied');
    } catch (_) {
      if (context.mounted) {
        await showDialog<void>(
          context: context,
          animationStyle: CoastalMotion.dialogStyle(context),
          builder: (dialog) => AlertDialog(
            title: Text(trip.name),
            content: SingleChildScrollView(
              child: SelectableText(output.toString()),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(dialog),
                child: const Text('Close'),
              ),
            ],
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) => Frame(
    'trip-copies',
    maxWidth: 850,
    children: [
      PageHeading(
        everyday ? 'Copy itinerary' : 'Trip copies',
        subtitle: 'Copy dates and stops into a message or your notes.',
        parent: everyday ? 'Back to itinerary' : null,
        onBack: everyday
            ? () => backOr(context, '/trip/${trips.first.id}')
            : null,
      ),
      if (trips.isEmpty)
        CoastalState(
          Icons.luggage_outlined,
          'No trips to copy',
          action: primary('Create a trip', () => context.push('/create-trip')),
        )
      else
        for (final trip in trips)
          ListTile(
            contentPadding: EdgeInsets.zero,
            title: Text(trip.name),
            subtitle: Text(tripDates(context, trip)),
            trailing: IconButton(
              tooltip: 'Copy ${trip.name}',
              icon: const Icon(Icons.copy_outlined),
              onPressed: () => copy(context, trip),
            ),
          ),
    ],
  );
}
