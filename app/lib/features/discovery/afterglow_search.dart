import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/afterglow.dart';
import '../../app/afterglow_language.dart';
import '../../app/design.dart';
import 'repository.dart';
import 'screens.dart';
import 'views.dart';

class AfterglowSearch extends StatefulWidget {
  const AfterglowSearch(
    this.repo, {
    this.onNavigate,
    this.enabled = true,
    super.key,
  });

  final DiscoveryRepository repo;
  final ValueChanged<String>? onNavigate;
  final bool enabled;

  @override
  State<AfterglowSearch> createState() => _AfterglowSearchState();
}

class _AfterglowSearchState extends State<AfterglowSearch> {
  static const _queryLabel = 'Search places, guides and posts';
  final _anchor = FocusNode(debugLabel: 'Global search');
  final _field = FocusNode(debugLabel: 'Search query');
  final _text = TextEditingController();
  final _menu = MenuController();
  Future<Catalog>? _catalog;

  @override
  void didUpdateWidget(covariant AfterglowSearch oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!widget.enabled && _menu.isOpen) _menu.close();
  }

  @override
  void dispose() {
    _anchor.dispose();
    _field.dispose();
    _text.dispose();
    super.dispose();
  }

  void _submit() {
    final query = _text.text.trim();
    _field.unfocus();
    _menu.close();
    _navigate(
      Uri(
        path: '/explore',
        queryParameters: query.isEmpty ? null : {'q': query},
      ).toString(),
    );
  }

  void _navigate(String route) {
    final navigate = widget.onNavigate;
    if (navigate != null) {
      navigate(route);
    } else {
      context.go(route);
    }
  }

  void _openResult(ContentCard card) {
    _field.unfocus();
    _menu.close();
    if (card.ref.kind == ContentKind.place &&
        MediaQuery.sizeOf(context).width >= Editorial.wide) {
      _navigate('/explore/place/${Uri.encodeComponent(card.ref.id)}');
    } else if (card.ref.kind == ContentKind.guide &&
        MediaQuery.sizeOf(context).width >= Editorial.wide) {
      _navigate(
        '/explore/guide/${Uri.encodeComponent(card.ref.id)}/${Uri.encodeComponent(card.ref.version)}',
      );
    } else if (card.ref.kind == ContentKind.post &&
        MediaQuery.sizeOf(context).width >= Editorial.wide) {
      _navigate('/community/post/${Uri.encodeComponent(card.ref.id)}');
    } else {
      openContent(context, widget.repo, card.ref);
    }
  }

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final full = MediaQuery.sizeOf(context).width >= 1130;
    return MenuAnchor(
      controller: _menu,
      childFocusNode: _anchor,
      alignmentOffset: const Offset(0, 8),
      reservedPadding: const EdgeInsets.all(8),
      consumeOutsideTap: false,
      style: MenuStyle(
        alignment: AlignmentDirectional.bottomStart,
        padding: const WidgetStatePropertyAll(EdgeInsets.all(8)),
        backgroundColor: WidgetStatePropertyAll(colors.surface),
        surfaceTintColor: const WidgetStatePropertyAll(Colors.transparent),
        shape: WidgetStatePropertyAll(
          RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
            side: BorderSide(color: colors.outlineVariant),
          ),
        ),
      ),
      onOpen: () {
        setState(() {
          _catalog ??= widget.repo.catalog();
        });
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted && _menu.isOpen) _field.requestFocus();
        });
      },
      onClose: () => _field.unfocus(),
      menuChildren: [
        SizedBox(
          width: (MediaQuery.sizeOf(context).width - 40)
              .clamp(0, 310)
              .toDouble(),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: _text,
                focusNode: _field,
                textInputAction: TextInputAction.search,
                maxLength: 100,
                decoration: InputDecoration(
                  labelText: afterglowText(context, 'Search TripMate'),
                  counterText: '',
                  prefixIcon: Icon(Icons.search, size: 19),
                ),
                onSubmitted: (_) => _submit(),
              ),
              ValueListenableBuilder(
                valueListenable: _text,
                builder: (context, value, _) {
                  final future = _catalog;
                  final query = value.text.trim();
                  if (future == null || query.isEmpty) {
                    return const SizedBox.shrink();
                  }
                  return loadContent(
                    future,
                    () => setState(() {
                      _catalog = widget.repo.catalog();
                    }),
                    (catalog) {
                      final matches = [...catalog.places, ...catalog.guides]
                          .where(
                            (card) => matchesSearch(query, [
                              card.title,
                              card.category,
                              ...(card.data['searchAliases'] as List? ??
                                      const [])
                                  .whereType<String>(),
                            ]),
                          )
                          .take(5)
                          .toList();
                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          if (matches.isEmpty)
                            Padding(
                              padding: const EdgeInsets.all(12),
                              child: Text(
                                'No matching places or guides',
                                style: Theme.of(context).textTheme.bodySmall,
                              ),
                            ),
                          for (final card in matches)
                            MenuItemButton(
                              leadingIcon: AfterglowGlyph(
                                card.ref.kind == ContentKind.place
                                    ? 'pin'
                                    : 'route',
                                size: 16,
                              ),
                              onPressed: () => _openResult(card),
                              child: Text(
                                card.title,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                        ],
                      );
                    },
                  );
                },
              ),
              MenuItemButton(
                leadingIcon: const AfterglowGlyph('explore', size: 16),
                onPressed: _submit,
                child: Text(afterglowText(context, 'View all results')),
              ),
            ],
          ),
        ),
      ],
      builder: (context, controller, _) {
        void toggle() =>
            controller.isOpen ? controller.close() : controller.open();
        if (!full) {
          return IconButton(
            focusNode: _anchor,
            tooltip: afterglowText(context, _queryLabel),
            onPressed: widget.enabled ? toggle : null,
            icon: const AfterglowGlyph('search'),
          );
        }
        return SizedBox(
          width: 295,
          child: TextButton.icon(
            focusNode: _anchor,
            onPressed: widget.enabled ? toggle : null,
            style: TextButton.styleFrom(
              minimumSize: const Size(0, 38),
              alignment: Alignment.centerLeft,
              backgroundColor: colors.secondaryContainer.withValues(alpha: .65),
              foregroundColor: colors.onSurfaceVariant,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(11),
              ),
            ),
            icon: const AfterglowGlyph('search', size: 17),
            label: Text(
              afterglowText(context, _queryLabel),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ),
        );
      },
    );
  }
}
