import 'package:material_ui/material_ui.dart';

/// TripMate V7 Design System Tokens
/// Obsidian Dark and Porcelain Light surface, text and navigation colors.
@immutable
class TripMateTokens extends ThemeExtension<TripMateTokens> {
  const TripMateTokens({
    required this.sidebar,
    required this.glassFill,
    required this.glassFillStrong,
    required this.glassSpecularRim,
    required this.canvas,
    required this.surface,
    required this.surfaceSubtle,
    required this.surfaceElevated,
    required this.border,
    required this.accent,
    required this.accentHover,
    required this.accentSoft,
    required this.accentInk,
    required this.inkPrimary,
    required this.inkSecondary,
    required this.inkMuted,
    required this.success,
    required this.successSoft,
    required this.warning,
    required this.warningSoft,
    required this.danger,
    required this.dangerSoft,
    required this.heroScrimStart,
    required this.heroScrimEnd,
    required this.isDark,
  });

  static const double sidebarExpandedWidth = 240;
  static const double sidebarCollapsedWidth = 72;
  static const double sidebarExpandedBreakpoint = 1280;
  static const double glassBlurSigma = 14;

  final Color sidebar;
  final Color glassFill;
  final Color glassFillStrong;
  final Color glassSpecularRim;
  final Color canvas;
  final Color surface;
  final Color surfaceSubtle;
  final Color surfaceElevated;
  final Color border;
  final Color accent;
  final Color accentHover;
  final Color accentSoft;
  final Color accentInk;
  final Color inkPrimary;
  final Color inkSecondary;
  final Color inkMuted;
  final Color success;
  final Color successSoft;
  final Color warning;
  final Color warningSoft;
  final Color danger;
  final Color dangerSoft;
  final Color heroScrimStart;
  final Color heroScrimEnd;
  final bool isDark;

  // Keep the coral accent on controls while giving their labels AA contrast.
  Color get onAccent => const Color(0xFF0B0C10);

  static const TripMateTokens light = TripMateTokens(
    sidebar: Color(0xCCFFFFFF),
    glassFill: Color(0xC7FFFFFF),
    glassFillStrong: Color(0xF0FFFFFF),
    glassSpecularRim: Color(0xD9FFFFFF),
    canvas: Color(0xFFF5F6F8),
    surface: Color(0xFFFFFFFF),
    surfaceSubtle: Color(0xFFEEF0F4),
    surfaceElevated: Color(0xFFEEF0F4),
    border: Color(0xFFE3E5E8),
    accent: Color(0xFFE0563E),
    accentHover: Color(0xFFBD412F),
    accentSoft: Color(0xFFFBE8E5),
    accentInk: Color(0xFF9D3423),
    inkPrimary: Color(0xFF111318),
    inkSecondary: Color(0xFF5E6573),
    inkMuted: Color(0xFF646C79),
    success: Color(0xFF1F7A4D),
    successSoft: Color(0xFFE7F5EE),
    warning: Color(0xFFB25E09),
    warningSoft: Color(0xFFFEF3E6),
    danger: Color(0xFFB82E2E),
    dangerSoft: Color(0xFFFDECEC),
    heroScrimStart: Color(0xCC181513),
    heroScrimEnd: Color(0x22181513),
    isDark: false,
  );

  static const TripMateTokens dark = TripMateTokens(
    sidebar: Color(0xFF101218),
    glassFill: Color(0xB81A1E29),
    glassFillStrong: Color(0xE0161922),
    glassSpecularRim: Color(0x24FFFFFF),
    canvas: Color(0xFF0B0C10),
    surface: Color(0xFF141720),
    surfaceSubtle: Color(0xFF1B1F2A),
    surfaceElevated: Color(0xFF1B1F2A),
    border: Color(0xFF272A32),
    accent: Color(0xFFF47763),
    accentHover: Color(0xFFFF8773),
    accentSoft: Color(0xFF392628),
    accentInk: Color(0xFFF47763),
    inkPrimary: Color(0xFFF5F6F8),
    inkSecondary: Color(0xFFA2AAB8),
    inkMuted: Color(0xFF969FAE),
    success: Color(0xFF34C77B),
    successSoft: Color(0xFF193528),
    warning: Color(0xFFF5A623),
    warningSoft: Color(0xFF3A2916),
    danger: Color(0xFFF05A5A),
    dangerSoft: Color(0xFF3B1B1B),
    heroScrimStart: Color(0xDD0E0D0C),
    heroScrimEnd: Color(0x330E0D0C),
    isDark: true,
  );

  List<BoxShadow> get cardShadow => isDark
      ? const []
      : const [
          BoxShadow(
            color: Color(0x0D181615),
            blurRadius: 18,
            offset: Offset(0, 6),
          ),
        ];

  List<BoxShadow> get popoverShadow => isDark
      ? const [
          BoxShadow(
            color: Color(0x66000000),
            blurRadius: 24,
            offset: Offset(0, 10),
          ),
        ]
      : const [
          BoxShadow(
            color: Color(0x1A181615),
            blurRadius: 28,
            offset: Offset(0, 12),
          ),
        ];

  @override
  TripMateTokens copyWith({
    Color? sidebar,
    Color? glassFill,
    Color? glassFillStrong,
    Color? glassSpecularRim,
    Color? canvas,
    Color? surface,
    Color? surfaceSubtle,
    Color? surfaceElevated,
    Color? border,
    Color? accent,
    Color? accentHover,
    Color? accentSoft,
    Color? accentInk,
    Color? inkPrimary,
    Color? inkSecondary,
    Color? inkMuted,
    Color? success,
    Color? successSoft,
    Color? warning,
    Color? warningSoft,
    Color? danger,
    Color? dangerSoft,
    Color? heroScrimStart,
    Color? heroScrimEnd,
    bool? isDark,
  }) {
    return TripMateTokens(
      sidebar: sidebar ?? this.sidebar,
      glassFill: glassFill ?? this.glassFill,
      glassFillStrong: glassFillStrong ?? this.glassFillStrong,
      glassSpecularRim: glassSpecularRim ?? this.glassSpecularRim,
      canvas: canvas ?? this.canvas,
      surface: surface ?? this.surface,
      surfaceSubtle: surfaceSubtle ?? this.surfaceSubtle,
      surfaceElevated: surfaceElevated ?? this.surfaceElevated,
      border: border ?? this.border,
      accent: accent ?? this.accent,
      accentHover: accentHover ?? this.accentHover,
      accentSoft: accentSoft ?? this.accentSoft,
      accentInk: accentInk ?? this.accentInk,
      inkPrimary: inkPrimary ?? this.inkPrimary,
      inkSecondary: inkSecondary ?? this.inkSecondary,
      inkMuted: inkMuted ?? this.inkMuted,
      success: success ?? this.success,
      successSoft: successSoft ?? this.successSoft,
      warning: warning ?? this.warning,
      warningSoft: warningSoft ?? this.warningSoft,
      danger: danger ?? this.danger,
      dangerSoft: dangerSoft ?? this.dangerSoft,
      heroScrimStart: heroScrimStart ?? this.heroScrimStart,
      heroScrimEnd: heroScrimEnd ?? this.heroScrimEnd,
      isDark: isDark ?? this.isDark,
    );
  }

  @override
  TripMateTokens lerp(ThemeExtension<TripMateTokens>? other, double t) {
    if (other is! TripMateTokens) return this;
    return TripMateTokens(
      sidebar: Color.lerp(sidebar, other.sidebar, t)!,
      glassFill: Color.lerp(glassFill, other.glassFill, t)!,
      glassFillStrong: Color.lerp(glassFillStrong, other.glassFillStrong, t)!,
      glassSpecularRim: Color.lerp(glassSpecularRim, other.glassSpecularRim, t)!,
      canvas: Color.lerp(canvas, other.canvas, t)!,
      surface: Color.lerp(surface, other.surface, t)!,
      surfaceSubtle: Color.lerp(surfaceSubtle, other.surfaceSubtle, t)!,
      surfaceElevated: Color.lerp(surfaceElevated, other.surfaceElevated, t)!,
      border: Color.lerp(border, other.border, t)!,
      accent: Color.lerp(accent, other.accent, t)!,
      accentHover: Color.lerp(accentHover, other.accentHover, t)!,
      accentSoft: Color.lerp(accentSoft, other.accentSoft, t)!,
      accentInk: Color.lerp(accentInk, other.accentInk, t)!,
      inkPrimary: Color.lerp(inkPrimary, other.inkPrimary, t)!,
      inkSecondary: Color.lerp(inkSecondary, other.inkSecondary, t)!,
      inkMuted: Color.lerp(inkMuted, other.inkMuted, t)!,
      success: Color.lerp(success, other.success, t)!,
      successSoft: Color.lerp(successSoft, other.successSoft, t)!,
      warning: Color.lerp(warning, other.warning, t)!,
      warningSoft: Color.lerp(warningSoft, other.warningSoft, t)!,
      danger: Color.lerp(danger, other.danger, t)!,
      dangerSoft: Color.lerp(dangerSoft, other.dangerSoft, t)!,
      heroScrimStart: Color.lerp(heroScrimStart, other.heroScrimStart, t)!,
      heroScrimEnd: Color.lerp(heroScrimEnd, other.heroScrimEnd, t)!,
      isDark: t < 0.5 ? isDark : other.isDark,
    );
  }
}

extension V7ThemeContext on BuildContext {
  TripMateTokens get v7 => Theme.of(this).extension<TripMateTokens>() ?? TripMateTokens.light;
}

class V7Space {
  static const double xxs = 4;
  static const double xs = 8;
  static const double sm = 12;
  static const double md = 16;
  static const double lg = 20;
  static const double xl = 24;
  static const double xxl = 32;
  static const double xxxl = 40;
  static const double maxContentWidth = 1360;
}

class V7Radius {
  static const double sm = 8;
  static const double md = 12;
  static const double lg = 16;
  static const double xl = 20;
  static const double pill = 999;
}

class V7Motion {
  static const Curve standard = Cubic(0.22, 1, 0.36, 1);
  static Duration micro(BuildContext context, {bool reduced = false}) {
    if (reduced || MediaQuery.disableAnimationsOf(context)) {
      return Duration.zero;
    }
    return const Duration(milliseconds: 150);
  }

  static Duration overlay(BuildContext context, {bool reduced = false}) {
    if (reduced || MediaQuery.disableAnimationsOf(context)) {
      return Duration.zero;
    }
    return const Duration(milliseconds: 220);
  }
}

const double v7DesktopBreakpoint = 1024;
const double v7PhoneContentWidth = 620;

bool v7UsesPhoneLayout(double width) => width < v7DesktopBreakpoint;

class V7Theme {
  static const _localFontFallback = ['Noto Emoji', 'Noto Sans Symbols 2'];

  static ThemeData build(TripMateTokens c) {
    final brightness = c.isDark ? Brightness.dark : Brightness.light;
    final base = ThemeData(
      useMaterial3: true,
      brightness: brightness,
      fontFamily: 'CoastalInter',
      fontFamilyFallback: _localFontFallback,
      scaffoldBackgroundColor: c.canvas,
      colorScheme: ColorScheme(
        brightness: brightness,
        primary: c.accent,
        onPrimary: c.onAccent,
        secondary: c.accentSoft,
        onSecondary: c.accentInk,
        error: c.danger,
        onError: Colors.white,
        surface: c.surface,
        onSurface: c.inkPrimary,
        outline: c.border,
      ),
      extensions: [c],
    );

    return base.copyWith(
      textTheme: base.textTheme.copyWith(
        displaySmall: TextStyle(
          fontFamily: 'CoastalInter',
          fontSize: 34,
          height: 1.18,
          fontWeight: FontWeight.w700,
          letterSpacing: -0.6,
          color: c.inkPrimary,
        ),
        headlineMedium: TextStyle(
          fontFamily: 'CoastalInter',
          fontSize: 26,
          height: 1.24,
          fontWeight: FontWeight.w700,
          letterSpacing: -0.4,
          color: c.inkPrimary,
        ),
        titleLarge: TextStyle(
          fontFamily: 'CoastalInter',
          fontSize: 20,
          height: 1.3,
          fontWeight: FontWeight.w700,
          letterSpacing: -0.2,
          color: c.inkPrimary,
        ),
        titleMedium: TextStyle(
          fontFamily: 'CoastalInter',
          fontSize: 16,
          height: 1.35,
          fontWeight: FontWeight.w600,
          color: c.inkPrimary,
        ),
        bodyLarge: TextStyle(
          fontFamily: 'CoastalInter',
          fontSize: 15,
          height: 1.5,
          fontWeight: FontWeight.w400,
          color: c.inkPrimary,
        ),
        bodyMedium: TextStyle(
          fontFamily: 'CoastalInter',
          fontSize: 14,
          height: 1.45,
          fontWeight: FontWeight.w400,
          color: c.inkSecondary,
        ),
        labelLarge: TextStyle(
          fontFamily: 'CoastalInter',
          fontSize: 13.5,
          height: 1.3,
          fontWeight: FontWeight.w600,
          color: c.inkPrimary,
        ),
        labelSmall: TextStyle(
          fontFamily: 'CoastalInter',
          fontSize: 12,
          height: 1.3,
          fontWeight: FontWeight.w500,
          color: c.inkSecondary,
        ),
      ).apply(fontFamilyFallback: _localFontFallback),
      dividerTheme: DividerThemeData(color: c.border, thickness: 1, space: 1),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: c.surfaceSubtle,
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(V7Radius.md),
          borderSide: BorderSide(color: c.border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(V7Radius.md),
          borderSide: BorderSide(color: c.border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(V7Radius.md),
          borderSide: BorderSide(color: c.accent, width: 1.8),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: c.accent,
          foregroundColor: c.onAccent,
          minimumSize: const Size(44, 42),
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 11),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(V7Radius.pill),
          ),
          textStyle: const TextStyle(
            fontFamily: 'CoastalInter',
            fontFamilyFallback: _localFontFallback,
            fontSize: 14,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: c.inkPrimary,
          side: BorderSide(color: c.border),
          minimumSize: const Size(44, 42),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(V7Radius.pill),
          ),
          textStyle: const TextStyle(
            fontFamily: 'CoastalInter',
            fontFamilyFallback: _localFontFallback,
            fontSize: 14,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
      focusColor: c.accent.withValues(alpha: 0.22),
    );
  }
}

/// Lightweight bilingual helper (Vietnamese / English)
String v7T(bool isVi, String vi, String en) => isVi ? vi : en;
