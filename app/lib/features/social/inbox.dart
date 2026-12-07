import 'dart:async';
import 'dart:convert';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/afterglow.dart';
import '../../app/afterglow_language.dart';
import '../../app/design.dart';
import '../discovery/member_directory.dart';
import '../discovery/repository.dart';
import '../discovery/screens.dart';
import '../discovery/views.dart';
import 'inbox_repository.dart';
import 'media_gallery.dart';
import 'media_repository.dart';

class InboxVisibility extends InheritedWidget {
  const InboxVisibility(this.active, {required super.child, super.key});

  final bool active;

  static bool of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<InboxVisibility>()?.active ??
      true;

  @override
  bool updateShouldNotify(InboxVisibility oldWidget) =>
      active != oldWidget.active;
}

class InboxScreen extends StatefulWidget {
  const InboxScreen(this.discovery, {this.attachment, super.key});

  final FirestoreDiscovery discovery;
  final String? attachment;

  @override
  State<InboxScreen> createState() => _InboxScreenState();
}

class _InboxScreenState extends State<InboxScreen> {
  late final _repo = InboxRepository(widget.discovery);
  late Future<ContentPage<DirectThread>> _threads;
  final _cursors = <Object?>[null];
  final _drafts = <String, TextEditingController>{};
  final _pending = <String, DirectDraft>{};
  final _search = TextEditingController();
  final _searchFocus = FocusNode();
  final _contactPages = <Object?>[null];
  Timer? _directoryDebounce;
  Future<ContentPage<MemberDirectoryEntry>>? _directory;
  bool? _visible;
  String? _recipient;
  String? _attachment;
  String _filter = '';
  int _openRevision = 0;

  @override
  void initState() {
    super.initState();
    _attachment = widget.attachment;
    _threads = _repo.threads();
  }

  @override
  void didUpdateWidget(covariant InboxScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.attachment != widget.attachment) {
      _attachment = widget.attachment;
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final visible = InboxVisibility.of(context);
    if (_visible == false && visible) {
      _threads = _repo.threads(cursor: _cursors.last);
      if (_filter.isNotEmpty) {
        _directory = MemberDirectory(widget.discovery)
            .search(_filter, cursor: _contactPages.last);
      }
    } else if (!visible) {
      _directoryDebounce?.cancel();
      _directory = null;
    }
    _visible = visible;
  }

  @override
  void dispose() {
    _directoryDebounce?.cancel();
    _search.dispose();
    _searchFocus.dispose();
    for (final field in _drafts.values) {
      field.dispose();
    }
    super.dispose();
  }

  void _refresh() => setState(() {
    _threads = _repo.threads(cursor: _cursors.last);
  });

  void _detach() {
    if (_attachment == null) return;
    setState(() => _attachment = null);
    if (widget.attachment != null) {
      // A recipient reload should open the Inbox without the sender's attachment.
      Router.neglect(context, () => context.go('/inbox'));
    }
  }

  void _choose(String recipient) {
    if (_recipient == recipient) return;
    setState(() {
      _recipient = recipient;
      _openRevision++;
    });
  }

  Future<void> _new() async {
    final handle = await showDialog<String>(
      context: context,
      builder: (_) => _RecipientPicker(widget.discovery),
    );
    if (mounted && handle != null) _choose(handle);
  }

  void _searchMembers(String text) {
    _directoryDebounce?.cancel();
    setState(() {
      _filter = text.trim();
      _directory = null;
      _contactPages
        ..clear()
        ..add(null);
    });
    if (_filter.isNotEmpty) {
      _directoryDebounce = Timer(
        const Duration(milliseconds: 220),
        _refreshDirectory,
      );
    }
  }

  void _refreshDirectory() {
    if (mounted && _visible != false) {
      setState(
        () =>
            _directory = MemberDirectory(widget.discovery)
                .search(_filter, cursor: _contactPages.last),
      );
    }
  }

  void _retryDirectory() {
    _contactPages
      ..clear()
      ..add(null);
    _refreshDirectory();
  }

  Future<void> _openContact(MemberDirectoryEntry contact) async {
    final currentFilter = _filter;
    try {
      final confirmed = await widget.discovery.profile(contact.handle);
      if (!mounted || _filter != currentFilter) return;
      if (confirmed != null && confirmed['freezePublication'] != true) {
        _choose(contact.handle);
        return;
      }
    } catch (_) {
      if (!mounted || _filter != currentFilter) return;
    }
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('This member could not be verified.')),
    );
    _refreshDirectory();
  }

  Widget _directoryList() {
    final operation = _directory;
    if (operation == null) return loadingContent();
    return loadContent(
      operation,
      _retryDirectory,
      (page) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(10, 5, 10, 8),
            child: Text(
              'People',
              style: Theme.of(context).textTheme.labelLarge,
            ),
          ),
          if (page.items.isEmpty) const StatePanel('No matching members'),
          for (final contact in page.items)
            ListTile(
              key: ValueKey(('contact', contact.handle)),
              leading: _initials(contact.name),
              title: Text(
                contact.name,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
              subtitle: Text('@${contact.handle}'),
              selected: _recipient == contact.handle,
              trailing: const Icon(Icons.chevron_right, size: 18),
              onTap: () => _openContact(contact),
            ),
          if (_contactPages.length > 1 || page.cursor != null)
            Wrap(
              children: [
                if (_contactPages.length > 1)
                  TextButton(
                    onPressed: () {
                      _contactPages.removeLast();
                      _refreshDirectory();
                    },
                    child: const Text('Previous people'),
                  ),
                if (page.cursor != null)
                  TextButton(
                    onPressed: () {
                      _contactPages.add(page.cursor);
                      _refreshDirectory();
                    },
                    child: const Text('More people'),
                  ),
              ],
            ),
        ],
      ),
    );
  }

  Widget _list() => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Row(
        children: [
          Expanded(
            child: TextField(
              controller: _search,
              focusNode: _searchFocus,
              onChanged: _searchMembers,
              decoration: InputDecoration(
                hintText: afterglowText(context, 'Find people'),
                prefixIcon: const Icon(Icons.search, size: 19),
                fillColor: Theme.of(context).scaffoldBackgroundColor,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(AfterglowRadii.pill),
                  borderSide: BorderSide.none,
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(AfterglowRadii.pill),
                  borderSide: BorderSide.none,
                ),
                suffixIcon: _filter.isEmpty
                    ? null
                    : IconButton(
                        tooltip: 'Clear people search',
                        onPressed: () {
                          _search.clear();
                          _searchMembers('');
                          _searchFocus.requestFocus();
                        },
                        icon: const Icon(Icons.close, size: 18),
                      ),
              ),
            ),
          ),
          const SizedBox(width: 6),
          IconButton(
            tooltip: afterglowText(context, 'New message'),
            onPressed: _new,
            icon: const Icon(Icons.edit_outlined, size: 20),
          ),
        ],
      ),
      const SizedBox(height: 12),
      Expanded(
        child: SingleChildScrollView(
          child: _filter.isNotEmpty
              ? _directoryList()
              : loadContent(_threads, _refresh, (page) {
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      if (page.items.isEmpty)
                        const StatePanel('No conversations yet'),
                      for (final thread in page.items)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 4),
                          child: ListTile(
                            key: ValueKey(thread.id),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(14),
                            ),
                            selected: _recipient == thread.other,
                            selectedTileColor: Theme.of(context)
                                .colorScheme
                                .secondaryContainer,
                            leading: _initials(thread.name ?? thread.other),
                            title: Text(
                              thread.name ?? '@${thread.other}',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                                fontSize: 14.5,
                              ),
                            ),
                            subtitle: Text(
                              thread.unread
                                  ? '@${thread.other} · ${afterglowText(context, 'Unread')}'
                                  : '@${thread.other} · ${AfterglowDates.format(context, thread.updatedAt.toDate().toLocal(), length: AfterglowDateLength.short)}',
                              style: Theme.of(context).textTheme.bodySmall,
                            ),
                            trailing: const Icon(Icons.chevron_right, size: 18),
                            onTap: () => _choose(thread.other),
                          ),
                        ),
                      if (_cursors.length > 1)
                        TextButton(
                          onPressed: () {
                            _cursors.removeLast();
                            _refresh();
                          },
                          child: const Text('Previous conversations'),
                        ),
                      if (page.cursor != null)
                        TextButton(
                          onPressed: () {
                            _cursors.add(page.cursor);
                            _refresh();
                          },
                          child: const Text('Older conversations'),
                        ),
                    ],
                  );
                }),
        ),
      ),
    ],
  );

  Widget _initials(String name) {
    final colors = Theme.of(context).colorScheme;
    final initials = name
        .trim()
        .split(RegExp(r'\s+'))
        .take(2)
        .where((part) => part.isNotEmpty)
        .map((part) => part.characters.first)
        .join();
    return CircleAvatar(
      backgroundColor: colors.secondaryContainer,
      foregroundColor: colors.onSecondaryContainer,
      child: ExcludeSemantics(child: Text(initials.toUpperCase())),
    );
  }

  Widget _emptyConversation() {
    final sharing = _attachment != null;
    final theme = Theme.of(context);
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 360),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            CircleAvatar(
              radius: 30,
              backgroundColor: theme.colorScheme.secondaryContainer,
              foregroundColor: theme.colorScheme.onSecondaryContainer,
              child: const Icon(Icons.send_outlined, size: 25),
            ),
            const SizedBox(height: 14),
            Text(
              sharing
                  ? 'Choose a recipient for this post'
                  : 'Choose a conversation',
              textAlign: TextAlign.center,
              style: theme.textTheme.headlineSmall,
            ),
            const SizedBox(height: 8),
            Text(
              sharing
                  ? 'Find a member to share this story in a message.'
                  : 'Send a message or share a TripMate story.',
              textAlign: TextAlign.center,
              style: TextStyle(color: theme.colorScheme.onSurfaceVariant),
            ),
            const SizedBox(height: 18),
            FilledButton.icon(
              onPressed: _new,
              icon: const Icon(Icons.edit_outlined, size: 16),
              label: const Text('Start a conversation'),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final recipient = _recipient;
    final theme = Theme.of(context);
    final vi = afterglowVietnamese(context);
    return LayoutBuilder(
      builder: (context, constraints) {
        final split = constraints.maxWidth >= 780;
        return Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(
              maxWidth: AfterglowLayout.maxContentWidth,
            ),
            child: Padding(
              padding: EdgeInsets.fromLTRB(
                split ? 32 : 16,
                split ? 24 : 16,
                split ? 32 : 16,
                16,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (split || recipient == null) ...[
                    Text(
                      afterglowText(context, 'Inbox'),
                      style: theme.textTheme.displaySmall,
                    ),
                    const SizedBox(height: 4),
                    Text(
                      vi ? 'Tin nhắn của bạn.' : 'Your messages.',
                      style: TextStyle(
                        color: theme.colorScheme.onSurfaceVariant,
                      ),
                    ),
                    const SizedBox(height: 18),
                  ],
                  Expanded(
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        color: theme.colorScheme.surface,
                        borderRadius: BorderRadius.circular(
                          AfterglowRadii.card,
                        ),
                        border: Border.all(
                          color: theme.colorScheme.outlineVariant,
                        ),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Row(
                          children: [
                            if (split)
                              SizedBox(width: 328, child: _list())
                            else if (recipient == null)
                              Expanded(child: _list()),
                      if (split) const VerticalDivider(width: 24),
                      if (recipient != null && _visible == true)
                        Expanded(
                          child: _Conversation(
                            key: ValueKey(_openRevision),
                            repo: _repo,
                            recipient: recipient,
                            field: _drafts.putIfAbsent(
                              recipient,
                              TextEditingController.new,
                            ),
                            initialPending: _pending[recipient],
                            attachment: _attachment,
                            onPending: (draft) {
                              if (draft == null) {
                                _pending.remove(recipient);
                              } else {
                                _pending[recipient] = draft;
                              }
                            },
                            onRead: () {
                              if (mounted) _refresh();
                            },
                            onSent: () {
                              if (!mounted) return;
                              _detach();
                              _refresh();
                            },
                            onDetach: _detach,
                            back: split
                                ? null
                                : () => setState(() => _recipient = null),
                          ),
                        )
                      else if (split)
                        Expanded(child: _emptyConversation()),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
            ),
          ),
        );
      },
    );
  }
}

class _RecipientPicker extends StatefulWidget {
  const _RecipientPicker(this.discovery);

  final FirestoreDiscovery discovery;

  @override
  State<_RecipientPicker> createState() => _RecipientPickerState();
}

class _RecipientPickerState extends State<_RecipientPicker> {
  final _handle = TextEditingController();
  bool _checking = false;
  String? _error;

  @override
  void dispose() {
    _handle.dispose();
    super.dispose();
  }

  Future<void> _continue() async {
    if (_checking) return;
    final handle = _handle.text.trim().toLowerCase().replaceFirst('@', '');
    setState(() {
      _checking = true;
      _error = null;
    });
    try {
      InboxRepository(widget.discovery).threadId(handle);
      final record = await widget.discovery.profile(handle);
      if (!mounted) return;
      if (record != null) {
        Navigator.of(context).pop(handle);
      } else {
        setState(() => _error = 'This member is unavailable.');
      }
    } on ArgumentError {
      if (mounted) {
        setState(() => _error = 'Enter another member’s TripMate handle.');
      }
    } catch (_) {
      if (mounted) {
        setState(() => _error = 'Could not check this handle. Try again.');
      }
    } finally {
      if (mounted) setState(() => _checking = false);
    }
  }

  @override
  Widget build(BuildContext context) => AlertDialog(
    title: const Text('New message'),
    content: TextField(
      controller: _handle,
      autofocus: true,
      enabled: !_checking,
      maxLength: 49,
      onSubmitted: (_) => _continue(),
      decoration: InputDecoration(
        labelText: 'TripMate handle',
        prefixText: '@',
        errorText: _error,
      ),
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.of(context).pop(),
        child: const Text('Cancel'),
      ),
      FilledButton(
        onPressed: _checking ? null : _continue,
        child: const Text('Open conversation'),
      ),
    ],
  );
}

class _Conversation extends StatefulWidget {
  const _Conversation({
    required this.repo,
    required this.recipient,
    required this.field,
    required this.initialPending,
    required this.attachment,
    required this.onPending,
    required this.onSent,
    required this.onRead,
    required this.onDetach,
    this.back,
    super.key,
  });

  final InboxRepository repo;
  final String recipient;
  final TextEditingController field;
  final DirectDraft? initialPending;
  final String? attachment;
  final ValueChanged<DirectDraft?> onPending;
  final VoidCallback onSent;
  final VoidCallback onRead;
  final VoidCallback onDetach;
  final VoidCallback? back;

  @override
  State<_Conversation> createState() => _ConversationState();
}

class _ConversationState extends State<_Conversation>
    with WidgetsBindingObserver {
  late final _thread = widget.repo.threadId(widget.recipient);
  late Future<bool> _available = _check();
  late final _watch = widget.repo.watch(_thread);
  late DirectDraft? _pending = widget.initialPending;
  final _scroll = ScrollController();
  final _history = <DirectMessage>[];
  Object? _older;
  bool _loadingMore = false;
  bool _busy = false;
  bool _opened = false;
  bool _foreground = true;
  String? _notice;
  String? _lastMarked;
  Future<ContentCard?>? _attachmentPreview;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _readAttachment();
  }

  @override
  void didUpdateWidget(covariant _Conversation oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.attachment != widget.attachment) _readAttachment();
  }

  void _readAttachment() {
    final id = widget.attachment;
    _attachmentPreview = id == null
        ? null
        : widget.repo.discovery.postSummary(id);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final foreground =
        state == AppLifecycleState.resumed ||
        state == AppLifecycleState.inactive;
    if (_foreground != foreground) setState(() => _foreground = foreground);
  }

  Future<bool> _check() async {
    final exists = await widget.repo.exists(_thread);
    _opened = exists;
    return exists;
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    if (_busy) return;
    final text = widget.field.text.trim();
    final attachment = widget.attachment;
    if (_pending == null &&
        ((text.isEmpty && attachment == null) ||
            utf8.encode(text).length > InboxRepository.maxBytes)) {
      setState(
        () => _notice =
            'Write a message up to 2,400 UTF-8 bytes or attach a post.',
      );
      return;
    }
    final draft =
        _pending ?? widget.repo.draft(widget.recipient, text, attachment);
    widget.onPending(draft);
    setState(() {
      _pending = draft;
      _busy = true;
      _notice = null;
    });
    try {
      await widget.repo.send(widget.recipient, draft);
      if (!mounted) return;
      widget.field.clear();
      widget.onPending(null);
      widget.onSent();
      setState(() {
        _pending = null;
        if (!_opened) {
          _opened = true;
          _available = Future.value(true);
        }
      });
      if (_scroll.hasClients) _scroll.jumpTo(0);
    } catch (error) {
      if (mounted) {
        final denied =
            error is FirebaseException && error.code == 'permission-denied';
        if (denied) widget.onPending(null);
        setState(() {
          if (denied) _pending = null;
          _notice = denied
              ? 'This message or attachment could not be delivered. Check your access.'
              : 'Message unconfirmed. Retry the same request.';
        });
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _mark(DirectMessage latest) async {
    if (_lastMarked == latest.id || latest.author == widget.repo.profile) {
      return;
    }
    _lastMarked = latest.id;
    try {
      await widget.repo.markRead(_thread, latest);
      if (mounted) widget.onRead();
    } catch (_) {
      if (_lastMarked == latest.id) _lastMarked = null;
    }
  }

  Future<void> _loadOlder(Object cursor) async {
    if (_loadingMore) return;
    setState(() => _loadingMore = true);
    try {
      final page = await widget.repo.older(_thread, cursor);
      if (!mounted) return;
      setState(() {
        _history.addAll(page.items);
        _older = page.cursor;
      });
    } catch (_) {
      if (mounted) {
        setState(() => _notice = 'Older messages could not load. Try again.');
      }
    } finally {
      if (mounted) setState(() => _loadingMore = false);
    }
  }

  Widget _timeline(ContentPage<DirectMessage> fresh) {
    final messages = {
      for (final message in [...fresh.items, ..._history]) message.id: message,
    }.values.toList();
    if (messages.isEmpty) return const Center(child: Text('No messages yet'));
    final cursor = _history.isEmpty ? fresh.cursor : _older;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && (!_scroll.hasClients || _scroll.offset < 45)) {
        unawaited(_mark(messages.first));
      }
    });
    return NotificationListener<ScrollEndNotification>(
      onNotification: (_) {
        if (_scroll.hasClients && _scroll.offset < 45) {
          unawaited(_mark(messages.first));
        }
        return false;
      },
      child: ListView(
        controller: _scroll,
        reverse: true,
        padding: const EdgeInsets.symmetric(vertical: 12),
        children: [
          for (final message in messages) _bubble(message),
          if (cursor != null)
            TextButton(
              onPressed: _loadingMore ? null : () => _loadOlder(cursor),
              child: const Text('Load older messages'),
            ),
        ],
      ),
    );
  }

  Widget _bubble(DirectMessage message) {
    final own = message.author == widget.repo.profile;
    final colors = Theme.of(context).colorScheme;
    final time = MaterialLocalizations.of(context).formatTimeOfDay(
      TimeOfDay.fromDateTime(message.createdAt.toDate().toLocal()),
      alwaysUse24HourFormat: MediaQuery.alwaysUse24HourFormatOf(context),
    );
    return Align(
      alignment: own ? Alignment.centerRight : Alignment.centerLeft,
      child: Container(
        margin: const EdgeInsets.only(bottom: 10),
        padding: const EdgeInsets.all(12),
        constraints: const BoxConstraints(maxWidth: 450),
        decoration: BoxDecoration(
          color: own
              ? colors.secondaryContainer
              : Theme.of(context).scaffoldBackgroundColor,
          borderRadius: BorderRadius.circular(16),
          border: own ? null : Border.all(color: colors.outlineVariant),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              '@${message.author} · $time',
              style: Theme.of(context).textTheme.labelMedium,
            ),
            if (message.text.isNotEmpty)
              Semantics(container: true, child: Text(message.text)),
            if (message.post case final id?)
              TextButton(
                onPressed: () => openContent(
                  context,
                  widget.repo.discovery,
                  ContentRef(ContentKind.post, id),
                ),
                child: const Text('Open shared post'),
              ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: Row(
          children: [
            if (widget.back != null)
              IconButton(
                tooltip: afterglowText(context, 'Back to conversations'),
                icon: const Icon(Icons.arrow_back),
                onPressed: widget.back,
              ),
            CircleAvatar(
              radius: 18,
              backgroundColor: Theme.of(context).colorScheme.secondaryContainer,
              foregroundColor: Theme.of(
                context,
              ).colorScheme.onSecondaryContainer,
              child: Text(
                widget.recipient.isEmpty
                    ? '?'
                    : widget.recipient.substring(0, 1).toUpperCase(),
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                '@${widget.recipient}',
                style: Theme.of(context).textTheme.titleLarge,
              ),
            ),
          ],
        ),
      ),
      const Divider(),
      Expanded(
        child: loadContent(
          _available,
          () => setState(() {
            _available = _check();
          }),
          (exists) => !exists
              ? const Center(child: Text('No messages yet'))
              : !_foreground
              ? const SizedBox.shrink()
              : StreamBuilder(
                  stream: _watch,
                  builder: (context, snapshot) {
                    if (snapshot.hasError) {
                      return const StatePanel('Conversation unavailable');
                    }
                    final current = snapshot.data;
                    return current == null
                        ? loadingContent()
                        : _timeline(current);
                  },
                ),
        ),
      ),
      if (_attachmentPreview case final request?)
        FutureBuilder<ContentCard?>(
          future: request,
          builder: (context, snapshot) {
            final loading = snapshot.connectionState != ConnectionState.done;
            final post = loading ? null : snapshot.data;
            return Column(
              children: [
                _attachmentCard(
                  post,
                  loading: loading,
                  failed: snapshot.hasError,
                ),
                _composer(canSend: post != null || _pending != null),
              ],
            );
          },
        )
      else
        _composer(),
    ],
  );

  Widget _attachmentCard(
    ContentCard? post, {
    required bool loading,
    required bool failed,
  }) {
    final thumb = afterglowMediaEnabled
        ? readUploadedPhotos(post?.data['media']).firstOrNull
        : null;
    final label = loading
        ? 'Checking post access…'
        : failed
        ? 'Could not check the attached post'
        : 'Attached post unavailable';
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: EditorialPanel(
        padding: const EdgeInsets.fromLTRB(10, 5, 4, 5),
        child: Row(
          children: [
            if (post != null && (thumb != null || post.image != null)) ...[
              SizedBox(
                width: 52,
                child: thumb != null
                    ? StoryPhoto(
                        thumb,
                        post: post.ref.id,
                        thumbnail: true,
                        height: 44,
                        key: ValueKey(thumb.id),
                      )
                    : BundledImage(post.image, height: 44),
              ),
              const SizedBox(width: 10),
            ],
            Expanded(
              child: post == null
                  ? Text(label)
                  : Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          post.title,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: Theme.of(context).textTheme.titleSmall,
                        ),
                        const Text('TripMate post attached'),
                      ],
                    ),
            ),
            if (!loading && failed)
              IconButton(
                tooltip: 'Recheck attached post',
                onPressed: () => setState(_readAttachment),
                icon: const Icon(Icons.refresh),
              ),
            IconButton(
              tooltip: 'Remove attachment',
              onPressed: _pending == null ? widget.onDetach : null,
              icon: const Icon(Icons.close),
            ),
          ],
        ),
      ),
    );
  }

  Widget _composer({bool canSend = true}) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      if (_notice case final text?)
        Semantics(
          liveRegion: true,
          child: Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Text(text),
          ),
        ),
      Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Expanded(
            child: TextField(
              controller: widget.field,
              enabled: !_busy && _pending == null,
              maxLength: 800,
              maxLines: 4,
              minLines: 1,
              decoration: InputDecoration(
                hintText: afterglowText(context, 'Write a message'),
                counterText: '',
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(AfterglowRadii.pill),
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(AfterglowRadii.pill),
                  borderSide: BorderSide(
                    color: Theme.of(context).colorScheme.outlineVariant,
                  ),
                ),
                contentPadding: const EdgeInsets.symmetric(
                  horizontal: 18,
                  vertical: 12,
                ),
              ),
            ),
          ),
          const SizedBox(width: 10),
          FilledButton(
            onPressed: _busy || !canSend ? null : _send,
            child: Text(
              afterglowText(
                context,
                _pending == null ? 'Send message' : 'Retry message',
              ),
            ),
          ),
        ],
      ),
    ],
  );
}
