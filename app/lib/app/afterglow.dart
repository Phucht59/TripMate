import 'package:flutter/foundation.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

import 'appearance_storage.dart';

const afterglowEnabled = kIsWeb && bool.fromEnvironment('TRIPMATE_AFTERGLOW');

class AfterglowAppearance extends ValueNotifier<ThemeMode> {
  AfterglowAppearance._() : super(_load());

  static final instance = AfterglowAppearance._();

  static ThemeMode _load() {
    try {
      final saved = readAppearance();
      return ThemeMode.values.where((mode) => mode.name == saved).firstOrNull ??
          ThemeMode.system;
    } catch (_) {
      return ThemeMode.system;
    }
  }

  bool select(ThemeMode mode) {
    value = mode;
    try {
      writeAppearance(mode.name);
      return true;
    } catch (_) {
      return false;
    }
  }
}

class AfterglowAccountPreferences {
  static String _read(String key, String fallback) {
    try {
      return readPreference(key) ?? fallback;
    } catch (_) {
      return fallback;
    }
  }

  static bool _store(String key, String value) {
    try {
      writePreference(key, value);
      return true;
    } catch (_) {
      return false;
    }
  }

  static final timeZone = ValueNotifier(_read('time-zone', 'Asia/Singapore'));
  static final dateFormat = ValueNotifier(
    _read('date-format', 'day-month-year'),
  );
  static final reduceMotion = ValueNotifier(
    _read('reduce-motion', 'false') == 'true',
  );
  static final tripReminders = ValueNotifier(
    _read('trip-reminders', 'true') == 'true',
  );

  static bool selectTimeZone(String value) {
    timeZone.value = value;
    return _store('time-zone', value);
  }

  static bool selectDateFormat(String value) {
    dateFormat.value = value;
    return _store('date-format', value);
  }

  static bool selectReduceMotion(bool value) {
    reduceMotion.value = value;
    return _store('reduce-motion', '$value');
  }

  static bool selectTripReminders(bool value) {
    tripReminders.value = value;
    return _store('trip-reminders', '$value');
  }

  static void applyAccountPreferences({
    required String timeZone,
    required bool tripReminders,
  }) {
    AfterglowAccountPreferences.timeZone.value = timeZone;
    AfterglowAccountPreferences.tripReminders.value = tripReminders;
  }

  static void resetAccountPreferences() =>
      applyAccountPreferences(timeZone: 'Asia/Singapore', tripReminders: true);
}

enum AfterglowDateLength { short, medium, full }

abstract final class AfterglowDates {
  static const _patterns = {
    'day-month-year': 'dd/MM/yyyy',
    'month-day-year': 'MM/dd/yyyy',
    'year-month-day': 'yyyy/MM/dd',
  };

  static String selected(DateTime date, {String? format}) {
    final pattern =
        _patterns[format ?? AfterglowAccountPreferences.dateFormat.value] ??
        _patterns['day-month-year']!;
    return DateFormat(pattern).format(date);
  }

  static String format(
    BuildContext context,
    DateTime date, {
    AfterglowDateLength length = AfterglowDateLength.medium,
  }) {
    if (afterglowEnabled) {
      return selected(date);
    }
    final localizations = MaterialLocalizations.of(context);
    return switch (length) {
      AfterglowDateLength.short => localizations.formatShortDate(date),
      AfterglowDateLength.medium => localizations.formatMediumDate(date),
      AfterglowDateLength.full => localizations.formatFullDate(date),
    };
  }
}

abstract final class Afterglow {
  // Brand swatches from the supplied reference.
  static const ink = Color(0xff1f2430);
  static const sunset = Color(0xffff7a59);
  static const peach = Color(0xffffc4a3);
  static const ivory = Color(0xfffff8f3);
  static const mist = Color(0xffa6b8ff);

  static const surface = Color(0xfffffdfb);
  static const secondary = Color(0xff575e69);
  static const action = Color(0xffa33829);
  static const selection = Color(0xffffe9df);
  static const line = Color(0xffe7dfda);

  static ThemeData theme({bool dark = false}) {
    const buttonSize = Size(40, 40);
    final control = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(11),
    );
    final scheme = dark
        ? const ColorScheme.dark(
            primary: Color(0xffffad9b),
            onPrimary: Color(0xff321810),
            secondary: Color(0xffb9bec8),
            secondaryContainer: Color(0xff473139),
            onSecondaryContainer: Color(0xfff7f4f1),
            surface: Color(0xff222630),
            onSurface: Color(0xfff7f4f1),
            onSurfaceVariant: Color(0xffb9bec8),
            outline: Color(0xff9a9fab),
            outlineVariant: Color(0xff383d48),
            error: Color(0xffffb4aa),
          )
        : const ColorScheme.light(
            primary: action,
            onPrimary: Colors.white,
            secondary: secondary,
            secondaryContainer: selection,
            onSecondaryContainer: ink,
            surface: surface,
            onSurface: ink,
            onSurfaceVariant: secondary,
            outline: Color(0xff83746f),
            outlineVariant: line,
            error: Color(0xffa52e35),
          );
    final base = ThemeData(
      brightness: scheme.brightness,
      colorScheme: scheme,
      fontFamily: 'AfterglowSans',
      fontFamilyFallback: const ['Segoe UI', 'Arial', 'sans-serif'],
      scaffoldBackgroundColor: dark ? const Color(0xff171a22) : ivory,
      dividerColor: scheme.outlineVariant,
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(minimumSize: buttonSize, shape: control),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          minimumSize: buttonSize,
          shape: control,
        ),
      ),
      appBarTheme: AppBarTheme(
        backgroundColor: scheme.surface,
        surfaceTintColor: Colors.transparent,
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: scheme.surface,
        isDense: true,
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(11)),
      ),
    );
    TextStyle heading(TextStyle? style, double size) =>
        (style ?? const TextStyle()).copyWith(
          fontSize: size,
          height: 1.15,
          letterSpacing: size >= 30 ? -.9 : -.35,
          fontWeight: FontWeight.w700,
        );
    return base.copyWith(
      textTheme: base.textTheme.copyWith(
        displaySmall: heading(base.textTheme.displaySmall, 33),
        headlineLarge: heading(base.textTheme.headlineLarge, 30),
        headlineSmall: heading(base.textTheme.headlineSmall, 22),
      ),
    );
  }
}

class AfterglowGlyph extends StatelessWidget {
  const AfterglowGlyph(
    this.name, {
    this.selected = false,
    this.size = 19,
    super.key,
  });

  final String name;
  final bool selected;
  final double size;

  @override
  Widget build(BuildContext context) {
    final directory = selected ? 'icons/selected' : 'icons';
    return SvgPicture.asset(
      'assets/afterglow/$directory/$name.svg',
      width: size,
      height: size,
      colorFilter: ColorFilter.mode(
        IconTheme.of(context).color ?? Afterglow.ink,
        BlendMode.srcIn,
      ),
      excludeFromSemantics: true,
    );
  }
}

class AfterglowBrand extends StatelessWidget {
  const AfterglowBrand({this.showName = true, super.key});

  final bool showName;

  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      SvgPicture.asset(
        'assets/afterglow/brand/mark.svg',
        width: 34,
        height: 34,
        excludeFromSemantics: showName,
        semanticsLabel: showName ? null : 'TripMate home',
      ),
      if (showName) ...[
        const SizedBox(width: 7),
        Text(
          'TripMate',
          style: Theme.of(context).textTheme.titleLarge?.copyWith(
            color: Theme.of(context).colorScheme.onSurface,
            fontWeight: FontWeight.w800,
            letterSpacing: -.65,
          ),
        ),
      ],
    ],
  );
}
