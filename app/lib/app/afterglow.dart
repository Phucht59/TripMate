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

abstract final class AfterglowSpace {
  static const xs = 4.0;
  static const sm = 8.0;
  static const md = 12.0;
  static const lg = 16.0;
  static const xl = 20.0;
  static const xxl = 24.0;
  static const section = 32.0;
  static const hero = 40.0;
  static const wide = 48.0;
  static const macro = 64.0;
}

abstract final class AfterglowRadii {
  static const media = 16.0;
  static const card = 18.0;
  static const popover = 20.0;
  static const dock = 34.0;
  static const pill = 999.0;
}

abstract final class AfterglowLayout {
  static const compactBreakpoint = 840.0;
  static const tabletBreakpoint = 600.0;
  static const desktopWideBreakpoint = 1200.0;
  static const maxContentWidth = 1216.0;
  static const headerHeight = 72.0;
  static const compactDockHeight = 67.0;

  static bool isCompact(double width) => width < compactBreakpoint;

  static double pageHorizontalPadding(double width) {
    if (width >= 1400) return 112.0;
    if (width >= 1200) return 56.0;
    if (width >= 840) return 32.0;
    return 20.0;
  }
}

abstract final class AfterglowMotion {
  static const press = Duration(milliseconds: 100);
  static const feedback = Duration(milliseconds: 160);
  static const standard = Duration(milliseconds: 220);
  static const enter = Duration(milliseconds: 280);
  static const exit = Duration(milliseconds: 190);
  static const spatial = Duration(milliseconds: 340);
  static const reduced = Duration(milliseconds: 80);

  static const curve = Curves.easeOutCubic;
  static const exitCurve = Curves.easeInCubic;

  static bool isReduced(BuildContext context) =>
      MediaQuery.disableAnimationsOf(context) ||
      AfterglowAccountPreferences.reduceMotion.value;

  static Duration of(BuildContext context, Duration normal) =>
      isReduced(context) ? Duration.zero : normal;
}

abstract final class Afterglow {
  // V6 Afterglow Design Master semantic tokens (05-SPEC/tokens.json).
  static const canvas = Color(0xffFAF8F6);
  static const surface = Color(0xffFFFEFC);
  static const ink = Color(0xff22232A);
  static const muted = Color(0xff706A67);
  static const divider = Color(0xffE7DFD9);
  static const action = Color(0xffA33D2B);
  static const selection = Color(0xffFBE4D6);

  // Dark theme semantic tokens (05-SPEC/tokens.json).
  static const darkCanvas = Color(0xff1D1919);
  static const darkSurface = Color(0xff292323);
  static const darkInk = Color(0xffFAF0EC);
  static const darkMuted = Color(0xffC2B8B2);
  static const darkDivider = Color(0xff443837);
  static const darkAction = Color(0xffF6A383);
  static const darkSelection = Color(0xff4B302B);

  // Legacy-compatible aliases mapped to V6 semantics.
  static const sunset = Color(0xffFF7A59);
  static const peach = selection;
  static const ivory = canvas;
  static const mist = Color(0xffA6B8FF);
  static const secondary = muted;
  static const line = divider;

  static ThemeData theme({bool dark = false}) {
    const buttonSize = Size(44, 44);
    const pill = StadiumBorder();
    final scheme = dark
        ? const ColorScheme.dark(
            primary: darkAction,
            onPrimary: Color(0xff2A140F),
            secondary: darkMuted,
            secondaryContainer: darkSelection,
            onSecondaryContainer: darkAction,
            surface: darkSurface,
            onSurface: darkInk,
            onSurfaceVariant: darkMuted,
            outline: Color(0xff6B5D5A),
            outlineVariant: darkDivider,
            error: Color(0xffFFB4AA),
          )
        : const ColorScheme.light(
            primary: action,
            onPrimary: Colors.white,
            secondary: muted,
            secondaryContainer: selection,
            onSecondaryContainer: action,
            surface: surface,
            onSurface: ink,
            onSurfaceVariant: muted,
            outline: Color(0xffB9ADA6),
            outlineVariant: divider,
            error: Color(0xffA52E35),
          );
    final base = ThemeData(
      brightness: scheme.brightness,
      colorScheme: scheme,
      fontFamily: 'AfterglowSans',
      fontFamilyFallback: const ['Segoe UI', 'Arial', 'sans-serif'],
      scaffoldBackgroundColor: dark ? darkCanvas : canvas,
      dividerColor: scheme.outlineVariant,
      dividerTheme: DividerThemeData(
        color: scheme.outlineVariant,
        thickness: 1,
        space: 1,
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: buttonSize,
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
          shape: pill,
          textStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          minimumSize: buttonSize,
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
          shape: pill,
          side: BorderSide(color: scheme.outlineVariant),
          backgroundColor: scheme.surface,
          foregroundColor: scheme.onSurface,
          textStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          minimumSize: const Size(44, 40),
          shape: pill,
          textStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: scheme.surface,
        selectedColor: scheme.secondaryContainer,
        side: BorderSide(color: scheme.outlineVariant),
        shape: pill,
        labelStyle: TextStyle(
          color: scheme.onSurface,
          fontWeight: FontWeight.w600,
          fontSize: 13.5,
        ),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      ),
      cardTheme: CardThemeData(
        color: scheme.surface,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AfterglowRadii.card),
          side: BorderSide(color: scheme.outlineVariant),
        ),
      ),
      appBarTheme: AppBarTheme(
        backgroundColor: scheme.surface,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: scheme.surface,
        isDense: true,
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: scheme.outlineVariant),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: scheme.outlineVariant),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: scheme.primary, width: 1.6),
        ),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: scheme.surface,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AfterglowRadii.popover),
        ),
      ),
    );
    TextStyle heading(TextStyle? style, double size, {double height = 1.18}) =>
        (style ?? const TextStyle()).copyWith(
          fontSize: size,
          height: height,
          letterSpacing: size >= 40
              ? -0.45
              : size >= 28
              ? -0.2
              : 0.0,
          fontWeight: FontWeight.w700,
          color: scheme.onSurface,
        );
    return base.copyWith(
      textTheme: base.textTheme.copyWith(
        displayMedium: heading(base.textTheme.displayMedium, 52, height: 1.08),
        displaySmall: heading(base.textTheme.displaySmall, 36, height: 1.15),
        headlineLarge: heading(base.textTheme.headlineLarge, 34, height: 1.18),
        headlineMedium: heading(base.textTheme.headlineMedium, 28, height: 1.2),
        headlineSmall: heading(base.textTheme.headlineSmall, 24, height: 1.22),
        titleLarge: heading(base.textTheme.titleLarge, 20, height: 1.24),
        titleMedium: (base.textTheme.titleMedium ?? const TextStyle()).copyWith(
          fontSize: 16,
          height: 1.32,
          letterSpacing: 0,
          fontWeight: FontWeight.w700,
          color: scheme.onSurface,
        ),
        titleSmall: (base.textTheme.titleSmall ?? const TextStyle()).copyWith(
          fontSize: 14.5,
          height: 1.32,
          letterSpacing: 0,
          fontWeight: FontWeight.w600,
          color: scheme.onSurface,
        ),
        bodyLarge: (base.textTheme.bodyLarge ?? const TextStyle()).copyWith(
          fontSize: 15.5,
          height: 1.5,
          letterSpacing: 0,
          color: scheme.onSurface,
        ),
        bodyMedium: (base.textTheme.bodyMedium ?? const TextStyle()).copyWith(
          fontSize: 14.5,
          height: 1.48,
          letterSpacing: 0,
          color: scheme.onSurface,
        ),
        bodySmall: (base.textTheme.bodySmall ?? const TextStyle()).copyWith(
          fontSize: 13,
          height: 1.42,
          letterSpacing: 0,
          color: scheme.onSurfaceVariant,
        ),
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

/// Crisp theme-aware vector TripMate brand mark (eliminates dark-mode raster
/// halo artifacts while staying razor-sharp at every display density).
class AfterglowBrand extends StatelessWidget {
  const AfterglowBrand({this.showName = true, this.markSize = 30, super.key});

  final bool showName;
  final double markSize;

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final primaryStroke = dark ? '#F7F1EB' : '#1F2430';
    final accentFill = dark ? '#F28C66' : '#E55D43';
    final svg =
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28">'
        '<path d="M2.6 11.6C3.8 6.3 8.8 4.1 15.4 4.1H25.2C22.8 6.6 19.2 8.2 15.2 8.8C10.6 9.4 6.5 10.2 2.6 11.6ZM15.4 10.2C12.3 13.4 10.4 17.2 9.4 21.9C9 23.8 7.8 24.8 5.6 24.8H3.7C4.4 17.5 8.8 12.3 15.4 10.2Z" fill="$primaryStroke"/>'
        '<path d="M24.1 10L27 8.8L25.8 11.7L24.1 10Z" fill="$accentFill"/>'
        '</svg>';
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        SvgPicture.string(
          svg,
          width: markSize,
          height: markSize,
          excludeFromSemantics: showName,
          semanticsLabel: showName ? null : 'TripMate home',
        ),
        if (showName) ...[
          const SizedBox(width: 9),
          Text(
            'TripMate',
            style: Theme.of(context).textTheme.titleLarge?.copyWith(
              color: Theme.of(context).colorScheme.onSurface,
              fontWeight: FontWeight.w800,
              letterSpacing: -.6,
            ),
          ),
        ],
      ],
    );
  }
}
