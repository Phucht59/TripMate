import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/afterglow.dart';
import '../../app/design.dart';
import '../../app/runtime.dart';
import '../offline/status.dart';
import 'recovery.dart';

Future<void> openPrivacy(BuildContext context, String? profile) =>
    Navigator.of(context, rootNavigator: true).push<void>(
      MaterialPageRoute(
        fullscreenDialog: true,
        builder: (_) => PrivacyScreen(profile),
      ),
    );

class PrivacyScreen extends ConsumerStatefulWidget {
  const PrivacyScreen(this.profile, {super.key});
  final String? profile;
  @override
  ConsumerState<PrivacyScreen> createState() => _PrivacyScreenState();
}

class _PrivacyScreenState extends ConsumerState<PrivacyScreen> {
  Future<({List<RecoveryResult> requests, List<String> deletions})>? report;
  String? notice;
  bool removing = false;

  Future<({List<RecoveryResult> requests, List<String> deletions})> inspect(
    OperationJournal journal, {
    required bool fixture,
    bool fromSignIn = false,
  }) async => (
    requests: await (fromSignIn ? journal.recentAtSignIn() : journal.recent()),
    deletions: fixture ? await journal.deletions() : const <String>[],
  );

  Future<void> clearDownloads(PreparedAccess access) async {
    final accepted = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Remove downloads from this device?'),
        content: const Text(
          'This removes the prepared snapshots and their device key. Online Trips stay in your account.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Remove local downloads'),
          ),
        ],
      ),
    );
    if (accepted != true || !mounted) return;
    setState(() => removing = true);
    try {
      final count = await access.downloads.localDownloadCount(access.principal);
      await access.downloads.revokePrincipal(access.principal);
      notice = count == 0
          ? 'No local downloads for this account.'
          : 'Local downloads removed.';
    } catch (_) {
      notice = 'Local removal could not be verified.';
    }
    if (mounted) setState(() => removing = false);
  }

  @override
  Widget build(BuildContext context) {
    final journal = ref.watch(operationJournalProvider);
    final access = ref.watch(preparedAccessProvider);
    final fixture = ref.watch(runtimeProvider)?.fixture ?? true;
    if (journal != null) {
      report ??= inspect(journal, fixture: fixture, fromSignIn: true);
    }
    return Scaffold(
      appBar: AppBar(
        leading: const CloseButton(),
        title: const Text('Privacy & Data'),
      ),
      body: PageFrame(
        maxWidth: 720,
        children: [
          Text('Session', style: Theme.of(context).textTheme.headlineSmall),
          Text(
            widget.profile == null
                ? 'Prepared device session'
                : '${fixture ? 'Local demo' : 'Cloud sandbox'} account · @${widget.profile}',
          ),
          const SizedBox(height: 18),
          Text(
            'Downloads on this device',
            style: Theme.of(context).textTheme.titleLarge,
          ),
          const Text(
            'Eligible owner downloads require the device credential and expire after 14 days. Reconnecting rechecks access.',
          ),
          if (access == null)
            const Text('Protected downloads are unavailable in this session.')
          else if (!access.offline) ...[
            const SizedBox(height: 6),
            OutlinedButton(
              onPressed: removing ? null : () => clearDownloads(access),
              child: const Text('Remove all local downloads'),
            ),
          ],
          if (notice != null) Semantics(liveRegion: true, child: Text(notice!)),
          const SizedBox(height: 18),
          Text(
            'Recent operations',
            style: Theme.of(context).textTheme.titleLarge,
          ),
          const Text(
            'Sign in to the same account to check a submitted operation. Retry eligibility ends after 24 hours. A restart keeps the reference to check, while the original draft stays in its original session.',
          ),
          if (journal == null)
            const Text('Operation recovery requires online sign-in.')
          else ...[
            TextButton.icon(
              icon: const Icon(Icons.refresh),
              onPressed: () => setState(() {
                report = inspect(journal, fixture: fixture);
              }),
              label: Text(
                fixture
                    ? 'Recheck operations and deletions'
                    : 'Recheck operations',
              ),
            ),
            FutureBuilder(
              future: report,
              builder: (context, snapshot) {
                if (snapshot.connectionState != ConnectionState.done) {
                  return const Text('Checking current authority…');
                }
                if (snapshot.hasError) {
                  return const StatePanel('Current status unavailable');
                }
                final result = snapshot.requireData;
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (result.requests.isEmpty)
                      const Text('No recent creation or edit requests.'),
                    for (final entry in result.requests)
                      ListTile(
                        contentPadding: EdgeInsets.zero,
                        title: Text(
                          '${switch (entry.intent.kind) {
                            'CREATE' => 'Trip creation',
                            'DUPLICATE' => 'Trip duplication',
                            _ => 'Trip edit',
                          }} · ${entry.state}',
                        ),
                        subtitle: Text(
                          AfterglowDates.format(
                            context,
                            entry.intent.issued.toLocal(),
                          ),
                        ),
                      ),
                    if (fixture) ...[
                      const Divider(height: 28),
                      Text(
                        'Trip deletion',
                        style: Theme.of(context).textTheme.titleLarge,
                      ),
                      const Text(
                        'Delete from a Trip to hide that Trip online first. Cleanup status appears here. Disconnected copies are checked when they reconnect.',
                      ),
                      if (result.deletions.isEmpty)
                        const Text('No Trip deletions to show.'),
                      for (final state in result.deletions)
                        ListTile(
                          contentPadding: EdgeInsets.zero,
                          title: Text(
                            state == 'DELETION_PENDING'
                                ? 'Deletion pending'
                                : 'Cleanup complete',
                          ),
                        ),
                    ],
                  ],
                );
              },
            ),
          ],
        ],
      ),
    );
  }
}
