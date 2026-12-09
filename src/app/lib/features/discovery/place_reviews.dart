import 'dart:convert';

import 'package:material_ui/material_ui.dart';

import '../../app/design.dart';
import '../../app/afterglow_language.dart';
import 'repository.dart';
import 'review_repository.dart';
import 'views.dart';

Future<bool?> openPlaceReview(
  BuildContext context,
  FirestoreDiscovery discovery, {
  ContentCard? place,
}) => openPanel(
  context,
  afterglowText(context, 'Place review'),
  place == null
      ? _PickReviewPlace(discovery)
      : _ReviewEditor(PlaceReviewRepository(discovery), place),
);

class _PickReviewPlace extends StatefulWidget {
  const _PickReviewPlace(this.discovery);

  final FirestoreDiscovery discovery;

  @override
  State<_PickReviewPlace> createState() => _PickReviewPlaceState();
}

class _PickReviewPlaceState extends State<_PickReviewPlace> {
  late Future<Catalog> _catalog = widget.discovery.catalog();
  final _search = TextEditingController();
  ContentCard? _selected;
  String _query = '';

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (_selected case final place?) {
      return _ReviewEditor(
        PlaceReviewRepository(widget.discovery),
        place,
        onChangePlace: () => setState(() => _selected = null),
      );
    }
    return PageFrame(
      children: [
        Text(
          afterglowText(context, 'Find a place to review'),
          style: Theme.of(context).textTheme.headlineSmall,
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _search,
          onChanged: (value) => setState(() => _query = value),
          decoration: InputDecoration(
            labelText: afterglowText(context, 'Search places'),
            prefixIcon: const Icon(Icons.search),
          ),
        ),
        const SizedBox(height: 8),
        loadContent(
          _catalog,
          () => setState(() {
            _catalog = widget.discovery.catalog();
          }),
          (catalog) {
            final places = catalog.places.where(
              (place) => matchesSearch(_query, [place.title, place.category]),
            );
            return Column(
              children: [
                if (places.isEmpty)
                  StatePanel(afterglowText(context, 'No matching places')),
                for (final place in places)
                  ListTile(
                    title: Text(place.title),
                    subtitle: Text(place.category),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () {
                      FocusManager.instance.primaryFocus?.unfocus();
                      setState(() => _selected = place);
                    },
                  ),
              ],
            );
          },
        ),
      ],
    );
  }
}

class _ReviewEditor extends StatefulWidget {
  const _ReviewEditor(this.repo, this.place, {this.onChangePlace});

  final PlaceReviewRepository repo;
  final ContentCard place;
  final VoidCallback? onChangePlace;

  @override
  State<_ReviewEditor> createState() => _ReviewEditorState();
}

class _ReviewEditorState extends State<_ReviewEditor> {
  final _body = TextEditingController();
  late Future<PlaceReview?> _loaded = _load();
  PlaceReview? _baseline;
  int? _rating;
  bool _busy = false;
  bool _askingToDiscard = false;
  String? _notice;

  bool get _dirty =>
      _rating != _baseline?.rating || _body.text != (_baseline?.body ?? '');

  void _clearValidationNotice() {
    if (_notice == 'Choose a rating from 1 to 5 stars.' ||
        _notice == 'Write a review before saving.' ||
        _notice == 'Your review is too long. Shorten it and try again.') {
      _notice = null;
    }
  }

  Future<PlaceReview?> _load() async {
    final review = await widget.repo.own(widget.place.ref.id);
    if (mounted && !_dirty) {
      _baseline = review;
      _body.text = review?.body ?? '';
      _rating = review?.rating;
    }
    return review;
  }

  @override
  void dispose() {
    _body.dispose();
    super.dispose();
  }

  Future<bool> _confirm(String title, String action) async =>
      await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          title: Text(afterglowText(context, title)),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(context).pop(false),
              child: Text(afterglowText(context, 'Keep editing')),
            ),
            FilledButton(
              onPressed: () => Navigator.of(context).pop(true),
              child: Text(afterglowText(context, action)),
            ),
          ],
        ),
      ) ??
      false;

  Future<void> _save() async {
    if (_busy) return;
    final rating = _rating;
    final body = _body.text.trim();
    if (rating == null ||
        body.isEmpty ||
        utf8.encode(body).length > PlaceReviewRepository.maxBytes) {
      setState(
        () => _notice = rating == null
            ? 'Choose a rating from 1 to 5 stars.'
            : body.isEmpty
            ? 'Write a review before saving.'
            : 'Your review is too long. Shorten it and try again.',
      );
      return;
    }
    await _commit(
      () => widget.repo.save(
        widget.place.ref.id,
        rating,
        body,
        _baseline?.revision,
      ),
    );
  }

  Future<void> _remove(PlaceReview existing) async {
    if (await _confirm('Delete your review?', 'Delete review') &&
        mounted &&
        !_busy) {
      await _commit(
        () => widget.repo.remove(widget.place.ref.id, existing.revision),
        conflictNotice:
            'Your review changed elsewhere. Reopen it before deleting.',
      );
    }
  }

  Future<void> _changePlace() async {
    if (_busy || _askingToDiscard) return;
    _askingToDiscard = true;
    try {
      if ((!_dirty ||
              await _confirm('Discard your changes?', 'Discard changes')) &&
          mounted) {
        widget.onChangePlace?.call();
      }
    } finally {
      _askingToDiscard = false;
    }
  }

  Future<void> _commit(
    Future<void> Function() write, {
    String conflictNotice = 'Your review changed elsewhere. Copy your edits and reopen to review the latest version.',
  }) async {
    setState(() {
      _busy = true;
      _notice = null;
    });
    try {
      await write();
      if (mounted) Navigator.of(context).pop(true);
    } on ReviewChanged {
      if (mounted) {
        setState(() => _notice = conflictNotice);
      }
    } catch (_) {
      if (mounted) {
        setState(
          () => _notice = 'The change could not be confirmed. Check your connection and retry.',
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: !_busy && !_dirty,
    onPopInvokedWithResult: (didPop, _) async {
      if (didPop || _busy || !_dirty || _askingToDiscard) return;
      _askingToDiscard = true;
      try {
        if (await _confirm('Discard your changes?', 'Discard changes') &&
            context.mounted) {
          Navigator.of(context).pop(false);
        }
      } finally {
        _askingToDiscard = false;
      }
    },
    child: PageFrame(
      children: [
        if (widget.onChangePlace != null)
          Align(
            alignment: Alignment.centerLeft,
            child: TextButton.icon(
              onPressed: _busy ? null : _changePlace,
              icon: const Icon(Icons.arrow_back),
              label: Text(afterglowText(context, 'Choose another place')),
            ),
          ),
        Text(
          widget.place.title,
          style: Theme.of(context).textTheme.headlineSmall,
        ),
        const SizedBox(height: 14),
        loadContent(
          _loaded,
          () => setState(() {
            _loaded = _load();
          }),
          (current) => Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Semantics(
                container: true,
                child: Text(
                  afterglowText(context, 'Your rating'),
                  style: Theme.of(context).textTheme.titleMedium,
                ),
              ),
              const SizedBox(height: 8),
              // Apple Maps / Airbnb-style interactive 5-star rating selector
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  for (var rating = 1; rating <= 5; rating++)
                    Semantics(
                      button: true,
                      selected: _rating == rating,
                      label: afterglowVietnamese(context)
                          ? '$rating sao'
                          : '$rating ${rating == 1 ? 'star' : 'stars'}',
                      child: InkWell(
                        borderRadius: BorderRadius.circular(12),
                        onTap: _busy
                            ? null
                            : () => setState(() {
                                _rating = rating;
                                _clearValidationNotice();
                              }),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 5,
                            vertical: 6,
                          ),
                          child: Icon(
                            (_rating ?? 0) >= rating
                                ? Icons.star_rounded
                                : Icons.star_outline_rounded,
                            size: 32,
                            color: (_rating ?? 0) >= rating
                                ? Theme.of(context).colorScheme.primary
                                : Theme.of(context).colorScheme.outline,
                          ),
                        ),
                      ),
                    ),
                  if (_rating != null) ...[
                    const SizedBox(width: 10),
                    Text(
                      '$_rating / 5',
                      style: Theme.of(context).textTheme.titleSmall?.copyWith(
                        fontWeight: FontWeight.w700,
                        color: Theme.of(context).colorScheme.primary,
                      ),
                    ),
                  ],
                ],
              ),
              const SizedBox(height: 16),
              TextField(
                controller: _body,
                enabled: !_busy,
                onChanged: (_) => setState(_clearValidationNotice),
                minLines: 3,
                maxLines: 8,
                maxLength: 800,
                decoration: InputDecoration(
                  labelText: afterglowText(context, 'Your review'),
                ),
              ),
              if (_notice case final notice?)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Semantics(
                    liveRegion: true,
                    child: Text(afterglowText(context, notice)),
                  ),
                ),
              Wrap(
                spacing: 8,
                children: [
                  FilledButton(
                    onPressed: _busy ? null : _save,
                    child: Text(
                      afterglowText(context, _busy ? 'Saving…' : 'Save review'),
                    ),
                  ),
                  if (current != null)
                    TextButton(
                      onPressed: _busy ? null : () => _remove(current),
                      child: Text(afterglowText(context, 'Delete review')),
                    ),
                ],
              ),
            ],
          ),
        ),
      ],
    ),
  );
}

class PlaceReviewSection extends StatefulWidget {
  const PlaceReviewSection(this.discovery, this.place, {super.key});

  final FirestoreDiscovery discovery;
  final ContentCard place;

  @override
  State<PlaceReviewSection> createState() => _PlaceReviewSectionState();
}

class _PlaceReviewSectionState extends State<PlaceReviewSection> {
  late final _repo = PlaceReviewRepository(widget.discovery);
  final _cursors = <Object?>[null];
  Stream<ContentPage<PlaceReview>>? _stream;
  bool _expanded = false;

  void _page() => setState(
    () => _stream = _repo.watchPage(widget.place.ref.id, cursor: _cursors.last),
  );

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      TextButton.icon(
        style: TextButton.styleFrom(alignment: Alignment.centerLeft),
        icon: Icon(_expanded ? Icons.expand_less : Icons.expand_more),
        label: Semantics(
          expanded: _expanded,
          child: Text(afterglowText(context, 'TripMate reviews')),
        ),
        onPressed: () => setState(() {
          _expanded = !_expanded;
          if (_expanded) {
            _stream = _repo.watchPage(
              widget.place.ref.id,
              cursor: _cursors.last,
            );
          } else {
            _stream = null;
          }
        }),
      ),
      if (_expanded) ...[
        Wrap(
          spacing: 8,
          runSpacing: 8,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            OutlinedButton(
              onPressed: () async {
                final changed = await openPlaceReview(
                  context,
                  widget.discovery,
                  place: widget.place,
                );
                if (mounted && changed == true) {
                  _cursors.removeRange(1, _cursors.length);
                  _page();
                }
              },
              child: Text(afterglowText(context, 'Write or edit your review')),
            ),
            IconButton(
              onPressed: _page,
              tooltip: afterglowText(context, 'Refresh'),
              icon: const Icon(Icons.refresh, size: 20),
            ),
          ],
        ),
        if (_stream case final stream?)
          StreamBuilder<ContentPage<PlaceReview>>(
            stream: stream,
            builder: (context, snapshot) {
              if (snapshot.hasError) {
                return Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: TextButton.icon(
                    onPressed: _page,
                    icon: const Icon(Icons.refresh, size: 18),
                    label: Text(afterglowText(context, 'Retry')),
                  ),
                );
              }
              if (!snapshot.hasData) {
                return const Padding(
                  padding: EdgeInsets.symmetric(vertical: 12),
                  child: LinearProgressIndicator(),
                );
              }
              final page = snapshot.data!;
              final colors = Theme.of(context).colorScheme;
              final avg = page.items.isEmpty
                  ? null
                  : page.items.fold<int>(0, (s, r) => s + r.rating) /
                        page.items.length;
              return Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (avg != null) ...[
                    const SizedBox(height: 12),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 12,
                      ),
                      decoration: BoxDecoration(
                        color: colors.surfaceContainerLow,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: colors.outlineVariant),
                      ),
                      child: Row(
                        children: [
                          Text(
                            avg.toStringAsFixed(1),
                            style: Theme.of(context).textTheme.headlineMedium
                                ?.copyWith(fontWeight: FontWeight.w800),
                          ),
                          const SizedBox(width: 10),
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  for (var i = 1; i <= 5; i++)
                                    Icon(
                                      avg >= i - 0.3
                                          ? Icons.star_rounded
                                          : Icons.star_outline_rounded,
                                      size: 16,
                                      color: colors.primary,
                                    ),
                                ],
                              ),
                              const SizedBox(height: 2),
                              Text(
                                '${page.items.length} ${afterglowText(context, page.items.length == 1 ? 'review' : 'reviews')}',
                                style: Theme.of(context).textTheme.bodySmall
                                    ?.copyWith(color: colors.onSurfaceVariant),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ],
                  if (page.items.isEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 10),
                      child: Container(
                        padding: const EdgeInsets.all(18),
                        decoration: BoxDecoration(
                          color: colors.surfaceContainerLow,
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(
                            color: colors.outlineVariant.withValues(alpha: .6),
                          ),
                        ),
                        child: Text(
                          afterglowText(context, 'No reviews on this page'),
                          style: Theme.of(context).textTheme.bodyMedium
                              ?.copyWith(color: colors.onSurfaceVariant),
                        ),
                      ),
                    ),
                  for (final review in page.items) ...[
                    const SizedBox(height: 10),
                    Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: colors.surfaceContainerLow,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(
                          color: colors.outlineVariant.withValues(alpha: .7),
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              CircleAvatar(
                                radius: 15,
                                backgroundColor: colors.secondaryContainer,
                                foregroundColor: colors.primary,
                                child: Text(
                                  review.author.isNotEmpty
                                      ? review.author
                                            .substring(0, 1)
                                            .toUpperCase()
                                      : '?',
                                  style: const TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      '@${review.author} · ${review.rating} ${afterglowText(context, 'out of 5')}',
                                      style: Theme.of(context)
                                          .textTheme
                                          .labelLarge
                                          ?.copyWith(
                                            fontWeight: FontWeight.w700,
                                          ),
                                    ),
                                    Row(
                                      children: [
                                        for (var i = 1; i <= 5; i++)
                                          Icon(
                                            i <= review.rating
                                                ? Icons.star_rounded
                                                : Icons.star_outline_rounded,
                                            size: 13,
                                            color: i <= review.rating
                                                ? colors.primary
                                                : colors.outline,
                                          ),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 8),
                          Semantics(
                            container: true,
                            child: Text(
                              review.body,
                              style: Theme.of(
                                context,
                              ).textTheme.bodyMedium?.copyWith(height: 1.45),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                  Wrap(
                    spacing: 8,
                    children: [
                      if (_cursors.length > 1)
                        TextButton(
                          onPressed: () {
                            _cursors.removeLast();
                            _page();
                          },
                          child: Text(
                            afterglowText(context, 'Previous reviews'),
                          ),
                        ),
                      if (page.cursor != null)
                        TextButton(
                          onPressed: () {
                            _cursors.add(page.cursor);
                            _page();
                          },
                          child: Text(afterglowText(context, 'Older reviews')),
                        ),
                    ],
                  ),
                ],
              );
            },
          ),
      ],
    ],
  );
}
