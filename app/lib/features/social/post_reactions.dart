import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/afterglow_language.dart';
import '../discovery/repository.dart';

typedef PostReaction = ({bool liked, int count});

class PostReactionRepository {
  const PostReactionRepository(this.discovery, this.post);

  final FirestoreDiscovery discovery;
  final String post;

  DocumentReference<Data> get _stats =>
      discovery.db.doc('posts/$post/reactionStats/current');
  DocumentReference<Data> get _like =>
      discovery.db.doc('posts/$post/postLikes/${discovery.uid}');

  Future<PostReaction> current() async {
    final snapshots = await Future.wait([
      _stats.get(FirestoreDiscovery.server),
      _like.get(FirestoreDiscovery.server),
    ]).timeout(FirestoreDiscovery.deadline);
    if (snapshots.any(
      (row) => row.metadata.isFromCache || row.metadata.hasPendingWrites,
    )) {
      throw StateError('Reaction requires a current server response');
    }
    return (count: _count(snapshots[0]), liked: snapshots[1].exists);
  }

  int _count(DocumentSnapshot<Data> row) => row.data()?['likes'] as int? ?? 0;

  Stream<DocumentSnapshot<Data>> watchStats() =>
      _stats.snapshots(includeMetadataChanges: true);
  Stream<DocumentSnapshot<Data>> watchLike() =>
      _like.snapshots(includeMetadataChanges: true);

  Future<PostReaction> setLiked(bool liked) async {
    await discovery.db.runTransaction<void>(
      (transaction) async {
        final current = await transaction.get(_like);
        if (current.exists == liked) return;
        transaction.set(_stats, {
          'likes': FieldValue.increment(liked ? 1 : -1),
        }, SetOptions(merge: true));
        if (liked) {
          transaction.set(_like, {'authorId': discovery.profileId});
        } else {
          transaction.delete(_like);
        }
      },
      maxAttempts: 3,
      timeout: const Duration(seconds: 10),
    );
    return current();
  }
}

class PostLikeButton extends StatefulWidget {
  const PostLikeButton(this.discovery, this.post, {super.key});

  final FirestoreDiscovery discovery;
  final String post;

  @override
  State<PostLikeButton> createState() => _PostLikeButtonState();
}

class _PostLikeButtonState extends State<PostLikeButton> {
  late PostReactionRepository _repository = PostReactionRepository(
    widget.discovery,
    widget.post,
  );
  PostReaction? _confirmed;
  bool _pending = false;
  bool _updating = false;
  bool _failed = false;
  bool _refreshQueued = false;
  int _generation = 0;
  Timer? _refreshTimer;
  StreamSubscription<DocumentSnapshot<Data>>? _statsSubscription;
  StreamSubscription<DocumentSnapshot<Data>>? _likeSubscription;

  @override
  void initState() {
    super.initState();
    _watch();
    _check();
  }

  void _watch() {
    final generation = ++_generation;
    void changed(DocumentSnapshot<Data> row) {
      if (!mounted ||
          generation != _generation ||
          row.metadata.isFromCache ||
          row.metadata.hasPendingWrites) {
        return;
      }
      _refreshTimer?.cancel();
      _refreshTimer = Timer(const Duration(milliseconds: 150), () {
        if (mounted && generation == _generation) _check();
      });
    }

    void failed(Object _) {
      if (mounted && generation == _generation) setState(() => _failed = true);
    }

    _statsSubscription = _repository.watchStats().listen(
      changed,
      onError: failed,
    );
    _likeSubscription = _repository.watchLike().listen(
      changed,
      onError: failed,
    );
  }

  @override
  void didUpdateWidget(covariant PostLikeButton oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.discovery != widget.discovery ||
        oldWidget.post != widget.post) {
      _stopWatching();
      _repository = PostReactionRepository(widget.discovery, widget.post);
      _confirmed = null;
      _pending = false;
      _updating = false;
      _failed = false;
      _refreshQueued = false;
      _watch();
      _check();
    }
  }

  void _stopWatching() {
    _generation++;
    _refreshTimer?.cancel();
    _statsSubscription?.cancel();
    _likeSubscription?.cancel();
  }

  void _retry() {
    if (_pending) return;
    _stopWatching();
    _watch();
    _check();
  }

  @override
  void dispose() {
    _stopWatching();
    super.dispose();
  }

  Future<void> _check([bool? liked]) async {
    if (_pending) {
      _refreshQueued = true;
      return;
    }
    final generation = _generation;
    final repository = _repository;
    setState(() {
      _pending = true;
      _updating = liked != null;
      _failed = false;
    });
    try {
      final result = liked == null
          ? await repository.current()
          : await repository.setLiked(liked);
      if (mounted && generation == _generation) {
        setState(() => _confirmed = result);
      }
    } catch (_) {
      if (mounted && generation == _generation) setState(() => _failed = true);
    } finally {
      if (mounted && generation == _generation) {
        setState(() {
          _pending = false;
          _updating = false;
        });
        if (_refreshQueued) {
          _refreshQueued = false;
          _check();
        }
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final confirmed = _confirmed;
    if (_failed) {
      return OutlinedButton.icon(
        onPressed: _pending ? null : _retry,
        icon: const Icon(Icons.refresh, size: 16),
        label: Text(afterglowText(context, 'Recheck likes')),
      );
    }
    final liked = confirmed?.liked ?? false;
    return OutlinedButton.icon(
      onPressed: _pending || confirmed == null ? null : () => _check(!liked),
      icon: Icon(liked ? Icons.favorite : Icons.favorite_border, size: 16),
      label: Text(
        _pending || confirmed == null
            ? afterglowText(
                context,
                _updating ? 'Updating likes…' : 'Checking likes…',
              )
            : '${afterglowText(context, liked ? 'Unlike' : 'Like')} · ${confirmed.count}',
      ),
    );
  }
}
