import 'package:material_ui/material_ui.dart';

import 'afterglow.dart';

abstract final class Editorial {
  static const paper = afterglowEnabled ? Afterglow.ivory : Color(0xfffbf7f1);
  static const ink = afterglowEnabled ? Afterglow.ink : Color(0xff282820);
  static const quiet = afterglowEnabled
      ? Afterglow.secondary
      : Color(0xff615e52);
  static const clay = afterglowEnabled ? Afterglow.action : Color(0xffa7422b);
  static const tint = afterglowEnabled
      ? Afterglow.selection
      : Color(0xfff4dfd3);
  static const line = afterglowEnabled ? Afterglow.line : Color(0xffe5dcd0);
  static const white = afterglowEnabled ? Afterglow.surface : Color(0xfffffdf9);
  static const small = 8.0;
  static const medium = 16.0;
  static const large = 24.0;
  static const section = 32.0;
  static const radius = 16.0;
  static const touch = 48.0;
  static const wide = 900.0;

  static ThemeData theme() {
    if (afterglowEnabled) return Afterglow.theme();
    final base = ThemeData(
      colorScheme: ColorScheme.fromSeed(seedColor: clay).copyWith(
        primary: clay,
        onPrimary: Colors.white,
        secondaryContainer: tint,
        onSecondaryContainer: ink,
        surface: white,
        onSurface: ink,
        onSurfaceVariant: quiet,
        outline: const Color(0xff8a8174),
        outlineVariant: line,
      ),
      scaffoldBackgroundColor: paper,
      dividerColor: line,
    );
    TextStyle? serif(TextStyle? style, double size) => style?.copyWith(
      fontFamily: 'Newsreader',
      fontFamilyFallback: const ['serif'],
      color: ink,
      fontSize: size,
      height: 1.08,
    );
    const buttonSize = Size(touch, touch);
    final buttonShape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(radius),
    );
    return base.copyWith(
      textTheme: base.textTheme.copyWith(
        displaySmall: serif(base.textTheme.displaySmall, 36),
        headlineLarge: serif(base.textTheme.headlineLarge, 30),
        headlineSmall: serif(base.textTheme.headlineSmall, 26),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: buttonSize,
          shape: buttonShape,
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          minimumSize: buttonSize,
          shape: buttonShape,
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: white,
        indicatorColor: tint,
        labelTextStyle: WidgetStateProperty.resolveWith(
          (states) => TextStyle(
            fontSize: 12,
            letterSpacing: 0.15,
            fontWeight: states.contains(WidgetState.selected)
                ? FontWeight.w700
                : FontWeight.w500,
          ),
        ),
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: paper,
        surfaceTintColor: paper,
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: white,
        isDense: true,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 12,
          vertical: 12,
        ),
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(radius)),
      ),
    );
  }
}

class PageFrame extends StatelessWidget {
  const PageFrame({
    required this.children,
    this.maxWidth = afterglowEnabled ? AfterglowLayout.maxContentWidth : 1120,
    this.controller,
    super.key,
  });
  final List<Widget> children;
  final double maxWidth;
  final ScrollController? controller;

  @override
  Widget build(BuildContext context) {
    final width = MediaQuery.sizeOf(context).width;
    final wide = width >= Editorial.wide;
    final compact = afterglowEnabled && AfterglowLayout.isCompact(width);
    final horizontal = afterglowEnabled
        ? (width >= 1200 ? 32.0 : 20.0)
        : (wide ? Editorial.section : Editorial.medium);
    final outerMaxWidth = afterglowEnabled
        ? maxWidth + horizontal * 2
        : maxWidth;
    return Align(
      alignment: Alignment.topCenter,
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: outerMaxWidth),
        child: ListView(
          controller: controller,
          padding: EdgeInsets.fromLTRB(
            horizontal,
            wide ? Editorial.large : Editorial.medium,
            horizontal,
            compact
                ? 112.0
                : afterglowEnabled
                ? 48.0
                : Editorial.section,
          ),
          children: children,
        ),
      ),
    );
  }
}

class EditorialPanel extends StatelessWidget {
  const EditorialPanel({
    required this.child,
    this.padding = const EdgeInsets.all(Editorial.medium),
    super.key,
  });
  final Widget child;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) => Container(
    padding: padding,
    decoration: BoxDecoration(
      color: Theme.of(context).colorScheme.surface,
      border: Border.all(color: Theme.of(context).colorScheme.outlineVariant),
      borderRadius: BorderRadius.circular(
        afterglowEnabled ? AfterglowRadii.card : Editorial.radius,
      ),
    ),
    child: child,
  );
}

class TripCover extends StatelessWidget {
  const TripCover({required this.child, this.imageAsset, super.key});
  final Widget child;
  final String? imageAsset;
  static const foreground = Color(0xfffff8ed);

  @override
  Widget build(BuildContext context) => ClipRRect(
    borderRadius: BorderRadius.circular(Editorial.radius),
    child: DecoratedBox(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.bottomLeft,
          end: Alignment.topRight,
          colors: [Color(0xff253331), Color(0xff365451), Color(0xff56645a)],
        ),
      ),
      child: Stack(
        children: [
          if (imageAsset case final asset?) ...[
            Positioned.fill(
              child: Image.asset(
                asset,
                fit: BoxFit.cover,
                alignment: const Alignment(0, 0.45),
                excludeFromSemantics: true,
                errorBuilder: (_, _, _) => const SizedBox.shrink(),
              ),
            ),
            const Positioned.fill(
              child: DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.bottomLeft,
                    end: Alignment.topRight,
                    colors: [
                      Color(0xe6101d1d),
                      Color(0x8a101d1d),
                      Color(0x59101d1d),
                    ],
                  ),
                ),
              ),
            ),
          ],
          ConstrainedBox(
            constraints: BoxConstraints(
              minHeight: imageAsset == null ? 0 : 202,
            ),
            child: SizedBox(
              width: double.infinity,
              child: Padding(
                padding: const EdgeInsets.all(Editorial.large),
                child: IconTheme.merge(
                  data: const IconThemeData(color: foreground),
                  child: Align(
                    alignment: Alignment.bottomLeft,
                    child: DefaultTextStyle.merge(
                      style: const TextStyle(color: foreground),
                      child: child,
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    ),
  );
}

class BundledImage extends StatelessWidget {
  const BundledImage(this.image, {this.height = 180, super.key});
  final String? image;
  final double height;

  @override
  Widget build(BuildContext context) {
    final asset = switch (image) {
      'harbor' => 'assets/b04/harbor.png',
      'terrace' => 'assets/b04/terrace.png',
      _ => null,
    };
    final colors = Theme.of(context).colorScheme;
    Widget fallback() => ColoredBox(
      color: colors.secondaryContainer,
      child: Center(
        child: Icon(Icons.landscape_outlined, color: colors.primary),
      ),
    );
    return SizedBox(
      width: double.infinity,
      height: height,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(14),
        child: asset == null
            ? fallback()
            : Image.asset(
                asset,
                fit: BoxFit.cover,
                excludeFromSemantics: true,
                errorBuilder: (_, _, _) => fallback(),
              ),
      ),
    );
  }
}

class StatePanel extends StatelessWidget {
  const StatePanel(this.title, {this.message, this.action, super.key});
  final String title;
  final String? message;
  final Widget? action;

  @override
  Widget build(BuildContext context) => EditorialPanel(
    child: Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title, style: Theme.of(context).textTheme.titleMedium),
        if (message != null) ...[const SizedBox(height: 6), Text(message!)],
        if (action != null) ...[const SizedBox(height: 10), action!],
      ],
    ),
  );
}
