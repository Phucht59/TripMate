import 'package:material_ui/material_ui.dart';

import '../../app/design.dart';
import '../../core/local_commands.dart';
import '../trips/editing.dart';
import '../trips/repository.dart';
import 'repository.dart';
import 'viewer.dart';

Future<void> openShareAccess(
  BuildContext context,
  ShareRepository repo,
  String trip,
) {
  final panel = ShareAccess(repo.commands, trip);
  if (MediaQuery.sizeOf(context).width < Editorial.wide) {
    return Navigator.of(context, rootNavigator: true).push<void>(
      MaterialPageRoute(fullscreenDialog: true, builder: (_) => panel),
    );
  }
  return showGeneralDialog<void>(
    context: context,
    barrierDismissible: false,
    barrierLabel: 'Trip access',
    pageBuilder: (_, _, _) => Align(
      alignment: Alignment.centerRight,
      child: SizedBox(width: 610, height: double.infinity, child: panel),
    ),
  );
}

class ShareAccess extends StatefulWidget {
  const ShareAccess(this.commands, this.trip, {super.key});
  final LocalCommands commands;
  final String trip;
  @override
  State<ShareAccess> createState() => _ShareAccessState();
}

class _ShareAccessState extends State<ShareAccess> {
  final handle = TextEditingController();
  final expiry = TextEditingController();
  String? policy;
  TripData? confirmed;
  TripData? preview;
  LocalCommand? pending;
  String? notice;
  bool busy = false;

  @override
  void initState() {
    super.initState();
    inspect();
  }

  @override
  void dispose() {
    handle.dispose();
    expiry.dispose();
    super.dispose();
  }

  void inspect({bool keepNotice = false}) => run(
    widget.commands.begin('inspect', {'trip': widget.trip}),
    keepNotice: keepNotice,
  );

  Future<void> run(LocalCommand command, {bool keepNotice = false}) async {
    if (busy) return;
    setState(() {
      pending = command;
      busy = true;
      if (!keepNotice) notice = null;
    });
    TripData result;
    try {
      result = await widget.commands.submit(command);
    } catch (_) {
      result = const {'status': 'unknown'};
    }
    if (!mounted) return;
    final status = result['status'];
    setState(() {
      busy = false;
      if (status == 'unknown') {
        notice = 'Result unconfirmed. Check the same request before submitting another.';
        return;
      }
      pending = null;
      if (status == 'ready') {
        preview = {...result, 'previewId': command.id};
      } else if (status == 'confirmed') {
        if (command.kind == 'inspect') {
          confirmed = result;
        } else {
          preview = null;
          notice = command.kind == 'revoke'
              ? 'Access revoked.'
              : 'View access granted.';
        }
      } else {
        if (command.kind == 'grant') preview = null;
        notice = switch (result['code']) {
          'recipient-unavailable' =>
            'Recipient unavailable. Check the exact sandbox handle.',
          'already-active' => 'This recipient already has an active grant.',
          'invalid-expiry' => 'Choose a future UTC expiry or no expiry.',
          'changed' ||
          'conflict' => 'Trip or access changed. Refresh and review again.',
          'expired' ||
          'expired-request' ||
          'review-required' => 'The request expired. Review again.',
          'source-unavailable' =>
            'The current eligible itinerary cannot be shared.',
          'limit' => 'This trip reached the grant limit.',
          _ => 'This access request is unavailable.',
        };
      }
    });
    if (status == 'confirmed' && ['grant', 'revoke'].contains(command.kind)) {
      inspect(keepNotice: true);
    }
  }

  int? parseExpiry() {
    final value = expiry.text.trim();
    if (!RegExp(r'^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$').hasMatch(value)) {
      return null;
    }
    final date = DateTime.tryParse(value);
    if (date == null ||
        '${date.toIso8601String().substring(0, 16)}Z' != value) {
      return null;
    }
    return date.millisecondsSinceEpoch;
  }

  void requestPreview() {
    final account = handle.text.trim().toLowerCase();
    final end = policy == 'timestamp' ? parseExpiry() : null;
    if (!RegExp(r'^[a-z0-9][a-z0-9-]{0,47}$').hasMatch(account)) {
      setState(() => notice = 'Enter the recipient’s exact sandbox handle.');
      return;
    }
    if (policy == null || (policy == 'timestamp' && end == null)) {
      setState(() => notice = 'Choose no expiry or enter a UTC date and time.');
      return;
    }
    run(
      widget.commands.begin('preview', {
        'trip': widget.trip,
        'handle': account,
        'expires': end,
      }),
    );
  }

  Future<void> revoke(TripData grant) async {
    final base = confirmed!['base'];
    final accepted = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Revoke view access?'),
        content: Text(
          '${grant['name']} will lose access to future reads of this itinerary.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Revoke access'),
          ),
        ],
      ),
    );
    if (!mounted || accepted != true) return;
    await run(
      widget.commands.begin('revoke', {
        'trip': widget.trip,
        'handle': grant['handle'],
        'base': base,
      }),
    );
  }

  String expiration(Object? value) => value == null
      ? 'No expiry'
      : 'Expires ${DateTime.fromMillisecondsSinceEpoch(value as int, isUtc: true).toIso8601String().substring(0, 16).replaceFirst('T', ' ')} UTC';

  bool get unsettled => pending?.kind == 'grant' || pending?.kind == 'revoke';

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: !unsettled,
    child: Scaffold(
      appBar: AppBar(
        leading: IconButton(
          tooltip: 'Close access panel',
          icon: const Icon(Icons.close),
          onPressed: unsettled ? null : () => Navigator.pop(context),
        ),
        title: const Text('Trip access'),
      ),
      body: PageFrame(
        maxWidth: 720,
        children: [
          if (notice != null)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Semantics(liveRegion: true, child: Text(notice!)),
            ),
          if (busy)
            const Padding(
              padding: EdgeInsets.only(bottom: 12),
              child: Text('Checking access with the server…'),
            ),
          if (!busy && pending != null)
            Align(
              alignment: Alignment.centerLeft,
              child: FilledButton(
                onPressed: () => run(pending!),
                child: const Text('Check same access request'),
              ),
            ),
          if (preview case final review?)
            ...reviewPanel(review)
          else ...[
            ...management(),
            if (confirmed?['lifecycle'] == 'OPEN') ...[
              const Divider(height: 28),
              ...grantForm(),
            ],
          ],
        ],
      ),
    ),
  );

  List<Widget> management() => [
    Row(
      children: [
        Expanded(
          child: Text(
            'People with access',
            style: Theme.of(context).textTheme.headlineSmall,
          ),
        ),
        IconButton(
          tooltip: 'Refresh access status',
          onPressed: pending != null ? null : inspect,
          icon: const Icon(Icons.refresh),
        ),
      ],
    ),
    if (confirmed?['lifecycle'] == 'CLOSED')
      const Text('This trip is closed. Viewer access has ended.'),
    if (confirmed case final current?) ...[
      Text(
        'Access revision ${current['base']}',
        style: TextStyle(color: Theme.of(context).colorScheme.onSurfaceVariant),
      ),
      const SizedBox(height: 10),
      if ((current['grants'] as List).isEmpty)
        const Text('You have not shared this itinerary.'),
      for (final grant in asRows(current['grants']))
        ListTile(
          contentPadding: EdgeInsets.zero,
          title: Text('${grant['name']} · @${grant['handle']}'),
          subtitle: Text(
            '${grant['state']} · View only\n${expiration(grant['expires'])}',
          ),
          trailing: grant['revocable'] == true
              ? TextButton(
                  onPressed: pending != null ? null : () => revoke(grant),
                  child: const Text('Revoke'),
                )
              : null,
        ),
    ],
  ];

  List<Widget> grantForm() => [
    Text('Grant view access', style: Theme.of(context).textTheme.titleLarge),
    const SizedBox(height: 6),
    const Text('Enter the exact sandbox handle supplied by the recipient.'),
    const SizedBox(height: 10),
    TextField(
      controller: handle,
      enabled: pending == null,
      maxLength: 48,
      decoration: const InputDecoration(
        labelText: 'Recipient handle',
        hintText: 'theo',
      ),
    ),
    DropdownButtonFormField<String>(
      initialValue: policy,
      decoration: const InputDecoration(labelText: 'Expiry policy'),
      onChanged: pending != null
          ? null
          : (value) => setState(() => policy = value),
      items: const [
        DropdownMenuItem(value: 'none', child: Text('No expiry')),
        DropdownMenuItem(
          value: 'timestamp',
          child: Text('Choose UTC timestamp'),
        ),
      ],
    ),
    if (policy == 'timestamp') ...[
      const SizedBox(height: 8),
      TextField(
        controller: expiry,
        enabled: pending == null,
        maxLength: 17,
        decoration: const InputDecoration(
          labelText: 'Expiry in UTC',
          hintText: '2026-12-10T15:00Z',
        ),
      ),
    ],
    const SizedBox(height: 12),
    Align(
      alignment: Alignment.centerLeft,
      child: FilledButton(
        onPressed: pending == null ? requestPreview : null,
        child: const Text('Preview view access'),
      ),
    ),
  ];

  List<Widget> reviewPanel(TripData review) => [
    Text('Viewer preview', style: Theme.of(context).textTheme.headlineSmall),
    const SizedBox(height: 6),
    Text('${review['name']} · @${review['handle']} · View only'),
    Text(expiration(review['expires'])),
    const SizedBox(height: 8),
    const Text(
      'Subsequent eligible edits will be visible to active Viewers. This includes the displayed dates, flexible times and eligible venue text.',
    ),
    const SizedBox(height: 12),
    ViewerPlan(
      SharedView('preview', asRow(review['projected'])),
      showCalendar: false,
    ),
    const SizedBox(height: 12),
    Wrap(
      spacing: 10,
      runSpacing: 8,
      children: [
        TextButton(
          onPressed: pending != null
              ? null
              : () => setState(() => preview = null),
          child: const Text('Cancel preview'),
        ),
        FilledButton(
          onPressed: pending != null
              ? null
              : () => run(
                  widget.commands.begin('grant', {
                    'trip': widget.trip,
                    'preview': review['previewId'],
                    'digest': review['digest'],
                  }),
                ),
          child: Text(
            review['regrant'] == true
                ? 'Confirm regrant'
                : 'Confirm view grant',
          ),
        ),
      ],
    ),
  ];
}
