import 'dart:convert';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/afterglow.dart';
import '../../app/design.dart';
import '../discovery/repository.dart';
import '../discovery/views.dart';
import 'discussion_repository.dart';

typedef CommentKey = ({String uid, String post});
typedef PendingComment = ({String id, String body});
typedef CommentDraft = ({
  String text,
  PendingComment? pending,
  bool busy,
  String? notice,
});

const _emptyComment = (text: '', pending: null, busy: false, notice: null);
final commentDraftsProvider =
    NotifierProvider<CommentDrafts, Map<CommentKey, CommentDraft>>(
      CommentDrafts.new,
    );

/// Session-scoped drafts and idempotent requests survive closing the panel.
class CommentDrafts extends Notifier<Map<CommentKey, CommentDraft>> {
  bool _disposed = false;

  @override
  Map<CommentKey, CommentDraft> build() {
    ref.onDispose(() => _disposed = true);
    return {};
  }

  void edit(CommentKey post, String text) {
    final current = state[post] ?? _emptyComment;
    if (current.busy || current.pending != null) return;
    state = {
      ...state,
      post: (text: text, pending: null, busy: false, notice: null),
    };
  }

  Future<void> send(
    CommentKey post,
    String Function() newId,
    Future<void> Function(String id, String body) dispatch,
  ) async {
    final current = state[post] ?? _emptyComment;
    if (current.busy) return;
    final body = current.text.trim();
    if (current.pending == null &&
        (body.isEmpty ||
            utf8.encode(body).length > DiscussionRepository.maxBytes)) {
      state = {
        ...state,
        post: (
          text: current.text,
          pending: null,
          busy: false,
          notice: 'Enter a comment under 1,800 UTF-8 bytes.',
        ),
      };
      return;
    }
    final request = current.pending ?? (id: newId(), body: body);
    state = {
      ...state,
      post: (text: current.text, pending: request, busy: true, notice: null),
    };
    try {
      await dispatch(request.id, request.body);
      if (!_disposed) {
        state = {
          ...state,
          post: (text: '', pending: null, busy: false, notice: 'Comment sent.'),
        };
      }
    } catch (error) {
      if (!_disposed) {
        final denied =
            error is FirebaseException && error.code == 'permission-denied';
        state = {
          ...state,
          post: (
            text: current.text,
            pending: denied ? null : request,
            busy: false,
            notice: denied
                ? 'This comment could not be posted. Reopen the discussion to check access.'
                : 'Comment unconfirmed. Retry the same request.',
          ),
        };
      }
    }
  }
}

Future<bool?> openDiscussion(
  BuildContext context,
  FirestoreDiscovery discovery,
  ContentCard post,
) => openPanel(
  context,
  'Discussion',
  PageFrame(
    children: [
      Text(post.title, style: Theme.of(context).textTheme.headlineSmall),
      const SizedBox(height: 12),
      PostDiscussion(discovery, post.ref.id),
    ],
  ),
);

class PostDiscussion extends ConsumerStatefulWidget {
  const PostDiscussion(this.discovery, this.post, {super.key});

  final FirestoreDiscovery discovery;
  final String post;

  @override
  ConsumerState<PostDiscussion> createState() => _PostDiscussionState();
}

class _PostDiscussionState extends ConsumerState<PostDiscussion> {
  late DiscussionRepository _repo = DiscussionRepository(widget.discovery.db);
  CommentKey get _key => (uid: widget.discovery.uid, post: widget.post);
  int _generation = 0;
  late final _text = TextEditingController(
    text: ref.read(commentDraftsProvider)[_key]?.text ?? '',
  );
  late Future<ContentPage<PostComment>> _current = _repo.page(widget.post);
  bool _busy = false;
  bool _loadingMore = false;
  String? _notice;

  @override
  void didUpdateWidget(covariant PostDiscussion oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.discovery != widget.discovery ||
        oldWidget.post != widget.post) {
      _generation++;
      _repo = DiscussionRepository(widget.discovery.db);
      _current = _repo.page(widget.post);
      _text.text = ref.read(commentDraftsProvider)[_key]?.text ?? '';
      _busy = false;
      _loadingMore = false;
      _notice = null;
    }
  }

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  void _reload() {
    setState(() {
      _current = _repo.page(widget.post);
    });
  }

  Future<void> _send() {
    setState(() => _notice = null);
    final post = widget.post;
    final profile = widget.discovery.profileId;
    final repo = _repo;
    return ref
        .read(commentDraftsProvider.notifier)
        .send(
          _key,
          () => repo.newComment(post),
          (id, body) =>
              repo.send(post: post, id: id, profile: profile, body: body),
        );
  }

  Future<void> _older(ContentPage<PostComment> page) async {
    if (_loadingMore || page.cursor == null) return;
    final previous = _current;
    final generation = _generation;
    setState(() => _loadingMore = true);
    try {
      final older = await _repo.page(widget.post, cursor: page.cursor);
      if (!mounted || _current != previous) return;
      final unique = {
        for (final comment in [...page.items, ...older.items])
          comment.id: comment,
      };
      setState(
        () => _current = Future.value(
          ContentPage(unique.values.toList(), cursor: older.cursor),
        ),
      );
    } catch (_) {
      if (mounted && _current == previous) {
        setState(() => _notice = 'Could not load older comments. Try again.');
      }
    } finally {
      if (mounted && generation == _generation) {
        setState(() => _loadingMore = false);
      }
    }
  }

  Future<void> _remove(PostComment comment) async {
    final generation = _generation;
    final repo = _repo;
    final post = widget.post;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Delete this comment?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: const Text('Delete comment'),
          ),
        ],
      ),
    );
    if (confirmed != true ||
        !mounted ||
        _busy ||
        generation != _generation ||
        (ref.read(commentDraftsProvider)[_key]?.busy ?? false)) {
      return;
    }
    setState(() {
      _busy = true;
      _notice = null;
    });
    try {
      await repo.delete(post, comment.id);
      if (mounted && generation == _generation) _reload();
    } catch (_) {
      if (mounted && generation == _generation) {
        setState(
          () => _notice = 'Deletion unconfirmed. Refresh the discussion.',
        );
      }
    } finally {
      if (mounted && generation == _generation) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final draft = ref.watch(commentDraftsProvider)[_key] ?? _emptyComment;
    ref.listen(commentDraftsProvider.select((drafts) => drafts[_key]?.notice), (
      _,
      notice,
    ) {
      if (notice == 'Comment sent.') {
        _text.clear();
        _reload();
      }
    });
    return loadContent(_current, _reload, (page) {
      final theme = Theme.of(context);
      final colors = theme.colorScheme;
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (page.items.isEmpty)
            Container(
              padding: const EdgeInsets.symmetric(vertical: 28, horizontal: 16),
              decoration: BoxDecoration(
                color: colors.surfaceContainerLow,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: colors.outlineVariant.withValues(alpha: .6),
                ),
              ),
              child: Column(
                children: [
                  Icon(
                    Icons.chat_bubble_outline_rounded,
                    size: 28,
                    color: colors.onSurfaceVariant.withValues(alpha: .7),
                  ),
                  const SizedBox(height: 8),
                  Semantics(
                    container: true,
                    child: Text(
                      'No comments yet',
                      style: theme.textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    'Start the conversation below.',
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: colors.onSurfaceVariant,
                    ),
                  ),
                ],
              ),
            )
          else
            for (final comment in page.items) ...[
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    CircleAvatar(
                      radius: 16,
                      backgroundColor: colors.secondaryContainer,
                      foregroundColor: colors.primary,
                      child: Text(
                        comment.authorId.isNotEmpty
                            ? comment.authorId.substring(0, 1).toUpperCase()
                            : '?',
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 10,
                        ),
                        decoration: BoxDecoration(
                          color: colors.surfaceContainerLow,
                          borderRadius: BorderRadius.circular(16),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    '@${comment.authorId} · ${AfterglowDates.format(context, comment.createdAt.toLocal(), length: AfterglowDateLength.short)}',
                                    style: theme.textTheme.labelMedium
                                        ?.copyWith(
                                          fontWeight: FontWeight.w700,
                                          color: colors.onSurface,
                                        ),
                                  ),
                                ),
                                if (comment.authorId ==
                                    widget.discovery.profileId)
                                  IconButton(
                                    visualDensity: VisualDensity.compact,
                                    constraints: const BoxConstraints(),
                                    padding: EdgeInsets.zero,
                                    tooltip: 'Delete comment',
                                    onPressed: _busy || draft.busy
                                        ? null
                                        : () => _remove(comment),
                                    icon: Icon(
                                      Icons.delete_outline,
                                      size: 16,
                                      color: colors.onSurfaceVariant,
                                    ),
                                  ),
                              ],
                            ),
                            const SizedBox(height: 4),
                            Semantics(
                              container: true,
                              child: Text(
                                comment.body,
                                style: theme.textTheme.bodyMedium?.copyWith(
                                  height: 1.4,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          if (page.cursor != null)
            Align(
              alignment: Alignment.centerLeft,
              child: TextButton(
                onPressed: _loadingMore ? null : () => _older(page),
                child: Text(
                  _loadingMore ? 'Loading comments…' : 'Older comments',
                ),
              ),
            ),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.fromLTRB(14, 6, 8, 6),
            decoration: BoxDecoration(
              color: colors.surfaceContainerLow,
              borderRadius: BorderRadius.circular(24),
              border: Border.all(color: colors.outlineVariant),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Expanded(
                  child: TextField(
                    controller: _text,
                    enabled: !_busy && !draft.busy && draft.pending == null,
                    onChanged: (value) => ref
                        .read(commentDraftsProvider.notifier)
                        .edit(_key, value),
                    minLines: 1,
                    maxLines: 4,
                    maxLength: 600,
                    decoration: const InputDecoration(
                      hintText: 'Write a comment',
                      border: InputBorder.none,
                      enabledBorder: InputBorder.none,
                      focusedBorder: InputBorder.none,
                      counterText: '',
                      contentPadding: EdgeInsets.symmetric(vertical: 8),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                FilledButton(
                  style: FilledButton.styleFrom(
                    shape: const StadiumBorder(),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 10,
                    ),
                  ),
                  onPressed: _busy || draft.busy ? null : _send,
                  child: Text(
                    _busy || draft.busy
                        ? 'Working…'
                        : draft.pending == null
                        ? 'Send comment'
                        : 'Retry comment',
                  ),
                ),
              ],
            ),
          ),
          if ((_notice ?? draft.notice) case final message?) ...[
            const SizedBox(height: 8),
            Semantics(
              liveRegion: true,
              child: Text(
                message,
                style: theme.textTheme.bodySmall?.copyWith(
                  color: colors.primary,
                ),
              ),
            ),
          ],
        ],
      );
    });
  }
}
