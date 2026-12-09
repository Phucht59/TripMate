import 'package:flutter_test/flutter_test.dart';

import 'package:tripmate/app/afterglow.dart';

void main() {
  group('AfterglowDates.selected', () {
    final date = DateTime.utc(2026, 12, 6);

    test('formats day, month, and year in the selected order', () {
      expect(
        AfterglowDates.selected(date, format: 'day-month-year'),
        '06/12/2026',
      );
    });

    test('formats month, day, and year in the selected order', () {
      expect(
        AfterglowDates.selected(date, format: 'month-day-year'),
        '12/06/2026',
      );
    });

    test('formats year, month, and day in the selected order', () {
      expect(
        AfterglowDates.selected(date, format: 'year-month-day'),
        '2026/12/06',
      );
    });

    test('falls back to day, month, and year for unknown preferences', () {
      expect(AfterglowDates.selected(date, format: 'unknown'), '06/12/2026');
    });
  });
}
