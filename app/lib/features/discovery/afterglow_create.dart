import 'dart:math' as math;

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/afterglow.dart';
import '../../app/afterglow_language.dart';
import '../../app/design.dart';
import '../social/composer.dart';
import '../social/living_guide.dart';
import '../social/media_repository.dart';
import '../social/repository.dart';
import '../trips/creation.dart';
import '../trips/repository.dart';
import 'place_reviews.dart';
import 'repository.dart';

class AfterglowCreate extends ConsumerStatefulWidget {
  const AfterglowCreate({required this.discovery, super.key});

  final DiscoveryRepository discovery;

  @override
  ConsumerState<AfterglowCreate> createState() => _AfterglowCreateState();
}

class _AfterglowCreateState extends ConsumerState<AfterglowCreate>
    with TickerProviderStateMixin {
  final _menu = MenuController();
  final _panelKey = GlobalKey(debugLabel: 'Quick Create popover');
  final _anchor = FocusNode(debugLabel: 'Quick Create');
  final _photo = FocusNode(debugLabel: 'Quick Create photo');
  final _trip = FocusNode(debugLabel: 'Quick Create trip');
  final _tip = FocusNode(debugLabel: 'Quick Create travel tip');
  final _review = FocusNode(debugLabel: 'Quick Create place review');
  late final _motion = AnimationController(vsync: this);
  late final _opacity = AnimationController(vsync: this);
  late final _animation = Listenable.merge([_motion, _opacity]);
  bool _open = false;

  @override
  void initState() {
    super.initState();
    HardwareKeyboard.instance.addHandler(_handleKeys);
  }

  @override
  void dispose() {
    HardwareKeyboard.instance.removeHandler(_handleKeys);
    _motion.dispose();
    _opacity.dispose();
    _anchor.dispose();
    _photo.dispose();
    _trip.dispose();
    _tip.dispose();
    _review.dispose();
    super.dispose();
  }

  bool _handleKeys(KeyEvent event) {
    if (!_open || event is! KeyDownEvent) return false;
    if (event.logicalKey == LogicalKeyboardKey.escape) {
      _menu.close();
      _anchor.requestFocus();
      return true;
    }
    final choices = _choices();
    if (choices.isEmpty) return false;
    final index = choices.indexWhere((node) => node.hasFocus);
    final node = switch (event.logicalKey) {
      LogicalKeyboardKey.home => choices.first,
      LogicalKeyboardKey.end => choices.last,
      LogicalKeyboardKey.arrowDown => choices[(index + 1) % choices.length],
      LogicalKeyboardKey.arrowUp =>
        index < 0 ? choices.last : choices[(index - 1) % choices.length],
      _ => null,
    };
    if (node == null || node.context == null || !node.canRequestFocus) {
      return false;
    }
    node.requestFocus();
    return true;
  }

  List<FocusNode> _choices() => [
    _photo,
    _trip,
    _tip,
    _review,
  ].where((node) => node.context != null && node.canRequestFocus).toList();

  void _show(Offset? position, VoidCallback showOverlay) {
    if (_open) return;
    final reduce = MediaQuery.disableAnimationsOf(context);
    setState(() => _open = true);
    if (!_menu.isOpen) showOverlay();
    if (reduce) {
      _motion.value = 1;
      _opacity.value = 1;
    } else {
      _motion.animateTo(
        1,
        duration: Duration(milliseconds: (240 * (1 - _motion.value)).round()),
        curve: const Cubic(.16, 1, .3, 1),
      );
      _opacity.animateTo(
        1,
        duration: Duration(milliseconds: (140 * (1 - _opacity.value)).round()),
        curve: Curves.easeOut,
      );
    }
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && _open) {
        _choices().firstOrNull?.requestFocus();
      }
    });
  }

  void _hide(VoidCallback hideOverlay) {
    if (!_open) return;
    setState(() => _open = false);
    if (MediaQuery.disableAnimationsOf(context) || _motion.isDismissed) {
      _motion.value = 0;
      _opacity.value = 0;
      hideOverlay();
    } else {
      _opacity.animateBack(
        0,
        duration: Duration(milliseconds: (140 * _opacity.value).round()),
        curve: Curves.easeIn,
      );
      _motion
          .animateBack(
            0,
            duration: Duration(milliseconds: (180 * _motion.value).round()),
            curve: const Cubic(.4, 0, .7, .2),
          )
          .whenComplete(() {
            if (mounted && !_open) hideOverlay();
          });
    }
  }

  Widget _row(
    String label,
    String icon,
    VoidCallback? action, {
    String? unavailable,
    FocusNode? focus,
  }) {
    final colors = Theme.of(context).colorScheme;
    final control = ConstrainedBox(
      constraints: const BoxConstraints(minHeight: 42),
      child: TextButton(
        focusNode: focus,
        onPressed: action == null
            ? null
            : () {
                _menu.close();
                action();
              },
        style:
            TextButton.styleFrom(
              foregroundColor: colors.onSurface,
              minimumSize: const Size.fromHeight(42),
              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
              padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 6),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(8),
              ),
            ).copyWith(
              side: WidgetStateProperty.resolveWith(
                (states) => states.contains(WidgetState.focused)
                    ? BorderSide(color: colors.primary, width: 2)
                    : BorderSide.none,
              ),
            ),
        child: Row(
          children: [
            IconTheme(
              data: IconThemeData(
                color: action == null
                    ? colors.onSurfaceVariant
                    : colors.primary,
              ),
              child: AfterglowGlyph(icon, size: 17),
            ),
            const SizedBox(width: 10),
            Expanded(child: Text(afterglowText(context, label))),
          ],
        ),
      ),
    );
    return unavailable == null || action != null
        ? control
        : Tooltip(message: unavailable, child: control);
  }

  Widget _popup(RawMenuOverlayInfo info, List<Widget> rows) {
    final colors = Theme.of(context).colorScheme;
    const edge = 8.0;
    const gap = 8.0;
    final size = info.overlaySize;
    final anchor = info.anchorRect;
    final width = math.min(222.0, math.max(0.0, size.width - edge * 2));
    final x = (anchor.right - width)
        .clamp(edge, math.max(edge, size.width - width - edge))
        .toDouble();
    final above = anchor.top - edge - gap;
    final below = size.height - anchor.bottom - edge - gap;
    final upward = below < 180 && above > below;
    final height = math.max(0.0, upward ? above : below);
    if (height == 0 || width == 0) return const SizedBox.shrink();

    final panel = Positioned(
      left: x,
      top: upward ? null : anchor.bottom + gap,
      bottom: upward ? size.height - anchor.top + gap : null,
      width: width,
      child: TapRegion(
        key: _panelKey,
        groupId: info.tapRegionGroupId,
        child: ExcludeSemantics(
          excluding: !_open,
          child: ExcludeFocus(
            excluding: !_open,
            child: IgnorePointer(
              ignoring: !_open,
              child: AnimatedBuilder(
                animation: _animation,
                child: ConstrainedBox(
                  constraints: BoxConstraints(maxHeight: height),
                  child: Material(
                    color: colors.surface,
                    elevation: 6,
                    shadowColor: Afterglow.ink.withValues(alpha: .22),
                    clipBehavior: Clip.antiAlias,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                      side: BorderSide(color: colors.outlineVariant),
                    ),
                    child: SingleChildScrollView(
                      padding: const EdgeInsets.all(5),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: rows,
                      ),
                    ),
                  ),
                ),
                builder: (context, panel) {
                  final remaining = 1 - _motion.value;
                  return Opacity(
                    opacity: _opacity.value,
                    child: Transform.translate(
                      offset: Offset(0, (upward ? 8 : -8) * remaining),
                      child: Transform.scale(
                        alignment: FractionalOffset(
                          ((anchor.center.dx - x) / width).clamp(0, 1),
                          upward ? 1 : 0,
                        ),
                        scale: 1 - .12 * remaining,
                        child: panel,
                      ),
                    ),
                  );
                },
              ),
            ),
          ),
        ),
      ),
    );
    return Positioned.fill(
      child: Stack(
        children: [
          if (_open)
            Positioned.fill(
              child: Listener(
                behavior: HitTestBehavior.translucent,
                onPointerDown: (event) {
                  if (anchor.contains(event.localPosition)) return;
                  final box = _panelKey.currentContext?.findRenderObject();
                  if (box is RenderBox &&
                      (Offset.zero & box.size).contains(
                        box.globalToLocal(event.position),
                      )) {
                    return;
                  }
                  _menu.close();
                },
              ),
            ),
          panel,
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final trips = ref.watch(tripsProvider);
    final social = ref.watch(socialProvider);
    final discovery = widget.discovery;
    final canUpload = afterglowMediaEnabled && trips != null && social != null;
    return RawMenuAnchor(
      controller: _menu,
      childFocusNode: _anchor,
      onOpenRequested: _show,
      onCloseRequested: _hide,
      overlayBuilder: (_, info) => _popup(info, [
        _row(
          'Photo / Video',
          'photo',
          canUpload
              ? () async {
                  final container = ProviderScope.containerOf(
                    context,
                    listen: false,
                  );
                  final router = GoRouter.maybeOf(context);
                  final messenger = ScaffoldMessenger.maybeOf(context);
                  final message = afterglowText(context, 'Story published');
                  final wide =
                      MediaQuery.sizeOf(context).width >= Editorial.wide;
                  var publishedAudience = 'members';
                  final published = await composePost(
                    context,
                    social,
                    discovery,
                    trips,
                    photoComposer: true,
                    onPublished: (value) => publishedAudience = value,
                  );
                  if (published == true) {
                    try {
                      if (container.read(discoveryProvider) != discovery ||
                          container.read(socialProvider) != social) {
                        return;
                      }
                      container.read(socialRefreshProvider.notifier).changed();
                    } on StateError {
                      return;
                    }
                    if (wide && router != null) {
                      router.go(
                        '/community/profile/${Uri.encodeComponent(discovery.profileId)}${publishedAudience == 'private' ? '?tab=private' : ''}',
                      );
                      if (messenger?.mounted == true) {
                        messenger!.showSnackBar(
                          SnackBar(content: Text(message)),
                        );
                      }
                    }
                  }
                }
              : null,
          focus: canUpload ? _photo : null,
          unavailable: 'Media uploads are unavailable',
        ),
        _row(
          'Trip',
          'route',
          trips == null ? null : () => openTripCreation(context, trips),
          focus: _trip,
        ),
        _row(
          'Travel tip',
          'bulb',
          trips == null || social is! FirestoreSocial
              ? null
              : () async {
                  final container = ProviderScope.containerOf(
                    context,
                    listen: false,
                  );
                  final published = await editLivingGuide(
                    context,
                    social,
                    widget.discovery,
                    trips,
                  );
                  if (published == true) {
                    try {
                      if (container.read(discoveryProvider) != discovery ||
                          container.read(socialProvider) != social ||
                          container.read(tripsProvider) != trips) {
                        return;
                      }
                      container.read(socialRefreshProvider.notifier).changed();
                    } on StateError {
                      return;
                    }
                  }
                },
          focus: trips != null && social is FirestoreSocial ? _tip : null,
        ),
        _row(
          'Place review',
          'star',
          discovery is FirestoreDiscovery && discovery.fixture
              ? () => openPlaceReview(context, discovery)
              : null,
          focus: discovery is FirestoreDiscovery && discovery.fixture
              ? _review
              : null,
          unavailable: 'Place reviews require a member session',
        ),
      ]),
      child: Semantics(
        expanded: _open,
        child: Tooltip(
          message: _open ? '' : 'Quick Create',
          excludeFromSemantics: true,
          triggerMode: TooltipTriggerMode.manual,
          child: IconButton.filled(
            focusNode: _anchor,
            style: IconButton.styleFrom(
              minimumSize: const Size.square(38),
              fixedSize: const Size.square(38),
              backgroundColor: _open
                  ? colors.secondaryContainer
                  : Afterglow.sunset,
              foregroundColor: _open ? colors.primary : Afterglow.ink,
              padding: EdgeInsets.zero,
              shape: const CircleBorder(),
            ),
            onPressed: () {
              if (_open) {
                _menu.close();
                _anchor.requestFocus();
              } else {
                _menu.open();
              }
            },
            icon: Semantics(
              label: 'Quick Create',
              child: AfterglowGlyph(_open ? 'close' : 'compose'),
            ),
          ),
        ),
      ),
    );
  }
}
