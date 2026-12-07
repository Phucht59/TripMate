import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/afterglow.dart';
import '../../app/afterglow_language.dart';
import '../../app/design.dart';
import '../discovery/repository.dart';
import '../discovery/views.dart';
import '../trips/editing.dart';
import '../trips/repository.dart';
import '../trips/unload_guard.dart';
import 'media_gallery.dart';
import 'media_repository.dart';
import 'media_selection.dart';
import 'repository.dart';

Future<bool?> composePost(
  BuildContext context,
  SocialRepository social,
  DiscoveryRepository discovery,
  TripRepository trips, {
  ContentCard? existing,
  TripPlan? source,
  bool photoComposer = false,
  void Function(String audience)? onPublished,
}) => Navigator.of(context, rootNavigator: true).push<bool>(
  MaterialPageRoute(
    fullscreenDialog: true,
    builder: (_) => _Composer(
      social,
      discovery,
      trips,
      existing,
      source,
      photoComposer,
      onPublished,
    ),
  ),
);

class _Composer extends ConsumerStatefulWidget {
  const _Composer(
    this.social,
    this.discovery,
    this.trips,
    this.existing,
    this.source,
    this.photoComposer,
    this.onPublished,
  );
  final SocialRepository social;
  final DiscoveryRepository discovery;
  final TripRepository trips;
  final ContentCard? existing;
  final TripPlan? source;
  final bool photoComposer;
  final void Function(String audience)? onPublished;

  @override
  ConsumerState<_Composer> createState() => _ComposerState();
}

class _ComposerState extends ConsumerState<_Composer> {
  late final title = TextEditingController(text: widget.existing?.title);
  late final body = TextEditingController(
    text: widget.existing?.data['body'] as String?,
  );
  late String? image = widget.existing?.image;
  late ContentRef? attachment = initialAttachment();
  late TripPlan? source = widget.source;
  late String audience = widget.existing?.data['audience'] == 'private'
      ? 'private'
      : 'members';
  final selected = <String>[];
  late Future<Catalog> catalog = widget.discovery.catalog();
  Data? preview;
  SocialCommand? pending;
  bool busy = false;
  bool uploading = false;
  int imported = 0;
  late final uploadScope = AfterglowMedia.newUploadScope();
  late final uploads = readUploadedPhotos(widget.existing?.data['media']);
  bool acknowledged = false;
  bool removePreviousTemplate = false;
  bool leaveAfterCancel = false;
  bool checkingDraft = false;
  int? draftRevision;
  bool hasSavedDraft = false;
  late String _cleanDraft;
  bool _confirmingClose = false;
  bool _sessionExpired = false;
  String? feedback;
  String? titleError;
  String? bodyError;
  late final TripUnloadGuard _unloadGuard;

  bool get canSaveDraft =>
      afterglowEnabled &&
      widget.existing == null &&
      widget.social is FirestoreSocial;

  @override
  void initState() {
    super.initState();
    _cleanDraft = _draftSnapshot();
    _unloadGuard = TripUnloadGuard(
      () =>
          mounted &&
          !_sessionExpired &&
          (busy ||
              uploading ||
              pending != null ||
              preview != null ||
              _cleanDraft != _draftSnapshot()),
    );
    if (canSaveDraft) _readDraft();
  }

  Future<void> _readDraft() async {
    setState(() => checkingDraft = true);
    try {
      final saved = await (widget.social as FirestoreSocial).storyDraft();
      if (!mounted) return;
      setState(() {
        draftRevision = saved?['revision'] as int? ?? 0;
        hasSavedDraft = saved?['draft'] is Map;
      });
    } catch (_) {
      if (mounted) setState(() => draftRevision = null);
    } finally {
      if (mounted) setState(() => checkingDraft = false);
    }
  }

  Future<void> restoreDraft() async {
    final current = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(afterglowText(context, 'Open saved draft?')),
        content: Text(
          afterglowText(
            context,
            'The saved draft will replace the fields in this editor.',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text(afterglowText(context, 'Keep editing')),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: Text(afterglowText(context, 'Open draft')),
          ),
        ],
      ),
    );
    if (!mounted || current != true) return;
    setState(() => busy = true);
    try {
      final saved = await (widget.social as FirestoreSocial).storyDraft();
      final draft = (saved?['draft'] as Map?)?.cast<String, dynamic>();
      if (draft == null) throw StateError('Saved draft unavailable');
      final trip = (draft['trip'] as Map?)?.cast<String, dynamic>();
      TripPlan? plan;
      if (trip != null) {
        try {
          final candidate = await widget.trips.read(trip['id'] as String);
          if (candidate?.trip.revision == trip['revision']) plan = candidate;
        } catch (_) {
          // Keep the saved text when the trip cannot be restored.
        }
      }
      if (!mounted) return;
      final expired =
          (saved?['mediaExpiresAt'] as int? ?? 0) <=
          DateTime.now().millisecondsSinceEpoch;
      setState(() {
        title.text = draft['title'] as String;
        body.text = draft['body'] as String;
        audience = draft['audience'] == 'private' ? 'private' : 'members';
        image = draft['image'] as String?;
        attachment = draft['attachment'] is Map
            ? ContentRef.fromAttachment(
                (draft['attachment'] as Map).cast<String, dynamic>(),
              )
            : null;
        source = plan;
        selected
          ..clear()
          ..addAll(
            plan == null ? const [] : (trip!['items'] as List).cast<String>(),
          );
        uploads
          ..clear()
          ..addAll(
            expired ? const [] : readUploadedPhotos(saved?['mediaPreviews']),
          );
        draftRevision = saved?['revision'] as int;
        _cleanDraft = _draftSnapshot();
        feedback = trip != null && plan == null
            ? 'Draft restored. Select an itinerary again because the original is unavailable or changed.'
            : expired && draft['media'] is List
            ? 'Draft restored. Add media again because its private storage period ended.'
            : 'Saved draft opened.';
      });
    } catch (_) {
      if (mounted) {
        setState(
          () => feedback =
              'Saved draft unavailable. Check the connection and retry.',
        );
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> discardSavedDraft() async {
    final revision = draftRevision;
    if (revision == null) return;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(afterglowText(context, 'Discard saved draft?')),
        content: Text(
          afterglowText(
            context,
            'This removes the saved copy from your account. You can keep editing the current fields.',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text(afterglowText(context, 'Keep draft')),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: Text(afterglowText(context, 'Discard saved copy')),
          ),
        ],
      ),
    );
    if (!mounted || confirmed != true) return;
    await send(
      widget.social.begin('discard-story-draft', {'expected': revision}),
    );
  }

  ContentRef? initialAttachment() {
    final row = widget.existing?.data['attachment'];
    return row is Map
        ? ContentRef.fromAttachment(row.cast<String, dynamic>())
        : null;
  }

  @override
  void dispose() {
    _unloadGuard.dispose();
    title.dispose();
    body.dispose();
    super.dispose();
  }

  Future<void> send(SocialCommand command) async {
    final savedSnapshot = command.kind == 'save-story-draft'
        ? _draftSnapshot(omitUnselectedSource: true)
        : null;
    setState(() {
      pending = command;
      busy = true;
      feedback = null;
    });
    final result = await widget.social.submit(command);
    if (!mounted) return;
    if (_sessionExpired ||
        ref.read(discoveryProvider) != widget.discovery ||
        ref.read(socialProvider) != widget.social) {
      setState(() => _sessionExpired = true);
      return;
    }
    if (result['status'] == 'confirmed') {
      widget.onPublished?.call(audience);
      Navigator.of(context).pop(true);
      return;
    }
    if (result['status'] == 'canceled' && leaveAfterCancel) {
      Navigator.of(context).pop(false);
      return;
    }
    setState(() {
      busy = false;
      if (result['status'] == 'draft-saved') {
        draftRevision = result['revision'] as int;
        hasSavedDraft = command.kind == 'save-story-draft';
        final sourceNotSaved =
            hasSavedDraft && source != null && selected.isEmpty;
        _cleanDraft = hasSavedDraft ? savedSnapshot! : '';
        feedback = sourceNotSaved
            ? 'Private draft saved. Choose stops to retain the source trip in the saved draft.'
            : hasSavedDraft
            ? 'Private draft saved.'
            : 'Saved copy discarded.';
        pending = null;
      } else if (result['status'] == 'ready') {
        preview = {...result, 'previewId': command.id};
        acknowledged = false;
        pending = null;
      } else if (result['status'] == 'unknown') {
        feedback =
            'Result unconfirmed. Check the same request before trying another.';
      } else {
        if (result['status'] != 'canceled') {
          feedback =
              command.kind.endsWith('story-draft') &&
                  result['code'] == 'conflict'
              ? 'The saved copy changed. Reopen the editor and load the current draft before replacing it.'
              : publicationMessage(result['code']);
        }
        preview = null;
        pending = null;
      }
    });
  }

  void cancel({required bool leave}) {
    final reviewed = preview;
    if (reviewed == null) {
      if (leave) Navigator.of(context).pop(false);
      return;
    }
    leaveAfterCancel = leave;
    send(
      widget.social.begin('cancel', {
        'preview': reviewed['previewId'],
        'digest': reviewed['digest'],
      }),
    );
  }

  Future<void> closeEditor() async {
    if (busy || uploading || pending != null || _confirmingClose) return;
    if (afterglowEnabled && _cleanDraft != _draftSnapshot()) {
      _confirmingClose = true;
      final result = await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          title: Text(afterglowText(context, 'Close with unsaved changes?')),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: Text(afterglowText(context, 'Keep editing')),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(context, true),
              child: Text(afterglowText(context, 'Close editor')),
            ),
          ],
        ),
      );
      _confirmingClose = false;
      if (!mounted || result != true) return;
    }
    cancel(leave: true);
  }

  void review() {
    if (uploading) return;
    if (widget.photoComposer && uploads.isEmpty) {
      setState(
        () => feedback = afterglowVideoEnabled
            ? 'Add a photo or video before reviewing your story.'
            : 'Add a photo before reviewing your story.',
      );
      return;
    }
    if (title.text.trim().isEmpty || body.text.trim().isEmpty) {
      setState(() {
        titleError = title.text.trim().isEmpty
            ? 'Enter a title for your story.'
            : null;
        bodyError = body.text.trim().isEmpty
            ? 'Write your travel story before previewing.'
            : null;
        feedback = 'Enter a title and original travel text.';
      });
      return;
    }
    setState(() {
      titleError = null;
      bodyError = null;
    });
    if (widget.existing?.data['templateKey'] != null &&
        selected.isEmpty &&
        !removePreviousTemplate) {
      setState(
        () => feedback = 'Select a new itinerary or confirm removal of the previous attachment.',
      );
      return;
    }
    send(widget.social.begin('preview', draftData()));
  }

  Data draftData() => {
    'post': widget.existing?.ref.id,
    'base': widget.existing?.data['version'],
    'title': title.text.trim(),
    'body': body.text.trim(),
    if (widget.social is FirestoreSocial) 'audience': audience,
    'image': uploads.isEmpty ? image : null,
    if (uploads.isNotEmpty) 'media': uploads.map((photo) => photo.id).toList(),
    'attachment': attachment == null
        ? null
        : {
            'kind': attachment!.kind.name,
            'id': attachment!.id,
            'version': attachment!.version,
          },
    'trip': source == null || selected.isEmpty
        ? null
        : {
            'id': source!.trip.id,
            'revision': source!.trip.revision,
            'items': List.of(selected),
          },
  };

  String _draftSnapshot({bool omitUnselectedSource = false}) => jsonEncode({
    ...draftData(),
    'title': title.text,
    'body': body.text,
    'selectedSource':
        source == null || (omitUnselectedSource && selected.isEmpty)
        ? null
        : {'id': source!.trip.id, 'revision': source!.trip.revision},
    'removePreviousTemplate': removePreviousTemplate,
  });

  Future<void> _importPhotos() async {
    if (uploading || uploads.length >= AfterglowMedia.maxPhotos) return;
    setState(() {
      uploading = true;
      imported = 0;
      feedback = null;
    });
    try {
      final media = ref.read(afterglowMediaProvider);
      if (media == null) {
        throw const MediaFailure('Media upload is unavailable.');
      }
      final files = await choosePhotos(
        AfterglowMedia.maxPhotos - uploads.length,
      );
      for (final file in files) {
        if (!mounted) return;
        final photo = await media.upload(file, uploadScope);
        if (!mounted) return;
        setState(() {
          if (!uploads.any((item) => item.id == photo.id)) uploads.add(photo);
          imported++;
        });
      }
    } catch (error) {
      if (mounted) {
        setState(
          () => feedback = error is MediaFailure
              ? error.message
              : 'Upload was interrupted. Choose the remaining files to retry.',
        );
      }
    } finally {
      if (mounted) setState(() => uploading = false);
    }
  }

  Future<void> chooseTrip() async {
    final plan = await showDialog<TripPlan>(
      context: context,
      builder: (_) => _SourcePicker(widget.trips),
    );
    if (plan == null || !mounted) return;
    setState(() {
      source = plan;
      selected.clear();
    });
  }

  Widget mediaActions(UploadedPhoto item, int index) {
    void moveTo(int destination) => setState(() {
      uploads.insert(destination, uploads.removeAt(index));
    });
    final label =
        '${afterglowText(context, item.video ? 'Video' : 'Photo')} ${index + 1}';
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Flexible(
          child: Text(
            index == 0 ? '$label · ${afterglowText(context, 'Cover')}' : label,
            overflow: TextOverflow.ellipsis,
          ),
        ),
        MenuAnchor(
          menuChildren: [
            if (index > 0) ...[
              MenuItemButton(
                onPressed: () => moveTo(0),
                child: Text(afterglowText(context, 'Use as cover')),
              ),
              MenuItemButton(
                onPressed: () => moveTo(index - 1),
                child: Text(afterglowText(context, 'Move earlier')),
              ),
            ],
            if (index < uploads.length - 1)
              MenuItemButton(
                onPressed: () => moveTo(index + 1),
                child: Text(afterglowText(context, 'Move later')),
              ),
            MenuItemButton(
              onPressed: () => setState(() => uploads.removeAt(index)),
              child: Text(
                afterglowText(
                  context,
                  item.video ? 'Remove video' : 'Remove photo',
                ),
              ),
            ),
          ],
          builder: (context, controller, _) => IconButton(
            tooltip: afterglowVietnamese(context)
                ? 'Tùy chọn $label'
                : '$label options',
            onPressed: uploading
                ? null
                : () {
                    if (controller.isOpen) {
                      controller.close();
                    } else {
                      controller.open();
                    }
                  },
            icon: const Icon(Icons.more_horiz),
          ),
        ),
      ],
    );
  }

  Widget mediaImportButton() => OutlinedButton.icon(
    onPressed: uploading || uploads.length >= AfterglowMedia.maxPhotos
        ? null
        : _importPhotos,
    icon: const Icon(Icons.add_a_photo_outlined),
    label: Text(
      uploading
          ? '${afterglowText(context, 'Processing media')}… $imported ${afterglowText(context, 'confirmed')}'
          : afterglowText(
              context,
              afterglowVideoEnabled ? 'Add photos or videos' : 'Add photos',
            ),
    ),
  );

  @override
  Widget build(BuildContext context) {
    if (ref.watch(discoveryProvider) != widget.discovery ||
        ref.watch(socialProvider) != widget.social) {
      _sessionExpired = true;
    }
    if (_sessionExpired) {
      return Scaffold(
        appBar: AppBar(title: Text(afterglowText(context, 'Session changed'))),
        body: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                afterglowText(
                  context,
                  'This editor belongs to a previous session. Close it to continue.',
                ),
              ),
              const SizedBox(height: 16),
              FilledButton(
                onPressed: () => Navigator.of(context).pop(false),
                child: Text(afterglowText(context, 'Close editor')),
              ),
            ],
          ),
        ),
      );
    }
    return PopScope(
      canPop:
          !afterglowEnabled &&
          !busy &&
          !uploading &&
          pending == null &&
          preview == null,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop && afterglowEnabled) closeEditor();
      },
      child: Scaffold(
        appBar: AppBar(
          leading: IconButton(
            tooltip: afterglowText(context, 'Cancel draft'),
            onPressed: busy || uploading || pending != null
                ? null
                : closeEditor,
            icon: const Icon(Icons.close),
          ),
          title: Text(
            afterglowText(
              context,
              widget.photoComposer
                  ? (afterglowVideoEnabled
                        ? 'New photo or video story'
                        : 'New photo story')
                  : widget.existing == null
                  ? 'New travel story'
                  : 'Edit travel story',
            ),
          ),
        ),
        body: PageFrame(
          maxWidth: afterglowEnabled ? AfterglowLayout.maxContentWidth : 820,
          children: [
            if (feedback != null) ...[
              Semantics(
                liveRegion: true,
                child: Text(afterglowText(context, feedback!)),
              ),
              const SizedBox(height: 12),
            ],
            if (busy)
              loadingContent()
            else if (pending case final retry?)
              FilledButton(
                onPressed: () => send(retry),
                child: Text(afterglowText(context, 'Check same request')),
              )
            else if (preview case final data?)
              ...previewPanel(data)
            else if (afterglowEnabled)
              LayoutBuilder(
                builder: (context, constraints) {
                  if (constraints.maxWidth < 860) {
                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: editor(),
                    );
                  }
                  final colors = Theme.of(context).colorScheme;
                  final vi = afterglowVietnamese(context);
                  return Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        flex: 800,
                        child: EditorialPanel(
                          padding: const EdgeInsets.all(24),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: editor(includeActions: false),
                          ),
                        ),
                      ),
                      const SizedBox(width: 42),
                      Expanded(
                        flex: 374,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Text(
                              vi ? 'Trước khi đăng' : 'Before you publish',
                              style: Theme.of(context).textTheme.headlineSmall,
                            ),
                            const SizedBox(height: 8),
                            Text(
                              vi
                                  ? 'Kiểm tra đối tượng được xem, nội dung và địa điểm đính kèm. Lưu bản nháp nếu chưa sẵn sàng.'
                                  : 'Review your audience, story details, and eligible attachments. Save a private draft anytime.',
                              style: Theme.of(context).textTheme.bodyMedium
                                  ?.copyWith(color: colors.onSurfaceVariant),
                            ),
                            const SizedBox(height: 20),
                            _composerActionButtons(expandPrimary: true),
                            if (widget.social is FirestoreSocial) ...[
                              const SizedBox(height: 20),
                              EditorialPanel(
                                padding: const EdgeInsets.all(18),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      vi
                                          ? 'Đối tượng được xem'
                                          : 'Who can see this',
                                      style: Theme.of(
                                        context,
                                      ).textTheme.titleMedium,
                                    ),
                                    const SizedBox(height: 10),
                                    for (final option in [
                                      'members',
                                      'private',
                                    ]) ...[
                                      ListTile(
                                        contentPadding: EdgeInsets.zero,
                                        dense: true,
                                        leading: CircleAvatar(
                                          radius: 18,
                                          backgroundColor:
                                              colors.secondaryContainer,
                                          foregroundColor: colors.primary,
                                          child: Icon(
                                            option == 'members'
                                                ? Icons.public_outlined
                                                : Icons.lock_outline,
                                            size: 18,
                                          ),
                                        ),
                                        title: Text(
                                          afterglowText(
                                            context,
                                            option == 'members'
                                                ? 'Sandbox members'
                                                : 'Only me',
                                          ),
                                          style: const TextStyle(
                                            fontWeight: FontWeight.w600,
                                          ),
                                        ),
                                        subtitle: Text(
                                          option == 'members'
                                              ? (vi
                                                    ? 'Theo quyền hiện tại'
                                                    : 'Visible to sandbox members')
                                              : (vi
                                                    ? 'Chỉ mình tôi'
                                                    : 'Private to your account'),
                                          style: Theme.of(
                                            context,
                                          ).textTheme.bodySmall,
                                        ),
                                        trailing: audience == option
                                            ? Icon(
                                                Icons.check,
                                                color: colors.primary,
                                                size: 18,
                                              )
                                            : null,
                                        onTap: () =>
                                            setState(() => audience = option),
                                      ),
                                    ],
                                  ],
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ],
                  );
                },
              )
            else
              ...editor(),
          ],
        ),
      ),
    );
  }

  Widget _composerActionButtons({bool expandPrimary = false}) {
    final saveBtn = canSaveDraft
        ? (!checkingDraft && draftRevision == null
              ? OutlinedButton(
                  onPressed: _readDraft,
                  child: Text(afterglowText(context, 'Check saved draft')),
                )
              : OutlinedButton(
                  onPressed: uploading || checkingDraft
                      ? null
                      : () => send(
                          widget.social.begin('save-story-draft', {
                            'expected': draftRevision,
                            'draft': draftData(),
                          }),
                        ),
                  child: Text(afterglowText(context, 'Save draft')),
                ))
        : null;
    final previewBtn = FilledButton(
      onPressed: uploading ? null : review,
      child: Text(
        afterglowText(
          context,
          audience == 'private'
              ? 'Preview private story'
              : 'Preview for members',
        ),
      ),
    );
    if (expandPrimary) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          previewBtn,
          if (saveBtn != null) ...[const SizedBox(height: 10), saveBtn],
        ],
      );
    }
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [?saveBtn, previewBtn],
    );
  }

  List<Widget> editor({bool includeActions = true}) {
    final colors = Theme.of(context).colorScheme;
    final vi = afterglowVietnamese(context);
    final profileHandle = widget.discovery.profileId;
    final initials = profileHandle.isEmpty
        ? 'TM'
        : profileHandle.substring(0, profileHandle.length >= 2 ? 2 : 1).toUpperCase();
    return [
    Row(
      children: [
        CircleAvatar(
          radius: 20,
          backgroundColor: colors.secondaryContainer,
          foregroundColor: colors.primary,
          child: Text(
            initials,
            style: Theme.of(context).textTheme.labelLarge?.copyWith(
              fontWeight: FontWeight.w700,
              color: colors.primary,
            ),
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Flexible(
                    child: Text(
                      afterglowText(
                        context,
                        widget.photoComposer
                            ? 'Share a travel moment'
                            : 'Private draft',
                      ),
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  if (widget.photoComposer) ...[
                    const SizedBox(width: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 2,
                      ),
                      decoration: BoxDecoration(
                        color: colors.secondaryContainer,
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        vi ? 'KHOẢNH KHẮC' : 'MOMENT',
                        style: Theme.of(context).textTheme.labelSmall?.copyWith(
                          color: colors.primary,
                          fontWeight: FontWeight.w700,
                          letterSpacing: 0.4,
                        ),
                      ),
                    ),
                  ],
                ],
              ),
              Text(
                '@$profileHandle · ${afterglowText(context, audience == 'members' ? 'Sandbox members' : 'Only me')}',
                style: Theme.of(context).textTheme.bodySmall?.copyWith(
                  color: colors.onSurfaceVariant,
                ),
              ),
            ],
          ),
        ),
      ],
    ),
    if (includeActions && afterglowEnabled && widget.social is FirestoreSocial)
      Padding(
        padding: const EdgeInsets.only(top: 12),
        child: Align(
          alignment: Alignment.centerLeft,
          child: MenuAnchor(
            menuChildren: [
              for (final option in ['members', 'private'])
                MenuItemButton(
                  leadingIcon: Icon(
                    option == 'members'
                        ? Icons.people_outline
                        : Icons.lock_outline,
                  ),
                  trailingIcon: audience == option
                      ? const Icon(Icons.check)
                      : null,
                  onPressed: () => setState(() => audience = option),
                  child: Text(
                    afterglowText(
                      context,
                      option == 'members' ? 'Sandbox members' : 'Only me',
                    ),
                  ),
                ),
            ],
            builder: (context, controller, _) => OutlinedButton.icon(
              onPressed: () =>
                  controller.isOpen ? controller.close() : controller.open(),
              icon: Icon(
                audience == 'members'
                    ? Icons.people_outline
                    : Icons.lock_outline,
              ),
              label: Text(
                afterglowText(
                  context,
                  audience == 'members'
                      ? 'Audience: Sandbox members'
                      : 'Audience: Only me',
                ),
              ),
            ),
          ),
        ),
      ),
    if (hasSavedDraft)
      Padding(
        padding: const EdgeInsets.only(top: 8),
        child: Wrap(
          spacing: 8,
          children: [
            TextButton(
              onPressed: uploading ? null : restoreDraft,
              child: Text(afterglowText(context, 'Restore saved draft')),
            ),
            TextButton(
              onPressed: uploading ? null : discardSavedDraft,
              child: Text(afterglowText(context, 'Discard saved draft')),
            ),
          ],
        ),
      ),
    if (afterglowMediaEnabled) ...[
      const SizedBox(height: 16),
      if (afterglowEnabled && uploads.isEmpty)
        Container(
          width: double.infinity,
          padding: const EdgeInsets.symmetric(vertical: 28, horizontal: 20),
          decoration: BoxDecoration(
            color: colors.surfaceContainerLow,
            border: Border.all(color: colors.outlineVariant),
            borderRadius: BorderRadius.circular(18),
          ),
          child: Column(
            children: [
              Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(
                  color: colors.secondaryContainer,
                  shape: BoxShape.circle,
                ),
                child: Icon(
                  Icons.add_photo_alternate_outlined,
                  color: colors.primary,
                  size: 24,
                ),
              ),
              const SizedBox(height: 12),
              Text(
                afterglowText(context, 'Start with your media'),
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                afterglowText(
                  context,
                  'Choose photos or videos to share your story.',
                ),
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.bodySmall?.copyWith(
                  color: colors.onSurfaceVariant,
                ),
              ),
              const SizedBox(height: 14),
              mediaImportButton(),
              if (uploading) ...[
                const SizedBox(height: 14),
                const LinearProgressIndicator(),
              ],
            ],
          ),
        )
      else ...[
        Row(
          children: [
            Text(
              vi
                  ? 'Hình ảnh & video (${uploads.length}/4)'
                  : 'Media (${uploads.length}/4)',
              style: Theme.of(context).textTheme.titleSmall?.copyWith(
                fontWeight: FontWeight.w700,
              ),
            ),
            const Spacer(),
            mediaImportButton(),
          ],
        ),
        if (uploading) ...[
          const SizedBox(height: 8),
          const LinearProgressIndicator(),
        ],
        const SizedBox(height: 10),
        LayoutBuilder(
          builder: (context, constraints) {
            final count = uploads.length;
            final single = count == 1;
            final cardWidth = single
                ? constraints.maxWidth
                : ((constraints.maxWidth - 12) / 2).clamp(140.0, 380.0);
            final photoHeight = single
                ? (constraints.maxWidth < 420 ? 200.0 : 260.0)
                : (count == 2 ? 196.0 : 168.0);
            return Wrap(
              spacing: 12,
              runSpacing: 12,
              children: [
                for (final (index, photo) in uploads.indexed)
                  Container(
                    key: ValueKey(photo.id),
                    width: cardWidth,
                    decoration: BoxDecoration(
                      color: colors.surfaceContainerLow,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: colors.outlineVariant),
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Stack(
                          children: [
                            StoryPhoto(
                              photo,
                              height: photoHeight,
                              thumbnail: !single,
                              key: ValueKey(photo.id),
                            ),
                            Positioned(
                              left: 10,
                              top: 10,
                              child: Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 9,
                                  vertical: 4,
                                ),
                                decoration: BoxDecoration(
                                  color: Colors.black.withValues(alpha: 0.64),
                                  borderRadius: BorderRadius.circular(999),
                                ),
                                child: Text(
                                  index == 0
                                      ? (vi ? '1 · Ảnh bìa' : '1 · Cover')
                                      : '${index + 1}',
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 11,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                        Padding(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 4,
                          ),
                          child: mediaActions(photo, index),
                        ),
                      ],
                    ),
                  ),
              ],
            );
          },
        ),
      ],
      const SizedBox(height: 8),
      Text(
        afterglowText(
          context,
          afterglowVideoEnabled
              ? 'Up to four files. JPEG, PNG or WebP photos up to 10 MB. MP4 or WebM clips up to 30 seconds and 32 MB.'
              : 'Up to four JPEG, PNG or WebP photos, 10 MB each. Video upload is unavailable.',
        ),
        style: Theme.of(context).textTheme.bodySmall?.copyWith(
          color: colors.onSurfaceVariant,
        ),
      ),
    ],
    const SizedBox(height: 16),
    Text(
      afterglowText(context, 'Post title'),
      style: Theme.of(context).textTheme.labelMedium?.copyWith(
        color: colors.onSurfaceVariant,
        fontWeight: FontWeight.w600,
      ),
    ),
    const SizedBox(height: 6),
    Semantics(
      label: afterglowText(context, 'Post title'),
      child: TextField(
        controller: title,
        maxLength: 120,
        onChanged: (_) {
          if (titleError != null) setState(() => titleError = null);
        },
        decoration: InputDecoration(
          hintText: afterglowText(context, 'Post title'),
          errorText: titleError == null
              ? null
              : afterglowText(context, titleError!),
        ),
      ),
    ),
    const SizedBox(height: 12),
    Text(
      afterglowText(context, 'Travel story'),
      style: Theme.of(context).textTheme.labelMedium?.copyWith(
        color: colors.onSurfaceVariant,
        fontWeight: FontWeight.w600,
      ),
    ),
    const SizedBox(height: 6),
    Semantics(
      label: afterglowText(context, 'Travel story'),
      child: TextField(
        controller: body,
        maxLength: 1800,
        minLines: 4,
        maxLines: 8,
        onChanged: (_) {
          if (bodyError != null) setState(() => bodyError = null);
        },
        decoration: InputDecoration(
          hintText: afterglowText(context, 'Travel story'),
          errorText: bodyError == null
              ? null
              : afterglowText(context, bodyError!),
        ),
      ),
    ),
    if (afterglowEnabled) ...[
      const SizedBox(height: 6),
      Wrap(
        spacing: 8,
        runSpacing: 6,
        children: [
          for (final tag in const [
            '#singapore',
            '#travel',
            '#food',
            '#hiddenGem',
            '@',
          ])
            ActionChip(
              visualDensity: VisualDensity.compact,
              backgroundColor: colors.surfaceContainerLow,
              side: BorderSide(color: colors.outlineVariant),
              label: Text(
                tag == '@'
                    ? (vi ? '@ Gắn thẻ bạn bè' : '@ Tag a friend')
                    : tag,
                style: Theme.of(context).textTheme.labelMedium?.copyWith(
                  color: colors.primary,
                  fontWeight: FontWeight.w600,
                ),
              ),
              onPressed: () {
                final prefix = body.text.isEmpty || body.text.endsWith(' ')
                    ? ''
                    : ' ';
                final insert = tag == '@' ? '@' : '$tag ';
                body.text = '${body.text}$prefix$insert';
                body.selection = TextSelection.collapsed(
                  offset: body.text.length,
                );
                if (bodyError != null) setState(() => bodyError = null);
              },
            ),
        ],
      ),
      const SizedBox(height: 12),
    ],
    if (!widget.photoComposer && uploads.isEmpty && !afterglowEnabled)
      FutureBuilder(
        future: catalog,
        builder: (_, result) {
          final loaded = result.data;
          if (loaded == null) return const SizedBox.shrink();
          if (loaded.notice != null) {
            return Text(
              afterglowText(
                context,
                'Use fictional member stories in this text-only catalog.',
              ),
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                color: Theme.of(context).colorScheme.onSurfaceVariant,
              ),
            );
          }
          return Wrap(
            spacing: 12,
            runSpacing: 6,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              const Text('Bundled image'),
              DropdownButton<String>(
                value: image ?? '',
                onChanged: (value) =>
                    setState(() => image = value == '' ? null : value),
                items: const [
                  DropdownMenuItem(value: '', child: Text('Text only')),
                  DropdownMenuItem(
                    value: 'harbor',
                    child: Text('Harbor illustration'),
                  ),
                  DropdownMenuItem(
                    value: 'terrace',
                    child: Text('Terrace illustration'),
                  ),
                ],
              ),
            ],
          );
        },
      ),
    FutureBuilder(
      future: catalog,
      builder: (_, result) {
        if (result.hasError) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                afterglowText(
                  context,
                  'Catalog unavailable. You can still publish original text.',
                ),
              ),
              Wrap(
                spacing: 8,
                children: [
                  TextButton(
                    onPressed: () => setState(() {
                      catalog = widget.discovery.catalog();
                    }),
                    child: Text(afterglowText(context, 'Retry catalog')),
                  ),
                  if (attachment != null)
                    TextButton(
                      onPressed: () => setState(() => attachment = null),
                      child: Text(afterglowText(context, 'Remove attachment')),
                    ),
                ],
              ),
            ],
          );
        }
        final cards = result.data;
        if (cards == null) {
          return Text(afterglowText(context, 'Loading eligible attachments…'));
        }
        final all = [...cards.places, ...cards.guides];
        final chosen = attachment;
        if (afterglowEnabled) {
          final current = all
              .where((card) => card.ref.key == chosen?.key)
              .firstOrNull;
          return OutlinedButton.icon(
            onPressed: () async {
              final choice = await showDialog<_AttachmentChoice>(
                context: context,
                builder: (_) => _AttachmentPicker(all, chosen),
              );
              if (mounted && choice != null) {
                setState(() => attachment = choice.ref);
              }
            },
            icon: const Icon(Icons.place_outlined),
            label: Text(
              current?.title ??
                  (chosen == null
                      ? afterglowText(context, 'Choose a place or guide')
                      : afterglowText(
                          context,
                          'Previous attachment unavailable',
                        )),
            ),
          );
        }
        return InputDecorator(
          decoration: const InputDecoration(
            labelText: 'Place or guide attachment',
          ),
          child: DropdownButtonHideUnderline(
            child: DropdownButton<String>(
              isExpanded: true,
              value: chosen?.key ?? '',
              onChanged: (key) => setState(() {
                attachment = all
                    .where((card) => card.ref.key == key)
                    .firstOrNull
                    ?.ref;
              }),
              items: [
                const DropdownMenuItem(
                  value: '',
                  child: Text('No place or guide'),
                ),
                if (chosen != null &&
                    !all.any((card) => card.ref.key == chosen.key))
                  DropdownMenuItem(
                    value: chosen.key,
                    child: const Text('Previous attachment unavailable'),
                  ),
                for (final item in all)
                  DropdownMenuItem(
                    value: item.ref.key,
                    child: Text(
                      '${item.ref.kind.label} · ${item.title}',
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
              ],
            ),
          ),
        );
      },
    ),
    const SizedBox(height: 18),
    Text(
      afterglowText(context, 'Reusable itinerary'),
      style: Theme.of(context).textTheme.titleLarge,
    ),
    Text(
      afterglowText(
        context,
        'Select public venues from a confirmed trip. Private dates, titles and timing stay in Trips.',
      ),
    ),
    Align(
      alignment: Alignment.centerLeft,
      child: TextButton.icon(
        onPressed: chooseTrip,
        icon: const Icon(Icons.luggage_outlined),
        label: Text(
          afterglowText(
            context,
            source == null ? 'Choose source trip' : 'Change source trip',
          ),
        ),
      ),
    ),
    if (source != null)
      Align(
        alignment: Alignment.centerLeft,
        child: TextButton.icon(
          onPressed: () => setState(() {
            source = null;
            selected.clear();
          }),
          icon: const Icon(Icons.link_off),
          label: Text(afterglowText(context, 'Remove source trip')),
        ),
      ),
    if (source case final plan?)
      FutureBuilder(
        future: catalog,
        builder: (_, loaded) {
          if (loaded.connectionState != ConnectionState.done) {
            return Text(afterglowText(context, 'Loading eligible stops…'));
          }
          if (loaded.hasError) {
            return Text(
              afterglowText(
                context,
                'Stops are unavailable until the catalog is reloaded.',
              ),
            );
          }
          final names = {
            for (final place in loaded.data?.places ?? <ContentCard>[])
              place.ref.id: place.title,
          };
          final rows = <Widget>[];
          for (final (index, day) in plan.days.indexed) {
            for (final (ordinal, stop) in asRows(day['stops']).indexed) {
              final itemId = plan.itemId(index, ordinal);
              final venue = names[stop['placeId']];
              if (venue == null ||
                  ![
                    null,
                    'UNSCHEDULED',
                    'FLEXIBLE_LOCAL',
                  ].contains(stop['mode'])) {
                continue;
              }
              rows.add(
                CheckboxListTile(
                  dense: true,
                  contentPadding: EdgeInsets.zero,
                  value: selected.contains(itemId),
                  title: Text(venue),
                  subtitle: Text(
                    afterglowVietnamese(context)
                        ? 'Ngày ${index + 1} của chuyến đi'
                        : 'Trip day ${index + 1}',
                  ),
                  onChanged: selected.length >= 12 && !selected.contains(itemId)
                      ? null
                      : (value) => setState(() {
                          if (value == false) {
                            selected.remove(itemId);
                          } else if (selected.length < 12) {
                            selected.add(itemId);
                          }
                        }),
                ),
              );
            }
          }
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                afterglowVietnamese(context)
                    ? '${plan.trip.title} · phiên bản đã xác nhận ${plan.trip.revision}'
                    : '${plan.trip.title} · confirmed revision ${plan.trip.revision}',
              ),
              if (rows.isEmpty)
                Text(
                  afterglowText(
                    context,
                    'No eligible dated-bucket visits to select.',
                  ),
                ),
              ...rows,
              if (rows.isNotEmpty)
                Semantics(
                  liveRegion: true,
                  child: Text(
                    afterglowVietnamese(context)
                        ? 'Đã chọn ${selected.length}/12 điểm. Thứ tự trong ngày theo thứ tự chọn.'
                        : '${selected.length} of 12 maximum selected. Same-day order follows selection.',
                  ),
                ),
            ],
          );
        },
      ),
    if (widget.existing?.data['templateKey'] != null)
      CheckboxListTile(
        contentPadding: EdgeInsets.zero,
        value: removePreviousTemplate,
        onChanged: (value) =>
            setState(() => removePreviousTemplate = value ?? false),
        title: Text(
          afterglowText(
            context,
            'Remove the previous itinerary if no new activities are selected',
          ),
        ),
      ),
    if (includeActions) ...[
      const SizedBox(height: 12),
      _composerActionButtons(),
    ],
  ];
  }

  List<Widget> previewPanel(Data data) {
    final visible = asRow(data['visible']);
    final privateStory = visible['audience'] == 'private';
    final details = visible['template'] as Map?;
    final linked = visible['attachment'] as Map?;
    final card = EditorialPanel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            visible['authorName'] as String,
            style: TextStyle(
              color: Theme.of(context).colorScheme.onSurfaceVariant,
            ),
          ),
          Text(
            visible['title'] as String,
            style: Theme.of(context).textTheme.headlineSmall,
          ),
          const SizedBox(height: 8),
          Text(visible['body'] as String),
          if (afterglowMediaEnabled && visible['media'] is List)
            StoryPhotos(readUploadedPhotos(visible['media'])),
          if (visible['image'] case final String asset) ...[
            const SizedBox(height: 12),
            BundledImage(asset, height: 155),
          ],
          if (linked != null) ...[
            const SizedBox(height: 12),
            Text(
              '${linked['kind'] == 'guide' ? 'Guide' : 'Place'} · ${linked['title']}',
            ),
            Text(linked['attribution'] as String),
          ],
          if (details != null) ...[
            const SizedBox(height: 12),
            Text(
              'Itinerary · ${details['destination']}',
              style: Theme.of(context).textTheme.titleLarge,
            ),
            for (final day in details['days'] as List) ...[
              const SizedBox(height: 8),
              Text(
                'Day ${day['day']}',
                style: Theme.of(context).textTheme.titleMedium,
              ),
              for (final row in day['stops'] as List)
                Text('${row['title']} · ${row['attribution']}'),
            ],
          ],
        ],
      ),
    );
    final review = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (afterglowEnabled) ...[
          Text(
            afterglowText(context, 'Sharing details'),
            style: Theme.of(context).textTheme.titleMedium,
          ),
          const SizedBox(height: 12),
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: Icon(
              privateStory ? Icons.lock_outline : Icons.people_outline,
            ),
            title: Text(
              afterglowText(
                context,
                privateStory ? 'Only me' : 'Sandbox members',
              ),
            ),
          ),
          if (linked != null)
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.place_outlined),
              title: Text('${linked['title']}'),
            ),
          if (visible['media'] is List)
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.photo_outlined),
              title: Text(
                '${(visible['media'] as List).length} ${afterglowText(context, 'media selected')}',
              ),
            ),
        ],
        Text(
          afterglowText(
            context,
            'Review your own text for private dates, booking details, names and other personal information.',
          ),
        ),
        CheckboxListTile(
          contentPadding: EdgeInsets.zero,
          value: acknowledged,
          onChanged: (value) => setState(() => acknowledged = value ?? false),
          title: Text(
            afterglowText(
              context,
              privateStory
                  ? 'I reviewed this story and approve the private audience'
                  : 'I reviewed this story and approve the sandbox members audience',
            ),
          ),
        ),
        Wrap(
          spacing: 12,
          children: [
            TextButton(
              onPressed: () => cancel(leave: false),
              child: Text(afterglowText(context, 'Back to draft')),
            ),
            FilledButton(
              onPressed: acknowledged
                  ? () => send(
                      widget.social.begin('publish', {
                        'preview': data['previewId'],
                        'digest': data['digest'],
                        'audience': privateStory ? 'private' : 'members',
                      }),
                    )
                  : null,
              child: Text(
                afterglowText(
                  context,
                  widget.existing == null
                      ? (privateStory
                            ? 'Publish privately'
                            : 'Publish to members')
                      : 'Publish changes',
                ),
              ),
            ),
          ],
        ),
      ],
    );
    return [
      Text(
        afterglowText(
          context,
          privateStory ? 'Private preview' : 'Member preview',
        ),
        style: Theme.of(context).textTheme.headlineSmall,
      ),
      if (afterglowEnabled) ...[
        const SizedBox(height: 6),
        Text(
          afterglowText(
            context,
            privateStory
                ? 'Review your story before publishing privately.'
                : 'Review your story before sharing with members.',
          ),
        ),
      ],
      const SizedBox(height: 12),
      LayoutBuilder(
        builder: (context, constraints) {
          if (afterglowEnabled && constraints.maxWidth >= 680) {
            return Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(flex: 3, child: card),
                const SizedBox(width: 24),
                Expanded(flex: 2, child: review),
              ],
            );
          }
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [card, const SizedBox(height: 12), review],
          );
        },
      ),
    ];
  }
}

class _AttachmentChoice {
  const _AttachmentChoice(this.ref);
  final ContentRef? ref;
}

class _AttachmentPicker extends StatefulWidget {
  const _AttachmentPicker(this.cards, this.initial);
  final List<ContentCard> cards;
  final ContentRef? initial;

  @override
  State<_AttachmentPicker> createState() => _AttachmentPickerState();
}

class _AttachmentPickerState extends State<_AttachmentPicker> {
  String query = '';
  late ContentRef? selected = widget.initial;

  @override
  Widget build(BuildContext context) {
    final results = widget.cards
        .where(
          (card) => matchesSearch(query, [
            card.title,
            card.category,
            card.description,
            if (card.data['address'] case final String address) address,
            ...(card.data['searchAliases'] as List? ?? const [])
                .whereType<String>(),
          ]),
        )
        .toList();
    return AlertDialog(
      title: Text(afterglowText(context, 'Attach a place or guide')),
      content: SizedBox(
        width: 460,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              autofocus: true,
              onChanged: (value) => setState(() => query = value),
              decoration: InputDecoration(
                labelText: afterglowText(context, 'Search places and guides'),
                prefixIcon: const Icon(Icons.search),
              ),
            ),
            const SizedBox(height: 12),
            Flexible(
              child: results.isEmpty
                  ? Center(
                      child: Text(
                        afterglowText(context, 'No matching content'),
                      ),
                    )
                  : ListView.builder(
                      shrinkWrap: true,
                      itemCount: results.length,
                      itemBuilder: (context, index) {
                        final card = results[index];
                        return Semantics(
                          selected: selected?.key == card.ref.key,
                          child: ListTile(
                            selected: selected?.key == card.ref.key,
                            onTap: () => setState(() => selected = card.ref),
                            title: Text(card.title),
                            subtitle: Text(
                              afterglowText(context, card.ref.kind.label),
                            ),
                            trailing: selected?.key == card.ref.key
                                ? const Icon(Icons.check_circle_outline)
                                : null,
                          ),
                        );
                      },
                    ),
            ),
          ],
        ),
      ),
      actions: [
        if (widget.initial != null)
          TextButton(
            onPressed: () =>
                Navigator.pop(context, const _AttachmentChoice(null)),
            child: Text(afterglowText(context, 'Remove attachment')),
          ),
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: Text(afterglowText(context, 'Cancel')),
        ),
        FilledButton(
          onPressed:
              selected == null ||
                  !results.any((card) => card.ref.key == selected!.key)
              ? null
              : () => Navigator.pop(context, _AttachmentChoice(selected)),
          child: Text(afterglowText(context, 'Attach selected')),
        ),
      ],
    );
  }
}

class _SourcePicker extends StatefulWidget {
  const _SourcePicker(this.trips);
  final TripRepository trips;

  @override
  State<_SourcePicker> createState() => _SourcePickerState();
}

Future<bool?> removePublishedPost(
  BuildContext context,
  SocialRepository social,
  ContentCard post,
) => showDialog<bool>(
  context: context,
  barrierDismissible: false,
  builder: (_) => _RemovePost(social, post),
);

class _RemovePost extends StatefulWidget {
  const _RemovePost(this.social, this.post);
  final SocialRepository social;
  final ContentCard post;

  @override
  State<_RemovePost> createState() => _RemovePostState();
}

class _RemovePostState extends State<_RemovePost> {
  bool get guide => widget.post.data['publicationKind'] == 'guide';
  bool get privateStory => widget.post.data['audience'] == 'private';
  late final command = widget.social.begin('remove', {
    'post': widget.post.ref.id,
    'base': widget.post.data['version'],
  });
  bool pending = false;
  bool unknown = false;
  String? error;

  Future<void> submit() async {
    setState(() => pending = true);
    final result = await widget.social.submit(command);
    if (!mounted) return;
    if (result['status'] == 'confirmed') {
      Navigator.of(context).pop(true);
      return;
    }
    setState(() {
      pending = false;
      unknown = result['status'] == 'unknown';
      error = unknown
          ? 'Removal unconfirmed. Check the same request.'
          : publicationMessage(result['code']);
    });
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: !pending && !unknown,
    child: AlertDialog(
      title: Text(
        afterglowText(
          context,
          guide ? 'Unpublish this guide?' : 'Remove this post?',
        ),
      ),
      content: Text(
        afterglowText(
          context,
          error ??
              (guide
                  ? 'Members will lose access to this guide. Independent trips remain.'
                  : privateStory
                  ? 'This private story will be removed. Independent trips remain.'
                  : 'Members will lose access to this story and its itinerary. Independent trips remain.'),
        ),
      ),
      actions: [
        if (!unknown)
          TextButton(
            onPressed: pending ? null : () => Navigator.of(context).pop(false),
            child: Text(
              afterglowText(context, error == null ? 'Cancel' : 'Close'),
            ),
          ),
        if (error == null || unknown)
          FilledButton(
            onPressed: pending ? null : submit,
            child: Text(
              afterglowText(
                context,
                pending
                    ? 'Checking…'
                    : unknown
                    ? 'Check same request'
                    : guide
                    ? 'Unpublish guide'
                    : 'Remove post',
              ),
            ),
          ),
      ],
    ),
  );
}

class _SourcePickerState extends State<_SourcePicker> {
  late Future<TripPage> result = widget.trips.list();
  final cursors = <Object?>[null];
  bool reading = false;
  String? error;

  void loadPage() {
    setState(() {
      error = null;
      result = widget.trips.list(after: cursors.last);
    });
  }

  Future<void> select(String id) async {
    setState(() => reading = true);
    try {
      final plan = await widget.trips.read(id);
      if (!mounted) return;
      if (plan != null) {
        Navigator.of(context).pop(plan);
        return;
      }
    } catch (_) {
      // Keep the picker available for another attempt.
    }
    if (mounted) {
      setState(() {
        reading = false;
        error = 'Confirmed trip unavailable. Select a trip again.';
      });
    }
  }

  @override
  Widget build(BuildContext context) => AlertDialog(
    title: Text(afterglowText(context, 'Your confirmed trips')),
    content: SizedBox(
      width: 420,
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (error != null) Text(afterglowText(context, error!)),
            loadContent(
              result,
              loadPage,
              (page) => Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (page.trips.isEmpty)
                    Text(
                      afterglowText(
                        context,
                        'No trips available on this page.',
                      ),
                    ),
                  for (final trip in page.trips)
                    ListTile(
                      title: Text(trip.title),
                      enabled: !reading,
                      onTap: () => select(trip.id),
                    ),
                  Wrap(
                    spacing: 8,
                    children: [
                      if (cursors.length > 1)
                        TextButton(
                          onPressed: reading
                              ? null
                              : () {
                                  cursors.removeLast();
                                  loadPage();
                                },
                          child: Text(afterglowText(context, 'Previous trips')),
                        ),
                      if (page.next != null)
                        TextButton(
                          onPressed: reading
                              ? null
                              : () {
                                  cursors.add(page.next);
                                  loadPage();
                                },
                          child: Text(afterglowText(context, 'More trips')),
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
    actions: [
      TextButton(
        onPressed: () => Navigator.of(context).pop(),
        child: Text(afterglowText(context, 'Cancel')),
      ),
    ],
  );
}
