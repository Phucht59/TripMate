part of 'app.dart';

abstract final class CoastalMotion {
  static const hover = Duration(milliseconds: 120);
  static const press = Duration(milliseconds: 80);
  static const release = Duration(milliseconds: 130);
  static const toggle = Duration(milliseconds: 170);
  static const navigation = Duration(milliseconds: 200);
  static const media = Duration(milliseconds: 180);
  static const carousel = Duration(milliseconds: 240);
  static const conversation = Duration(milliseconds: 190);
  static const dialog = Duration(milliseconds: 220);
  static const panel = Duration(milliseconds: 250);
  static const section = Duration(milliseconds: 180);
  static const page = Duration(milliseconds: 220);
  static const toast = Duration(milliseconds: 200);
  static const exit = Duration(milliseconds: 140);
  static const loadingPulse = Duration(milliseconds: 840);
  static const curve = Cubic(.2, .75, .25, 1);
  static const pageTravel = 4.0;
  static const pageTint = .08;

  static AnimationStyle style(BuildContext context, Duration entry) =>
      AnimationStyle(
        duration: durationOf(context, entry),
        reverseDuration: durationOf(context, exit),
        curve: curve,
        reverseCurve: curve.flipped,
      );

  static AnimationStyle dialogStyle(BuildContext context) =>
      style(context, dialog);

  static AnimationStyle popoverStyle(BuildContext context) =>
      style(context, toggle);

  static ChipAnimationStyle chipStyle(BuildContext context) =>
      ChipAnimationStyle(
        selectAnimation: AnimationStyle(
          duration: durationOf(context, toggle),
          reverseDuration: durationOf(context, exit),
          curve: curve,
        ),
      );
}

Duration durationOf(BuildContext context, Duration base) =>
    MediaQuery.disableAnimationsOf(context) ? Duration.zero : base;

abstract final class Coastal {
  static const ink = Color(0xff1e2c2a);
  static const petrol = Color(0xff1d5658);
  static const sage = Color(0xffe5eeea);
  static const sand = Color(0xfff7f4ee);
  static const canvas = Color(0xfffbfaf7);
  static const clay = Color(0xffb84b2e);
  static const quiet = Color(0xff52635f);
  static const border = Color(0xffd7e0db);
  static const night = Color(0xff203c39);
  static const sun = Color(0xffe9dec5);
  static const success = Color(0xff28634e);
  static const warning = Color(0xff92500c);
  static const error = Color(0xffa2312b);
  static const focus = petrol;
  static const darkSurface = Color(0xff17231f);
  static const darkCanvas = Color(0xff131e1a);
  static const darkPaper = Color(0xff233730);
  static const darkAccent = Color(0xffffbba5);
  static const darkInk = Color(0xffedf4ef);
  static const darkPetrol = Color(0xffa7d9d1);
  static const darkQuiet = Color(0xffbdccc5);
  static const darkSelection = Color(0xff2c4943);
  static const darkWarning = Color(0xffffd2a0);
  static const bodyFamily = 'CoastalInter';
  static const displayFamily = 'Newsreader';
  static const clock = TextStyle(fontFeatures: [FontFeature.tabularFigures()]);

  static ThemeData theme(Brightness brightness, {required bool reduceMotion}) {
    final dark = brightness == Brightness.dark;
    final content = dark ? darkSurface : Colors.white;
    final floor = dark ? darkCanvas : canvas;
    final muted = dark ? darkQuiet : quiet;
    final text = dark ? darkInk : ink;
    final selected = dark ? darkSelection : sage;
    final accent = dark ? darkAccent : clay;
    final colors =
        ColorScheme.fromSeed(
          seedColor: petrol,
          brightness: brightness,
        ).copyWith(
          primary: dark ? darkPetrol : petrol,
          onPrimary: dark ? ink : Colors.white,
          primaryContainer: selected,
          onPrimaryContainer: text,
          secondary: muted,
          onSecondary: dark ? ink : Colors.white,
          secondaryContainer: selected,
          onSecondaryContainer: text,
          tertiary: accent,
          onTertiary: dark ? ink : Colors.white,
          surface: content,
          surfaceContainerLowest: content,
          surfaceContainerLow: floor,
          surfaceContainer: dark ? darkPaper : sand,
          surfaceContainerHigh: dark ? darkPaper : sand,
          surfaceContainerHighest: selected,
          onSurface: text,
          onSurfaceVariant: muted,
          outline: dark ? const Color(0xff92aaa1) : const Color(0xff74857f),
          outlineVariant: dark ? const Color(0xff374b43) : border,
          inverseSurface: dark ? darkInk : ink,
          onInverseSurface: dark ? ink : Colors.white,
          error: dark ? const Color(0xffffb4ab) : error,
        );
    final base = ThemeData(
      colorScheme: colors,
      fontFamily: bodyFamily,
      scaffoldBackgroundColor: colors.surfaceContainerLow,
      dividerColor: colors.outlineVariant,
      focusColor: (dark ? colors.primary : focus).withValues(alpha: .24),
      splashFactory: NoSplash.splashFactory,
    );
    final shape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(8),
    );
    final overlay = WidgetStateProperty.resolveWith<Color?>((states) {
      if (states.contains(WidgetState.focused)) return base.focusColor;
      if (states.contains(WidgetState.pressed)) {
        return colors.onSurface.withValues(alpha: .17);
      }
      if (states.contains(WidgetState.hovered)) {
        return colors.onSurface.withValues(alpha: .08);
      }
      return null;
    });
    WidgetStateProperty<BorderSide?> focusSide(Color color) =>
        WidgetStateProperty.resolveWith(
          (states) => states.contains(WidgetState.focused)
              ? BorderSide(color: color, width: 2)
              : null,
        );
    final buttons = ButtonStyle(
      animationDuration: reduceMotion ? Duration.zero : CoastalMotion.hover,
      shape: WidgetStatePropertyAll(shape),
      minimumSize: const WidgetStatePropertyAll(Size(44, 44)),
      padding: const WidgetStatePropertyAll(
        EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      ),
      overlayColor: overlay,
      foregroundColor: WidgetStateProperty.resolveWith(
        (states) => states.contains(WidgetState.disabled)
            ? colors.onSurface.withValues(alpha: .38)
            : null,
      ),
      side: focusSide(colors.primary),
      foregroundBuilder: _buttonPress,
    );
    final typography = base.textTheme
        .copyWith(
          headlineMedium: const TextStyle(
            fontSize: 34,
            fontWeight: FontWeight.w700,
            letterSpacing: -1.05,
            height: 1.14,
            fontVariations: [FontVariation('opsz', 30)],
          ),
          headlineSmall: const TextStyle(
            fontSize: 24,
            fontWeight: FontWeight.w700,
            letterSpacing: -.65,
            height: 1.16,
            fontVariations: [FontVariation('opsz', 24)],
          ),
          titleLarge: const TextStyle(
            fontSize: 18,
            fontWeight: FontWeight.w700,
            letterSpacing: -.3,
            height: 1.25,
            fontVariations: [FontVariation('opsz', 18)],
          ),
          titleMedium: const TextStyle(
            fontSize: 15,
            fontWeight: FontWeight.w700,
            height: 1.3,
          ),
          bodyLarge: const TextStyle(
            fontSize: 15,
            height: 1.5,
            letterSpacing: 0,
          ),
          bodyMedium: const TextStyle(
            fontSize: 14,
            height: 1.48,
            letterSpacing: 0,
          ),
          bodySmall: TextStyle(
            fontSize: 13,
            height: 1.4,
            color: colors.onSurfaceVariant,
          ),
          labelLarge: const TextStyle(
            fontSize: 13,
            fontWeight: FontWeight.w600,
            height: 1.3,
          ),
          labelSmall: TextStyle(
            fontSize: 12,
            height: 1.4,
            color: colors.onSurfaceVariant,
          ),
        )
        .apply(
          fontFamily: bodyFamily,
          bodyColor: colors.onSurface,
          displayColor: colors.onSurface,
        );
    final pickerSelection = WidgetStateColor.resolveWith(
      (states) => states.contains(WidgetState.selected)
          ? colors.secondaryContainer
          : colors.surfaceContainer,
    );
    final pickerDigits = typography.headlineMedium!
        .merge(clock)
        .copyWith(fontSize: 44, fontWeight: FontWeight.w500);
    return base.copyWith(
      textTheme: typography.copyWith(
        displaySmall: TextStyle(
          fontFamily: displayFamily,
          fontFamilyFallback: const [bodyFamily],
          color: colors.onSurface,
          fontSize: 48,
          fontWeight: FontWeight.w500,
          letterSpacing: -1.4,
          height: 1.05,
          fontVariations: const [FontVariation('opsz', 48)],
        ),
        bodySmall: typography.bodySmall!.copyWith(
          color: colors.onSurfaceVariant,
        ),
        labelSmall: typography.labelSmall!.copyWith(
          color: colors.onSurfaceVariant,
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: buttons.copyWith(side: focusSide(colors.onPrimary)),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: colors.surface,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      ),
      popupMenuTheme: PopupMenuThemeData(
        color: colors.surface,
        surfaceTintColor: Colors.transparent,
        shape: shape,
      ),
      datePickerTheme: DatePickerThemeData(
        backgroundColor: colors.surface,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        headerForegroundColor: colors.onSurface,
        headerHeadlineStyle: typography.headlineSmall,
        weekdayStyle: typography.labelLarge,
        dayStyle: typography.bodyMedium,
      ),
      timePickerTheme: TimePickerThemeData(
        backgroundColor: colors.surface,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        hourMinuteColor: pickerSelection,
        hourMinuteShape: shape,
        hourMinuteTextColor: colors.onSurface,
        hourMinuteTextStyle: pickerDigits,
        timeSelectorSeparatorColor: WidgetStatePropertyAll(colors.onSurface),
        timeSelectorSeparatorTextStyle: WidgetStatePropertyAll(pickerDigits),
        dayPeriodColor: pickerSelection,
        dayPeriodBorderSide: BorderSide(color: colors.outline),
        dayPeriodShape: shape,
        dayPeriodTextColor: colors.onSurface,
        dialBackgroundColor: colors.surfaceContainer,
        dialHandColor: colors.primary,
        dialTextColor: WidgetStateColor.resolveWith(
          (states) => states.contains(WidgetState.selected)
              ? colors.onPrimary
              : colors.onSurface,
        ),
        entryModeIconColor: colors.onSurfaceVariant,
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: buttons.copyWith(
          side: WidgetStateProperty.resolveWith(
            (states) => BorderSide(
              color: states.contains(WidgetState.focused)
                  ? colors.primary
                  : colors.outline,
              width: states.contains(WidgetState.focused) ? 2 : 1,
            ),
          ),
        ),
      ),
      textButtonTheme: TextButtonThemeData(style: buttons),
      iconButtonTheme: IconButtonThemeData(
        style: ButtonStyle(
          animationDuration: reduceMotion ? Duration.zero : CoastalMotion.hover,
          minimumSize: const WidgetStatePropertyAll(Size(44, 44)),
          overlayColor: overlay,
          side: focusSide(colors.onSurface),
          foregroundBuilder: _buttonPress,
        ),
      ),
      chipTheme: base.chipTheme.copyWith(
        backgroundColor: colors.surface,
        selectedColor: colors.secondaryContainer,
        side: BorderSide(color: colors.outlineVariant),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: colors.surface,
        indicatorColor: colors.secondaryContainer,
        iconTheme: WidgetStateProperty.resolveWith(
          (states) => IconThemeData(
            color: states.contains(WidgetState.selected)
                ? colors.primary
                : colors.onSurfaceVariant,
          ),
        ),
        labelTextStyle: WidgetStateProperty.resolveWith(
          (states) => typography.labelSmall!.copyWith(
            color: states.contains(WidgetState.selected)
                ? colors.primary
                : colors.onSurfaceVariant,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: colors.surface,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 13,
          vertical: 12,
        ),
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(8)),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(8),
          borderSide: BorderSide(color: colors.outline),
        ),
        disabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(8),
          borderSide: BorderSide(color: colors.outlineVariant),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(8),
          borderSide: BorderSide(
            color: dark ? colors.primary : focus,
            width: 2,
          ),
        ),
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: colors.inverseSurface,
        contentTextStyle: typography.bodyMedium!.copyWith(
          color: colors.onInverseSurface,
        ),
        shape: shape,
      ),
      tooltipTheme: TooltipThemeData(
        waitDuration: const Duration(milliseconds: 450),
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        textStyle: typography.bodySmall!.copyWith(
          color: colors.onInverseSurface,
        ),
        decoration: ShapeDecoration(color: colors.inverseSurface, shape: shape),
      ),
      dividerTheme: DividerThemeData(color: colors.outlineVariant, space: 22),
    );
  }
}

Widget _buttonPress(
  BuildContext context,
  Set<WidgetState> states,
  Widget? child,
) {
  final pressed =
      states.contains(WidgetState.pressed) &&
      !MediaQuery.disableAnimationsOf(context);
  return TweenAnimationBuilder<double>(
    tween: Tween(end: pressed ? 1 : 0),
    duration: durationOf(
      context,
      pressed ? CoastalMotion.press : CoastalMotion.release,
    ),
    curve: CoastalMotion.curve,
    builder: (_, value, child) => Transform.translate(
      offset: Offset(0, value),
      transformHitTests: false,
      child: Transform.scale(
        scale: 1 - value * .025,
        transformHitTests: false,
        child: child,
      ),
    ),
    child: child,
  );
}

ColorScheme scheme(BuildContext c) => Theme.of(c).colorScheme;
Color surface(BuildContext c) => scheme(c).surface;
Color line(BuildContext c) => scheme(c).outlineVariant;
Color selection(BuildContext c) => scheme(c).secondaryContainer;
Color paper(BuildContext c) => scheme(c).surfaceContainer;

class _CoastalHover extends StatefulWidget {
  const _CoastalHover({
    required this.child,
    this.selected = false,
    this.radius = 12,
  });

  final Widget child;
  final bool selected;
  final double radius;

  @override
  State<_CoastalHover> createState() => _CoastalHoverState();
}

class _CoastalHoverState extends State<_CoastalHover> {
  bool hovered = false;

  @override
  Widget build(BuildContext context) => MouseRegion(
    onEnter: (_) => setState(() => hovered = true),
    onExit: (_) => setState(() => hovered = false),
    child: AnimatedContainer(
      duration: durationOf(
        context,
        hovered ? CoastalMotion.hover : CoastalMotion.toggle,
      ),
      curve: CoastalMotion.curve,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(widget.radius),
        color: widget.selected
            ? selection(context)
            : hovered
            ? scheme(context).primary.withValues(alpha: .07)
            : Colors.transparent,
      ),
      child: widget.child,
    ),
  );
}

InputDecoration _searchDecoration(
  BuildContext context,
  InputDecoration decoration,
) {
  final radius = BorderRadius.circular(22);
  return decoration.copyWith(
    filled: true,
    isDense: true,
    fillColor: selection(context).withValues(alpha: .48),
    enabledBorder: OutlineInputBorder(
      borderRadius: radius,
      borderSide: BorderSide(color: line(context)),
    ),
    focusedBorder: OutlineInputBorder(
      borderRadius: radius,
      borderSide: BorderSide(color: scheme(context).primary, width: 2),
    ),
  );
}

InputDecoration _inlineComposerDecoration(BuildContext context, String label) =>
    InputDecoration(
      labelText: coastalLabel(context, label),
      counterText: '',
      filled: false,
      contentPadding: const EdgeInsets.symmetric(vertical: 12),
      border: InputBorder.none,
      enabledBorder: InputBorder.none,
      focusedBorder: UnderlineInputBorder(
        borderSide: BorderSide(color: scheme(context).primary, width: 2),
      ),
    );

class Brand extends StatelessWidget {
  const Brand({this.compact = false, this.inverse = false, super.key});
  final bool compact, inverse;
  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      Container(
        width: 33,
        height: 33,
        decoration: BoxDecoration(
          color: inverse ? const Color(0xff346460) : Coastal.petrol,
          borderRadius: BorderRadius.circular(11),
        ),
        child: const Icon(Icons.near_me_rounded, color: Colors.white, size: 23),
      ),
      if (!compact) ...[
        const SizedBox(width: 8),
        Flexible(
          child: Text(
            'TripMate',
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 19,
              fontWeight: FontWeight.w800,
              letterSpacing: -.8,
              color: inverse ? Colors.white : scheme(context).onSurface,
            ),
          ),
        ),
      ],
    ],
  );
}

class CoastAvatar extends StatelessWidget {
  const CoastAvatar(this.person, {this.size = 38, super.key});
  final Traveler person;
  final double size;
  @override
  Widget build(BuildContext context) => ClipOval(
    child: SizedBox.square(
      dimension: size,
      child: person.avatar != null
          ? CoastPhoto(person.avatar!, radius: 0, small: true)
          : ColoredBox(
              color: switch (person.color) {
                'peach' => const Color(0xfff5e1d6),
                'sand' => const Color(0xfff1e5c8),
                _ => Coastal.sage,
              },
              child: Center(
                child: Text(
                  person.initials,
                  style: TextStyle(
                    color: Coastal.petrol,
                    fontWeight: FontWeight.w700,
                    fontSize: size * .32,
                  ),
                ),
              ),
            ),
    ),
  );
}

class Eyebrow extends StatelessWidget {
  const Eyebrow(this.text, {this.color, super.key});
  final String text;
  final Color? color;
  @override
  Widget build(BuildContext context) => Text(
    text.toUpperCase(),
    style: Theme.of(context).textTheme.labelSmall!.copyWith(
      letterSpacing: 1.3,
      fontWeight: FontWeight.w700,
      color: color,
    ),
  );
}

class Frame extends StatelessWidget {
  const Frame(
    this.id, {
    required this.children,
    this.maxWidth = 1220,
    this.scrollCacheExtent,
    super.key,
  }) : slivers = null,
       controller = null;
  const Frame.slivers(
    this.id, {
    required this.slivers,
    this.maxWidth = 1220,
    this.controller,
    this.scrollCacheExtent,
    super.key,
  }) : children = const [];
  final String id;
  final List<Widget> children;
  final List<Widget>? slivers;
  final double maxWidth;
  final ScrollController? controller;
  final ScrollCacheExtent? scrollCacheExtent;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      final gutter = box.maxWidth >= 960
          ? 38.0
          : box.maxWidth >= 640
          ? 25.0
          : 16.0;
      final padding = EdgeInsets.fromLTRB(
        gutter,
        box.maxWidth >= 640 ? 29 : 19,
        gutter,
        52,
      );
      return Align(
        alignment: Alignment.topCenter,
        child: ConstrainedBox(
          constraints: BoxConstraints(maxWidth: maxWidth),
          child: slivers == null
              ? ListView(
                  key: PageStorageKey(id),
                  primary: false,
                  padding: padding,
                  scrollCacheExtent: scrollCacheExtent,
                  children: children,
                )
              : CustomScrollView(
                  key: PageStorageKey(id),
                  controller: controller,
                  primary: false,
                  scrollCacheExtent: scrollCacheExtent,
                  slivers: [
                    SliverPadding(
                      padding: padding,
                      sliver: SliverMainAxisGroup(slivers: slivers!),
                    ),
                  ],
                ),
        ),
      );
    },
  );
}

class PageHeading extends StatelessWidget {
  const PageHeading(
    this.title, {
    this.subtitle,
    this.action,
    this.parent,
    this.onBack,
    this.editorial = false,
    super.key,
  });
  final String title;
  final String? subtitle, parent;
  final VoidCallback? onBack;
  final bool editorial;
  final Widget? action;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 23),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (parent != null)
          TextButton.icon(
            onPressed: onBack,
            icon: const Icon(Icons.arrow_back, size: 16),
            label: CoastalText(parent!),
          ),
        LayoutBuilder(
          builder: (context, box) {
            final heading = Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Semantics(
                  header: true,
                  child: Text(
                    title,
                    style: editorial
                        ? Theme.of(context).textTheme.displaySmall!
                              .copyWith(fontSize: box.maxWidth < 450 ? 39 : 49)
                        : Theme.of(context).textTheme.headlineMedium!
                              .copyWith(fontSize: box.maxWidth < 450 ? 29 : 34),
                  ),
                ),
                if (subtitle != null) ...[
                  const SizedBox(height: 5),
                  Text(subtitle!, style: Theme.of(context).textTheme.bodySmall),
                ],
              ],
            );
            if (action == null) return heading;
            return box.maxWidth < 600
                ? Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [heading, const SizedBox(height: 12), action!],
                  )
                : Row(
                    children: [
                      Expanded(child: heading),
                      const SizedBox(width: 16),
                      action!,
                    ],
                  );
          },
        ),
      ],
    ),
  );
}

class Section extends StatelessWidget {
  const Section(this.title, this.child, {this.action, super.key});
  final String title;
  final Widget child;
  final Widget? action;
  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      _SectionHeading(title, action: action),
      child,
    ],
  );
}

class _SectionHeading extends StatelessWidget {
  const _SectionHeading(this.title, {this.action});

  final String title;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    final heading = Semantics(
      header: true,
      child: Text(title, style: Theme.of(context).textTheme.headlineSmall),
    );
    return Padding(
      padding: const EdgeInsets.only(top: 27, bottom: 11),
      child: action == null
          ? heading
          : LayoutBuilder(
              builder: (_, width) => width.maxWidth >= 640
                  ? Row(
                      children: [
                        Expanded(child: heading),
                        const SizedBox(width: 12),
                        action!,
                      ],
                    )
                  : Wrap(
                      spacing: 12,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [heading, action!],
                    ),
            ),
    );
  }
}

class Split extends StatelessWidget {
  const Split(
    this.left,
    this.right, {
    this.leftFlex = 1,
    this.rightFlex = 1,
    this.breakpoint = 680,
    this.gap = 24,
    super.key,
  });
  final Widget left, right;
  final int leftFlex, rightFlex;
  final double breakpoint, gap;
  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (_, box) => box.maxWidth < breakpoint
        ? Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              left,
              SizedBox(height: gap),
              right,
            ],
          )
        : Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(flex: leftFlex, child: left),
              SizedBox(width: gap),
              Expanded(flex: rightFlex, child: right),
            ],
          ),
  );
}

class PhotoGrid extends StatelessWidget {
  const PhotoGrid(this.children, {this.columns = 3, super.key});
  final List<Widget> children;
  final int columns;
  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      final n = math.min(columns, _photoColumns(box.maxWidth));
      const gap = 15.0;
      final width = (box.maxWidth - gap * (n - 1)) / n;
      return Wrap(
        spacing: gap,
        runSpacing: 18,
        children: [
          for (final child in children) SizedBox(width: width, child: child),
        ],
      );
    },
  );
}

int _photoColumns(double width) => width >= 720
    ? 3
    : width >= 460
    ? 2
    : 1;
