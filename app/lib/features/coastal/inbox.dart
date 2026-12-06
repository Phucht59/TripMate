part of 'app.dart';

Future<void> pickRecipient(BuildContext context, String post) async {
  final repo = demo(context);
  final recipient = await showDialog<String>(
    context: context,
    animationStyle: CoastalMotion.dialogStyle(context),
    builder: (dialog) => SimpleDialog(
      title: const CoastalText('Send to a traveler'),
      children: [
        for (final person in repo.people.where((p) => p.id != repo.account))
          SimpleDialogOption(
            onPressed: () => Navigator.pop(dialog, person.id),
            child: Row(
              children: [
                CoastAvatar(person),
                const SizedBox(width: 10),
                Text(person.name),
              ],
            ),
          ),
      ],
    ),
  );
  if (context.mounted && recipient != null) {
    final text = repo.messageDraft(recipient)?.text ?? '';
    repo.saveMessageDraft(recipient, text: text, post: post);
    context.push('/inbox/$recipient');
  }
}

class InboxPage extends StatefulWidget {
  const InboxPage({this.personId, this.post, super.key});
  final String? personId, post;

  @override
  State<InboxPage> createState() => _InboxPageState();
}

class _InboxPageState extends State<InboxPage> {
  final search = TextEditingController();

  @override
  void dispose() {
    search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    if (!repo.isSample) {
      return const CoastalState(
        Icons.chat_outlined,
        'Messages are available in the sample workspace',
      );
    }
    final person = repo.profile(widget.personId ?? '');
    if (widget.personId != null &&
        (person == null || person.id == repo.account)) {
      return unavailable(context, '/inbox');
    }
    return LayoutBuilder(
      builder: (context, box) {
        final wide = box.maxWidth >= 740;
        final panel = person == null
            ? Center(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.all(24),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        Icons.send_outlined,
                        size: 32,
                        color: scheme(context).primary,
                      ),
                      const SizedBox(height: 14),
                      CoastalText(
                        'Choose a conversation',
                        textAlign: TextAlign.center,
                        style: Theme.of(context).textTheme.titleLarge,
                      ),
                    ],
                  ),
                ),
              )
            : TweenAnimationBuilder<double>(
                key: ValueKey((repo.account, person.id)),
                tween: Tween(begin: 0, end: 1),
                duration: durationOf(context, CoastalMotion.conversation),
                curve: CoastalMotion.curve,
                builder: (_, value, child) => Transform.translate(
                  offset: Offset((1 - value) * (wide ? 8 : 20), 0),
                  child: Opacity(opacity: .90 + .10 * value, child: child),
                ),
                child: _Conversation(person: person, attachmentId: widget.post),
              );
        return Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 1120),
            child: Material(
              type: MaterialType.transparency,
              child: wide
                  ? Row(
                      children: [
                        SizedBox(
                          width: 302,
                          child: contacts(context, repo, person?.id),
                        ),
                        VerticalDivider(width: 1, color: line(context)),
                        Expanded(child: panel),
                      ],
                    )
                  : person == null
                  ? contacts(context, repo, null)
                  : panel,
            ),
          ),
        );
      },
    );
  }

  Widget contacts(
    BuildContext context,
    CoastalDemoRepository repo,
    String? selected,
  ) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Semantics(
            header: true,
            child: CoastalText(
              'Inbox',
              style: Theme.of(context).textTheme.headlineSmall,
            ),
          ),
          const SizedBox(height: 4),
          CoastalText(
            'Conversations in this sample session.',
            style: Theme.of(context).textTheme.bodySmall,
          ),
          const SizedBox(height: 12),
          TextField(
            controller: search,
            decoration: _inlineComposerDecoration(
              context,
              'Find a traveler',
            ).copyWith(prefixIcon: const Icon(Icons.search, size: 19)),
          ),
          Divider(height: 1, color: line(context)),
          const SizedBox(height: 8),
          Expanded(
            child: ListenableBuilder(
              listenable: search,
              builder: (context, _) {
                final recentIds = repo.recentConversationIds;
                final matches = [
                  for (final person in repo.people)
                    if (person.id != repo.account &&
                        matchesSearch(search.text, [
                          person.name,
                          '@${person.username}',
                        ]))
                      person,
                ];
                if (matches.isEmpty) {
                  return const Center(
                    child: CoastalText('No travelers match your search.'),
                  );
                }
                final byId = {for (final person in matches) person.id: person};
                final recent = [for (final id in recentIds) ?byId[id]];
                final others = matches.where(
                  (person) => !recentIds.contains(person.id),
                );
                Widget contact(Traveler person) {
                  final last = repo.messagesWith(person.id).lastOrNull;
                  final preview = last == null
                      ? '@${person.username}'
                      : last.text.isEmpty
                      ? coastalLabel(context, 'Shared a post')
                      : last.text;
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 2),
                    child: _CoastalHover(
                      radius: 8,
                      selected: person.id == selected,
                      child: Material(
                        type: MaterialType.transparency,
                        child: ListTile(
                          selected: person.id == selected,
                          leading: CoastAvatar(person),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(8),
                          ),
                          title: Text(
                            person.name,
                            style: Theme.of(context).textTheme.titleMedium,
                          ),
                          subtitle: Text(
                            preview,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                          onTap: () {
                            if (person.id != selected) {
                              context.go('/inbox/${person.id}');
                            }
                          },
                        ),
                      ),
                    ),
                  );
                }

                Widget heading(String title) => Padding(
                  padding: const EdgeInsets.fromLTRB(12, 10, 12, 6),
                  child: Eyebrow(coastalLabel(context, title)),
                );
                return ListView(
                  children: [
                    if (recent.isNotEmpty) ...[
                      heading('Recent conversations'),
                      ...recent.map(contact),
                    ],
                    if (others.isNotEmpty) ...[
                      heading(recent.isEmpty ? 'Travelers' : 'Other travelers'),
                      ...others.map(contact),
                    ],
                  ],
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

class _Conversation extends StatefulWidget {
  const _Conversation({required this.person, this.attachmentId});
  final Traveler person;
  final String? attachmentId;

  @override
  State<_Conversation> createState() => _ConversationState();
}

class _ConversationState extends State<_Conversation> {
  final message = TextEditingController();
  final scroll = ScrollController();
  String? attachment;
  int? lastSent;
  bool initialized = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (initialized) return;
    initialized = true;
    final draft = demo(context).messageDraft(widget.person.id);
    message.text = draft?.text ?? '';
    attachment = widget.attachmentId ?? draft?.post;
  }

  @override
  void didUpdateWidget(covariant _Conversation oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.attachmentId != null &&
        oldWidget.attachmentId != widget.attachmentId) {
      attachment = widget.attachmentId;
    }
  }

  @override
  void dispose() {
    message.dispose();
    scroll.dispose();
    super.dispose();
  }

  void showLatest() {
    final duration = durationOf(context, CoastalMotion.toggle);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!scroll.hasClients) return;
      if (duration == Duration.zero) {
        scroll.jumpTo(0);
      } else {
        unawaited(
          scroll.animateTo(0, duration: duration, curve: CoastalMotion.curve),
        );
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    final person = widget.person;
    final records = repo.messagesWith(person.id).toList();
    final pending = repo.story(attachment ?? '');
    final canShare = pending != null && pending.audience == Audience.community;
    void rememberDraft() => repo.saveMessageDraft(
      person.id,
      text: message.text,
      post: canShare ? pending.id : null,
    );
    void send() {
      if (!repo.messageTraveler(
        person.id,
        message.text,
        post: canShare ? pending.id : null,
      )) {
        return;
      }
      message.clear();
      setState(() {
        attachment = null;
        lastSent = records.length;
      });
      showLatest();
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ListTile(
          contentPadding: const EdgeInsets.symmetric(horizontal: 12),
          leading: IconButton(
            tooltip: coastalLabel(context, 'Back to inbox'),
            onPressed: () => context.go('/inbox'),
            icon: const Icon(Icons.arrow_back, size: 19),
          ),
          title: Row(
            children: [
              CoastAvatar(person, size: 36),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Semantics(
                      header: true,
                      child: Text(
                        person.name,
                        style: Theme.of(context).textTheme.titleMedium,
                      ),
                    ),
                    Text(
                      '@${person.username}',
                      style: Theme.of(context).textTheme.bodySmall,
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const Divider(height: 1),
        Expanded(
          child: records.isEmpty
              ? Center(
                  child: CoastalText(
                    'Start the conversation',
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.bodySmall
                        ?.copyWith(color: scheme(context).onSurfaceVariant),
                  ),
                )
              : ListView.builder(
                  controller: scroll,
                  reverse: true,
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
                  itemCount: records.length,
                  itemBuilder: (context, index) {
                    final ordinal = records.length - 1 - index;
                    final item = records[ordinal];
                    final linked = repo.story(item.post ?? '');
                    final shared = linked?.audience == Audience.community
                        ? linked
                        : null;
                    final sent = item.from == repo.account;
                    final row = Align(
                      alignment: sent
                          ? Alignment.centerRight
                          : Alignment.centerLeft,
                      child: Padding(
                        padding: EdgeInsets.fromLTRB(
                          sent ? 36 : 0,
                          4,
                          sent ? 0 : 36,
                          4,
                        ),
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(maxWidth: 360),
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            crossAxisAlignment: sent
                                ? CrossAxisAlignment.end
                                : CrossAxisAlignment.start,
                            children: [
                              if (shared != null)
                                _MessageAttachment(
                                  story: shared,
                                  onOpen: () =>
                                      openContent(context, shared.key),
                                ),
                              if (item.text.isNotEmpty)
                                Container(
                                  margin: EdgeInsets.only(
                                    top: shared == null ? 0 : 4,
                                  ),
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 12,
                                    vertical: 8,
                                  ),
                                  decoration: BoxDecoration(
                                    color: sent
                                        ? selection(context)
                                        : paper(context),
                                    borderRadius: BorderRadius.only(
                                      topLeft: const Radius.circular(16),
                                      topRight: const Radius.circular(16),
                                      bottomLeft: Radius.circular(
                                        sent ? 16 : 5,
                                      ),
                                      bottomRight: Radius.circular(
                                        sent ? 5 : 16,
                                      ),
                                    ),
                                  ),
                                  child: Text(item.text),
                                ),
                              if (item.text.isEmpty && shared == null)
                                const CoastalText('Post unavailable'),
                            ],
                          ),
                        ),
                      ),
                    );
                    if (ordinal != lastSent) return row;
                    return TweenAnimationBuilder<double>(
                      key: ValueKey(ordinal),
                      duration: durationOf(context, CoastalMotion.toggle),
                      curve: CoastalMotion.curve,
                      tween: Tween(begin: 0, end: 1),
                      builder: (_, value, child) => Transform.translate(
                        offset: Offset(0, 4 * (1 - value)),
                        child: Opacity(
                          opacity: .75 + .25 * value,
                          child: child,
                        ),
                      ),
                      child: row,
                    );
                  },
                ),
        ),
        if (canShare)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: _MessageAttachment(
              story: pending,
              onRemove: () {
                setState(() => attachment = null);
                repo.saveMessageDraft(person.id, text: message.text);
              },
            ),
          ),
        const Divider(height: 1),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 6, 12, 6),
          child: Row(
            children: [
              Expanded(
                child: TextField(
                  controller: message,
                  maxLength: 650,
                  maxLines: 3,
                  minLines: 1,
                  onChanged: (_) => rememberDraft(),
                  decoration: _inlineComposerDecoration(context, 'Message'),
                ),
              ),
              const SizedBox(width: 8),
              ListenableBuilder(
                listenable: message,
                builder: (_, _) => IconButton(
                  tooltip: coastalLabel(context, 'Send message'),
                  onPressed: canShare || message.text.trim().isNotEmpty
                      ? send
                      : null,
                  icon: const Icon(Icons.send_outlined),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _MessageAttachment extends StatelessWidget {
  const _MessageAttachment({required this.story, this.onOpen, this.onRemove});

  final Story story;
  final VoidCallback? onOpen, onRemove;

  @override
  Widget build(BuildContext context) => ListTile(
    contentPadding: EdgeInsets.zero,
    leading: story.photos.isEmpty
        ? const SizedBox(width: 44, child: Icon(Icons.photo_outlined))
        : SizedBox(
            width: 44,
            child: CoastPhoto(
              story.photos.first,
              height: 40,
              small: true,
              radius: 6,
            ),
          ),
    title: Text(story.title),
    subtitle: const CoastalText('Shared a post'),
    onTap: onOpen,
    trailing: onRemove == null
        ? const Icon(Icons.arrow_outward, size: 16)
        : IconButton(
            tooltip: coastalLabel(context, 'Remove attachment'),
            onPressed: onRemove,
            icon: const Icon(Icons.close),
          ),
  );
}
