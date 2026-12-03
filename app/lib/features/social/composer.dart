import 'package:material_ui/material_ui.dart';

import '../../app/design.dart';
import '../discovery/repository.dart';
import '../discovery/views.dart';
import '../trips/editing.dart';
import '../trips/repository.dart';
import 'repository.dart';

Future<bool?> composePost(
  BuildContext context,
  SocialRepository social,
  DiscoveryRepository discovery,
  TripRepository trips, {
  ContentCard? existing,
  TripPlan? source,
}) => Navigator.of(context, rootNavigator: true).push<bool>(
  MaterialPageRoute(
    fullscreenDialog: true,
    builder: (_) => _Composer(social, discovery, trips, existing, source),
  ),
);

class _Composer extends StatefulWidget {
  const _Composer(
    this.social,
    this.discovery,
    this.trips,
    this.existing,
    this.source,
  );
  final SocialRepository social;
  final DiscoveryRepository discovery;
  final TripRepository trips;
  final ContentCard? existing;
  final TripPlan? source;

  @override
  State<_Composer> createState() => _ComposerState();
}

class _ComposerState extends State<_Composer> {
  late final title = TextEditingController(text: widget.existing?.title);
  late final body = TextEditingController(
    text: widget.existing?.data['body'] as String?,
  );
  late String? image = widget.existing?.image;
  late ContentRef? attachment = initialAttachment();
  late TripPlan? source = widget.source;
  final selected = <String>[];
  late final catalog = widget.discovery.catalog();
  Data? preview;
  SocialCommand? pending;
  bool busy = false;
  bool acknowledged = false;
  bool removePreviousTemplate = false;
  bool leaveAfterCancel = false;
  String? feedback;

  ContentRef? initialAttachment() {
    final row = widget.existing?.data['attachment'];
    return row is Map
        ? ContentRef.fromAttachment(row.cast<String, dynamic>())
        : null;
  }

  @override
  void dispose() {
    title.dispose();
    body.dispose();
    super.dispose();
  }

  Future<void> send(SocialCommand command) async {
    setState(() {
      pending = command;
      busy = true;
      feedback = null;
    });
    final result = await widget.social.submit(command);
    if (!mounted) return;
    if (result['status'] == 'confirmed') {
      Navigator.of(context).pop(true);
      return;
    }
    if (result['status'] == 'canceled' && leaveAfterCancel) {
      Navigator.of(context).pop(false);
      return;
    }
    setState(() {
      busy = false;
      if (result['status'] == 'ready') {
        preview = {...result, 'previewId': command.id};
        acknowledged = false;
        pending = null;
      } else if (result['status'] == 'unknown') {
        feedback =
            'Result unconfirmed. Check the same request before trying another.';
      } else {
        if (result['status'] != 'canceled') {
          feedback = publicationMessage(result['code']);
        }
        preview = null;
        pending = null;
      }
    });
  }

  void cancel({required bool leave}) {
    final reviewed = preview;
    if (reviewed == null) {
      if (leave) Navigator.of(context).pop(false);
      return;
    }
    leaveAfterCancel = leave;
    send(
      widget.social.begin('cancel', {
        'preview': reviewed['previewId'],
        'digest': reviewed['digest'],
      }),
    );
  }

  void review() {
    if (title.text.trim().isEmpty || body.text.trim().isEmpty) {
      setState(() => feedback = 'Enter a title and original travel text.');
      return;
    }
    if (widget.existing?.data['templateKey'] != null &&
        selected.isEmpty &&
        !removePreviousTemplate) {
      setState(
        () => feedback = 'Select a new itinerary or confirm removal of the previous attachment.',
      );
      return;
    }
    send(
      widget.social.begin('preview', {
        'post': widget.existing?.ref.id,
        'base': widget.existing?.data['version'],
        'title': title.text.trim(),
        'body': body.text.trim(),
        'image': image,
        'attachment': attachment == null
            ? null
            : {
                'kind': attachment!.kind.name,
                'id': attachment!.id,
                'version': attachment!.version,
              },
        'trip': source == null || selected.isEmpty
            ? null
            : {
                'id': source!.trip.id,
                'revision': source!.trip.revision,
                'items': List.of(selected),
              },
      }),
    );
  }

  Future<void> chooseTrip() async {
    final plan = await showDialog<TripPlan>(
      context: context,
      builder: (_) => _SourcePicker(widget.trips),
    );
    if (plan == null || !mounted) return;
    setState(() {
      source = plan;
      selected.clear();
    });
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: !busy && pending == null && preview == null,
    child: Scaffold(
      appBar: AppBar(
        leading: IconButton(
          tooltip: 'Cancel draft',
          onPressed: busy || pending != null ? null : () => cancel(leave: true),
          icon: const Icon(Icons.close),
        ),
        title: Text(
          widget.existing == null ? 'New travel story' : 'Edit travel story',
        ),
      ),
      body: PageFrame(
        maxWidth: 820,
        children: [
          if (feedback != null) ...[
            Semantics(liveRegion: true, child: Text(feedback!)),
            const SizedBox(height: 12),
          ],
          if (busy)
            loadingContent()
          else if (pending case final retry?)
            FilledButton(
              onPressed: () => send(retry),
              child: const Text('Check same request'),
            )
          else if (preview case final data?)
            ...previewPanel(data)
          else
            ...editor(),
        ],
      ),
    ),
  );

  List<Widget> editor() => [
    Text('Private draft', style: Theme.of(context).textTheme.headlineSmall),
    const SizedBox(height: 12),
    TextField(
      controller: title,
      maxLength: 120,
      decoration: const InputDecoration(labelText: 'Post title'),
    ),
    TextField(
      controller: body,
      maxLength: 1800,
      minLines: 3,
      maxLines: 7,
      decoration: const InputDecoration(labelText: 'Travel story'),
    ),
    FutureBuilder(
      future: catalog,
      builder: (_, result) {
        final loaded = result.data;
        if (loaded == null) return const SizedBox.shrink();
        if (loaded.notice != null) {
          return const Text(
            'Use fictional member stories in this text-only catalog.',
          );
        }
        return Wrap(
          spacing: 12,
          runSpacing: 6,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            const Text('Bundled image'),
            DropdownButton<String>(
              value: image ?? '',
              onChanged: (value) =>
                  setState(() => image = value == '' ? null : value),
              items: const [
                DropdownMenuItem(value: '', child: Text('Text only')),
                DropdownMenuItem(
                  value: 'harbor',
                  child: Text('Harbor illustration'),
                ),
                DropdownMenuItem(
                  value: 'terrace',
                  child: Text('Terrace illustration'),
                ),
              ],
            ),
          ],
        );
      },
    ),
    FutureBuilder(
      future: catalog,
      builder: (_, result) {
        if (result.hasError) {
          return const Text(
            'Catalog unavailable. You can still publish original text.',
          );
        }
        final cards = result.data;
        if (cards == null) return const Text('Loading eligible attachments…');
        final all = [...cards.places, ...cards.guides];
        final chosen = attachment;
        return InputDecorator(
          decoration: const InputDecoration(
            labelText: 'Place or guide attachment',
          ),
          child: DropdownButtonHideUnderline(
            child: DropdownButton<String>(
              isExpanded: true,
              value: chosen?.key ?? '',
              onChanged: (key) => setState(() {
                attachment = all
                    .where((card) => card.ref.key == key)
                    .firstOrNull
                    ?.ref;
              }),
              items: [
                const DropdownMenuItem(
                  value: '',
                  child: Text('No place or guide'),
                ),
                if (chosen != null &&
                    !all.any((card) => card.ref.key == chosen.key))
                  DropdownMenuItem(
                    value: chosen.key,
                    child: const Text('Previous attachment unavailable'),
                  ),
                for (final item in all)
                  DropdownMenuItem(
                    value: item.ref.key,
                    child: Text(
                      '${item.ref.kind.label} · ${item.title}',
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
              ],
            ),
          ),
        );
      },
    ),
    const SizedBox(height: 18),
    Text('Reusable itinerary', style: Theme.of(context).textTheme.titleLarge),
    const Text(
      'Select public venues from a confirmed trip. Private dates, titles and timing stay in Trips.',
    ),
    Align(
      alignment: Alignment.centerLeft,
      child: TextButton.icon(
        onPressed: chooseTrip,
        icon: const Icon(Icons.luggage_outlined),
        label: Text(
          source == null ? 'Choose source trip' : 'Change source trip',
        ),
      ),
    ),
    if (source case final plan?)
      FutureBuilder(
        future: catalog,
        builder: (_, loaded) {
          final names = {
            for (final place in loaded.data?.places ?? <ContentCard>[])
              place.ref.id: place.title,
          };
          final rows = <Widget>[];
          for (final (index, day) in plan.days.indexed) {
            for (final (ordinal, stop) in asRows(day['stops']).indexed) {
              final itemId = plan.itemId(index, ordinal);
              final venue = names[stop['placeId']];
              if (venue == null ||
                  ![
                    null,
                    'UNSCHEDULED',
                    'FLEXIBLE_LOCAL',
                  ].contains(stop['mode'])) {
                continue;
              }
              rows.add(
                CheckboxListTile(
                  dense: true,
                  contentPadding: EdgeInsets.zero,
                  value: selected.contains(itemId),
                  title: Text(venue),
                  subtitle: Text('Trip day ${index + 1}'),
                  onChanged: (value) => setState(() {
                    if (value == false) {
                      selected.remove(itemId);
                    } else if (selected.length < 12) {
                      selected.add(itemId);
                    }
                  }),
                ),
              );
            }
          }
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                '${plan.trip.title} · confirmed revision ${plan.trip.revision}',
              ),
              if (rows.isEmpty)
                const Text('No eligible dated-bucket visits to select.'),
              ...rows,
              if (rows.isNotEmpty)
                Text(
                  '${selected.length} of 12 maximum selected. Same-day order follows selection.',
                ),
            ],
          );
        },
      ),
    if (widget.existing?.data['templateKey'] != null)
      CheckboxListTile(
        contentPadding: EdgeInsets.zero,
        value: removePreviousTemplate,
        onChanged: (value) =>
            setState(() => removePreviousTemplate = value ?? false),
        title: const Text(
          'Remove the previous itinerary if no new activities are selected',
        ),
      ),
    const SizedBox(height: 12),
    FilledButton(onPressed: review, child: const Text('Preview for members')),
  ];

  List<Widget> previewPanel(Data data) {
    final visible = asRow(data['visible']);
    final details = visible['template'] as Map?;
    final linked = visible['attachment'] as Map?;
    return [
      Text('Member preview', style: Theme.of(context).textTheme.headlineSmall),
      const SizedBox(height: 12),
      EditorialPanel(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              visible['authorName'] as String,
              style: const TextStyle(color: Editorial.quiet),
            ),
            Text(
              visible['title'] as String,
              style: Theme.of(context).textTheme.headlineSmall,
            ),
            const SizedBox(height: 8),
            Text(visible['body'] as String),
            if (visible['image'] case final String asset) ...[
              const SizedBox(height: 12),
              BundledImage(asset, height: 155),
            ],
            if (linked != null) ...[
              const SizedBox(height: 12),
              Text(
                '${linked['kind'] == 'guide' ? 'Guide' : 'Place'} · ${linked['title']}',
              ),
              Text(linked['attribution'] as String),
            ],
            if (details != null) ...[
              const SizedBox(height: 12),
              Text(
                'Itinerary · ${details['destination']}',
                style: Theme.of(context).textTheme.titleLarge,
              ),
              for (final day in details['days'] as List) ...[
                const SizedBox(height: 8),
                Text(
                  'Day ${day['day']}',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                for (final row in day['stops'] as List)
                  Text('${row['title']} · ${row['attribution']}'),
              ],
            ],
          ],
        ),
      ),
      const SizedBox(height: 12),
      const Text(
        'Review your own text for private dates, booking details, names and other personal information.',
      ),
      CheckboxListTile(
        contentPadding: EdgeInsets.zero,
        value: acknowledged,
        onChanged: (value) => setState(() => acknowledged = value ?? false),
        title: const Text(
          'I reviewed this story and approve the sandbox members audience',
        ),
      ),
      Wrap(
        spacing: 12,
        children: [
          TextButton(
            onPressed: () => cancel(leave: false),
            child: const Text('Back to draft'),
          ),
          FilledButton(
            onPressed: acknowledged
                ? () => send(
                    widget.social.begin('publish', {
                      'preview': data['previewId'],
                      'digest': data['digest'],
                      'audience': 'members',
                    }),
                  )
                : null,
            child: Text(
              widget.existing == null
                  ? 'Publish to members'
                  : 'Publish changes',
            ),
          ),
        ],
      ),
    ];
  }
}

class _SourcePicker extends StatefulWidget {
  const _SourcePicker(this.trips);
  final TripRepository trips;

  @override
  State<_SourcePicker> createState() => _SourcePickerState();
}

Future<bool?> removePublishedPost(
  BuildContext context,
  SocialRepository social,
  ContentCard post,
) => showDialog<bool>(
  context: context,
  barrierDismissible: false,
  builder: (_) => _RemovePost(social, post),
);

class _RemovePost extends StatefulWidget {
  const _RemovePost(this.social, this.post);
  final SocialRepository social;
  final ContentCard post;

  @override
  State<_RemovePost> createState() => _RemovePostState();
}

class _RemovePostState extends State<_RemovePost> {
  bool get guide => widget.post.data['publicationKind'] == 'guide';
  late final command = widget.social.begin('remove', {
    'post': widget.post.ref.id,
    'base': widget.post.data['version'],
  });
  bool pending = false;
  bool unknown = false;
  String? error;

  Future<void> submit() async {
    setState(() => pending = true);
    final result = await widget.social.submit(command);
    if (!mounted) return;
    if (result['status'] == 'confirmed') {
      Navigator.of(context).pop(true);
      return;
    }
    setState(() {
      pending = false;
      unknown = result['status'] == 'unknown';
      error = unknown
          ? 'Removal unconfirmed. Check the same request.'
          : publicationMessage(result['code']);
    });
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: !pending && !unknown,
    child: AlertDialog(
      title: Text(guide ? 'Unpublish this guide?' : 'Remove this post?'),
      content: Text(
        error ??
            (guide
                ? 'Members will lose access to this guide. Independent trips remain.'
                : 'Members will lose access to this story and its itinerary. Independent trips remain.'),
      ),
      actions: [
        if (!unknown)
          TextButton(
            onPressed: pending ? null : () => Navigator.of(context).pop(false),
            child: Text(error == null ? 'Cancel' : 'Close'),
          ),
        if (error == null || unknown)
          FilledButton(
            onPressed: pending ? null : submit,
            child: Text(
              pending
                  ? 'Checking…'
                  : unknown
                  ? 'Check same request'
                  : guide
                  ? 'Unpublish guide'
                  : 'Remove post',
            ),
          ),
      ],
    ),
  );
}

class _SourcePickerState extends State<_SourcePicker> {
  late Future<TripPage> result = widget.trips.list();
  bool reading = false;
  String? error;

  Future<void> select(String id) async {
    setState(() => reading = true);
    try {
      final plan = await widget.trips.read(id);
      if (!mounted) return;
      if (plan != null) {
        Navigator.of(context).pop(plan);
        return;
      }
    } catch (_) {
      // Keep the picker available for another attempt.
    }
    if (mounted) {
      setState(() {
        reading = false;
        error = 'Confirmed trip unavailable. Select a trip again.';
      });
    }
  }

  @override
  Widget build(BuildContext context) => AlertDialog(
    title: const Text('Your confirmed trips'),
    content: SizedBox(
      width: 420,
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (error != null) Text(error!),
            loadContent(
              result,
              () => setState(() {
                result = widget.trips.list();
              }),
              (page) => Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (page.trips.isEmpty)
                    const Text('No trips available on this page.'),
                  for (final trip in page.trips)
                    ListTile(
                      title: Text(trip.title),
                      enabled: !reading,
                      onTap: () => select(trip.id),
                    ),
                  if (page.next != null)
                    TextButton(
                      onPressed: reading
                          ? null
                          : () => setState(() {
                              result = widget.trips.list(after: page.next);
                            }),
                      child: const Text('More trips'),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.of(context).pop(),
        child: const Text('Cancel'),
      ),
    ],
  );
}
