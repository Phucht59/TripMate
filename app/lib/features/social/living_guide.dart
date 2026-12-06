import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/afterglow_language.dart';
import '../../app/design.dart';
import '../discovery/repository.dart';
import '../discovery/views.dart';
import '../trips/editing.dart';
import '../trips/repository.dart';
import '../trips/unload_guard.dart';
import 'repository.dart';

Future<bool?> editLivingGuide(
  BuildContext context,
  FirestoreSocial social,
  DiscoveryRepository discovery,
  TripRepository trips, {
  ContentCard? published,
}) => Navigator.of(context, rootNavigator: true).push<bool>(
  MaterialPageRoute(
    fullscreenDialog: true,
    builder: (_) => _GuideEditor(social, discovery, trips, published),
  ),
);

class _GuideDay {
  _GuideDay(String name, [List<String> ids = const []])
    : label = TextEditingController(text: name),
      places = [...ids];

  final TextEditingController label;
  final List<String> places;

  Data get data => {
    'label': label.text.trim(),
    'places': [...places],
  };
}

class _GuideEditor extends ConsumerStatefulWidget {
  const _GuideEditor(this.social, this.discovery, this.trips, this.published);
  final FirestoreSocial social;
  final DiscoveryRepository discovery;
  final TripRepository trips;
  final ContentCard? published;

  @override
  ConsumerState<_GuideEditor> createState() => _GuideEditorState();
}

class _GuideEditorState extends ConsumerState<_GuideEditor> {
  final title = TextEditingController();
  final description = TextEditingController();
  final days = <_GuideDay>[];
  late Future<Catalog> catalog = load();
  String? destination;
  TripData? savedDraft;
  int draftRevision = 0;
  Data? reviewed;
  SocialCommand? pending;
  String? notice;
  bool busy = false;
  bool _sessionExpired = false;
  bool _confirmingClose = false;
  bool _leaveAfterCancel = false;
  String? _cleanDraft;
  late final TripUnloadGuard _unloadGuard;

  @override
  void initState() {
    super.initState();
    _unloadGuard = TripUnloadGuard(
      () =>
          mounted &&
          !_sessionExpired &&
          (busy ||
              pending != null ||
              reviewed != null ||
              (_cleanDraft != null && _cleanDraft != _draftSnapshot())),
    );
  }

  bool get _currentSession =>
      !_sessionExpired &&
      ref.read(discoveryProvider) == widget.discovery &&
      ref.read(socialProvider) == widget.social &&
      ref.read(tripsProvider) == widget.trips;

  void _expireSession() {
    if (!_sessionExpired) setState(() => _sessionExpired = true);
  }

  Future<Catalog> load() async {
    final inventory = await widget.discovery.catalog();
    final stored = await widget.social.guideDraft();
    final draft = stored?['draft'] as Data?;
    final current = widget.published;
    final resumes =
        draft != null &&
        draft['post'] == current?.ref.id &&
        draft['base'] == current?.data['version'];
    final template = current == null || resumes
        ? null
        : await widget.trips.preview(current.data['templateKey'] as String);
    if (current != null && !resumes && template == null) {
      throw StateError('This guide version is no longer available.');
    }
    if (!mounted || !_currentSession) return inventory;
    savedDraft = draft;
    draftRevision = stored?['revision'] as int? ?? 0;
    if (resumes) {
      final guide = asRow(draft['guide']);
      title.text = draft['title'] as String;
      description.text = draft['body'] as String;
      destination = guide['destinationId'] as String?;
      for (final day in asRows(guide['days'])) {
        days.add(
          _GuideDay(
            day['label'] as String,
            (day['places'] as List).cast<String>(),
          ),
        );
      }
    } else if (template != null) {
      title.text = template.title;
      description.text = current!.data['body'] as String;
      destination = template.destination.id;
      for (final day in asRows(template.days)) {
        days.add(
          _GuideDay(day['label'] as String, [
            for (final place in asRows(day['stops']))
              place['placeId'] as String,
          ]),
        );
      }
    } else {
      destination = inventory.destinations.singleOrNull?['id'] as String?;
      days.add(_GuideDay('Day 1'));
    }
    _cleanDraft = _draftSnapshot();
    return inventory;
  }

  @override
  void dispose() {
    _unloadGuard.dispose();
    title.dispose();
    description.dispose();
    for (final day in days) {
      day.label.dispose();
    }
    super.dispose();
  }

  Data get payload => {
    'post': widget.published?.ref.id,
    'base': widget.published?.data['version'],
    'title': title.text.trim(),
    'body': description.text.trim(),
    'image': widget.published?.image,
    'attachment': null,
    'trip': null,
    'guide': {
      'destinationId': destination,
      'days': [for (final day in days) day.data],
    },
  };

  String _draftSnapshot() => jsonEncode({
    'title': title.text,
    'description': description.text,
    'destination': destination,
    'days': [
      for (final day in days)
        {
          'label': day.label.text,
          'places': [...day.places],
        },
    ],
  });

  Future<void> send(SocialCommand command) async {
    if (busy) return;
    if (!_currentSession) {
      _expireSession();
      return;
    }
    final savedSnapshot = command.kind == 'save-guide-draft'
        ? _draftSnapshot()
        : null;
    setState(() {
      busy = true;
      pending = command;
      notice = null;
    });
    final result = await widget.social.submit(command);
    if (!mounted) return;
    if (!_currentSession) {
      _expireSession();
      return;
    }
    if (command.kind == 'publish' && result['status'] == 'confirmed') {
      Navigator.pop(context, true);
      return;
    }
    if (command.kind == 'cancel' &&
        result['status'] == 'canceled' &&
        _leaveAfterCancel) {
      Navigator.pop(context, false);
      return;
    }
    setState(() {
      busy = false;
      switch (result['status']) {
        case 'ready':
          reviewed = {...result, 'preview': command.id};
        case 'canceled':
          reviewed = null;
        case 'draft-saved':
          draftRevision = result['revision'] as int;
          savedDraft = command.kind == 'save-guide-draft'
              ? asRow(command.payload['draft'])
              : null;
          if (savedSnapshot != null) _cleanDraft = savedSnapshot;
          if (command.kind == 'discard-guide-draft') _cleanDraft = '';
          notice = savedDraft == null
              ? 'Saved draft removed.'
              : 'Private guide draft saved.';
        case 'unknown':
          notice = 'Result unconfirmed. Check the same request.';
          return;
        default:
          _leaveAfterCancel = false;
          notice = result['code'] == 'conflict'
              ? 'The guide or saved draft changed. Close and reopen the editor.'
              : publicationMessage(result['code']);
          reviewed = null;
      }
      pending = null;
    });
  }

  Future<bool> confirm(String message) async =>
      await showDialog<bool>(
        context: context,
        builder: (dialog) => AlertDialog(
          content: Text(message),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialog, false),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(dialog, true),
              child: const Text('Continue'),
            ),
          ],
        ),
      ) ==
      true;

  Future<void> saveDraft() async {
    final draft = payload;
    if (savedDraft != null &&
        (savedDraft!['post'] != draft['post'] ||
            savedDraft!['base'] != draft['base'])) {
      if (!await confirm('Replace the existing private guide draft?') ||
          !mounted) {
        return;
      }
    }
    await send(
      widget.social.begin('save-guide-draft', {
        'expected': draftRevision,
        'draft': draft,
      }),
    );
  }

  void removeEmptyDay(int index) => setState(() {
    days.removeAt(index).label.dispose();
    for (var position = index; position < days.length; position++) {
      final label = days[position].label;
      if (label.text == 'Day ${position + 2}') {
        label.text = 'Day ${position + 1}';
      }
    }
  });

  void preview() {
    if (title.text.trim().isEmpty ||
        description.text.trim().isEmpty ||
        destination == null ||
        days.any(
          (day) => day.label.text.trim().isEmpty || day.places.isEmpty,
        )) {
      setState(
        () => notice = 'Enter a title, description, destination and at least one place per day.',
      );
      return;
    }
    send(widget.social.begin('preview', payload));
  }

  Future<void> finishReview(String kind) => send(
    widget.social.begin(kind, {
      'preview': reviewed!['preview'],
      'digest': reviewed!['digest'],
      if (kind == 'publish') 'audience': 'members',
    }),
  );

  Future<void> closeEditor() async {
    if (busy || _confirmingClose) return;
    if (pending != null) {
      _confirmingClose = true;
      final leave = await showDialog<bool>(
        context: context,
        builder: (dialog) => AlertDialog(
          title: Text(
            afterglowText(dialog, 'Leave with an unconfirmed request?'),
          ),
          content: Text(
            afterglowText(
              dialog,
              'The result is not confirmed. The request may still complete after closing.',
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialog, false),
              child: Text(afterglowText(dialog, 'Keep editing')),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(dialog, true),
              child: Text(afterglowText(dialog, 'Leave anyway')),
            ),
          ],
        ),
      );
      _confirmingClose = false;
      if (mounted && leave == true) Navigator.of(context).pop(false);
      return;
    }
    if (_cleanDraft != null && _cleanDraft != _draftSnapshot()) {
      _confirmingClose = true;
      final discard = await showDialog<bool>(
        context: context,
        builder: (dialog) => AlertDialog(
          title: Text(afterglowText(dialog, 'Discard guide changes?')),
          content: Text(
            afterglowText(
              dialog,
              savedDraft == null ? 'Your unsaved guide changes will be lost.' : 'Your unsaved changes will be lost. The saved private draft remains.',
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialog, false),
              child: Text(afterglowText(dialog, 'Keep editing')),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(dialog, true),
              child: Text(afterglowText(dialog, 'Discard changes')),
            ),
          ],
        ),
      );
      _confirmingClose = false;
      if (!mounted || discard != true) return;
      if (!_currentSession) {
        _expireSession();
        return;
      }
    }
    if (reviewed != null) {
      _leaveAfterCancel = true;
      await finishReview('cancel');
    } else {
      Navigator.of(context).pop(false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (ref.watch(discoveryProvider) != widget.discovery ||
        ref.watch(socialProvider) != widget.social ||
        ref.watch(tripsProvider) != widget.trips) {
      _sessionExpired = true;
    }
    if (_sessionExpired) {
      return Scaffold(
        appBar: AppBar(title: Text(afterglowText(context, 'Session changed'))),
        body: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                afterglowText(
                  context,
                  'This editor belongs to a previous session. Close it to continue.',
                ),
              ),
              const SizedBox(height: 16),
              FilledButton(
                onPressed: () => Navigator.of(context).pop(false),
                child: Text(afterglowText(context, 'Close editor')),
              ),
            ],
          ),
        ),
      );
    }
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) closeEditor();
      },
      child: Scaffold(
        appBar: AppBar(
          leading: CloseButton(onPressed: busy ? () {} : closeEditor),
          title: Text(
            widget.published == null
                ? 'Create Living Guide'
                : 'Edit Living Guide',
          ),
        ),
        body: PageFrame(
          maxWidth: 760,
          children: [
            if (notice != null) ...[
              Semantics(liveRegion: true, child: Text(notice!)),
              const SizedBox(height: 12),
            ],
            if (busy) loadingContent(),
            if (pending != null && !busy)
              OutlinedButton(
                onPressed: () => send(pending!),
                child: const Text('Check guide request'),
              ),
            if (reviewed != null)
              ...reviewContent(asRow(reviewed!['visible']))
            else
              loadContent(
                catalog,
                () => setState(() {
                  catalog = load();
                }),
                editContent,
              ),
          ],
        ),
      ),
    );
  }

  List<Widget> reviewContent(Data visible) {
    final template = asRow(visible['template']);
    final ready = pending == null;
    return [
      Text(
        'Review guide ${visible['version']}',
        style: Theme.of(context).textTheme.headlineMedium,
      ),
      const Text('Visibility · Sandbox members'),
      const SizedBox(height: 12),
      Text('${visible['title']} · ${template['destination']}'),
      Text(visible['body'] as String),
      for (final day in asRows(template['days'])) ...[
        const Divider(),
        Text(
          day['label'] as String,
          style: Theme.of(context).textTheme.titleMedium,
        ),
        for (final stop in asRows(day['stops'])) Text(stop['title'] as String),
      ],
      const SizedBox(height: 8),
      Text(template['attribution'] as String),
      const SizedBox(height: 16),
      FilledButton(
        onPressed: ready ? () => finishReview('publish') : null,
        child: const Text('Publish guide'),
      ),
      TextButton(
        onPressed: ready ? () => finishReview('cancel') : null,
        child: const Text('Back to draft'),
      ),
    ];
  }

  Widget editContent(Catalog inventory) {
    final editable = pending == null;
    final total = days.fold(0, (sum, day) => sum + day.places.length);
    final allPlaces = {
      for (final place in inventory.places) place.ref.id: place,
    };
    final eligible = inventory.places
        .where((place) => place.data['destinationId'] == destination)
        .toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        TextField(
          controller: title,
          enabled: editable,
          maxLength: 120,
          decoration: const InputDecoration(labelText: 'Guide title'),
        ),
        const SizedBox(height: 8),
        TextField(
          controller: description,
          enabled: editable,
          maxLines: 4,
          minLines: 2,
          maxLength: 1800,
          decoration: const InputDecoration(labelText: 'Guide description'),
        ),
        DropdownButtonFormField<String>(
          key: ValueKey(destination),
          initialValue:
              inventory.destinations.any((item) => item['id'] == destination)
              ? destination
              : null,
          isExpanded: true,
          decoration: const InputDecoration(labelText: 'Guide destination'),
          items: [
            for (final item in inventory.destinations)
              DropdownMenuItem(
                value: item['id'] as String,
                child: Text(item['name'] as String),
              ),
          ],
          onChanged: editable && total == 0
              ? (value) => setState(() => destination = value)
              : null,
        ),
        const SizedBox(height: 16),
        for (final (index, day) in days.indexed) ...[
          EditorialPanel(
            key: ObjectKey(day),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                TextField(
                  controller: day.label,
                  enabled: editable,
                  maxLength: 80,
                  decoration: InputDecoration(
                    labelText: 'Day ${index + 1} title',
                  ),
                ),
                for (final (position, id) in day.places.indexed)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text(allPlaces[id]?.title ?? 'Unavailable place'),
                    trailing: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        IconButton(
                          tooltip: 'Move place up',
                          icon: const Icon(Icons.arrow_upward),
                          onPressed: editable && position > 0
                              ? () => setState(() {
                                  day.places.insert(
                                    position - 1,
                                    day.places.removeAt(position),
                                  );
                                })
                              : null,
                        ),
                        IconButton(
                          tooltip: 'Remove place',
                          icon: const Icon(Icons.close),
                          onPressed: editable
                              ? () => setState(
                                  () => day.places.removeAt(position),
                                )
                              : null,
                        ),
                      ],
                    ),
                  ),
                DropdownButton<String>(
                  isExpanded: true,
                  hint: const Text('Add a place'),
                  items: [
                    for (final place in eligible)
                      if (!day.places.contains(place.ref.id))
                        DropdownMenuItem(
                          value: place.ref.id,
                          child: Text(
                            place.title,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                  ],
                  onChanged: editable && total < 12
                      ? (value) {
                          if (value != null) {
                            setState(() => day.places.add(value));
                          }
                        }
                      : null,
                ),
                if (days.length > 1 && day.places.isEmpty)
                  TextButton(
                    onPressed: editable ? () => removeEmptyDay(index) : null,
                    child: const Text('Remove empty day'),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 12),
        ],
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            OutlinedButton(
              onPressed: editable && days.length < 7
                  ? () => setState(
                      () => days.add(_GuideDay('Day ${days.length + 1}')),
                    )
                  : null,
              child: const Text('Add guide day'),
            ),
            OutlinedButton(
              onPressed: editable ? saveDraft : null,
              child: const Text('Save private draft'),
            ),
            FilledButton(
              onPressed: editable ? preview : null,
              child: const Text('Review guide'),
            ),
            if (savedDraft != null)
              TextButton(
                onPressed: editable
                    ? () async {
                        if (await confirm(
                              'Remove the saved private guide draft?',
                            ) &&
                            mounted) {
                          await send(
                            widget.social.begin('discard-guide-draft', {
                              'expected': draftRevision,
                            }),
                          );
                        }
                      }
                    : null,
                child: const Text('Remove saved draft'),
              ),
          ],
        ),
      ],
    );
  }
}
