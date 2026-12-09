import 'dart:async';
import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../discovery/views.dart';
import 'media_repository.dart';
import 'media_video.dart';

List<UploadedPhoto> readUploadedPhotos(Object? data) => data is List
    ? data.whereType<Map>().map(UploadedPhoto.fromData).toList()
    : [];

class StoryPhoto extends ConsumerStatefulWidget {
  const StoryPhoto(
    this.photo, {
    this.post,
    this.thumbnail = false,
    this.playVideo = true,
    this.onReady,
    this.revealDuration = Duration.zero,
    required this.height,
    super.key,
  });

  final UploadedPhoto photo;
  final String? post;
  final bool thumbnail;
  final bool playVideo;
  final VoidCallback? onReady;
  final Duration revealDuration;
  final double height;

  @override
  ConsumerState<StoryPhoto> createState() => _StoryPhotoState();
}

class _StoryPhotoState extends ConsumerState<StoryPhoto> {
  MemoryImage? _cached;
  late Future<MemoryImage> _loaded = _fetch();
  Future<Uint8List>? _playback;
  bool _readySignalled = false;

  Future<MemoryImage> _fetch() async {
    final media = ref.read(afterglowMediaProvider);
    if (media == null) throw const MediaFailure('Photo unavailable.');
    final bytes = await media.photo(
      widget.photo,
      post: widget.post,
      thumb: widget.thumbnail || widget.photo.video,
    );
    final provider = MemoryImage(bytes);
    if (mounted) _cached = provider;
    return provider;
  }

  Future<Uint8List> _loadVideo() async {
    final media = ref.read(afterglowMediaProvider);
    if (media == null) throw const MediaFailure('Video unavailable.');
    return media.photo(widget.photo, post: widget.post);
  }

  @override
  void dispose() {
    if (_cached case final image?) unawaited(image.evict());
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => SizedBox(
    height: widget.height,
    width: double.infinity,
    child: ClipRRect(
      borderRadius: BorderRadius.circular(14),
      child: _playback == null
          ? loadContent(
              _loaded,
              () => setState(() {
                _loaded = _fetch();
              }),
              (provider) => Stack(
                alignment: Alignment.center,
                fit: StackFit.expand,
                children: [
                  Image(
                    image: provider,
                    fit: BoxFit.cover,
                    frameBuilder:
                        widget.onReady == null &&
                            widget.revealDuration == Duration.zero
                        ? null
                        : (context, child, frame, synchronous) {
                            if (!_readySignalled &&
                                (synchronous || frame != null)) {
                              _readySignalled = true;
                              WidgetsBinding.instance.addPostFrameCallback((_) {
                                if (mounted) widget.onReady?.call();
                              });
                            }
                            if (synchronous ||
                                widget.revealDuration == Duration.zero) {
                              return child;
                            }
                            return AnimatedOpacity(
                              opacity: frame == null ? 0 : 1,
                              duration: widget.revealDuration,
                              child: child,
                            );
                          },
                    semanticLabel: widget.photo.video
                        ? 'Video poster for the travel story'
                        : 'Photo attached to the travel story',
                  ),
                  if (widget.photo.video &&
                      !widget.thumbnail &&
                      widget.playVideo &&
                      afterglowVideoEnabled)
                    Center(
                      child: FilledButton.icon(
                        icon: const Icon(Icons.play_arrow),
                        label: const Text('Load video'),
                        onPressed: () => setState(() {
                          _playback = _loadVideo();
                        }),
                      ),
                    ),
                ],
              ),
            )
          : loadContent(
              _playback!,
              () => setState(() {
                _playback = _loadVideo();
              }),
              TravelVideo.new,
            ),
    ),
  );
}

class StoryPhotos extends StatefulWidget {
  const StoryPhotos(this.photos, {this.post, this.height = 270, super.key});

  final List<UploadedPhoto> photos;
  final String? post;
  final double height;

  @override
  State<StoryPhotos> createState() => _StoryPhotosState();
}

class _StoryPhotosState extends State<StoryPhotos> {
  int _selected = 0;

  @override
  Widget build(BuildContext context) {
    if (widget.photos.isEmpty) return const SizedBox.shrink();
    final photo =
        widget.photos[_selected.clamp(0, widget.photos.length - 1).toInt()];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        StoryPhoto(
          photo,
          post: widget.post,
          height: widget.height,
          key: ValueKey(photo.id),
        ),
        if (widget.photos.length > 1)
          Wrap(
            spacing: 8,
            children: [
              for (var i = 0; i < widget.photos.length; i++)
                ChoiceChip(
                  label: Text(
                    '${widget.photos[i].video ? 'Video' : 'Photo'} ${i + 1}',
                  ),
                  selected: _selected == i,
                  onSelected: (_) => setState(() => _selected = i),
                ),
            ],
          ),
      ],
    );
  }
}
