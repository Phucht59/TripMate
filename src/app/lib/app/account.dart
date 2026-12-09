import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../features/discovery/afterglow_media.dart';
import '../features/discovery/repository.dart';
import '../features/discovery/screens.dart';
import '../features/discovery/views.dart';
import '../features/privacy/screen.dart';
import '../features/sharing/owner.dart';
import '../features/sharing/repository.dart';
import '../features/settings/account_preferences.dart';
import '../features/trips/repository.dart';
import '../features/trips/unload_guard.dart';
import 'afterglow.dart';
import 'afterglow_language.dart';
import 'design.dart';

final profileEditorGuardProvider = Provider<ProfileEditorGuard>(
  (_) => ProfileEditorGuard(),
);

class ProfileEditorGuard {
  Future<bool> Function()? confirm;
  Future<bool> canLeave() => confirm?.call() ?? Future.value(true);
}

Future<bool?> openAccount(
  BuildContext context,
  DiscoveryRepository repo,
  VoidCallback signOut,
) => openPanel(context, 'Account', _AccountPanel(repo, signOut));

Widget accountSettingsScreen(DiscoveryRepository repo, VoidCallback signOut) =>
    _AccountPanel(repo, signOut, asPage: true);

class _AccountPanel extends ConsumerStatefulWidget {
  const _AccountPanel(this.repo, this.signOut, {this.asPage = false});

  final DiscoveryRepository repo;
  final VoidCallback signOut;
  final bool asPage;

  @override
  ConsumerState<_AccountPanel> createState() => _AccountPanelState();
}

class _AccountPanelState extends ConsumerState<_AccountPanel> {
  late Future<Data?> profile = readProfile();
  bool saved = false;
  Future<bool> _preferenceWrites = Future<bool>.value(true);

  @override
  void initState() {
    super.initState();
    final repository = widget.repo;
    if (repository is FirestoreDiscovery && !repository.fixture) {
      unawaited(refreshAccountPreferences(repository));
    }
  }

  Future<void> refreshAccountPreferences(FirestoreDiscovery repository) async {
    try {
      final preferences = await FirestoreAccountPreferences(
        repository.db,
        repository.uid,
      ).read();
      if (!mounted) return;
      AfterglowAccountPreferences.applyAccountPreferences(
        timeZone: preferences.timeZone,
        tripReminders: preferences.tripReminders,
      );
    } catch (_) {
      // Keep the account-scoped session values when a refresh fails.
    }
  }

  Future<Data?> readProfile() => widget.repo.profileId.isEmpty
      ? Future.value()
      : widget.repo.profile(widget.repo.profileId);

  Future<bool> saveAccountPreferences({String? timeZone, bool? tripReminders}) {
    final next = _preferenceWrites.then(
      (_) => _writeAccountPreferences(
        timeZone: timeZone,
        tripReminders: tripReminders,
      ),
    );
    _preferenceWrites = next;
    return next;
  }

  Future<bool> _writeAccountPreferences({
    String? timeZone,
    bool? tripReminders,
  }) async {
    if (timeZone == null && tripReminders == null) return false;
    final repository = widget.repo;
    if (repository is! FirestoreDiscovery || repository.fixture) {
      if (timeZone != null) {
        return AfterglowAccountPreferences.selectTimeZone(timeZone);
      }
      return AfterglowAccountPreferences.selectTripReminders(tripReminders!);
    }
    try {
      final preferences = await FirestoreAccountPreferences(
        repository.db,
        repository.uid,
      ).update(timeZone: timeZone, tripReminders: tripReminders);
      if (!mounted) return false;
      AfterglowAccountPreferences.applyAccountPreferences(
        timeZone: preferences.timeZone,
        tripReminders: preferences.tripReminders,
      );
      return true;
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              'Could not save preferences. Check the connection and retry.',
            ),
          ),
        );
      }
      return false;
    }
  }

  Future<void> edit(
    FirestoreDiscovery repo,
    ProfileDetails details,
    ProfileImages images,
  ) async {
    if (afterglowEnabled) {
      final router = GoRouter.of(context);
      if (!widget.asPage) Navigator.pop(context);
      router.go('/community/profile/edit');
      return;
    }
    final confirmed = await showDialog<bool>(
      context: context,
      barrierDismissible: false,
      builder: (_) => _ProfileEditor(repo, details, images),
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
    if (!mounted || confirmed != true) return;
    final canLeave = await ref.read(profileEditorGuardProvider).canLeave();
    if (mounted && canLeave) widget.signOut();
  }

  @override
  Widget build(BuildContext context) =>
      widget.asPage ? _desktopPage(context) : _accountPanel(context);

  Widget _accountPanel(BuildContext context) => PageFrame(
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
      loadContent(
        profile,
        () => setState(() {
          profile = readProfile();
        }),
        (data) {
          final name = data?['name'];
          if (name is! String || name.trim().isEmpty) {
            return const StatePanel('Profile unavailable');
          }
          final bio = data?['bio'];
          final images = (
            cover: data?['coverAsset'] as String? ?? '',
            avatar: data?['avatarAsset'] as String? ?? '',
          );
          return EditorialPanel(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (afterglowEnabled)
                  ProfilePhotoPreview(
                    cover: images.cover,
                    avatar: images.avatar,
                  ),
                Text(name, style: Theme.of(context).textTheme.headlineLarge),
                Text(
                  '@${widget.repo.profileId}',
                  style: TextStyle(
                    color: Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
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
                        ), images),
                        icon: const Icon(Icons.edit_outlined),
                        label: const Text('Edit profile'),
                      ),
                    OutlinedButton.icon(
                      onPressed: () {
                        if (afterglowEnabled) {
                          final router = GoRouter.of(context);
                          Navigator.pop(context);
                          router.go(
                            '/community/profile/${Uri.encodeComponent(widget.repo.profileId)}',
                          );
                        } else {
                          openProfile(
                            context,
                            widget.repo,
                            widget.repo.profileId,
                          );
                        }
                      },
                      icon: const Icon(Icons.people_outline),
                      label: const Text('Community profile'),
                    ),
                  ],
                ),
              ],
            ),
          );
        },
      ),
      const SizedBox(height: 16),
      if (afterglowEnabled) const _AppearanceRow(),
      if (afterglowEnabled) const _LanguageRow(),
      if (afterglowEnabled)
        if (ref.watch(tripsProvider) case final FirestoreTrips trips
            when trips.fixture)
          if (ref.watch(sharingProvider) case final FirestoreSharing sharing
              when sharing.fixture)
            _ManageSharing(trips, sharing),
      ListTile(
        leading: const Icon(Icons.manage_accounts_outlined),
        title: const Text('Privacy & Data'),
        onTap: () => openPrivacy(context, widget.repo.profileId),
      ),
      ListTile(
        leading: const Icon(Icons.logout),
        title: Text(afterglowText(context, 'Sign out and switch')),
        onTap: leave,
      ),
    ],
  );

  Widget _desktopPage(BuildContext context) {
    final trips = ref.watch(tripsProvider);
    final sharing = ref.watch(sharingProvider);
    return PageFrame(
      maxWidth: 780,
      children: [
        const SizedBox(height: 6),
        Text(
          afterglowText(context, 'Account & preferences'),
          style: Theme.of(context).textTheme.headlineLarge
              ?.copyWith(fontSize: 33, fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 4),
        Text(afterglowText(context, 'Personalize your experience.')),
        const SizedBox(height: 32),
        _SettingsSection(
          title: afterglowText(context, 'Account'),
          children: [
            loadContent(profile, () => setState(() => profile = readProfile()), (
              data,
            ) {
              final name = data?['name'];
              if (name is! String || name.trim().isEmpty) {
                return StatePanel(
                  afterglowText(context, 'Profile unavailable'),
                );
              }
              final bio = data?['bio'];
              final images = (
                cover: data?['coverAsset'] as String? ?? '',
                avatar: data?['avatarAsset'] as String? ?? '',
              );
              final initial = name.trim().isEmpty
                  ? '?'
                  : name.trim().substring(0, 1).toUpperCase();
              return ListTile(
                contentPadding: EdgeInsets.zero,
                leading: CircleAvatar(
                  radius: 20,
                  backgroundColor: const Color(0xffe8eaf1),
                  child: Text(
                    initial,
                    style: const TextStyle(
                      color: Color(0xff394a64),
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                title: Text(name),
                subtitle: Text(
                  '@${widget.repo.profileId}${bio is String && bio.trim().isNotEmpty ? ' · ${afterglowText(context, 'Member profile')}' : ''}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                trailing: OutlinedButton(
                  onPressed: () {
                    if (widget.repo case final FirestoreDiscovery repo) {
                      edit(repo, (
                        name: name,
                        bio: bio is String ? bio : '',
                      ), images);
                    }
                  },
                  child: Text(afterglowText(context, 'Edit profile')),
                ),
              );
            }),
            const Divider(height: 1),
            ListTile(
              leading: _settingsIcon(context, Icons.switch_account_outlined),
              title: Text(afterglowText(context, 'Switch accounts')),
              trailing: const Icon(Icons.chevron_right),
              onTap: leave,
            ),
          ],
        ),
        const SizedBox(height: 32),
        _SettingsSection(
          title: afterglowText(context, 'Options'),
          children: [
            const _AppearanceRow(),
            const Divider(height: 1),
            const _LanguageRow(),
            const Divider(height: 1),
            _AccountChoiceRow(
              title: 'Time zone',
              icon: Icons.schedule_outlined,
              value: AfterglowAccountPreferences.timeZone,
              options: const [
                ('Asia/Singapore', 'Asia/Singapore'),
                ('Asia/Ho_Chi_Minh', 'Asia/Ho Chi Minh'),
                ('Asia/Tokyo', 'Asia/Tokyo'),
                ('Europe/London', 'Europe/London'),
                ('America/Los_Angeles', 'America/Los Angeles'),
              ],
              onSelected: (value) => saveAccountPreferences(timeZone: value),
            ),
            const Divider(height: 1),
            _AccountChoiceRow(
              title: 'Date format',
              icon: Icons.calendar_today_outlined,
              value: AfterglowAccountPreferences.dateFormat,
              options: const [
                ('day-month-year', 'Day / Month / Year'),
                ('month-day-year', 'Month / Day / Year'),
                ('year-month-day', 'Year / Month / Day'),
              ],
              onSelected: AfterglowAccountPreferences.selectDateFormat,
            ),
            const Divider(height: 1),
            _AccountToggleRow(
              title: 'Reduce motion',
              icon: Icons.settings_outlined,
              value: AfterglowAccountPreferences.reduceMotion,
              onChanged: AfterglowAccountPreferences.selectReduceMotion,
            ),
            const Divider(height: 1),
            _AccountToggleRow(
              title: 'Trip reminders',
              icon: Icons.notifications_none_outlined,
              value: AfterglowAccountPreferences.tripReminders,
              onChanged: (value) =>
                  saveAccountPreferences(tripReminders: value),
            ),
          ],
        ),
        const SizedBox(height: 32),
        _SettingsSection(
          title: afterglowText(context, 'Privacy & data'),
          children: [
            if (trips case final FirestoreTrips tripRepo when tripRepo.fixture)
              if (sharing case final FirestoreSharing shareRepo
                  when shareRepo.fixture)
                _ManageSharing(tripRepo, shareRepo),
            ListTile(
              leading: _settingsIcon(context, Icons.manage_accounts_outlined),
              title: Text(afterglowText(context, 'Privacy & Data')),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => openPrivacy(context, widget.repo.profileId),
            ),
            const Divider(height: 1),
            ListTile(
              leading: _settingsIcon(context, Icons.download_outlined),
              title: Text(afterglowText(context, 'Offline and downloads')),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => context.go('/trips/offline'),
            ),
            const Divider(height: 1),
            ListTile(
              leading: _settingsIcon(context, Icons.lock_outline),
              title: Text(afterglowText(context, 'Sign out')),
              trailing: const Icon(Icons.chevron_right),
              onTap: leave,
            ),
          ],
        ),
      ],
    );
  }
}

Widget _settingsIcon(BuildContext context, IconData icon) => DecoratedBox(
  decoration: BoxDecoration(
    color: Theme.of(context).brightness == Brightness.dark
        ? const Color(0xff353c49)
        : const Color(0xfff0f0f0),
    borderRadius: BorderRadius.circular(9),
  ),
  child: SizedBox(width: 36, height: 36, child: Icon(icon, size: 18)),
);

Widget _settingsValueButton(
  BuildContext context,
  String label,
  VoidCallback onPressed,
) => TextButton(
  onPressed: onPressed,
  style: TextButton.styleFrom(
    foregroundColor: Theme.of(context).colorScheme.onSurfaceVariant,
  ),
  child: Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      Text(label),
      const SizedBox(width: 7),
      const Icon(Icons.expand_more, size: 18),
    ],
  ),
);

class _SettingsSection extends StatelessWidget {
  const _SettingsSection({required this.title, required this.children});
  final String title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => ListTileTheme(
    data: ListTileTheme.of(context).copyWith(
      contentPadding: EdgeInsets.zero,
      horizontalTitleGap: 14,
      minLeadingWidth: 36,
      minTileHeight: 64,
      titleTextStyle: Theme.of(context).textTheme.bodyLarge
          ?.copyWith(fontSize: 15, fontWeight: FontWeight.w600),
      subtitleTextStyle: Theme.of(context).textTheme.bodyMedium
          ?.copyWith(fontSize: 13),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.only(bottom: 8),
          child: Text(
            title,
            style: Theme.of(context).textTheme.titleLarge
                ?.copyWith(fontSize: 22, fontWeight: FontWeight.w700),
          ),
        ),
        ...children,
      ],
    ),
  );
}

class _AccountChoiceRow extends StatelessWidget {
  const _AccountChoiceRow({
    required this.title,
    required this.icon,
    required this.value,
    required this.options,
    required this.onSelected,
  });

  final String title;
  final IconData icon;
  final ValueListenable<String> value;
  final List<(String, String)> options;
  final FutureOr<bool> Function(String) onSelected;

  @override
  Widget build(BuildContext context) => ValueListenableBuilder<String>(
    valueListenable: value,
    builder: (context, selected, _) {
      final label = options.firstWhere((option) => option.$1 == selected).$2;
      return ListTile(
        leading: _settingsIcon(context, icon),
        title: Text(afterglowText(context, title)),
        trailing: MenuAnchor(
          menuChildren: [
            for (final option in options)
              MenuItemButton(
                leadingIcon: SizedBox(
                  width: 20,
                  child: selected == option.$1
                      ? const Icon(Icons.check, size: 17)
                      : null,
                ),
                onPressed: () async => onSelected(option.$1),
                child: Text(afterglowText(context, option.$2)),
              ),
          ],
          builder: (context, controller, _) => TextButton(
            onPressed: () =>
                controller.isOpen ? controller.close() : controller.open(),
            style: TextButton.styleFrom(
              foregroundColor: Theme.of(context).colorScheme.onSurfaceVariant,
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(afterglowText(context, label)),
                const SizedBox(width: 7),
                const Icon(Icons.expand_more, size: 18),
              ],
            ),
          ),
        ),
      );
    },
  );
}

class _AccountToggleRow extends StatelessWidget {
  const _AccountToggleRow({
    required this.title,
    required this.icon,
    required this.value,
    required this.onChanged,
  });

  final String title;
  final IconData icon;
  final ValueListenable<bool> value;
  final FutureOr<bool> Function(bool) onChanged;

  @override
  Widget build(BuildContext context) => ValueListenableBuilder<bool>(
    valueListenable: value,
    builder: (context, enabled, _) => ListTile(
      leading: _settingsIcon(context, icon),
      title: Text(afterglowText(context, title)),
      trailing: Semantics(
        label: afterglowText(context, title),
        child: Transform.scale(
          scale: 0.8,
          alignment: Alignment.centerRight,
          child: Switch.adaptive(
            value: enabled,
            onChanged: (value) async => onChanged(value),
          ),
        ),
      ),
    ),
  );
}

class _ManageSharing extends StatefulWidget {
  const _ManageSharing(this.trips, this.sharing);

  final TripRepository trips;
  final ShareRepository sharing;

  @override
  State<_ManageSharing> createState() => _ManageSharingState();
}

class _ManageSharingState extends State<_ManageSharing> {
  TripPage? _page;
  bool _loading = false;
  bool _error = false;

  Future<void> _load({Object? after}) async {
    setState(() {
      _loading = true;
      _error = false;
    });
    try {
      final page = await widget.trips.list(after: after);
      if (mounted) setState(() => _page = page);
    } catch (_) {
      if (mounted) setState(() => _error = true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) => ListTile(
    leading: _settingsIcon(context, Icons.people_outline),
    title: Text(afterglowText(context, 'Manage sharing')),
    trailing: MenuAnchor(
      style: const MenuStyle(
        maximumSize: WidgetStatePropertyAll(Size(280, 300)),
      ),
      menuChildren: [
        if (_loading || (_page == null && !_error))
          MenuItemButton(
            child: Text(afterglowText(context, 'Loading your trips…')),
          )
        else if (_error)
          MenuItemButton(
            onPressed: _load,
            closeOnActivate: false,
            child: Text(afterglowText(context, 'Retry trip list')),
          )
        else if (_page case final page?) ...[
          if (page.trips.isEmpty)
            MenuItemButton(
              child: Text(
                afterglowText(context, 'No owned trips on this page'),
              ),
            ),
          for (final trip in page.trips)
            MenuItemButton(
              onPressed: () =>
                  openShareAccess(context, widget.sharing, trip.id),
              child: Text(trip.title, overflow: TextOverflow.ellipsis),
            ),
          if (page.next != null)
            MenuItemButton(
              onPressed: () => _load(after: page.next),
              closeOnActivate: false,
              child: Text(afterglowText(context, 'More trips')),
            ),
        ],
      ],
      builder: (context, controller, _) => _settingsValueButton(
        context,
        afterglowText(context, 'Choose trip'),
        () {
          if (controller.isOpen) {
            controller.close();
          } else {
            if (!_loading) _load();
            controller.open();
          }
        },
      ),
    ),
  );
}

class _LanguageRow extends StatefulWidget {
  const _LanguageRow();

  @override
  State<_LanguageRow> createState() => _LanguageRowState();
}

class _LanguageRowState extends State<_LanguageRow> {
  @override
  Widget build(BuildContext context) => ValueListenableBuilder(
    valueListenable: AfterglowLanguage.instance,
    builder: (context, locale, _) => ListTile(
      leading: _settingsIcon(context, Icons.language),
      title: Text(afterglowText(context, 'Language')),
      trailing: MenuAnchor(
        menuChildren: [
          for (final (code, label) in [('en', 'English'), ('vi', 'Tiếng Việt')])
            MenuItemButton(
              leadingIcon: SizedBox(
                width: 20,
                child: locale.languageCode == code
                    ? const Icon(Icons.check, size: 17)
                    : null,
              ),
              onPressed: () => AfterglowLanguage.instance.select(code),
              child: Text(label),
            ),
        ],
        builder: (context, controller, _) => _settingsValueButton(
          context,
          locale.languageCode == 'vi' ? 'Tiếng Việt' : 'English',
          () => controller.isOpen ? controller.close() : controller.open(),
        ),
      ),
    ),
  );
}

class _AppearanceRow extends StatefulWidget {
  const _AppearanceRow();

  @override
  State<_AppearanceRow> createState() => _AppearanceRowState();
}

class _AppearanceRowState extends State<_AppearanceRow> {
  static const _labels = {
    ThemeMode.system: 'Device setting',
    ThemeMode.light: 'Light',
    ThemeMode.dark: 'Dark',
  };

  @override
  Widget build(BuildContext context) => ValueListenableBuilder(
    valueListenable: AfterglowAppearance.instance,
    builder: (context, mode, _) => ListTile(
      leading: _settingsIcon(context, Icons.light_mode_outlined),
      title: Text(afterglowText(context, 'Appearance')),
      trailing: MenuAnchor(
        menuChildren: [
          for (final entry in _labels.entries)
            MenuItemButton(
              leadingIcon: SizedBox(
                width: 20,
                child: entry.key == mode
                    ? const Icon(Icons.check, size: 17)
                    : null,
              ),
              onPressed: () => AfterglowAppearance.instance.select(entry.key),
              child: Text(afterglowText(context, entry.value)),
            ),
        ],
        builder: (context, controller, _) => _settingsValueButton(
          context,
          afterglowText(context, _labels[mode]!),
          () => controller.isOpen ? controller.close() : controller.open(),
        ),
      ),
    ),
  );
}

class ProfileEditorPage extends StatefulWidget {
  const ProfileEditorPage(this.repo, {super.key});
  final FirestoreDiscovery repo;

  @override
  State<ProfileEditorPage> createState() => _ProfileEditorPageState();
}

class _ProfileEditorPageState extends State<ProfileEditorPage> {
  late Future<Data?> profile = widget.repo.profile(widget.repo.profileId);

  @override
  Widget build(BuildContext context) => loadContent(
    profile,
    () => setState(() {
      profile = widget.repo.profile(widget.repo.profileId);
    }),
    (data) {
      final name = data?['name'];
      if (name is! String || name.isEmpty) {
        return const PageFrame(children: [StatePanel('Profile unavailable')]);
      }
      return _ProfileEditor(
        widget.repo,
        (name: name, bio: data?['bio'] as String? ?? ''),
        (
          cover: data?['coverAsset'] as String? ?? '',
          avatar: data?['avatarAsset'] as String? ?? '',
        ),
        page: true,
      );
    },
  );
}

class _ProfileEditor extends StatefulWidget {
  const _ProfileEditor(
    this.repo,
    this.before,
    this.images, {
    this.page = false,
  });

  final FirestoreDiscovery repo;
  final ProfileDetails before;
  final ProfileImages images;
  final bool page;

  @override
  State<_ProfileEditor> createState() => _ProfileEditorState();
}

class _ProfileEditorState extends State<_ProfileEditor> {
  final form = GlobalKey<FormState>();
  late final name = TextEditingController(text: widget.before.name);
  late final bio = TextEditingController(text: widget.before.bio);
  late ProfileDetails baseline = widget.before;
  late ProfileImages baselineImages = widget.images;
  late String _cover = widget.images.cover;
  late String _avatar = widget.images.avatar;
  static final lineBreakOrControl = RegExp(
    r'[\u0000-\u001f\u007f-\u009f\u2028\u2029]',
  );
  bool saving = false;
  bool allowPop = false;
  String? error;
  bool conflict = false;
  List<String> reviewedValues = const [];
  late final TripUnloadGuard unloadGuard;
  ProfileEditorGuard? navigationGuard;

  @override
  void initState() {
    super.initState();
    unloadGuard = TripUnloadGuard(
      () => mounted && widget.page && !allowPop && (dirty || saving),
    );
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (widget.page && navigationGuard == null) {
      navigationGuard = ProviderScope.containerOf(
        context,
        listen: false,
      ).read(profileEditorGuardProvider);
      navigationGuard!.confirm = confirmLeave;
    }
  }

  bool get dirty =>
      name.text.trim() != baseline.name ||
      bio.text.trim() != baseline.bio ||
      _cover != baselineImages.cover ||
      _avatar != baselineImages.avatar;

  void finish(bool saved) {
    if (!widget.page) {
      Navigator.pop(context, saved);
      return;
    }
    setState(() => allowPop = true);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      context.go(
        '/community/profile/${Uri.encodeComponent(widget.repo.profileId)}',
      );
    });
  }

  Future<void> leave() async {
    if (!await confirmLeave() || !mounted) return;
    finish(false);
  }

  Future<bool> confirmLeave() async {
    if (allowPop) return true;
    if (saving) return false;
    if (dirty) {
      final discard = await showDialog<bool>(
        context: context,
        builder: (dialog) => AlertDialog(
          title: const Text('Discard profile changes?'),
          content: const Text('Your changes have not been saved.'),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialog, false),
              child: const Text('Keep editing'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(dialog, true),
              child: const Text('Discard changes'),
            ),
          ],
        ),
      );
      if (!mounted || discard != true) return false;
    }
    return mounted;
  }

  @override
  void dispose() {
    if (navigationGuard?.confirm == confirmLeave) {
      navigationGuard?.confirm = null;
    }
    unloadGuard.dispose();
    name.dispose();
    bio.dispose();
    super.dispose();
  }

  Future<void> save() async {
    if (saving || !form.currentState!.validate()) return;
    final after = (name: name.text.trim(), bio: bio.text.trim());
    final images = (cover: _cover, avatar: _avatar);
    if (after == baseline && images == baselineImages) {
      finish(false);
      return;
    }
    setState(() {
      saving = true;
      error = null;
      conflict = false;
      reviewedValues = const [];
    });
    try {
      final confirmed = await widget.repo.updateOwnProfile(
        baseline,
        after,
        previousImages: baselineImages,
        nextImages: images,
      );
      if (!mounted) return;
      if (confirmed) {
        finish(true);
        return;
      }
      setState(() {
        saving = false;
        conflict = true;
        error = afterglowText(
          context,
          'This profile changed elsewhere. Review the latest profile before saving your draft.',
        );
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        saving = false;
        error = afterglowText(
          context,
          'Could not confirm the profile save. Check your connection and try again.',
        );
      });
    }
  }

  Future<void> reviewLatest() async {
    if (saving) return;
    final keepName = name.text.trim() != baseline.name;
    final keepBio = bio.text.trim() != baseline.bio;
    final keepCover = _cover != baselineImages.cover;
    final keepAvatar = _avatar != baselineImages.avatar;
    setState(() {
      saving = true;
      error = null;
    });
    try {
      final latest = await widget.repo.profile(widget.repo.profileId);
      if (!mounted) return;
      final latestName = latest?['name'];
      if (latestName is! String || latestName.trim().isEmpty) {
        throw StateError('Profile unavailable');
      }
      final details = (name: latestName, bio: latest?['bio'] as String? ?? '');
      final images = (
        cover: latest?['coverAsset'] as String? ?? '',
        avatar: latest?['avatarAsset'] as String? ?? '',
      );
      String photoLabel(String key) =>
          SingaporePhoto.profilePresets[key]?.title ?? 'No photo';
      final reviewed = <String>[
        if (keepName && name.text.trim() != details.name)
          'Latest display name: ${details.name}',
        if (keepBio && bio.text.trim() != details.bio)
          'Latest bio: ${details.bio.isEmpty ? '(empty)' : details.bio}',
        if (keepCover && _cover != images.cover)
          'Latest cover: ${photoLabel(images.cover)}',
        if (keepAvatar && _avatar != images.avatar)
          'Latest avatar: ${photoLabel(images.avatar)}',
      ];
      setState(() {
        if (!keepName) name.text = details.name;
        if (!keepBio) bio.text = details.bio;
        if (!keepCover) _cover = images.cover;
        if (!keepAvatar) _avatar = images.avatar;
        baseline = details;
        baselineImages = images;
        reviewedValues = reviewed;
        saving = false;
        conflict = false;
        error = afterglowText(
          context,
          'Latest profile loaded. Review your retained edits before saving.',
        );
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        saving = false;
        error = afterglowText(
          context,
          'Could not load the latest profile. Check your connection and try again.',
        );
      });
    }
  }

  Future<void> _pickPhoto({required bool cover}) async {
    var selection = cover ? _cover : _avatar;
    final width = (MediaQuery.sizeOf(context).width - 48)
        .clamp(280.0, 720.0)
        .toDouble();
    final height = (MediaQuery.sizeOf(context).height - 64)
        .clamp(320.0, 610.0)
        .toDouble();
    final photos = SingaporePhoto.profilePresets.values.toList();
    final chosen = await showDialog<String>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (context, setDialogState) => Dialog(
          constraints: const BoxConstraints(maxWidth: 720),
          insetPadding: const EdgeInsets.symmetric(
            horizontal: 24,
            vertical: 24,
          ),
          child: SizedBox(
            width: width,
            height: height,
            child: Column(
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(20, 12, 12, 12),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          afterglowText(
                            context,
                            cover ? 'Choose cover photo' : 'Choose avatar',
                          ),
                          style: Theme.of(context).textTheme.titleMedium,
                        ),
                      ),
                      IconButton(
                        tooltip: afterglowText(context, 'Close'),
                        onPressed: () => Navigator.of(dialogContext).pop(),
                        icon: const Icon(Icons.close),
                      ),
                    ],
                  ),
                ),
                const Divider(height: 1),
                Expanded(
                  child: LayoutBuilder(
                    builder: (context, constraints) => GridView.builder(
                      padding: const EdgeInsets.all(20),
                      itemCount: photos.length,
                      gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                        crossAxisCount: constraints.maxWidth >= 600 ? 3 : 2,
                        crossAxisSpacing: 8,
                        mainAxisSpacing: 8,
                        childAspectRatio: 1,
                      ),
                      itemBuilder: (context, index) {
                        final photo = photos[index];
                        final isSelected = selection == photo.asset;
                        return MergeSemantics(
                          child: Semantics(
                            container: true,
                            inMutuallyExclusiveGroup: true,
                            checked: isSelected,
                            label: photo.title,
                            child: Material(
                              color: Theme.of(context)
                                  .colorScheme
                                  .surfaceContainerHighest,
                              borderRadius: BorderRadius.circular(10),
                              clipBehavior: Clip.antiAlias,
                              child: InkWell(
                                borderRadius: BorderRadius.circular(10),
                                onTap: () => setDialogState(
                                  () => selection = photo.asset,
                                ),
                                child: Stack(
                                  fit: StackFit.expand,
                                  children: [
                                    ExcludeSemantics(
                                      child: photo.image(
                                        height: constraints.maxWidth >= 600
                                            ? constraints.maxWidth / 3 - 24
                                            : constraints.maxWidth / 2 - 24,
                                        thumbnail: true,
                                      ),
                                    ),
                                    Positioned(
                                      top: 9,
                                      right: 9,
                                      child: ExcludeSemantics(
                                        child: Container(
                                          width: 24,
                                          height: 24,
                                          decoration: BoxDecoration(
                                            color: isSelected
                                                ? Theme.of(context)
                                                      .colorScheme
                                                      .primary
                                                : const Color(0x99000000),
                                            shape: BoxShape.circle,
                                            border: Border.all(
                                              color: Colors.white,
                                              width: 1.5,
                                            ),
                                          ),
                                          child: isSelected
                                              ? const Icon(
                                                  Icons.check,
                                                  size: 16,
                                                  color: Colors.white,
                                                )
                                              : null,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                ),
                const Divider(height: 1),
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
                  child: Wrap(
                    alignment: WrapAlignment.spaceBetween,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      TextButton(
                        onPressed: () => Navigator.of(dialogContext).pop(''),
                        child: Text(afterglowText(context, 'Remove photo')),
                      ),
                      Wrap(
                        spacing: 8,
                        children: [
                          TextButton(
                            onPressed: () => Navigator.of(dialogContext).pop(),
                            child: Text(afterglowText(context, 'Cancel')),
                          ),
                          FilledButton.icon(
                            onPressed: selection.isEmpty
                                ? null
                                : () =>
                                      Navigator.of(dialogContext)
                                          .pop(selection),
                            icon: const Icon(Icons.check),
                            label: Text(afterglowText(context, 'Choose photo')),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
    if (!mounted || chosen == null) return;
    setState(() {
      if (cover) {
        _cover = chosen;
      } else {
        _avatar = chosen;
      }
    });
  }

  Widget buildPage(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    final displayTitle =
        name.text.trim().isEmpty ? widget.before.name : name.text.trim();
    final initials = displayTitle
        .split(RegExp(r'\s+'))
        .where((part) => part.isNotEmpty)
        .take(2)
        .map((part) => part.substring(0, 1).toUpperCase())
        .join();
    final coverPhoto = SingaporePhoto.profilePresets[_cover];
    final avatarPhoto = SingaporePhoto.profilePresets[_avatar];
    final preview = Column(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Stack(
          clipBehavior: Clip.none,
          alignment: Alignment.bottomCenter,
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(18),
              child: SizedBox(
                height: 210,
                width: double.infinity,
                child: coverPhoto != null
                    ? coverPhoto.image(height: 210)
                    : Container(
                        color: colors.secondaryContainer,
                        alignment: Alignment.center,
                        child: Icon(
                          Icons.landscape_outlined,
                          size: 48,
                          color: colors.primary,
                        ),
                      ),
              ),
            ),
            Positioned(
              bottom: -36,
              child: Container(
                width: 76,
                height: 76,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: colors.secondaryContainer,
                  border: Border.all(color: colors.surface, width: 4),
                ),
                clipBehavior: Clip.antiAlias,
                alignment: Alignment.center,
                child: avatarPhoto != null
                    ? avatarPhoto.image(height: 76, thumbnail: true)
                    : Text(
                        initials.isEmpty ? 'TM' : initials,
                        style: theme.textTheme.titleMedium?.copyWith(
                          color: colors.primary,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 46),
        Text(
          displayTitle,
          style: theme.textTheme.headlineSmall,
          textAlign: TextAlign.center,
        ),
        const SizedBox(height: 2),
        Text(
          '@${widget.repo.profileId}',
          style: theme.textTheme.bodyMedium?.copyWith(
            color: colors.onSurfaceVariant,
          ),
          textAlign: TextAlign.center,
        ),
        if (coverPhoto != null) ...[
          const SizedBox(height: 6),
          coverPhoto.credits(context),
        ],
      ],
    );
    final fields = Form(
      key: form,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            afterglowText(context, 'Display name'),
            style: theme.textTheme.labelMedium?.copyWith(
              color: colors.onSurfaceVariant,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 6),
          Semantics(
            label: afterglowText(context, 'Display name'),
            child: TextFormField(
              controller: name,
              enabled: !saving,
              onChanged: (_) => setState(() {}),
              textInputAction: TextInputAction.next,
              decoration: InputDecoration(
                hintText: afterglowText(context, 'Display name'),
              ),
              validator: (input) {
                final value = input!.trim();
                if (value.isEmpty) {
                  return afterglowText(context, 'Enter a display name.');
                }
                if (lineBreakOrControl.hasMatch(value)) {
                  return afterglowText(
                    context,
                    'Use a single line for the display name.',
                  );
                }
                if (utf8.encode(value).length > 120) {
                  return afterglowText(context, 'Shorten the display name.');
                }
                return null;
              },
            ),
          ),
          const SizedBox(height: 16),
          Text(
            afterglowText(context, 'Username'),
            style: theme.textTheme.labelMedium?.copyWith(
              color: colors.onSurfaceVariant,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 6),
          Semantics(
            readOnly: true,
            label:
                '${afterglowText(context, 'Username')}: @${widget.repo.profileId} (${afterglowVietnamese(context) ? 'Chỉ đọc' : 'Read-only'})',
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
              decoration: BoxDecoration(
                color: colors.surface,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: colors.outlineVariant),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      '@${widget.repo.profileId}',
                      style: theme.textTheme.bodyLarge?.copyWith(
                        color: colors.onSurfaceVariant,
                      ),
                    ),
                  ),
                  Icon(
                    Icons.lock_outline,
                    size: 16,
                    color: colors.onSurfaceVariant,
                  ),
                  const SizedBox(width: 4),
                  Text(
                    afterglowVietnamese(context) ? 'Chỉ đọc' : 'Read-only',
                    style: theme.textTheme.labelSmall?.copyWith(
                      color: colors.onSurfaceVariant,
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          Text(
            afterglowText(context, 'Bio (optional)'),
            style: theme.textTheme.labelMedium?.copyWith(
              color: colors.onSurfaceVariant,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 6),
          Semantics(
            label: afterglowText(context, 'Bio (optional)'),
            child: TextFormField(
              controller: bio,
              enabled: !saving,
              onChanged: (_) => setState(() {}),
              minLines: 3,
              maxLines: 5,
              decoration: InputDecoration(
                hintText: afterglowText(context, 'Bio (optional)'),
              ),
              validator: (input) => utf8.encode(input!.trim()).length > 480
                  ? afterglowText(context, 'Shorten the bio.')
                  : null,
            ),
          ),
          const SizedBox(height: 16),
          Text(
            afterglowText(
              context,
              'Your name and bio are visible to TripMate members.',
            ),
            style: theme.textTheme.bodySmall?.copyWith(
              color: colors.onSurfaceVariant,
            ),
          ),
          if (error case final message?) ...[
            const SizedBox(height: 10),
            Semantics(
              liveRegion: true,
              child: Text(
                message,
                style: TextStyle(color: colors.error),
              ),
            ),
          ],
          for (final value in reviewedValues)
            Padding(padding: const EdgeInsets.only(top: 8), child: Text(value)),
          if (conflict)
            Align(
              alignment: Alignment.centerLeft,
              child: OutlinedButton(
                onPressed: saving ? null : reviewLatest,
                child: Text(afterglowText(context, 'Review latest profile')),
              ),
            ),
          const SizedBox(height: 22),
          Row(
            children: [
              Expanded(
                child: FilledButton(
                  style: FilledButton.styleFrom(
                    minimumSize: const Size(0, 46),
                    shape: const StadiumBorder(),
                  ),
                  onPressed: saving ? null : save,
                  child: Text(
                    afterglowText(context, saving ? 'Saving…' : 'Save profile'),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              OutlinedButton(
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(0, 46),
                  shape: const StadiumBorder(),
                ),
                onPressed: saving ? null : leave,
                child: Text(afterglowText(context, 'Cancel')),
              ),
            ],
          ),
        ],
      ),
    );
    return PopScope(
      canPop: !saving && (!dirty || allowPop),
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop && !saving && !allowPop) leave();
      },
      child: PageFrame(
        maxWidth: 720,
        children: [
          Align(
            alignment: Alignment.centerLeft,
            child: TextButton.icon(
              onPressed: saving ? null : leave,
              icon: const Icon(Icons.chevron_left),
              label: Text(afterglowText(context, 'My profile')),
            ),
          ),
          const SizedBox(height: 6),
          Text(
            afterglowText(context, 'Edit profile'),
            style: theme.textTheme.headlineLarge?.copyWith(
              fontWeight: FontWeight.w800,
              letterSpacing: -.4,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            afterglowText(context, 'Update how you appear on TripMate.'),
            style: theme.textTheme.bodyMedium?.copyWith(
              color: colors.onSurfaceVariant,
            ),
          ),
          const SizedBox(height: 20),
          // Instagram / Apple Settings style identity card with inline photo/cover triggers
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: colors.surfaceContainerLow,
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: colors.outlineVariant),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                preview,
                const SizedBox(height: 14),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton.icon(
                        style: OutlinedButton.styleFrom(
                          shape: const StadiumBorder(),
                          minimumSize: const Size(0, 40),
                        ),
                        onPressed: saving ? null : () => _pickPhoto(cover: false),
                        icon: const Icon(Icons.camera_alt_outlined, size: 17),
                        label: Text(afterglowText(context, 'Choose avatar')),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: OutlinedButton.icon(
                        style: OutlinedButton.styleFrom(
                          shape: const StadiumBorder(),
                          minimumSize: const Size(0, 40),
                        ),
                        onPressed: saving ? null : () => _pickPhoto(cover: true),
                        icon: const Icon(Icons.photo_outlined, size: 17),
                        label: Text(afterglowText(context, 'Choose cover photo')),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: colors.surface,
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: colors.outlineVariant),
            ),
            child: fields,
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) => widget.page
      ? buildPage(context)
      : PopScope(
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
                  if (afterglowEnabled) ...[
                    ProfilePhotoPreview(cover: _cover, avatar: _avatar),
                    Wrap(
                      spacing: 8,
                      children: [
                        OutlinedButton(
                          onPressed: saving
                              ? null
                              : () => _pickPhoto(cover: true),
                          child: const Text('Choose cover photo'),
                        ),
                        OutlinedButton(
                          onPressed: saving
                              ? null
                              : () => _pickPhoto(cover: false),
                          child: const Text('Choose avatar'),
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                  ],
                  const Text(
                    'Your name and bio are visible to sandbox members.',
                  ),
                  const SizedBox(height: Editorial.medium),
                  TextFormField(
                    controller: name,
                    enabled: !saving,
                    textInputAction: TextInputAction.next,
                    decoration: const InputDecoration(
                      labelText: 'Display name',
                    ),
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
                    decoration: const InputDecoration(
                      labelText: 'Bio (optional)',
                    ),
                    validator: (input) =>
                        utf8.encode(input!.trim()).length > 480
                        ? 'Shorten the bio.'
                        : null,
                  ),
                  if (error case final message?) ...[
                    const SizedBox(height: Editorial.small),
                    Semantics(
                      liveRegion: true,
                      child: Text(
                        message,
                        style: TextStyle(
                          color: Theme.of(context).colorScheme.error,
                        ),
                      ),
                    ),
                  ],
                  for (final value in reviewedValues)
                    Padding(
                      padding: const EdgeInsets.only(top: 8),
                      child: Text(value),
                    ),
                  if (conflict)
                    Align(
                      alignment: Alignment.centerLeft,
                      child: OutlinedButton(
                        onPressed: saving ? null : reviewLatest,
                        child: const Text('Review latest profile'),
                      ),
                    ),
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
