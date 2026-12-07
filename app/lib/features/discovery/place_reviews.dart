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
              const SizedBox(height: 6),
              Wrap(
                spacing: 8,
                runSpacing: 6,
                children: [
                  for (var rating = 1; rating <= 5; rating++)
                    ChoiceChip(
                      selected: _rating == rating,
                      label: Semantics(
                        label: afterglowVietnamese(context)
                            ? '$rating sao'
                            : '$rating ${rating == 1 ? 'star' : 'stars'}',
                        excludeSemantics: true,
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text('$rating'),
                            const SizedBox(width: 4),
                            const Icon(Icons.star_outline, size: 14),
                          ],
                        ),
                      ),
                      onSelected: _busy
                          ? null
                          : (_) => setState(() {
                              _rating = rating;
                              _clearValidationNotice();
                            }),
                    ),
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
              return Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (page.items.isEmpty)
                    ListTile(
                      title: Text(
                        afterglowText(context, 'No reviews on this page'),
                      ),
                    ),
                  for (final review in page.items) ...[
                    const Divider(height: 16),
                    Text(
                      '@${review.author} · ${review.rating} ${afterglowText(context, 'out of 5')}',
                      style: Theme.of(context).textTheme.labelLarge,
                    ),
                    Semantics(container: true, child: Text(review.body)),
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
