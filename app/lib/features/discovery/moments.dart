import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart' show FirebaseException;
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/design.dart';
import '../social/media_gallery.dart';
import 'repository.dart';
import 'views.dart';

class CommunityMoments extends StatelessWidget {
  const CommunityMoments(this.repo, this.posts, {super.key});

  final FirestoreDiscovery repo;
  final List<ContentCard> posts;

  @override
  Widget build(BuildContext context) {
    final authors = <String>{};
    final moments = [
      for (final post in posts)
        if (post.data['authorName'] case final String name when name.isNotEmpty)
          if (readUploadedPhotos(post.data['media']).firstOrNull
              case final cover?)
            if (post.authorId.isNotEmpty && authors.add(post.authorId))
              (post: post.ref.id, name: name, photo: cover),
    ].take(3).toList();
    if (moments.isEmpty) return const SizedBox.shrink();
    final colors = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.only(top: 12, bottom: 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text('Moments', style: Theme.of(context).textTheme.titleSmall),
          const SizedBox(height: 8),
          Wrap(
            spacing: 7,
            runSpacing: 6,
            children: [
              for (final (index, entry) in moments.indexed)
                SizedBox(
                  width: 49,
                  child: Column(
                    children: [
                      IconButton(
                        tooltip: 'Open moment from ${entry.name}',
                        onPressed: () => openMoment(
                          context,
                          repo,
                          moments.map((row) => row.post).toList(),
                          index,
                        ),
                        style: IconButton.styleFrom(
                          padding: const EdgeInsets.all(2),
                          minimumSize: const Size.square(46),
                          fixedSize: const Size.square(46),
                          side: BorderSide(color: colors.primary),
                          tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                        ),
                        icon: ExcludeSemantics(
                          child: ClipOval(
                            child: StoryPhoto(
                              entry.photo,
                              post: entry.post,
                              thumbnail: true,
                              height: 40,
                              key: ValueKey(entry.photo.id),
                            ),
                          ),
                        ),
                      ),
                      Text(
                        entry.name.split(' ').first,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context).textTheme.labelSmall,
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }
}

void openMoment(
  BuildContext context,
  FirestoreDiscovery repo,
  List<String> ids,
  int index,
) {
  final reduce = MediaQuery.disableAnimationsOf(context);
  Navigator.of(context, rootNavigator: true).push<void>(
    PageRouteBuilder<void>(
      opaque: false,
      barrierColor: Colors.black38,
      barrierDismissible: true,
      barrierLabel: 'Dismiss moment viewer',
      transitionDuration: reduce
          ? Duration.zero
          : const Duration(milliseconds: 280),
      reverseTransitionDuration: reduce
          ? Duration.zero
          : const Duration(milliseconds: 190),
      pageBuilder: (_, _, _) => _MomentViewer(repo, ids, index),
      transitionsBuilder: (_, animation, _, child) => FadeTransition(
        opacity: animation.drive(CurveTween(curve: Curves.easeOut)),
        child: child,
      ),
    ),
  );
}

class _MomentViewer extends ConsumerStatefulWidget {
  const _MomentViewer(this.repo, this.ids, this.first);

  final FirestoreDiscovery repo;
  final List<String> ids;
  final int first;

  @override
  ConsumerState<_MomentViewer> createState() => _MomentViewerState();
}

enum _MomentAccess { checking, available, unavailable, error }

class _MomentViewerState extends ConsumerState<_MomentViewer>
    with SingleTickerProviderStateMixin, WidgetsBindingObserver {
  late int _index = widget.first;
  Future<ContentCard?>? _post;
  StreamSubscription<PostAccessSnapshot>? _accessSubscription;
  Timer? _accessTimeout;
  _MomentAccess _access = _MomentAccess.checking;
  String? _accessVersion;
  bool _sessionExpired = false;
  late final _progress = AnimationController(
    vsync: this,
    duration: const Duration(seconds: 7),
  );
  bool _ready = false;
  bool _foreground = true;
  bool _reduced = false;
  bool _paused = false;
  bool _controlsFocused = false;
  int _generation = 0;
  final _viewerFocus = FocusNode(debugLabel: 'Moment viewer');
  final _heldPointers = <int>{};

  @override
  void initState() {
    super.initState();
    _progress.addStatusListener(_onProgress);
    WidgetsBinding.instance.addObserver(this);
    _watchAccess();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _reduced = MediaQuery.disableAnimationsOf(context);
    _playIfReady();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final foreground = state == AppLifecycleState.resumed;
    if (foreground == _foreground) return;
    _foreground = foreground;
    _heldPointers.clear();
    if (foreground) {
      _show(_index, resetProgress: false);
    } else {
      _progress.stop();
      _accessSubscription?.cancel();
      _accessSubscription = null;
      _accessTimeout?.cancel();
      _accessTimeout = null;
      setState(() {
        _generation++;
        _ready = false;
        _access = _MomentAccess.checking;
        _accessVersion = null;
        _post = null;
      });
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _accessTimeout?.cancel();
    _accessSubscription?.cancel();
    _progress.dispose();
    _viewerFocus.dispose();
    super.dispose();
  }

  void _onProgress(AnimationStatus status) {
    if (status == AnimationStatus.completed && _index < widget.ids.length - 1) {
      _show(_index + 1);
    }
  }

  void _show(int index, {bool resetProgress = true}) {
    if (_sessionExpired || index < 0 || index >= widget.ids.length) return;
    _progress.stop();
    if (resetProgress) _progress.value = 0;
    setState(() {
      _index = index;
      _generation++;
      _ready = false;
      _post = null;
      _access = _MomentAccess.checking;
      _accessVersion = null;
    });
    _watchAccess();
  }

  void _watchAccess() {
    _accessSubscription?.cancel();
    _accessTimeout?.cancel();
    _accessTimeout = null;
    final request = _generation;
    _scheduleAccessTimeout(request);
    _accessSubscription = widget.repo
        .watchPostAccess(widget.ids[_index])
        .listen(
          (event) {
            if (!mounted || request != _generation || !_foreground) return;
            if (!event.authoritative || event.version == null) {
              _progress.stop();
              if (event.authoritative) {
                _accessTimeout?.cancel();
                _accessTimeout = null;
              } else {
                _scheduleAccessTimeout(request);
              }
              setState(() {
                _ready = false;
                _post = null;
                _accessVersion = null;
                _access = event.authoritative
                    ? _MomentAccess.unavailable
                    : _MomentAccess.checking;
              });
              return;
            }
            _accessTimeout?.cancel();
            _accessTimeout = null;
            if (_access == _MomentAccess.available &&
                _accessVersion == event.version) {
              return;
            }
            _progress.stop();
            setState(() {
              _ready = false;
              _accessVersion = event.version;
              _access = _MomentAccess.available;
              _post = widget.repo.postSummary(widget.ids[_index]);
            });
          },
          onError: (Object error, StackTrace _) {
            if (!mounted || request != _generation) return;
            _accessTimeout?.cancel();
            _accessTimeout = null;
            _progress.stop();
            final denied =
                error is FirebaseException &&
                (error.code == 'permission-denied' ||
                    error.code == 'not-found');
            setState(() {
              _ready = false;
              _post = null;
              _accessVersion = null;
              _access = denied
                  ? _MomentAccess.unavailable
                  : _MomentAccess.error;
            });
          },
        );
  }

  void _scheduleAccessTimeout(int request) {
    _accessTimeout ??= Timer(const Duration(seconds: 12), () {
      _accessTimeout = null;
      if (!mounted ||
          request != _generation ||
          _access != _MomentAccess.checking) {
        return;
      }
      setState(() => _access = _MomentAccess.error);
    });
  }

  void _playIfReady() {
    final run =
        _ready &&
        _foreground &&
        !_reduced &&
        !_paused &&
        !_controlsFocused &&
        _heldPointers.isEmpty;
    if (run && !_progress.isCompleted && !_progress.isAnimating) {
      _progress.forward();
    } else if (!run && _progress.isAnimating) {
      _progress.stop();
    }
  }

  void _pointerReleased(PointerEvent event) {
    _heldPointers.remove(event.pointer);
    _playIfReady();
  }

  @override
  Widget build(BuildContext context) {
    ref.listen(discoveryProvider, (_, next) {
      if (next == widget.repo || _sessionExpired) return;
      _progress.stop();
      _accessSubscription?.cancel();
      _accessTimeout?.cancel();
      setState(() {
        _sessionExpired = true;
        _generation++;
        _ready = false;
        _post = null;
      });
    });
    final currentSession =
        !_sessionExpired && ref.watch(discoveryProvider) == widget.repo;
    return CallbackShortcuts(
      bindings: {
        const SingleActivator(LogicalKeyboardKey.escape): () =>
            Navigator.pop(context),
        const SingleActivator(LogicalKeyboardKey.arrowLeft): () =>
            _show(_index - 1),
        const SingleActivator(LogicalKeyboardKey.arrowRight): () =>
            _show(_index + 1),
      },
      child: Focus(
        focusNode: _viewerFocus,
        autofocus: true,
        child: Dialog(
          backgroundColor: const Color(0xFF141110),
          surfaceTintColor: Colors.transparent,
          insetPadding: MediaQuery.sizeOf(context).width < 440
              ? const EdgeInsets.symmetric(horizontal: 10, vertical: 14)
              : const EdgeInsets.all(16),
          constraints: const BoxConstraints(maxWidth: 460),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(24),
            side: BorderSide(color: Colors.white.withValues(alpha: 0.12)),
          ),
          clipBehavior: Clip.antiAlias,
          child: LayoutBuilder(
            builder: (context, constraints) {
              final height = (constraints.maxHeight - 136)
                  .clamp(220.0, 520.0)
                  .toDouble();
              return FutureBuilder<ContentCard?>(
                future: _post,
                builder: (context, snapshot) {
                  final permitted =
                      currentSession && _access == _MomentAccess.available;
                  final done =
                      permitted &&
                      snapshot.connectionState == ConnectionState.done;
                  final post = done ? snapshot.data : null;
                  final author = post?.data['authorName'] as String?;
                  final initials = (author ?? 'M')
                      .trim()
                      .split(RegExp(r'\s+'))
                      .where((part) => part.isNotEmpty)
                      .take(2)
                      .map((part) => part[0].toUpperCase())
                      .join();
                  return SingleChildScrollView(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Container(
                          padding: const EdgeInsets.fromLTRB(16, 12, 10, 10),
                          decoration: BoxDecoration(
                            color: const Color(0xFF1C1715),
                            border: Border(
                              bottom: BorderSide(
                                color: Colors.white.withValues(alpha: 0.08),
                              ),
                            ),
                          ),
                          child: Row(
                            children: [
                              CircleAvatar(
                                radius: 17,
                                backgroundColor: const Color(0xFF3A241E),
                                foregroundColor: const Color(0xFFF29B7E),
                                child: Text(
                                  initials.isEmpty ? 'M' : initials,
                                  style: const TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Semantics(
                                  header: true,
                                  liveRegion: true,
                                  child: Text(
                                    author == null
                                        ? 'Moment'
                                        : 'Moment · $author',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: Theme.of(context)
                                        .textTheme
                                        .titleMedium
                                        ?.copyWith(
                                          color: Colors.white,
                                          fontWeight: FontWeight.w600,
                                        ),
                                  ),
                                ),
                              ),
                              if (!_reduced)
                                IconButton(
                                  tooltip: _paused
                                      ? 'Resume moments'
                                      : 'Pause moments',
                                  color: Colors.white70,
                                  onPressed: () {
                                    setState(() => _paused = !_paused);
                                    if (!_paused) _viewerFocus.requestFocus();
                                    _playIfReady();
                                  },
                                  icon: Icon(
                                    _paused ? Icons.play_arrow : Icons.pause,
                                    size: 20,
                                  ),
                                ),
                              IconButton(
                                tooltip: 'Close moment',
                                color: Colors.white,
                                onPressed: () => Navigator.pop(context),
                                icon: const Icon(Icons.close, size: 20),
                              ),
                            ],
                          ),
                        ),
                        SizedBox(
                          height: height,
                          child: _picture(
                            post,
                            done: done,
                            failed: snapshot.hasError,
                            currentSession: currentSession,
                          ),
                        ),
                        Focus(
                          canRequestFocus: false,
                          onFocusChange: (value) {
                            _controlsFocused = value;
                            _playIfReady();
                          },
                          child: Container(
                            padding: const EdgeInsets.fromLTRB(14, 10, 14, 12),
                            decoration: BoxDecoration(
                              color: const Color(0xFF1C1715),
                              border: Border(
                                top: BorderSide(
                                  color: Colors.white.withValues(alpha: 0.08),
                                ),
                              ),
                            ),
                            child: OverflowBar(
                              spacing: 8,
                              overflowSpacing: 6,
                              alignment: MainAxisAlignment.spaceBetween,
                              children: [
                                OutlinedButton.icon(
                                  style: OutlinedButton.styleFrom(
                                    foregroundColor: Colors.white,
                                    disabledForegroundColor: Colors.white38,
                                    backgroundColor: const Color(0xFF28211F),
                                    disabledBackgroundColor: const Color(
                                      0xFF231D1B,
                                    ),
                                    side: BorderSide(
                                      color: Colors.white.withValues(
                                        alpha: _index == 0 ? 0.10 : 0.24,
                                      ),
                                    ),
                                  ),
                                  onPressed: _index == 0
                                      ? null
                                      : () => _show(_index - 1),
                                  icon: const Icon(Icons.chevron_left, size: 18),
                                  label: const Text('Previous moment'),
                                ),
                                FilledButton.icon(
                                  style: FilledButton.styleFrom(
                                    disabledBackgroundColor: const Color(
                                      0xFF231D1B,
                                    ),
                                    disabledForegroundColor: Colors.white38,
                                  ),
                                  onPressed: _index + 1 >= widget.ids.length
                                      ? null
                                      : () => _show(_index + 1),
                                  icon: const Icon(
                                    Icons.chevron_right,
                                    size: 18,
                                  ),
                                  label: const Text('Next moment'),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                  );
                },
              );
            },
          ),
        ),
      ),
    );
  }

  Widget _picture(
    ContentCard? post, {
    required bool done,
    required bool failed,
    required bool currentSession,
  }) {
    if (!currentSession || _access == _MomentAccess.unavailable) {
      return StatePanel(
        'Moment unavailable',
        action: currentSession
            ? OutlinedButton(
                onPressed: () => _show(_index),
                child: const Text('Retry'),
              )
            : null,
      );
    }
    if (_access == _MomentAccess.error) {
      return failedContent(() => _show(_index));
    }
    if (!done) return loadingContent();
    if (failed) return failedContent(() => _show(_index));
    final media = readUploadedPhotos(post?.data['media']).firstOrNull;
    if (post == null || media == null) {
      return const StatePanel('Moment unavailable');
    }
    final generation = _generation;
    return Listener(
      behavior: HitTestBehavior.opaque,
      onPointerDown: (event) {
        _heldPointers.add(event.pointer);
        _playIfReady();
      },
      onPointerUp: _pointerReleased,
      onPointerCancel: _pointerReleased,
      child: GestureDetector(
        onHorizontalDragEnd: (details) {
          final velocity = details.primaryVelocity ?? 0;
          if (velocity.abs() > 100) _show(_index + (velocity < 0 ? 1 : -1));
        },
        child: ClipRRect(
          borderRadius: BorderRadius.zero,
          child: Stack(
            fit: StackFit.expand,
            children: [
              StoryPhoto(
                media,
                post: post.ref.id,
                height: double.infinity,
                playVideo: false,
                key: ValueKey((generation, media.id)),
                revealDuration: _reduced
                    ? Duration.zero
                    : const Duration(milliseconds: 160),
                onReady: () {
                  if (generation != _generation) return;
                  setState(() => _ready = true);
                  _playIfReady();
                },
              ),
              if (_ready) ...[
                Positioned(
                  left: 12,
                  top: 12,
                  right: 12,
                  child: AnimatedBuilder(
                    animation: _progress,
                    builder: (context, _) => Row(
                      children: [
                        for (var index = 0; index < widget.ids.length; index++)
                          Expanded(
                            child: Padding(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 2,
                              ),
                              child: ExcludeSemantics(
                                child: LinearProgressIndicator(
                                  minHeight: 3,
                                  value: index == _index
                                      ? _progress.value
                                      : (index < _index ? 1 : 0),
                                  color: Colors.white,
                                  backgroundColor: const Color(0x66000000),
                                ),
                              ),
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
                Align(
                  alignment: Alignment.bottomCenter,
                  child: Container(
                    width: double.infinity,
                    padding: const EdgeInsets.fromLTRB(16, 28, 16, 14),
                    decoration: const BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.bottomCenter,
                        end: Alignment.topCenter,
                        colors: [
                          Color(0xf01f2430),
                          Color(0xc01f2430),
                          Color(0x001f2430),
                        ],
                      ),
                    ),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          post.title,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: Theme.of(context).textTheme.titleMedium
                              ?.copyWith(color: Colors.white),
                        ),
                        Text(
                          '${post.publishedOn} · ${_index + 1} of ${widget.ids.length}',
                          style: const TextStyle(color: Colors.white),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
