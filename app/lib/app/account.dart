import 'dart:convert';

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
  bool saved = false;

  Future<Data?> readProfile() => widget.repo.profileId.isEmpty
      ? Future.value()
      : widget.repo.profile(widget.repo.profileId);

  Future<void> edit(FirestoreDiscovery repo, ProfileDetails details) async {
    final confirmed = await showDialog<bool>(
      context: context,
      barrierDismissible: false,
      builder: (_) => _ProfileEditor(repo, details),
    );
    if (!mounted) return;
    setState(() {
      profile = readProfile();
      saved = confirmed == true;
    });
  }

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
      if (saved)
        Padding(
          padding: const EdgeInsets.only(bottom: Editorial.small),
          child: Semantics(
            liveRegion: true,
            child: const Text('Profile saved.'),
          ),
        ),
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
              Wrap(
                spacing: Editorial.small,
                runSpacing: Editorial.small,
                children: [
                  if (widget.repo case final FirestoreDiscovery repo
                      when repo.fixture)
                    FilledButton.tonalIcon(
                      onPressed: () => edit(repo, (
                        name: name,
                        bio: bio is String ? bio : '',
                      )),
                      icon: const Icon(Icons.edit_outlined),
                      label: const Text('Edit profile'),
                    ),
                  OutlinedButton.icon(
                    onPressed: () => openProfile(
                      context,
                      widget.repo,
                      widget.repo.profileId,
                    ),
                    icon: const Icon(Icons.people_outline),
                    label: const Text('Community profile'),
                  ),
                ],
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

class _ProfileEditor extends StatefulWidget {
  const _ProfileEditor(this.repo, this.before);

  final FirestoreDiscovery repo;
  final ProfileDetails before;

  @override
  State<_ProfileEditor> createState() => _ProfileEditorState();
}

class _ProfileEditorState extends State<_ProfileEditor> {
  final form = GlobalKey<FormState>();
  late final name = TextEditingController(text: widget.before.name);
  late final bio = TextEditingController(text: widget.before.bio);
  static final lineBreakOrControl = RegExp(
    r'[\u0000-\u001f\u007f-\u009f\u2028\u2029]',
  );
  bool saving = false;
  String? error;

  @override
  void dispose() {
    name.dispose();
    bio.dispose();
    super.dispose();
  }

  Future<void> save() async {
    if (saving || !form.currentState!.validate()) return;
    final after = (name: name.text.trim(), bio: bio.text.trim());
    if (after == widget.before) {
      Navigator.pop(context, false);
      return;
    }
    setState(() {
      saving = true;
      error = null;
    });
    try {
      final confirmed = await widget.repo.updateOwnProfile(
        widget.before,
        after,
      );
      if (!mounted) return;
      if (confirmed) {
        Navigator.pop(context, true);
        return;
      }
      setState(() {
        saving = false;
        error = 'This profile changed elsewhere. Close and reopen the editor to review the latest changes.';
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        saving = false;
        error = 'Could not confirm the profile save. Check your connection and try again.';
      });
    }
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: !saving,
    child: AlertDialog(
      scrollable: true,
      title: const Text('Edit profile'),
      content: Form(
        key: form,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text('Your name and bio are visible to sandbox members.'),
            const SizedBox(height: Editorial.medium),
            TextFormField(
              controller: name,
              enabled: !saving,
              textInputAction: TextInputAction.next,
              decoration: const InputDecoration(labelText: 'Display name'),
              validator: (input) {
                final value = input!.trim();
                if (value.isEmpty) return 'Enter a display name.';
                if (lineBreakOrControl.hasMatch(value)) {
                  return 'Use a single line for the display name.';
                }
                if (utf8.encode(value).length > 120) {
                  return 'Shorten the display name.';
                }
                return null;
              },
            ),
            const SizedBox(height: Editorial.small),
            TextFormField(
              controller: bio,
              enabled: !saving,
              minLines: 2,
              maxLines: 4,
              decoration: const InputDecoration(labelText: 'Bio (optional)'),
              validator: (input) => utf8.encode(input!.trim()).length > 480
                  ? 'Shorten the bio.'
                  : null,
            ),
            if (error case final message?) ...[
              const SizedBox(height: Editorial.small),
              Semantics(
                liveRegion: true,
                child: Text(
                  message,
                  style: TextStyle(color: Theme.of(context).colorScheme.error),
                ),
              ),
            ],
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: saving ? null : () => Navigator.pop(context, false),
          child: const Text('Cancel'),
        ),
        FilledButton(
          onPressed: saving ? null : save,
          child: Text(saving ? 'Saving…' : 'Save profile'),
        ),
      ],
    ),
  );
}
