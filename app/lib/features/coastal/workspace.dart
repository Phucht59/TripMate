part of 'app.dart';

class SavedPage extends StatefulWidget {
  const SavedPage({super.key});
  @override
  State<SavedPage> createState() => _SavedPageState();
}

class _SavedPageState extends State<SavedPage> {
  String tab = 'All';
  final search = TextEditingController();
  @override
  void dispose() {
    search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    final term = normalizeSearch(search.text);
    bool match(ContentKey key, String title, ContentKind kind) =>
        repo.saved.contains(key) &&
        matchesSearch(term, [title]) &&
        (tab == 'All' || tab == '${kind.name}s');
    final items = [
      for (final place in repo.places.where(
        (place) => match(place.key, place.title, ContentKind.place),
      ))
        (tile: placeTile(context, place), place: place),
      for (final guide in repo.guides.where(
        (guide) => match(guide.key, guide.title, ContentKind.guide),
      ))
        (tile: guideTile(context, guide), place: null),
      for (final story in repo.stories.where(
        (story) => match(story.key, story.title, ContentKind.post),
      ))
        (tile: storyTile(context, story), place: null),
    ];
    return Frame(
      'saved',
      maxWidth: 1100,
      children: [
        PageHeading(
          coastalLabel(context, 'Saved'),
          subtitle: coastalLabel(
            context,
            'Good ideas for the next time you travel.',
          ),
          action: actionLink('Discover places', () => context.go('/explore')),
          editorial: true,
        ),
        Align(
          alignment: Alignment.centerLeft,
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 395),
            child: TextField(
              controller: search,
              onChanged: (_) => setState(() {}),
              decoration: _searchDecoration(
                context,
                InputDecoration(
                  labelText: coastalLabel(context, 'Search saved items'),
                  prefixIcon: const Icon(Icons.search, size: 19),
                  suffixIcon: search.text.isEmpty
                      ? null
                      : IconButton(
                          tooltip: coastalLabel(context, 'Clear saved search'),
                          onPressed: () => setState(search.clear),
                          icon: const Icon(Icons.close, size: 17),
                        ),
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 10),
        CoastalTabs(
          const ['All', 'Places', 'Guides', 'Posts'],
          tab == 'All' ? tab : tab[0].toUpperCase() + tab.substring(1),
          (value) => setState(
            () => tab = value == 'All' ? value : value.toLowerCase(),
          ),
        ),
        const SizedBox(height: 21),
        _TabBody(
          tab,
          child: items.isEmpty
              ? CoastalState(
                  Icons.bookmark_border,
                  repo.saved.isEmpty
                      ? 'Your library is empty'
                      : 'No matching saved items',
                  flat: true,
                  message: repo.saved.isEmpty
                      ? 'Save a place, guide or story to find it here later.'
                      : null,
                  action: repo.saved.isEmpty
                      ? primary('Explore places', () => context.go('/explore'))
                      : term.isNotEmpty
                      ? actionLink(
                          'Clear saved search',
                          () => setState(search.clear),
                        )
                      : null,
                )
              : PhotoGrid([
                  for (final item in items)
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        item.tile,
                        if (item.place case final place?)
                          TextButton.icon(
                            onPressed: () => chooseTrip(context, place),
                            icon: const Icon(Icons.add, size: 16),
                            label: const CoastalText('Add saved place to trip'),
                          ),
                      ],
                    ),
                ]),
        ),
      ],
    );
  }
}

class ProfilePage extends StatefulWidget {
  const ProfilePage({this.id, super.key});
  final String? id;
  @override
  State<ProfilePage> createState() => _ProfilePageState();
}

class _ProfilePageState extends State<ProfilePage> {
  String tab = 'Posts';
  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    final person = widget.id == null ? repo.me : repo.profile(widget.id!);
    if (person == null) return unavailable(context, '/community');
    final own = person.id == repo.account;
    final stories = repo.stories
        .where((story) => story.author == person.id)
        .toList();
    final guides = repo.guides
        .where(
          (guide) => stories.any(
            (story) =>
                story.guideId == guide.id &&
                story.audience == Audience.community,
          ),
        )
        .toList();
    final savedPosts = [
      if (own)
        for (final story in repo.stories)
          if (repo.saved.contains(story.key)) story,
    ];
    final moments = stories.where((story) => story.photos.isNotEmpty).toList();
    return Frame(
      'profile-${person.id}',
      maxWidth: repo.isSample ? 1220 : 1080,
      children: [
        Eyebrow(
          coastalLabel(context, own ? 'Travel journal' : 'Traveler profile'),
        ),
        const SizedBox(height: 10),
        CoastPhoto(
          person.cover.isEmpty && repo.isSample ? 'bay' : person.cover,
          height: MediaQuery.sizeOf(context).width >= 760 ? 220 : 145,
          label: coastalLabel(context, 'Travel journal cover'),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(10, 14, 4, 15),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              CoastAvatar(
                person,
                size: MediaQuery.sizeOf(context).width < 600 ? 54 : 70,
              ),
              const SizedBox(width: 14),
              Expanded(child: _ProfileIdentity(person)),
            ],
          ),
        ),
        own
            ? Wrap(
                spacing: 8,
                children: [
                  if (!repo.isSample)
                    primary(
                      'New entry',
                      () => context.push('/post/new'),
                      icon: Icons.add,
                    ),
                  if (repo.isSample && repo.storyDraft != null)
                    actionLink(
                      'Continue draft',
                      () => context.push('/post/new'),
                      icon: Icons.edit_note_outlined,
                    ),
                  actionLink(
                    'Preferences',
                    () => context.push('/preferences'),
                    icon: Icons.settings_outlined,
                  ),
                  OutlinedButton.icon(
                    onPressed: () => context.push('/profile/edit'),
                    icon: const Icon(Icons.edit_outlined, size: 16),
                    label: const CoastalText('Edit profile'),
                  ),
                ],
              )
            : Wrap(
                spacing: 8,
                children: [
                  if (repo.isSample)
                    OutlinedButton.icon(
                      onPressed: () => context.push('/inbox/${person.id}'),
                      icon: const Icon(Icons.chat_bubble_outline),
                      label: const CoastalText('Message'),
                    ),
                  OutlinedButton(
                    onPressed: () => repo.toggleFollow(person.id),
                    child: CoastalText(
                      repo.following.contains(person.id)
                          ? 'Following'
                          : 'Follow',
                    ),
                  ),
                ],
              ),
        CoastalTabs(
          repo.isSample
              ? ['Posts', 'Moments', 'Guides', if (own) 'Saved posts', 'About']
              : const ['Entries', 'About'],
          !repo.isSample && tab == 'Posts' ? 'Entries' : tab,
          (value) => setState(() => tab = value),
        ),
        const SizedBox(height: 16),
        _TabBody(
          tab,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (tab == 'About')
                Text(
                  person.bio.isEmpty
                      ? coastalLabel(context, 'No bio yet.')
                      : person.bio,
                )
              else if (tab == 'Guides')
                if (guides.isEmpty)
                  const CoastalState(
                    Icons.menu_book_outlined,
                    'No public guides yet',
                  )
                else
                  PhotoGrid([
                    for (final guide in guides) guideTile(context, guide),
                  ])
              else if (tab == 'Saved posts')
                if (savedPosts.isEmpty)
                  const CoastalState(
                    Icons.bookmark_border,
                    'No saved posts yet',
                  )
                else
                  PhotoGrid([
                    for (final story in savedPosts) storyTile(context, story),
                  ])
              else if (tab == 'Moments')
                if (moments.isEmpty)
                  const CoastalState(
                    Icons.photo_library_outlined,
                    'No moments yet',
                  )
                else
                  PhotoGrid([
                    for (final (index, story) in moments.indexed)
                      Tile(
                        title: story.title,
                        meta: coastalLabel(context, 'Open moment'),
                        photo: story.photos.first,
                        onOpen: () => showMoments(context, moments, index),
                      ),
                  ])
              else if (stories.isEmpty)
                CoastalState(
                  Icons.photo_library_outlined,
                  repo.isSample
                      ? 'No moments yet'
                      : 'Your travel journal is empty',
                  action: own
                      ? primary(
                          repo.isSample
                              ? 'Share a moment'
                              : 'Write your first entry',
                          () => context.push('/post/new'),
                        )
                      : null,
                )
              else if (repo.isSample)
                PhotoGrid([
                  for (final story in stories) storyTile(context, story),
                ]),
              if (!repo.isSample && (tab == 'Posts' || tab == 'Entries'))
                for (final story in stories)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: story.photos.isEmpty
                        ? const Icon(Icons.edit_note_outlined)
                        : SizedBox(
                            width: 66,
                            child: CoastPhoto(
                              story.photos.first,
                              height: 45,
                              small: true,
                            ),
                          ),
                    title: Text(story.title),
                    subtitle: Text(
                      story.caption,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                    trailing: Bookmark(story.key, compact: true),
                    onTap: () => openContent(context, story.key),
                  ),
            ],
          ),
        ),
      ],
    );
  }
}

class _ProfileIdentity extends StatelessWidget {
  const _ProfileIdentity(this.person, {this.compact = false});

  final Traveler person;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final typography = Theme.of(context).textTheme;
    final details = [
      if (person.username.isNotEmpty) '@${person.username}',
      if (person.showCity && person.city.isNotEmpty) person.city,
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (person.name.isNotEmpty)
          Semantics(
            header: true,
            child: Text(
              person.name,
              style: compact
                  ? typography.titleLarge
                  : typography.headlineMedium,
            ),
          ),
        if (details.isNotEmpty) Text(details.join(' · ')),
        if (person.bio.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 5),
            child: Text(person.bio),
          ),
      ],
    );
  }
}

class EditProfilePage extends StatefulWidget {
  const EditProfilePage({super.key});
  @override
  State<EditProfilePage> createState() => _EditProfilePageState();
}

class _EditProfilePageState extends State<EditProfilePage> {
  final form = GlobalKey<FormState>();
  final name = TextEditingController(),
      username = TextEditingController(),
      bio = TextEditingController(),
      city = TextEditingController();
  bool showCity = true;
  String cover = 'chinatown', avatar = '';
  _CoastalAppState? app;
  Object? savedFields;
  Future<bool>? confirmation;

  Object get currentFields =>
      (name.text, username.text, bio.text, city.text, cover, avatar, showCity);

  Future<bool> discardBeforeLeaving() async {
    if (savedFields == null || savedFields == currentFields) return true;
    return confirmation ??= _confirmDiscard();
  }

  Future<bool> _confirmDiscard() async {
    try {
      return await confirm(
        context,
        'Discard profile changes?',
        'Your last saved profile will stay visible.',
        'Discard changes',
      );
    } finally {
      confirmation = null;
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final person = demo(context).me;
    if (savedFields != null || person == null) return;
    app = context.findAncestorStateOfType<_CoastalAppState>();
    app?.profileEditors.add(this);
    name.text = person.name;
    username.text = person.username;
    bio.text = person.bio;
    city.text = person.city;
    cover = person.cover;
    avatar = person.avatar ?? '';
    showCity = person.showCity;
    savedFields = currentFields;
  }

  @override
  void dispose() {
    app?.profileEditors.remove(this);
    for (final field in [name, username, bio, city]) {
      field.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    final me = repo.me;
    if (me == null) return const SizedBox.shrink();
    final preview = Traveler(
      me.id,
      name.text.trim(),
      username.text.trim(),
      bio.text.trim(),
      me.color,
      city: city.text.trim(),
      showCity: showCity,
      cover: cover,
      avatar: avatar.isEmpty ? null : avatar,
    );
    return Frame(
      'edit-profile',
      maxWidth: 1050,
      children: [
        PageHeading(
          coastalLabel(context, 'Edit profile'),
          subtitle: coastalLabel(
            context,
            repo.isSample
                ? 'Choose what other travelers can see about you.'
                : 'Customize your travel journal on this browser.',
          ),
          parent: 'Travel journal',
          onBack: () => backOr(context, '/profile'),
        ),
        Split(
          _profilePreview(context, preview),
          Form(
            key: form,
            autovalidateMode: AutovalidateMode.onUserInteraction,
            child: Column(
              children: [
                Split(
                  coastSelect(
                    'Profile photo',
                    avatar,
                    {'': 'Use initials', ..._storyPhotoNames},
                    (value) => setState(() => avatar = value),
                    localizeChoices: true,
                  ),
                  coastSelect(
                    'Cover photo',
                    cover,
                    _storyPhotoNames,
                    (value) => setState(() => cover = value),
                    localizeChoices: true,
                  ),
                  breakpoint: 450,
                  gap: 12,
                ),
                coastField(
                  'Display name',
                  name,
                  validate: requiredText,
                  maxLength: 60,
                  onChanged: (_) => setState(() {}),
                ),
                coastField(
                  'Username',
                  username,
                  maxLength: 24,
                  onChanged: (_) => setState(() {}),
                  validate: (value) {
                    final handle = value?.trim() ?? '';
                    if (!RegExp(r'^[a-zA-Z0-9_]{3,24}$').hasMatch(handle)) {
                      return 'Use 3–24 letters, numbers or underscores.';
                    }
                    return repo.usernameAvailable(handle)
                        ? null
                        : 'This username is already in use.';
                  },
                ),
                coastField(
                  'Bio',
                  bio,
                  lines: 3,
                  maxLength: 180,
                  onChanged: (_) => setState(() {}),
                ),
                coastField(
                  'Home city',
                  city,
                  maxLength: 50,
                  onChanged: (_) => setState(() {}),
                ),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const CoastalText('Show home city on profile'),
                  value: showCity,
                  onChanged: (value) => setState(() => showCity = value),
                ),
                Align(
                  alignment: Alignment.centerRight,
                  child: Wrap(
                    spacing: 8,
                    children: [
                      OutlinedButton(
                        onPressed: () => backOr(context, '/profile'),
                        child: const CoastalText('Cancel'),
                      ),
                      primary('Save profile', () {
                        if (!form.currentState!.validate()) return;
                        savedFields = currentFields;
                        repo.saveProfile(preview);
                        backOr(context, '/profile');
                        notice(context, 'Profile saved');
                      }),
                    ],
                  ),
                ),
              ],
            ),
          ),
          leftFlex: 4,
          rightFlex: 5,
          breakpoint: 780,
          gap: 32,
        ),
      ],
    );
  }

  Widget _profilePreview(BuildContext context, Traveler person) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Semantics(
        header: true,
        child: CoastalText(
          'Profile preview',
          style: Theme.of(context).textTheme.titleMedium,
        ),
      ),
      const SizedBox(height: 10),
      CoastPhoto(
        person.cover,
        height: 150,
        label:
            '${coastalLabel(context, 'Cover preview')} · '
            '${coastalLabel(context, _storyPhotoNames[person.cover] ?? person.cover)}',
      ),
      const SizedBox(height: 14),
      Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Semantics(
            image: true,
            excludeSemantics: true,
            label:
                '${coastalLabel(context, 'Profile photo')} · '
                '${person.avatar == null ? person.initials : coastalLabel(context, _storyPhotoNames[person.avatar] ?? person.avatar!)}',
            child: CoastAvatar(person, size: 56),
          ),
          const SizedBox(width: 12),
          Expanded(child: _ProfileIdentity(person, compact: true)),
        ],
      ),
    ],
  );
}

class PreferencesPage extends StatelessWidget {
  const PreferencesPage({super.key});
  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    final person = repo.me;
    if (person == null) return const SizedBox.shrink();
    final prefs = repo.preferences;
    void save({
      String? appearance,
      String? language,
      String? dateStyle,
      bool? clock24,
      bool? motion,
      bool? notifications,
    }) => repo.savePreferences((
      appearance: appearance ?? prefs.appearance,
      language: language ?? prefs.language,
      dateStyle: dateStyle ?? prefs.dateStyle,
      clock24: clock24 ?? prefs.clock24,
      reduceMotion: motion ?? prefs.reduceMotion,
      notifications: notifications ?? prefs.notifications,
    ));
    final ownTrips = repo.ownTrips.where((trip) => !trip.archived).toList();
    Future<void> reviewSharing() async {
      if (ownTrips.isEmpty) {
        context.go('/trips');
        return;
      }
      final id = ownTrips.length == 1
          ? ownTrips.single.id
          : await showDialog<String>(
              context: context,
              animationStyle: CoastalMotion.dialogStyle(context),
              builder: (dialog) => SimpleDialog(
                title: const CoastalText('Choose a trip to manage access'),
                children: [
                  for (final trip in ownTrips)
                    SimpleDialogOption(
                      onPressed: () => Navigator.pop(dialog, trip.id),
                      child: Text(trip.name),
                    ),
                ],
              ),
            );
      if (id != null && context.mounted) context.push('/trip/$id/sharing');
    }

    return Frame(
      'preferences',
      maxWidth: 780,
      children: [
        PageHeading(
          coastalLabel(context, 'Account & preferences'),
          subtitle: coastalLabel(context, 'Manage how TripMate works for you.'),
        ),
        Section(
          coastalLabel(context, 'Account'),
          Column(
            children: [
              LayoutBuilder(
                builder: (context, width) {
                  final stacked =
                      width.maxWidth <
                      MediaQuery.textScalerOf(context).scale(195) + 55;
                  final edit = OutlinedButton(
                    onPressed: () => context.push('/profile/edit'),
                    child: const CoastalText('Edit profile'),
                  );
                  final identity = ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: CoastAvatar(person),
                    title: Text(person.name),
                    subtitle: CoastalText(
                      repo.isSample
                          ? 'Sample traveler'
                          : 'Personal workspace on this browser',
                    ),
                    trailing: stacked ? null : edit,
                  );
                  return stacked
                      ? Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [identity, const SizedBox(height: 8), edit],
                        )
                      : identity;
                },
              ),
              if (repo.isSample) const Divider(),
              if (repo.isSample)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: const Icon(Icons.swap_horiz),
                  title: const CoastalText('Switch account'),
                  onTap: () => switchAccount(context),
                  trailing: const Icon(Icons.chevron_right),
                ),
            ],
          ),
        ),
        Section(
          coastalLabel(context, 'Preferences'),
          Column(
            children: [
              coastSelect(
                'Appearance',
                prefs.appearance,
                const {'Light': 'Light', 'Dark': 'Dark', 'System': 'System'},
                (value) => save(appearance: value),
                localizeChoices: true,
              ),
              coastSelect('Preferred language', prefs.language, const {
                'English': 'English',
                'Tiếng Việt': 'Tiếng Việt',
              }, (value) => save(language: value)),
              coastSelect(
                'Time format',
                prefs.clock24 ? '24-hour' : '12-hour',
                const {'24-hour': '24-hour', '12-hour': '12-hour'},
                (value) => save(clock24: value == '24-hour'),
                localizeChoices: true,
              ),
              coastSelect(
                'Date format',
                prefs.dateStyle,
                const {'Readable': 'Readable', 'ISO': 'Year-month-day'},
                (value) => save(dateStyle: value),
                localizeChoices: true,
              ),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const CoastalText('Reduce motion'),
                subtitle: const CoastalText(
                  'Use fewer transitions and movement effects.',
                ),
                value: prefs.reduceMotion,
                onChanged: (value) => save(motion: value),
              ),
              if (repo.isSample)
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const CoastalText('Trip reminders'),
                  subtitle: const CoastalText(
                    'Preview this preference. Notifications are simulated.',
                  ),
                  value: prefs.notifications,
                  onChanged: (value) => save(notifications: value),
                ),
            ],
          ),
        ),
        Section(
          coastalLabel(context, 'Privacy & data'),
          Column(
            children: [
              if (repo.isSample)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: const Icon(Icons.lock_outline),
                  title: const CoastalText('Review your sharing'),
                  subtitle: Text(
                    repo.offline
                        ? coastalLabel(context, 'Reconnect to manage sharing')
                        : ownTrips.length == 1
                        ? ownTrips.single.name
                        : coastalLabel(
                            context,
                            ownTrips.isEmpty
                                ? 'Create a trip to manage access.'
                                : 'Choose a trip to manage access',
                          ),
                  ),
                  onTap: repo.offline ? null : reviewSharing,
                  trailing: const Icon(Icons.chevron_right),
                ),
              ListTile(
                contentPadding: EdgeInsets.zero,
                leading: const Icon(Icons.download_outlined),
                title: CoastalText(
                  repo.isSample ? 'Offline & downloads' : 'Trip copies',
                ),
                onTap: () => context.push('/downloads'),
                trailing: const Icon(Icons.chevron_right),
              ),
              if (repo.isSample)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: const Icon(Icons.delete_sweep_outlined),
                  title: const CoastalText('Manage demo data'),
                  subtitle: const CoastalText(
                    'Clear prepared copies from this session.',
                  ),
                  onTap: () => context.push('/downloads'),
                  trailing: const Icon(Icons.chevron_right),
                ),
              if (repo.isSample)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: const Icon(Icons.logout),
                  title: const CoastalText('Sign out'),
                  onTap: () => switchAccount(context),
                ),
              if (repo.catalog != null)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: const Icon(Icons.photo_library_outlined),
                  title: const CoastalText('Image sources'),
                  subtitle: const CoastalText(
                    'Photography from Wikimedia Commons',
                  ),
                  onTap: () =>
                      showPhotoCredits(context, repo.catalog!.photos.keys),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

class DownloadsPage extends StatelessWidget {
  const DownloadsPage({super.key});
  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    if (!repo.isSample) return TripCopies(repo.ownTrips);
    final prepared = repo.downloads;
    final copies = repo.preparedTrips.toList();
    final ready = copies.length;
    final eligible = repo.ownTrips.where((trip) => !trip.archived).toList();
    final pending = eligible.where(
      (trip) => prepared[trip.id]?.phase != DownloadPhase.ready,
    );
    final actor = repo.account;
    return Frame(
      'downloads',
      maxWidth: 890,
      children: [
        PageHeading(
          coastalLabel(context, 'Offline & downloads'),
          subtitle: coastalLabel(
            context,
            'Preview how preparing a trip works. Downloads and storage are simulated.',
          ),
          action: actionLink(
            'My trips',
            () => context.go('/trips'),
            icon: Icons.luggage_outlined,
          ),
        ),
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: const CoastalText('Simulate offline'),
          value: repo.offline,
          onChanged: repo.setOffline,
        ),
        if (repo.offline)
          CoastalState(
            Icons.cloud_off,
            'New downloads are unavailable offline',
            flat: true,
            message: 'Turn off the offline simulation to prepare another trip.',
            action: primary('Reconnect in demo', () => repo.setOffline(false)),
          ),
        Section(
          coastalLabel(context, 'Prepared trips'),
          ready == 0
              ? const CoastalState(
                  Icons.download_outlined,
                  'No prepared trips yet',
                  flat: true,
                )
              : Column(
                  children: [
                    for (final trip in copies)
                      ListTile(
                        leading: SizedBox(
                          width: 62,
                          child: CoastPhoto(
                            trip.photo,
                            height: 40,
                            small: true,
                          ),
                        ),
                        title: Text(trip.name),
                        subtitle: const CoastalText(
                          'Available offline in the demo',
                        ),
                        onTap: () =>
                            context.push('/trip/${trip.id}?copy=offline'),
                        trailing: IconButton(
                          tooltip: coastalLabel(context, 'Remove download'),
                          icon: const Icon(Icons.delete_outline),
                          onPressed: () async {
                            final remove = await confirm(
                              context,
                              'Remove prepared copy?',
                              'Your itinerary will stay in My trips.',
                              'Remove download',
                            );
                            if (remove &&
                                context.mounted &&
                                repo.account == actor) {
                              repo.removePreparedCopies([trip.id]);
                            }
                          },
                        ),
                      ),
                  ],
                ),
        ),
        Section(
          coastalLabel(context, 'Prepare another trip'),
          eligible.isEmpty
              ? const CoastalState(
                  Icons.luggage_outlined,
                  'No eligible trips',
                  flat: true,
                  message:
                      'Create a trip you own to preview offline preparation.',
                )
              : pending.isEmpty
              ? const CoastalState(
                  Icons.check_circle_outline,
                  'All eligible trips are prepared',
                  flat: true,
                )
              : Column(
                  children: [
                    for (final trip in pending)
                      _DownloadRow(
                        key: ValueKey(trip.id),
                        trip: trip,
                        download: prepared[trip.id],
                        onPrepare: repo.offline
                            ? null
                            : () => repo.startDownload(trip.id),
                        onCancel: () => repo.cancelDownload(trip.id),
                      ),
                  ],
                ),
        ),
        Section(
          coastalLabel(context, 'Manage storage'),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                coastalLabel(
                      context,
                      '{count} prepared · {size} MB estimated in this simulation',
                    )
                    .replaceFirst('{count}', '$ready')
                    .replaceFirst('{size}', '${ready * 3}'),
              ),
              TextButton(
                onPressed: copies.isEmpty
                    ? null
                    : () async {
                        final remove = await confirm(
                          context,
                          'Remove all prepared copies?',
                          'The original demo itineraries will stay in My trips.',
                          'Remove all',
                        );
                        if (remove &&
                            context.mounted &&
                            repo.account == actor) {
                          repo.removePreparedCopies(
                            copies.map((trip) => trip.id),
                          );
                        }
                      },
                child: const CoastalText('Remove all downloads'),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _DownloadRow extends StatelessWidget {
  const _DownloadRow({
    required this.trip,
    required this.download,
    required this.onPrepare,
    required this.onCancel,
    super.key,
  });

  final CoastalTrip trip;
  final Download? download;
  final VoidCallback? onPrepare;
  final VoidCallback onCancel;

  @override
  Widget build(BuildContext context) {
    final downloading = download?.phase == DownloadPhase.downloading;
    final failed = download?.phase == DownloadPhase.failed;
    final status = downloading
        ? 'Preparing demo copy'
        : failed
        ? 'Demo download interrupted'
        : 'Not prepared';
    final desc = Text(
      coastalLabel(context, status),
      style: Theme.of(context).textTheme.bodySmall,
    );
    final details = Row(
      children: [
        SizedBox(
          width: 62,
          child: CoastPhoto(trip.photo, height: 42, small: true),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(trip.name, style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 3),
              Semantics(liveRegion: failed, child: desc),
            ],
          ),
        ),
      ],
    );
    final action = downloading
        ? TextButton(
            onPressed: onCancel,
            child: const CoastalText('Cancel download'),
          )
        : primary(failed ? 'Retry' : 'Prepare offline', onPrepare);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 7),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          LayoutBuilder(
            builder: (context, bounds) =>
                bounds.maxWidth < 330 ||
                    MediaQuery.textScalerOf(context).scale(14) > 20
                ? Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      details,
                      Align(alignment: Alignment.centerRight, child: action),
                    ],
                  )
                : Row(
                    children: [
                      Expanded(child: details),
                      const SizedBox(width: 12),
                      action,
                    ],
                  ),
          ),
          if (downloading) ...[
            const SizedBox(height: 7),
            _DownloadProgress(download!.progress),
          ],
        ],
      ),
    );
  }
}

class _DownloadProgress extends StatelessWidget {
  const _DownloadProgress(this.progress);

  final double progress;

  @override
  Widget build(BuildContext context) {
    final percent = NumberFormat.percentPattern(
      Localizations.localeOf(context).toLanguageTag(),
    ).format(progress);
    return Row(
      children: [
        Expanded(
          child: TweenAnimationBuilder<double>(
            tween: Tween(end: progress),
            duration: durationOf(context, CoastalMotion.media),
            curve: CoastalMotion.curve,
            builder: (_, value, _) => LinearProgressIndicator(
              value: value,
              semanticsLabel: coastalLabel(context, 'Demo download progress'),
              semanticsValue: percent,
            ),
          ),
        ),
        const SizedBox(width: 12),
        ExcludeSemantics(
          child: Text(percent, style: Theme.of(context).textTheme.bodySmall),
        ),
      ],
    );
  }
}

class SharingPage extends StatefulWidget {
  const SharingPage(this.id, {super.key});
  final String id;
  @override
  State<SharingPage> createState() => _SharingPageState();
}

class _SharingPageState extends State<SharingPage> {
  final input = TextEditingController();
  String? error;
  @override
  void dispose() {
    input.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    final trip = repo.trip(widget.id);
    if (trip == null || !repo.owns(widget.id)) {
      return unavailable(
        context,
        '/trips',
        title: 'Only the trip owner can manage access',
      );
    }
    if (!repo.isSample) return TripCopies([trip], everyday: true);
    if (repo.offline) {
      return offlineItineraryUnavailable(
        context,
        'Reconnect to manage sharing',
      );
    }
    final people = repo.viewers(trip.id);
    Future<void> invite() async {
      final query = input.text.trim().toLowerCase().replaceFirst('@', '');
      final match = repo.people
          .where(
            (person) =>
                person.id != repo.account &&
                person.id != 'outsider' &&
                (person.username.toLowerCase() == query ||
                    '${person.id}@tripmate.test' == query),
          )
          .firstOrNull;
      if (match == null) {
        setState(() => error = 'Enter a demo traveler’s username or email.');
      } else if (people.contains(match.id)) {
        setState(() => error = 'This traveler already has view access.');
      } else {
        final review = repo.previewShare(trip.id, match.id);
        if (review == null) {
          setState(
            () => error = 'Add a catalog stop before sharing this trip.',
          );
          return;
        }
        setState(() => error = null);
        final accepted = await openDrawer<bool>(
          context,
          'Review view access',
          _TripShareReview(review: review),
        );
        if (!context.mounted || accepted != true) return;
        if (!repo.invite(review)) {
          setState(
            () => error =
                'Access or itinerary details changed. Review the invite again.',
          );
          return;
        }
        setState(() {
          error = null;
          input.clear();
        });
        notice(context, 'View access added in this demo session');
      }
    }

    return Frame(
      'trip-sharing',
      maxWidth: 870,
      children: [
        PageHeading(
          coastalLabel(context, 'Sharing & access'),
          subtitle: coastalLabel(
            context,
            'Choose who can view this itinerary in the current demo session.',
          ),
          parent: 'Back to itinerary',
          onBack: () => backOr(context, '/trip/${trip.id}'),
        ),
        Material(
          color: selection(context),
          child: ListTile(
            leading: SizedBox(
              width: 70,
              child: CoastPhoto(trip.photo, height: 42, small: true),
            ),
            title: Text(trip.name),
            subtitle: Text(
              people.isEmpty
                  ? coastalLabel(context, 'Private · only you have access')
                  : coastalLabel(
                      context,
                      'Restricted · {count} authorized viewers',
                    ).replaceFirst('{count}', '${people.length}'),
            ),
            trailing: const Icon(Icons.lock_outline),
          ),
        ),
        if (trip.archived)
          const Padding(
            padding: EdgeInsets.only(top: 14),
            child: CoastalText(
              'Restore this trip in settings to manage access.',
            ),
          )
        else
          Section(
            coastalLabel(context, 'Invite someone'),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                TextField(
                  controller: input,
                  decoration: InputDecoration(
                    labelText: coastalLabel(context, 'Demo username or email'),
                    errorText: error == null
                        ? null
                        : coastalLabel(context, error!),
                  ),
                  onChanged: (_) {
                    if (error != null) setState(() => error = null);
                  },
                  onSubmitted: (_) => invite(),
                ),
                const SizedBox(height: 9),
                Wrap(
                  spacing: 7,
                  children: [
                    primary('Invite viewer', invite),
                    OutlinedButton.icon(
                      onPressed: () async {
                        final previewLink = Uri.base
                            .replace(fragment: '/trip/${trip.id}')
                            .toString();
                        try {
                          await Clipboard.setData(
                            ClipboardData(text: previewLink),
                          );
                          if (context.mounted) {
                            notice(
                              context,
                              'Demo link copied. Existing access still applies.',
                            );
                          }
                        } catch (_) {
                          if (context.mounted) {
                            notice(context, 'Couldn’t access the clipboard');
                          }
                        }
                      },
                      icon: const Icon(Icons.link),
                      label: const CoastalText('Copy demo link'),
                    ),
                  ],
                ),
              ],
            ),
          ),
        Section(
          coastalLabel(context, 'People with access'),
          Column(
            children: [
              ListTile(
                contentPadding: EdgeInsets.zero,
                leading: CoastAvatar(repo.me!),
                title: Text(
                  coastalLabel(
                    context,
                    '{name} (you)',
                  ).replaceFirst('{name}', repo.me!.name),
                ),
                subtitle: const CoastalText('Trip owner'),
              ),
              for (final id in people)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: CoastAvatar(repo.profile(id)!),
                  title: Text(repo.profile(id)!.name),
                  subtitle: const CoastalText('Can view'),
                  trailing: TextButton(
                    onPressed: () async {
                      if (await confirm(
                            context,
                            coastalLabel(
                              context,
                              'Remove access for {name}?',
                            ).replaceFirst('{name}', repo.profile(id)!.name),
                            'This traveler will no longer be able to open the itinerary in the demo.',
                            'Revoke access',
                          ) &&
                          context.mounted &&
                          repo.revoke(trip.id, id)) {
                        notice(context, 'Demo access revoked');
                      }
                    },
                    child: const CoastalText('Remove access'),
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

class _TripShareReview extends StatefulWidget {
  const _TripShareReview({required this.review});

  final CoastalSharePreview review;

  @override
  State<_TripShareReview> createState() => _TripShareReviewState();
}

class _TripShareReviewState extends State<_TripShareReview> {
  int day = 0;

  @override
  Widget build(BuildContext context) {
    final review = widget.review;
    final trip = review.trip;
    final stops = trip.days[day];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ListTile(
          title: Semantics(
            header: true,
            child: CoastalText(
              'Review view access',
              style: Theme.of(context).textTheme.titleLarge,
            ),
          ),
          trailing: IconButton(
            tooltip: coastalLabel(context, 'Close access review'),
            autofocus: true,
            onPressed: () => Navigator.pop(context, false),
            icon: const Icon(Icons.close),
          ),
        ),
        const Divider(height: 1),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              ListTile(
                contentPadding: EdgeInsets.zero,
                leading: CoastAvatar(review.recipient),
                title: Text(review.recipient.name),
                subtitle: Text(
                  '@${review.recipient.username} · ${coastalLabel(context, 'Viewer in this demo session')}',
                ),
              ),
              const SizedBox(height: 12),
              Text(trip.name, style: Theme.of(context).textTheme.headlineSmall),
              Text('${tripDates(context, trip)} · ${trip.zone}'),
              const SizedBox(height: 14),
              CoastalText(
                'What this traveler can see',
                style: Theme.of(context).textTheme.titleMedium,
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                children: [
                  for (var index = 0; index < trip.days.length; index++)
                    ChoiceChip(
                      label: Text(plannerDayLabel(context, index)),
                      chipAnimationStyle: CoastalMotion.chipStyle(context),
                      selected: index == day,
                      onSelected: (_) => setState(() => day = index),
                    ),
                ],
              ),
              const SizedBox(height: 8),
              if (stops.isEmpty)
                const CoastalText('No catalog stops are shared for this day.')
              else
                for (final stop in stops)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: const Icon(Icons.place_outlined, size: 19),
                    title: Text(stop.title),
                    subtitle: Text(
                      [
                        if (stop.minute != null)
                          clockText(context, stop.minute),
                        if (demo(context).place(stop.placeId) case final place?)
                          place.address,
                      ].join(' · '),
                    ),
                  ),
            ],
          ),
        ),
        const Divider(height: 1),
        SafeArea(
          top: false,
          minimum: const EdgeInsets.all(12),
          child: Wrap(
            spacing: 8,
            children: [
              OutlinedButton(
                onPressed: () => Navigator.pop(context, false),
                child: const CoastalText('Cancel access review'),
              ),
              primary(
                'Confirm view access',
                () => Navigator.pop(context, true),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class SignInPage extends StatefulWidget {
  const SignInPage({super.key});
  @override
  State<SignInPage> createState() => _SignInPageState();
}

class _SignInPageState extends State<SignInPage> {
  final form = GlobalKey<FormState>();
  final email = TextEditingController(), password = TextEditingController();
  bool expanded = false, busy = false;
  String? error;
  @override
  void dispose() {
    email.dispose();
    password.dispose();
    super.dispose();
  }

  Future<void> login(String email, String password) async {
    setState(() {
      busy = true;
      error = null;
    });
    final allowed = await demo(context)
        .signIn((email: email, password: password));
    if (!mounted) return;
    if (allowed) {
      context.go('/');
    } else {
      setState(() {
        busy = false;
        error = 'Those details don’t match a demo account.';
      });
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(
      child: LayoutBuilder(
        builder: (context, box) {
          final formBody = Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 455),
              child: Padding(
                padding: const EdgeInsets.all(29),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Eyebrow(
                      coastalLabel(context, 'TripMate personal workspace'),
                    ),
                    const SizedBox(height: 7),
                    Semantics(
                      header: true,
                      child: CoastalText(
                        'Welcome back.',
                        style: Theme.of(context).textTheme.headlineMedium,
                      ),
                    ),
                    const SizedBox(height: 8),
                    const CoastalText(
                      'Choose a fictional account to open its trips and saved places.',
                    ),
                    const SizedBox(height: 16),
                    if (busy) const Skeleton(rows: 1),
                    for (final person in CoastalFixtures.travelers)
                      ListTile(
                        leading: CoastAvatar(person),
                        title: Text(person.name),
                        subtitle: CoastalText(switch (person.id) {
                          'owner' => 'Trip owner · active itinerary',
                          'outsider' => 'New traveler · limited access',
                          _ => 'Demo community member',
                        }),
                        trailing: const Icon(Icons.chevron_right),
                        enabled: !busy,
                        onTap: () =>
                            login('${person.id}@tripmate.test', 'coastal-demo'),
                      ),
                    TextButton(
                      onPressed: busy
                          ? null
                          : () => setState(() => expanded = !expanded),
                      child: CoastalText(
                        expanded
                            ? 'Hide sign-in form'
                            : 'Use demo sign-in form',
                      ),
                    ),
                    if (expanded)
                      Form(
                        key: form,
                        child: Column(
                          children: [
                            const Padding(
                              padding: EdgeInsets.only(bottom: 11),
                              child: CoastalText(
                                'Use owner@tripmate.test with password coastal-demo.',
                              ),
                            ),
                            coastField(
                              'Email',
                              email,
                              keyboardType: TextInputType.emailAddress,
                              validate: (value) => value?.contains('@') == true
                                  ? null
                                  : 'Enter a demo email address.',
                            ),
                            coastField(
                              'Password',
                              password,
                              obscureText: true,
                              validate: requiredText,
                            ),
                            primary(
                              'Sign in to demo',
                              busy
                                  ? null
                                  : () {
                                      if (form.currentState!.validate()) {
                                        login(email.text, password.text);
                                      }
                                    },
                            ),
                          ],
                        ),
                      ),
                    if (error != null)
                      Semantics(
                        liveRegion: true,
                        child: CoastalText(
                          error!,
                          style: TextStyle(color: scheme(context).error),
                        ),
                      ),
                  ],
                ),
              ),
            ),
          );
          final hero = Container(
            color: const Color(0xff214b46),
            padding: EdgeInsets.all(box.maxWidth < 830 ? 17 : 35),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Brand(inverse: true),
                const SizedBox(height: 22),
                CoastPhoto(
                  'kampong',
                  height: box.maxWidth < 830
                      ? 160
                      : math.min(435, box.maxHeight * .49),
                  label: coastalLabel(context, 'Sultan Mosque in Kampong Glam'),
                ),
                const SizedBox(height: 19),
                Eyebrow(
                  coastalLabel(context, 'Your next trip starts here'),
                  color: const Color(0xffd6e6dd),
                ),
                const SizedBox(height: 6),
                CoastalText(
                  'Go somewhere.\nMake it yours.',
                  style: Theme.of(context).textTheme.displaySmall!.copyWith(
                    color: Colors.white,
                    fontSize: box.maxWidth < 830 ? 35 : 53,
                  ),
                ),
                const SizedBox(height: 10),
                const CoastalText(
                  'A place for the trips you’re planning and the moments you’ll keep.',
                  style: TextStyle(color: Colors.white),
                ),
              ],
            ),
          );
          if (box.maxWidth < 830) return ListView(children: [hero, formBody]);
          return Row(
            children: [
              Expanded(
                child: SizedBox.expand(
                  child: ColoredBox(
                    color: const Color(0xff214b46),
                    child: SingleChildScrollView(child: hero),
                  ),
                ),
              ),
              Expanded(child: SingleChildScrollView(child: formBody)),
            ],
          );
        },
      ),
    ),
  );
}
