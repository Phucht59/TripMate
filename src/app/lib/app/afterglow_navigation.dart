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
              final compact = AfterglowLayout.isCompact(width);
              if (compact) {
                return _CompactHeader(
                  width: width,
                  todaySelected: index == 0,
                  onSelectToday: enabled ? () => onSelect(0) : null,
                  search: search,
                  create: create,
                  actions: actions,
                );
              }
              final navLabels = width >= 940;
              final side = width >= 1200 ? 32.0 : 20.0;
              return SizedBox(
                height: AfterglowLayout.headerHeight,
                child: Center(
                  child: ConstrainedBox(
                    constraints: BoxConstraints(
                      maxWidth: AfterglowLayout.maxContentWidth + side * 2,
                    ),
                    child: Padding(
                      padding: EdgeInsets.symmetric(horizontal: side),
                      child: Row(
                        children: [
                          Tooltip(
                            message: afterglowText(context, 'TripMate home'),
                            excludeFromSemantics: true,
                            child: TextButton(
                              onPressed: enabled ? () => onSelect(0) : null,
                              style: TextButton.styleFrom(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 4,
                                  vertical: 6,
                                ),
                              ),
                              child: const AfterglowBrand(
                                showName: true,
                                markSize: 32,
                              ),
                            ),
                          ),
                          const SizedBox(width: 16),
                          Expanded(
                            child: SingleChildScrollView(
                              scrollDirection: Axis.horizontal,
                              child: Row(
                                children: [
                                  for (
                                    var tab = 0;
                                    tab < destinations.length;
                                    tab++
                                  ) ...[
                                    if (tab > 0) const SizedBox(width: 4),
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
                                ],
                              ),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Row(
                            mainAxisSize: MainAxisSize.min,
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

class _CompactHeader extends StatelessWidget {
  const _CompactHeader({
    required this.width,
    required this.todaySelected,
    required this.onSelectToday,
    required this.search,
    required this.create,
    required this.actions,
  });

  final double width;
  final bool todaySelected;
  final VoidCallback? onSelectToday;
  final Widget? search;
  final Widget? create;
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final showWordmark = width >= 355;
    final todayLabel = afterglowText(context, 'Today');
    return SizedBox(
      height: AfterglowLayout.headerHeight,
      child: Padding(
        padding: EdgeInsets.symmetric(horizontal: width >= 370 ? 16 : 10),
        child: Row(
          children: [
            Tooltip(
              message: afterglowText(context, 'TripMate home'),
              excludeFromSemantics: true,
              child: TextButton(
                onPressed: onSelectToday,
                style: TextButton.styleFrom(
                  padding: const EdgeInsets.symmetric(horizontal: 4),
                  minimumSize: const Size(40, 44),
                ),
                child: AfterglowBrand(showName: showWordmark, markSize: 30),
              ),
            ),
            const SizedBox(width: 4),
            Semantics(
              selected: todaySelected,
              button: true,
              child: TextButton(
                onPressed: onSelectToday,
                style: ButtonStyle(
                  minimumSize: const WidgetStatePropertyAll(Size(44, 34)),
                  padding: const WidgetStatePropertyAll(
                    EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  ),
                  backgroundColor: WidgetStatePropertyAll(
                    todaySelected
                        ? colors.secondaryContainer
                        : Colors.transparent,
                  ),
                  foregroundColor: WidgetStatePropertyAll(colors.primary),
                  shape: const WidgetStatePropertyAll(StadiumBorder()),
                  animationDuration: AfterglowMotion.of(
                    context,
                    AfterglowMotion.feedback,
                  ),
                ),
                child: Text(
                  todayLabel,
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ),
            const Spacer(),
            Flexible(
              flex: 0,
              child: SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    ?search,
                    if (create != null) ...[
                      const SizedBox(width: 4),
                      create!,
                    ],
                    ...actions,
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Compact floating 5-tab dock matching the owner-approved mobile reference:
/// Explore / Trips / Community / Saved / Profile (labeled Today lives in header).
class AfterglowCompactDock extends StatelessWidget {
  const AfterglowCompactDock({
    required this.currentBranch,
    required this.onSelectBranch,
    this.enabled = true,
    super.key,
  });

  final int currentBranch;
  final ValueChanged<int> onSelectBranch;
  final bool enabled;

  static const _items = <({int branch, String label, String glyph})>[
    (branch: 1, label: 'Explore', glyph: 'explore'),
    (branch: 2, label: 'Trips', glyph: 'journey'),
    (branch: 3, label: 'Community', glyph: 'community'),
    (branch: 4, label: 'Saved', glyph: 'bookmark'),
    (branch: 6, label: 'Profile', glyph: 'profile'),
  ];

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final dark = Theme.of(context).brightness == Brightness.dark;
    final width = MediaQuery.sizeOf(context).width;
    final showLabels = width >= 355;
    return SafeArea(
      top: false,
      child: Align(
        alignment: Alignment.bottomCenter,
        heightFactor: 1,
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 440),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(10, 4, 10, 10),
            child: Container(
              height: AfterglowLayout.compactDockHeight,
              decoration: BoxDecoration(
                color: colors.surface,
                borderRadius: BorderRadius.circular(AfterglowRadii.dock),
                border: Border.all(color: colors.outlineVariant),
                boxShadow: [
                  BoxShadow(
                    color: (dark ? Colors.black : const Color(0xff22232A))
                        .withValues(alpha: dark ? 0.34 : 0.08),
                    blurRadius: 18,
                    offset: const Offset(0, 6),
                  ),
                ],
              ),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 5),
                child: Row(
                  children: [
                    for (final item in _items)
                      Expanded(
                        child: _DockItem(
                          label: item.label == 'Profile'
                              ? (afterglowVietnamese(context)
                                    ? 'Cá nhân'
                                    : 'Profile')
                              : afterglowText(context, item.label),
                          glyph: item.glyph,
                          selected: currentBranch == item.branch,
                          showLabel: showLabels,
                          onPressed: enabled
                              ? () => onSelectBranch(item.branch)
                              : null,
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _DockItem extends StatelessWidget {
  const _DockItem({
    required this.label,
    required this.glyph,
    required this.selected,
    required this.onPressed,
    this.showLabel = true,
  });

  final String label;
  final String glyph;
  final bool selected;
  final VoidCallback? onPressed;
  final bool showLabel;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final fg = onPressed == null
        ? colors.onSurface.withValues(alpha: 0.38)
        : selected
        ? colors.primary
        : colors.onSurfaceVariant;
    final duration = AfterglowMotion.of(context, AfterglowMotion.feedback);
    return Semantics(
      selected: selected,
      button: true,
      label: label,
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onPressed,
          borderRadius: BorderRadius.circular(28),
          child: AnimatedContainer(
            duration: duration,
            curve: AfterglowMotion.curve,
            decoration: BoxDecoration(
              color: selected ? colors.secondaryContainer : Colors.transparent,
              borderRadius: BorderRadius.circular(28),
            ),
            padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 5),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                IconTheme(
                  data: IconThemeData(color: fg, size: 20),
                  child: glyph == 'profile'
                      ? Icon(
                          selected ? Icons.person : Icons.person_outline,
                          size: 20,
                        )
                      : AfterglowGlyph(glyph, selected: selected, size: 20),
                ),
                if (showLabel) ...[
                  const SizedBox(height: 3),
                  Text(
                    label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 10.5,
                      height: 1.1,
                      fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                      color: fg,
                    ),
                  ),
                ],
              ],
            ),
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
        minimumSize: WidgetStatePropertyAll(Size(showLabel ? 44 : 44, 40)),
        padding: WidgetStatePropertyAll(
          EdgeInsets.symmetric(horizontal: showLabel ? 14 : 10),
        ),
        shape: const WidgetStatePropertyAll(StadiumBorder()),
        animationDuration: AfterglowMotion.of(
          context,
          AfterglowMotion.feedback,
        ),
      ),
      child: Semantics(
        selected: selected,
        label: showLabel ? null : label,
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            IconTheme(
              data: IconThemeData(color: color),
              child: AfterglowGlyph(glyph, selected: selected, size: 18),
            ),
            if (showLabel) ...[
              const SizedBox(width: 7),
              Text(
                label,
                style: TextStyle(
                  fontSize: 14,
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
