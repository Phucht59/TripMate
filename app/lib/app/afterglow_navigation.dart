import 'package:material_ui/material_ui.dart';

import 'afterglow.dart';
import 'afterglow_language.dart';

class AfterglowNavigation extends StatelessWidget {
  const AfterglowNavigation({
    required this.index,
    required this.destinations,
    required this.onSelect,
    required this.search,
    required this.create,
    required this.actions,
    this.enabled = true,
    super.key,
  });

  final int index;
  final List<String> destinations;
  final ValueChanged<int> onSelect;
  final Widget? search;
  final Widget? create;
  final List<Widget> actions;
  final bool enabled;

  static const _glyphs = [
    'home',
    'explore',
    'journey',
    'community',
    'bookmark',
  ];

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Material(
      color: colors.surface,
      child: DecoratedBox(
        decoration: BoxDecoration(
          border: Border(bottom: BorderSide(color: colors.outlineVariant)),
        ),
        child: SafeArea(
          bottom: false,
          child: LayoutBuilder(
            builder: (context, constraints) {
              final width = constraints.maxWidth;
              final navLabels = width >= 880;
              final side = width >= 1240
                  ? 36.0
                  : width >= 720
                  ? 20.0
                  : 8.0;
              return SizedBox(
                height: 64,
                child: SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: ConstrainedBox(
                    constraints: BoxConstraints(minWidth: width),
                    child: Padding(
                      padding: EdgeInsets.symmetric(horizontal: side),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Tooltip(
                            message: afterglowText(context, 'TripMate home'),
                            excludeFromSemantics: true,
                            child: TextButton(
                              onPressed: enabled ? () => onSelect(0) : null,
                              style: TextButton.styleFrom(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 3,
                                ),
                              ),
                              child: AfterglowBrand(showName: width >= 720),
                            ),
                          ),
                          Row(
                            children: [
                              for (
                                var tab = 0;
                                tab < destinations.length;
                                tab++
                              )
                                _Destination(
                                  label: afterglowText(
                                    context,
                                    destinations[tab],
                                  ),
                                  glyph: _glyphs[tab],
                                  selected: index == tab,
                                  showLabel: navLabels,
                                  onPressed: enabled
                                      ? () => onSelect(tab)
                                      : null,
                                ),
                            ],
                          ),
                          Row(
                            children: [
                              ?search,
                              if (create != null) ...[
                                const SizedBox(width: 8),
                                create!,
                              ],
                              ...actions,
                            ],
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              );
            },
          ),
        ),
      ),
    );
  }
}

class _Destination extends StatelessWidget {
  const _Destination({
    required this.label,
    required this.glyph,
    required this.selected,
    required this.showLabel,
    required this.onPressed,
  });

  final String label;
  final String glyph;
  final bool selected;
  final bool showLabel;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final color = onPressed == null
        ? colors.onSurface.withValues(alpha: .38)
        : selected
        ? colors.primary
        : colors.onSurface;
    final control = TextButton(
      onPressed: onPressed,
      style: ButtonStyle(
        foregroundColor: WidgetStateProperty.resolveWith(
          (states) => states.contains(WidgetState.disabled)
              ? colors.onSurface.withValues(alpha: .38)
              : color,
        ),
        backgroundColor: WidgetStatePropertyAll(
          selected ? colors.secondaryContainer : Colors.transparent,
        ),
        side: WidgetStateProperty.resolveWith(
          (states) => states.contains(WidgetState.focused)
              ? BorderSide(color: colors.primary, width: 2)
              : BorderSide.none,
        ),
        minimumSize: WidgetStatePropertyAll(Size(showLabel ? 0 : 42, 38)),
        padding: WidgetStatePropertyAll(
          EdgeInsets.symmetric(horizontal: showLabel ? 12 : 8),
        ),
        shape: WidgetStatePropertyAll(
          RoundedRectangleBorder(borderRadius: BorderRadius.circular(11)),
        ),
        animationDuration: MediaQuery.disableAnimationsOf(context)
            ? Duration.zero
            : const Duration(milliseconds: 160),
      ),
      child: Semantics(
        selected: selected,
        label: showLabel ? null : label,
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            IconTheme(
              data: IconThemeData(color: color),
              child: AfterglowGlyph(glyph, selected: selected),
            ),
            if (showLabel) ...[
              const SizedBox(width: 6),
              Text(
                label,
                style: TextStyle(
                  fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                ),
              ),
            ],
          ],
        ),
      ),
    );
    return showLabel
        ? control
        : Tooltip(message: label, excludeFromSemantics: true, child: control);
  }
}
