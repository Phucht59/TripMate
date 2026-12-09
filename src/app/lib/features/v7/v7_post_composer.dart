part of 'v7_community_screen.dart';

Future<bool> confirmV7ComposerExit(BuildContext context) async {
  final container = ProviderScope.containerOf(context, listen: false);
  final session = container.read(v7ViewSessionProvider);
  final pending = session.composerWorking;
  if (pending == null) return true;
  final choice = await showDialog<String>(
    context: context,
    builder: (dialog) => AlertDialog(
      title: const Text('Giữ bản viết đang soạn?'),
      content: const Text('Bạn có thay đổi chưa lưu trong bài viết này.'),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(dialog),
          child: const Text('Ở lại'),
        ),
        TextButton(
          onPressed: () => Navigator.pop(dialog, 'discard'),
          child: const Text('Bỏ thay đổi'),
        ),
        if (pending.ownerId.isNotEmpty)
          FilledButton(
            onPressed: () => Navigator.pop(dialog, 'save'),
            child: const Text('Lưu nháp'),
          ),
      ],
    ),
  );
  if (choice == null) return false;
  if (choice == 'save') {
    if (container.read(v7StateProvider).currentUserId != pending.ownerId) {
      return false;
    }
    if (_saveV7Draft(container.read(v7StateProvider.notifier), pending) ==
        null) {
      return false;
    }
  }
  session.composerWorking = null;
  return true;
}

String? _saveV7Draft(V7StateNotifier actions, V7Draft draft) =>
    actions.saveDraft(
      caption: draft.caption,
      placeId: draft.placeId,
      draftId: draft.id,
      media: draft.media,
      taggedUserHandles: draft.taggedUserHandles,
      attachedPublicationId: draft.attachedPublicationId,
      attachedGuideId: draft.attachedGuideId,
      audience: draft.audience,
    );

class V7ComposeScreen extends ConsumerStatefulWidget {
  const V7ComposeScreen({super.key});

  @override
  ConsumerState<V7ComposeScreen> createState() => _V7ComposeScreenState();
}

class _V7ComposeScreenState extends ConsumerState<V7ComposeScreen> {
  final _caption = TextEditingController();
  final _media = <V7PostMedia>[];
  final _tags = <String>{};
  String? _placeId;
  String? _attachment;
  String? _draftId;
  String? _error;
  V7Audience _audience = V7Audience.public;
  double? _progress;
  bool _reading = false;
  bool _restoring = false;
  Timer? _upload;
  late V7ViewSession _session;

  bool get _canPublish => _caption.text.trim().isNotEmpty || _media.isNotEmpty;

  @override
  void initState() {
    super.initState();
    _session = ref.read(v7ViewSessionProvider);
    _caption.addListener(_onCaption);
  }

  @override
  void dispose() {
    _upload?.cancel();
    _caption.dispose();
    super.dispose();
  }

  V7Draft _snapshot() => V7Draft(
    id: _draftId ?? '',
    ownerId: ref.read(v7StateProvider).currentUserId ?? '',
    caption: _caption.text,
    media: List.unmodifiable(_media),
    placeId: _placeId,
    attachedPublicationId: _attachment?.startsWith('publication:') == true
        ? _attachment!.substring('publication:'.length)
        : null,
    attachedGuideId: _attachment?.startsWith('guide:') == true
        ? _attachment!.substring('guide:'.length)
        : null,
    taggedUserHandles: List.unmodifiable(_tags),
    audience: _audience,
    updatedAtLabel: '',
  );

  void _onCaption() {
    if (!_restoring) _change(() {});
  }

  void _change(VoidCallback edit) {
    setState(() {
      edit();
      _error = null;
      _session.composerWorking = _canPublish ? _snapshot() : null;
    });
  }

  void _load(V7Draft? draft) {
    _upload?.cancel();
    _restoring = true;
    setState(() {
      _draftId = draft?.id;
      _caption.text = draft?.caption ?? '';
      _placeId = draft?.placeId;
      _attachment = switch ((
        draft?.attachedPublicationId,
        draft?.attachedGuideId,
      )) {
        (final id?, _) => 'publication:$id',
        (_, final id?) => 'guide:$id',
        _ => null,
      };
      _audience = draft?.audience ?? V7Audience.public;
      _media
        ..clear()
        ..addAll(draft?.media ?? []);
      _tags
        ..clear()
        ..addAll(draft?.taggedUserHandles ?? []);
      _progress = null;
      _error = null;
      _reading = false;
      _session.composerWorking = null;
    });
    _restoring = false;
  }

  Future<void> _pick() async {
    if (_reading || _media.length >= 10) return;
    final session = _session;
    setState(() => _reading = true);
    try {
      final selected = await choosePhotos(10 - _media.length, localVideo: true);
      if (!mounted || session != _session || selected.isEmpty) return;
      _change(() {
        for (final item in selected) {
          _media.add(
            V7PostMedia(
              assetPath: '',
              localBytes: item.bytes,
              contentType: item.contentType,
            ),
          );
        }
      });
    } on MediaFailure catch (error) {
      if (mounted && session == _session) {
        setState(() => _error = error.message);
      }
    } finally {
      if (mounted && session == _session) setState(() => _reading = false);
    }
  }

  Future<void> _crop(V7PostMedia original) async {
    final bytes = original.localBytes;
    if (bytes == null || original.isVideo) return;
    final session = _session;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialog) => AlertDialog(
        title: const Text('Cắt ảnh vuông'),
        content: SizedBox.square(
          dimension: 320,
          child: Image.memory(bytes, fit: BoxFit.cover),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialog),
            child: const Text('Huỷ'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialog, true),
            child: const Text('Áp dụng'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted || session != _session) return;
    try {
      final codec = await ui.instantiateImageCodec(bytes);
      final frame = await codec.getNextFrame();
      final image = frame.image;
      codec.dispose();
      final size = math.min(image.width, image.height).toDouble();
      final edge = math.min(size.toInt(), 1440);
      final recorder = ui.PictureRecorder();
      final canvas = Canvas(recorder);
      canvas.drawImageRect(
        image,
        Rect.fromLTWH(
          (image.width - size) / 2,
          (image.height - size) / 2,
          size,
          size,
        ),
        Rect.fromLTWH(0, 0, edge.toDouble(), edge.toDouble()),
        Paint()..filterQuality = FilterQuality.medium,
      );
      final picture = recorder.endRecording();
      final cropped = await picture.toImage(edge, edge);
      picture.dispose();
      image.dispose();
      final data = await cropped.toByteData(format: ui.ImageByteFormat.png);
      cropped.dispose();
      final index = _media.indexOf(original);
      if (!mounted || session != _session || data == null || index < 0) return;
      _change(
        () => _media[index] = V7PostMedia(
          assetPath: '',
          localBytes: data.buffer.asUint8List(),
          contentType: 'image/png',
          placeId: original.placeId,
          placeName: original.placeName,
        ),
      );
    } catch (_) {
      if (mounted && session == _session) {
        setState(() => _error = 'Không thể đọc ảnh này.');
      }
    }
  }

  Future<void> _preview() async {
    if (!_canPublish || _progress != null) return;
    final session = _session;
    if (!await ensureV7SignedIn(context, ref, actionLabel: 'đăng bài viết') ||
        !mounted ||
        !_canPublish ||
        session != _session) {
      return;
    }
    final draft = _snapshot();
    final accepted = await showDialog<bool>(
      context: context,
      builder: (dialog) => AlertDialog(
        title: const Text('Xem trước bài viết'),
        content: SizedBox(
          width: 460,
          child: SingleChildScrollView(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (draft.media.firstOrNull case final media?)
                  AspectRatio(
                    aspectRatio: 1.5,
                    child: _draftMedia(media, play: true),
                  ),
                const SizedBox(height: 12),
                Text(draft.caption),
                if (draft.taggedUserHandles.isNotEmpty)
                  Text(
                    draft.taggedUserHandles
                        .map((handle) => '@$handle')
                        .join(' · '),
                  ),
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: const Icon(Icons.visibility_outlined),
                  title: Text(_audienceLabel(draft.audience)),
                  subtitle: Text(
                    '${draft.media.length} tệp · Bản thử nghiệm trên thiết bị',
                  ),
                ),
              ],
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialog),
            child: const Text('Sửa tiếp'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialog, true),
            child: const Text('Đăng bài'),
          ),
        ],
      ),
    );
    if (!mounted || accepted != true || session != _session) return;
    setState(() {
      _progress = 0;
      _error = null;
    });
    _upload = Timer.periodic(const Duration(milliseconds: 140), (timer) {
      final progress = _progress;
      if (!mounted || session != _session || progress == null) {
        timer.cancel();
        return;
      }
      if (progress < .85) {
        setState(() => _progress = progress + .2);
        return;
      }
      timer.cancel();
      final id = ref
          .read(v7StateProvider.notifier)
          .createPost(
            caption: draft.caption,
            media: draft.media,
            audience: draft.audience,
            primaryPlaceId: draft.placeId,
            taggedUserHandles: draft.taggedUserHandles,
            attachedPublicationId: draft.attachedPublicationId,
            attachedGuideId: draft.attachedGuideId,
            draftId: draft.id,
          );
      if (id == null) {
        setState(() {
          _progress = null;
          _error = 'Đăng bài thất bại. Bản viết đã được giữ lại để thử lại.';
        });
      } else {
        _session.composerWorking = null;
        context.go('/post/$id');
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(v7StateProvider);
    ref.listen(v7ViewSessionProvider, (_, next) {
      _session = next;
      _load(null);
    });
    final c = context.v7;
    final busy = _progress != null;
    final phone = v7UsesPhoneLayout(MediaQuery.sizeOf(context).width);
    final wrapMetadata = phone && MediaQuery.textScalerOf(context).scale(16) > 24;

    Widget metadataPicker<T extends Object>(
      Object identity,
      String title,
      T selected,
      List<(T, String)> items,
      ValueChanged<T?> onChanged,
    ) {
      final field = DropdownButtonFormField<T>(
        key: ValueKey(identity),
        initialValue: selected,
        isExpanded: true,
        isDense: !wrapMetadata,
        itemHeight: wrapMetadata ? null : kMinInteractiveDimension,
        decoration: InputDecoration(labelText: wrapMetadata ? null : title),
        selectedItemBuilder: wrapMetadata ? (_) => [
          for (final (value, label) in items)
            if (value == selected) Text(label) else const SizedBox.shrink(),
        ] : null,
        items: [
          for (final (value, label) in items)
            DropdownMenuItem(value: value, child: Text(
              label,
              overflow: wrapMetadata ? null : TextOverflow.ellipsis,
            )),
        ],
        onChanged: busy ? null : onChanged,
      );
      if (!wrapMetadata) return field;
      return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text(title, style: Theme.of(context).textTheme.labelLarge),
        const SizedBox(height: 6),
        Semantics(label: title, child: field),
      ]);
    }

    Widget location(String? current, String title, ValueChanged<String?> onChanged) => metadataPicker(
      (title, current), title, current ?? '',
      [('', 'Không gắn địa điểm'), for (final place in state.places) (place.id, place.name)],
      (id) => onChanged(id?.isEmpty == true ? null : id),
    );

    final mediaPanel = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        OutlinedButton.icon(
          onPressed: busy || _reading || _media.length >= 10 ? null : _pick,
          icon: const Icon(Icons.add_photo_alternate_outlined),
          label: Text(
            _reading ? 'Đang đọc tệp…' : 'Chọn ảnh hoặc video từ thiết bị',
          ),
        ),
        if (_media.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 12),
            child: Text(
              'Bạn có thể đăng tối đa 10 tệp hoặc chỉ viết nội dung.',
            ),
          ),
        for (var index = 0; index < _media.length; index++)
          Padding(
            padding: const EdgeInsets.only(top: 14),
            child: Column(
              key: ObjectKey(_media[index]),
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(V7Radius.md),
                  child: AspectRatio(
                    aspectRatio: 1.55,
                    child: _draftMedia(_media[index], play: true),
                  ),
                ),
                Row(
                  children: [
                    Expanded(child: Text('Tệp ${index + 1}')),
                    IconButton(
                      tooltip: 'Đưa lên trước',
                      onPressed: busy || index == 0
                          ? null
                          : () => _change(
                              () => _media.insert(
                                index - 1,
                                _media.removeAt(index),
                              ),
                            ),
                      icon: const Icon(Icons.arrow_upward_rounded),
                    ),
                    IconButton(
                      tooltip: 'Đưa xuống sau',
                      onPressed: busy || index + 1 == _media.length
                          ? null
                          : () => _change(
                              () => _media.insert(
                                index + 1,
                                _media.removeAt(index),
                              ),
                            ),
                      icon: const Icon(Icons.arrow_downward_rounded),
                    ),
                    if (!_media[index].isVideo)
                      IconButton(
                        tooltip: 'Cắt ảnh',
                        onPressed: busy ? null : () => _crop(_media[index]),
                        icon: const Icon(Icons.crop_rounded),
                      ),
                    IconButton(
                      tooltip: 'Bỏ tệp',
                      onPressed: busy
                          ? null
                          : () => _change(() => _media.removeAt(index)),
                      icon: const Icon(Icons.close_rounded),
                    ),
                  ],
                ),
                location(
                  _media[index].placeId,
                  'Địa điểm tệp ${index + 1}',
                  (id) => _change(
                    () => _media[index] = _media[index].withPlace(
                      id == null ? null : state.placeById(id),
                    ),
                  ),
                ),
              ],
            ),
          ),
      ],
    );

    final attachments = [
      for (final item in state.publications)
        if (state.canViewPublication(item) &&
            item.audience == V7Audience.public)
          ('publication:${item.id}', item.title),
      for (final item in state.guides)
        if (item.audience == V7Audience.public && state.canViewGuide(item))
          ('guide:${item.id}', item.title),
    ];
    final attachmentUnavailable =
        _attachment != null &&
        !attachments.any((item) => item.$1 == _attachment);
    final meta = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        TextField(
          autofillHints: null,
          controller: _caption,
          readOnly: busy,
          minLines: 4,
          maxLines: 8,
          maxLength: 2200,
          decoration: const InputDecoration(
            labelText: 'Nội dung bài viết',
            hintText:
                'Chia sẻ trải nghiệm, dùng @ để nhắc tên và # để thêm chủ đề.',
            alignLabelWithHint: true,
          ),
        ),
        location(
          _placeId,
          'Địa điểm bài viết',
          (id) => _change(() => _placeId = id),
        ),
        const SizedBox(height: 12),
        metadataPicker(
          (_attachment, attachmentUnavailable), 'Đính kèm lịch trình hoặc cẩm nang',
          attachmentUnavailable ? '' : _attachment ?? '',
          [('', 'Không đính kèm'), ...attachments],
          (id) => _change(() => _attachment = id?.isEmpty == true ? null : id),
        ),
        if (attachmentUnavailable) ...[
          Semantics(
            liveRegion: true,
            child: const Text('Đính kèm trong bản nháp không còn khả dụng.'),
          ),
          Align(
            alignment: Alignment.centerLeft,
            child: TextButton(
              onPressed: busy ? null : () => _change(() => _attachment = null),
              child: const Text('Gỡ đính kèm'),
            ),
          ),
        ],
        const SizedBox(height: 12),
        metadataPicker(
          _audience, 'Đối tượng', _audience,
          [
            for (final audience in [
              V7Audience.public,
              V7Audience.followers,
              V7Audience.privateOnly,
            ])
              (audience, _audienceLabel(audience)),
          ],
          (item) => _change(() => _audience = item ?? V7Audience.public),
        ),
        const SizedBox(height: 12),
        Text('Gắn người', style: Theme.of(context).textTheme.labelLarge),
        const SizedBox(height: 6),
        Wrap(
          spacing: 6,
          runSpacing: 4,
          children: [
            for (final person in state.users.where(
              (item) =>
                  item.id != state.currentUserId &&
                  !item.isModerator &&
                  !state.hasBlockWith(item.id),
            ))
              FilterChip(
                label: Text('@${person.handle}'),
                selected: _tags.contains(person.handle),
                onSelected: busy
                    ? null
                    : (value) => _change(() {
                        if (value) {
                          _tags.add(person.handle);
                        } else {
                          _tags.remove(person.handle);
                        }
                      }),
              ),
          ],
        ),
      ],
    );
    final header = Row(
      children: [
        IconButton(
          tooltip: 'Quay lại Cộng đồng',
          onPressed: () => context.go('/community'),
          icon: Icon(phone ? Icons.close_rounded : Icons.arrow_back_rounded),
        ),
        Expanded(
          child: Text(
            'Bài viết mới',
            style: Theme.of(context).textTheme.titleLarge,
          ),
        ),
      ],
    );
    final actions = Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (_error case final error?)
          Text(error, style: TextStyle(color: c.danger)),
        if (_progress case final progress?) ...[
          const Text('Đang mô phỏng chuẩn bị bài viết trên thiết bị…'),
          const SizedBox(height: 6),
          LinearProgressIndicator(value: progress),
        ],
        Wrap(
          alignment: WrapAlignment.end,
          spacing: 10,
          runSpacing: 8,
          children: [
            if (busy)
              OutlinedButton(
                onPressed: () {
                  _upload?.cancel();
                  setState(() => _progress = null);
                },
                child: const Text('Huỷ đăng'),
              )
            else ...[
              OutlinedButton(
                onPressed: _canPublish && !state.isGuest
                    ? () {
                        final id = _saveV7Draft(
                          ref.read(v7StateProvider.notifier),
                          _snapshot(),
                        );
                        if (id != null) {
                          _draftId = id;
                          _session.composerWorking = null;
                        }
                      }
                    : null,
                child: const Text('Lưu nháp'),
              ),
              FilledButton(
                onPressed: _canPublish && !attachmentUnavailable
                    ? _preview
                    : null,
                child: Text(_error == null ? 'Xem trước' : 'Thử đăng lại'),
              ),
            ],
          ],
        ),
      ],
    );
    final form = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (!phone) header,
        if (state.currentUserDrafts.isNotEmpty)
          Wrap(
            spacing: 8,
            children: [
              for (final draft in state.currentUserDrafts)
                ActionChip(
                  avatar: const Icon(Icons.drafts_outlined, size: 16),
                  label: Text(
                    draft.caption.isEmpty
                        ? 'Nháp có tệp đính kèm'
                        : draft.caption,
                    maxLines: wrapMetadata ? 3 : 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  onPressed: busy
                      ? null
                      : () async {
                          if (_session.composerWorking != null &&
                              !await confirmV7ComposerExit(context)) {
                            return;
                          }
                          if (mounted &&
                              draft.ownerId ==
                                  ref.read(v7StateProvider).currentUserId) {
                            _load(draft);
                          }
                        },
                ),
            ],
          ),
        const SizedBox(height: 20),
        if (!phone)
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(child: mediaPanel),
              const SizedBox(width: 24),
              Expanded(child: meta),
            ],
          )
        else ...[
          mediaPanel,
          const SizedBox(height: 16),
          meta,
        ],
        if (!phone) ...[const SizedBox(height: 20), actions],
      ],
    );
    return SafeArea(
      child: Column(
        children: [
          if (phone) Material(color: c.surface, child: header),
          Expanded(
            child: SingleChildScrollView(
              padding: EdgeInsets.all(phone ? 12 : 16),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 1080),
                  child: phone ? form : V7SurfaceCard(child: form),
                ),
              ),
            ),
          ),
          if (phone)
            DecoratedBox(
              decoration: BoxDecoration(
                color: c.surface,
                border: Border(top: BorderSide(color: c.border)),
              ),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(12, 8, 12, 10),
                child: actions,
              ),
            ),
        ],
      ),
    );
  }
}

String _audienceLabel(V7Audience audience) => switch (audience) {
  V7Audience.public => 'Công khai',
  V7Audience.followers => 'Người theo dõi',
  V7Audience.linkOnly => 'Ai có liên kết',
  V7Audience.privateOnly => 'Chỉ mình tôi',
};

Widget _draftMedia(
  V7PostMedia media, {
  bool play = false,
  BoxFit fit = BoxFit.cover,
}) {
  final bytes = media.localBytes;
  if (bytes != null && media.isVideo) {
    return play
        ? TravelVideo(
            bytes,
            key: ObjectKey(bytes),
            contentType: media.contentType!,
          )
        : const ColoredBox(
            color: Colors.black87,
            child: Center(
              child: Icon(
                Icons.play_circle_outline,
                color: Colors.white,
                size: 38,
              ),
            ),
          );
  }
  if (bytes != null) {
    return Image.memory(
      bytes,
      fit: fit,
      errorBuilder: (_, _, _) =>
          const V7MediaImage(assetPath: '', isMissing: true),
    );
  }
  return V7MediaImage(
    assetPath: media.assetPath,
    isMissing: media.isMissing,
    fit: fit,
    semanticsLabel: media.caption.isEmpty ? media.placeName : media.caption,
  );
}
