import 'package:material_ui/material_ui.dart';

import '../features/discovery/repository.dart';
import '../features/discovery/screens.dart';
import '../features/discovery/views.dart';
import '../features/privacy/screen.dart';
import 'design.dart';

Future<bool?> openAccount(
  BuildContext context,
  DiscoveryRepository repo,
  VoidCallback signOut,
) => openPanel(context, 'Account', _AccountPanel(repo, signOut));

class _AccountPanel extends StatefulWidget {
  const _AccountPanel(this.repo, this.signOut);

  final DiscoveryRepository repo;
  final VoidCallback signOut;

  @override
  State<_AccountPanel> createState() => _AccountPanelState();
}

class _AccountPanelState extends State<_AccountPanel> {
  late Future<Data?> profile = readProfile();

  Future<Data?> readProfile() => widget.repo.profileId.isEmpty
      ? Future.value()
      : widget.repo.profile(widget.repo.profileId);

  Future<void> leave() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialog) => AlertDialog(
        title: const Text('Sign out and switch accounts?'),
        content: const Text(
          'Save any itinerary edits first. Signing out clears session drafts '
          'and removes prepared downloads from this device.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialog, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialog, true),
            child: const Text('Sign out'),
          ),
        ],
      ),
    );
    if (mounted && confirmed == true) widget.signOut();
  }

  @override
  Widget build(BuildContext context) => PageFrame(
    maxWidth: 500,
    children: [
      loadContent(profile, () => setState(() => profile = readProfile()), (
        data,
      ) {
        final name = data?['name'];
        if (name is! String || name.trim().isEmpty) {
          return const StatePanel('Profile unavailable');
        }
        final bio = data?['bio'];
        return EditorialPanel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(name, style: Theme.of(context).textTheme.headlineLarge),
              Text(
                '@${widget.repo.profileId}',
                style: const TextStyle(color: Editorial.quiet),
              ),
              if (bio is String && bio.trim().isNotEmpty) ...[
                const SizedBox(height: 8),
                Text(bio),
              ],
              const SizedBox(height: 12),
              OutlinedButton.icon(
                onPressed: () =>
                    openProfile(context, widget.repo, widget.repo.profileId),
                icon: const Icon(Icons.people_outline),
                label: const Text('Community profile'),
              ),
            ],
          ),
        );
      }),
      const SizedBox(height: 16),
      ListTile(
        leading: const Icon(Icons.manage_accounts_outlined),
        title: const Text('Privacy & Data'),
        onTap: () => openPrivacy(context, widget.repo.profileId),
      ),
      ListTile(
        leading: const Icon(Icons.logout),
        title: const Text('Sign out and switch'),
        onTap: leave,
      ),
    ],
  );
}
