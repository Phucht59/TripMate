import 'package:material_ui/material_ui.dart';

import '../../app/afterglow.dart';
import '../../app/afterglow_language.dart';
import '../../app/design.dart';
import 'repository.dart';

class TripCalendar extends StatefulWidget {
  const TripCalendar(
    this.plan,
    this.selected,
    this.select, {
    this.currentDay,
    super.key,
  });
  final TripPlan plan;
  final int selected;
  final int? currentDay;
  final ValueChanged<int> select;
  @override
  State<TripCalendar> createState() => _TripCalendarState();
}

class _TripCalendarState extends State<TripCalendar> {
  DateTime? month;
  DateTime monthOf(DateTime date) => DateTime.utc(date.year, date.month);

  @override
  void didUpdateWidget(covariant TripCalendar oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.selected != widget.selected ||
        oldWidget.plan.trip.id != widget.plan.trip.id ||
        oldWidget.plan.trip.startDay != widget.plan.trip.startDay) {
      month = null;
    }
  }

  @override
  Widget build(BuildContext context) {
    final plan = widget.plan;
    final selected = plan.dateAt(widget.selected < 0 ? 0 : widget.selected);
    if (selected == null) {
      return StatePanel(
        afterglowText(context, 'Trip calendar'),
        message: 'Calendar dates appear on dated trips. Use the itinerary to browse relative days.',
      );
    }
    final shown = month ?? monthOf(selected);
    final format = MaterialLocalizations.of(context);
    final offset = shown.weekday - DateTime.monday;
    final length = DateTime.utc(shown.year, shown.month + 1, 0).day;
    final first = monthOf(plan.dateAt(0)!);
    final last = monthOf(plan.dateAt(plan.days.length - 1)!);
    return EditorialPanel(
      padding: const EdgeInsets.all(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 6),
            child: Text(
              afterglowText(context, 'Trip calendar'),
              style: Theme.of(context).textTheme.headlineSmall,
            ),
          ),
          Row(
            children: [
              IconButton(
                tooltip: 'Previous month',
                onPressed: shown.isAfter(first)
                    ? () => setState(
                        () => month = DateTime.utc(shown.year, shown.month - 1),
                      )
                    : null,
                icon: const Icon(Icons.chevron_left),
              ),
              Expanded(
                child: Text(
                  format.formatMonthYear(shown),
                  textAlign: TextAlign.center,
                ),
              ),
              IconButton(
                tooltip: 'Next month',
                onPressed: shown.isBefore(last)
                    ? () => setState(
                        () => month = DateTime.utc(shown.year, shown.month + 1),
                      )
                    : null,
                icon: const Icon(Icons.chevron_right),
              ),
            ],
          ),
          Row(
            children: [
              for (var index = 1; index <= 7; index++)
                Expanded(
                  child: Text(
                    format.narrowWeekdays[index % 7],
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      color: Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 4),
          GridView.count(
            crossAxisCount: 7,
            shrinkWrap: true,
            primary: false,
            physics: const NeverScrollableScrollPhysics(),
            childAspectRatio: 1.06,
            children: [
              for (var i = 0; i < offset; i++) const SizedBox.shrink(),
              for (var day = 1; day <= length; day++)
                calendarDay(shown, day, format),
            ],
          ),
        ],
      ),
    );
  }

  Widget calendarDay(DateTime shown, int day, MaterialLocalizations format) {
    final date = DateTime.utc(shown.year, shown.month, day);
    final index = civilDay(date) - widget.plan.trip.startDay!;
    if (index < 0 || index >= widget.plan.days.length) {
      return Center(
        child: Text(
          '$day',
          style: TextStyle(
            color: Theme.of(context).colorScheme.onSurfaceVariant,
          ),
        ),
      );
    }
    final selected = index == widget.selected;
    final current = index == widget.currentDay;
    return Padding(
      padding: const EdgeInsets.all(1),
      child: Semantics(
        selected: selected,
        child: IconButton(
          tooltip:
              'Go to itinerary day ${index + 1}, ${AfterglowDates.format(context, date, length: AfterglowDateLength.full)}${current ? ' (travel today)' : ''}',
          style: IconButton.styleFrom(
            backgroundColor: selected
                ? Theme.of(context).colorScheme.primary
                : Theme.of(context).colorScheme.secondaryContainer,
            side: current && !selected
                ? BorderSide(color: Theme.of(context).colorScheme.primary)
                : null,
          ),
          onPressed: () => widget.select(index),
          icon: Text(
            '$day',
            style: TextStyle(
              color: selected
                  ? Theme.of(context).colorScheme.onPrimary
                  : Theme.of(context).colorScheme.onSecondaryContainer,
            ),
          ),
        ),
      ),
    );
  }
}
