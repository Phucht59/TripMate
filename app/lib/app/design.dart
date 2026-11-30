import 'package:material_ui/material_ui.dart';

abstract final class Editorial {
  static const paper = Color(0xfffbf7f1);
  static const ink = Color(0xff282820);
  static const quiet = Color(0xff615e52);
  static const clay = Color(0xffa7422b);
  static const tint = Color(0xfff4dfd3);
  static const line = Color(0xffe5dcd0);
  static const white = Color(0xfffffdf9);
  static const wide = 900.0;

  static ThemeData theme() {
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
    TextStyle? serif(TextStyle? style) => style?.copyWith(
      fontFamily: 'Newsreader',
      fontFamilyFallback: const ['serif'],
      color: ink,
    );
    return base.copyWith(
      textTheme: base.textTheme.copyWith(
        displaySmall: serif(base.textTheme.displaySmall),
        headlineLarge: serif(base.textTheme.headlineLarge),
        headlineSmall: serif(base.textTheme.headlineSmall),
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
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
      ),
    );
  }
}

class PageFrame extends StatelessWidget {
  const PageFrame({required this.children, this.maxWidth = 1120, super.key});
  final List<Widget> children;
  final double maxWidth;

  @override
  Widget build(BuildContext context) {
    final wide = MediaQuery.sizeOf(context).width >= Editorial.wide;
    return Align(
      alignment: Alignment.topCenter,
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: maxWidth),
        child: ListView(
          padding: EdgeInsets.fromLTRB(
            wide ? 38 : 18,
            wide ? 24 : 14,
            wide ? 38 : 18,
            32,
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
    this.padding = const EdgeInsets.all(16),
    super.key,
  });
  final Widget child;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) => Container(
    padding: padding,
    decoration: BoxDecoration(
      color: Editorial.white,
      border: Border.all(color: Editorial.line),
      borderRadius: BorderRadius.circular(16),
    ),
    child: child,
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
    Widget fallback() => const ColoredBox(
      color: Editorial.tint,
      child: Center(
        child: Icon(Icons.landscape_outlined, color: Editorial.clay),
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
