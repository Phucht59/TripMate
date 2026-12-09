import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/afterglow.dart';
import '../../app/afterglow_language.dart';

import '../../app/runtime.dart';
import '../discovery/repository.dart';
import '../sharing/repository.dart';
import '../trips/creation.dart';
import 'authority.dart';
import 'package.dart';
import 'passphrase.dart';
import 'service.dart';
import 'shared_authority.dart';
import 'shared_package.dart';

final preparedAccessProvider = Provider<PreparedAccess?>((ref) => null);

Future<bool> confirmPreparedRemoval(BuildContext context) async =>
    await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Remove this download?'),
        content: const Text('The trip stays in your online Trips list.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Remove download'),
          ),
        ],
      ),
    ) ==
    true;

class PreparedAccess {
  const PreparedAccess(
    this.downloads,
    this.principal, {
    this.authority,
    this.sharedAuthority,
  });
  final PreparedDownloads downloads;
  final String principal;
  final PreparedAuthority? authority;
  final SharedPreparedAuthority? sharedAuthority;
  bool get offline => authority == null;

  PreparedSharedPackage? savedShared(String id) =>
      downloads.shared(principal, id);

  PreparedPackage? saved(String id) {
    final session = downloads.unlocked;
    final package = session?.trip(id);
    final now = downloads.clock();
    if (session == null ||
        session.grant.scope.principal != principal ||
        !validPreparedAge(session.grant.issued, now) ||
        package == null ||
        !validPreparedAge(package.savedAt, now)) {
      return null;
    }
    return package;
  }

  Future<TargetResult> resolve(String tripId, ContentRef ref) async =>
      saved(tripId)?.place(ref) ?? const TargetResult(TargetStatus.unavailable);
}

class SharedOfflineStatus extends ConsumerStatefulWidget {
  const SharedOfflineStatus(this.view, {super.key});
  final SharedView view;

  @override
  ConsumerState<SharedOfflineStatus> createState() =>
      _SharedOfflineStatusState();
}

class _SharedOfflineStatusState extends ConsumerState<SharedOfflineStatus> {
  PreparedAccess? previous;
  String? previousId;
  Future<DownloadState>? request;
  bool busy = false;
  String? notice;

  Future<void> run(
    PreparedAccess access,
    Future<void> Function() action,
  ) async {
    setState(() {
      busy = true;
      notice = null;
    });
    try {
      await action();
    } on DownloadFailure catch (failure) {
      notice = failure.message;
    } catch (_) {
      notice = 'Download could not be updated. Try again.';
    } finally {
      if (mounted && identical(ref.read(preparedAccessProvider), access)) {
        setState(() {
          busy = false;
          request = access.downloads.status(access.principal, widget.view.id);
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final access = ref.watch(preparedAccessProvider);
    final authority = access?.sharedAuthority;
    if (access == null || authority == null) return const SizedBox.shrink();
    if (!identical(previous, access) || previousId != widget.view.id) {
      previous = access;
      previousId = widget.view.id;
      request = access.downloads.status(access.principal, widget.view.id);
      notice = null;
    }
    return FutureBuilder<DownloadState>(
      future: request,
      builder: (context, snapshot) {
        final state = snapshot.data;
        final allowed = widget.view.data['offlineAllowed'] == true;
        final saved = access.savedShared(widget.view.id);
        final label = state == null
            ? 'Checking download…'
            : switch (state) {
                DownloadState.absent =>
                  allowed
                      ? 'Offline download not prepared'
                      : 'Offline download unavailable for this content',
                DownloadState.ready => 'Available offline',
                DownloadState.stale => 'Older offline revision',
                DownloadState.locked =>
                  'Download locked · Verify on this device',
                DownloadState.invalid => 'Offline download invalid',
                DownloadState.restricted => 'Offline download restricted',
              };
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Semantics(
              liveRegion: true,
              child: Text(busy ? 'Checking shared download…' : label),
            ),
            if (notice != null) Text(notice!),
            Wrap(
              spacing: 8,
              children: [
                if (allowed && state != null)
                  TextButton.icon(
                    onPressed: busy
                        ? null
                        : () => run(access, () async {
                            await access.downloads.prepareShared(
                              authority,
                              widget.view.id,
                              prompt: kIsWeb
                                  ? ({required initial}) =>
                                        openPreparedPassphrase(
                                          context,
                                          initial: initial,
                                        )
                                  : null,
                            );
                          }),
                    icon: const Icon(Icons.download_outlined),
                    label: Text(
                      saved == null
                          ? 'Prepare shared trip offline'
                          : 'Refresh shared download',
                    ),
                  ),
                if (state != null && state != DownloadState.absent)
                  TextButton(
                    onPressed: busy
                        ? null
                        : () async {
                            if (!await confirmPreparedRemoval(context) ||
                                !context.mounted) {
                              return;
                            }
                            await run(
                              access,
                              () => access.downloads.remove(
                                access.principal,
                                widget.view.id,
                              ),
                            );
                          },
                    child: const Text('Remove download'),
                  ),
              ],
            ),
          ],
        );
      },
    );
  }
}

class OfflineTripStatus extends ConsumerStatefulWidget {
  const OfflineTripStatus(this.tripId, {super.key});
  final String tripId;

  @override
  ConsumerState<OfflineTripStatus> createState() => _OfflineTripStatusState();
}

class _OfflineTripStatusState extends ConsumerState<OfflineTripStatus> {
  Future<AsyncValue<DownloadState>>? request;
  PreparedAccess? previous;
  String? previousId;
  String? notice;
  String? working;

  Future<AsyncValue<DownloadState>> inspect(PreparedAccess access) =>
      AsyncValue.guard(
        () => access.downloads.status(access.principal, widget.tripId),
      );

  Future<void> run(
    PreparedAccess access,
    String progress,
    Future<String?> Function() action, {
    bool tripsChanged = false,
  }) async {
    setState(() {
      working = progress;
      notice = null;
    });
    String? result;
    try {
      result = await action();
    } on DownloadFailure catch (failure) {
      result = failure.message;
    } catch (_) {
      result = 'Download storage could not complete the action.';
    }
    if (!mounted) return;
    setState(() {
      working = null;
      notice = result;
      request = inspect(access);
    });
    if (tripsChanged && result == 'Download removed from this device.') {
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(result!)));
      ref.read(tripRefreshProvider.notifier).changed();
    }
  }

  Future<void> remove(PreparedAccess access) async {
    if (!await confirmPreparedRemoval(context) || !mounted) return;
    await run(access, 'Removing download…', () async {
      await access.downloads.remove(access.principal, widget.tripId);
      return 'Download removed from this device.';
    }, tripsChanged: access.offline);
  }

  @override
  Widget build(BuildContext context) {
    if (ref.watch(localPwaProvider)) return const Text('Stored on this device');
    final access = ref.watch(preparedAccessProvider);
    if (access == null) {
      return Text(
        afterglowText(context, 'Offline preparation unavailable'),
        style: Theme.of(context).textTheme.bodySmall?.copyWith(
          color: Theme.of(context).colorScheme.onSurfaceVariant,
        ),
      );
    }
    if (!identical(previous, access) || previousId != widget.tripId) {
      previous = access;
      previousId = widget.tripId;
      request = inspect(access);
      notice = null;
    }
    return FutureBuilder(
      future: request,
      builder: (context, snapshot) {
        final state =
            snapshot.data?.value ??
            (snapshot.data?.hasError == true ? DownloadState.invalid : null);
        final package = access.saved(widget.tripId);
        final time = package?.savedAt.toLocal();
        final format = MaterialLocalizations.of(context);
        final label = switch (state) {
          null => 'Checking download…',
          DownloadState.absent => 'Offline download not prepared',
          DownloadState.locked => 'Download locked · Verify on this device',
          DownloadState.ready =>
            access.downloads.verificationUnavailable && !access.offline
                ? 'Saved revision · Current access unverified'
                : 'Available offline',
          DownloadState.stale => 'Older offline revision',
          DownloadState.invalid => 'Offline download invalid',
          DownloadState.restricted => 'Offline download restricted',
        };
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Semantics(
              liveRegion: true,
              child: Text(
                working ?? label,
                style: const TextStyle(fontWeight: FontWeight.w600),
              ),
            ),
            if (package != null && time != null)
              Text(
                'Saved ${AfterglowDates.format(context, time, length: AfterglowDateLength.full)} · ${format.formatTimeOfDay(TimeOfDay.fromDateTime(time))} · revision ${package.revision}',
                style: TextStyle(
                  color: Theme.of(context).colorScheme.onSurfaceVariant,
                ),
              ),
            if (notice != null) Text(notice!),
            if (working == null)
              Wrap(
                spacing: 8,
                children: [
                  if (access.authority case final authority?)
                    TextButton.icon(
                      icon: const Icon(Icons.download_outlined),
                      onPressed: () => run(
                        access,
                        'Preparing complete itinerary…',
                        () async {
                          await access.downloads.prepare(
                            authority,
                            widget.tripId,
                            prompt: kIsWeb
                                ? ({required initial}) =>
                                      openPreparedPassphrase(
                                        context,
                                        initial: initial,
                                      )
                                : null,
                          );
                          return null;
                        },
                      ),
                      label: Text(
                        package == null
                            ? 'Prepare offline'
                            : 'Refresh download',
                      ),
                    ),
                  if (state == DownloadState.locked && access.authority != null)
                    TextButton(
                      onPressed: () => run(access, 'Verifying download…', () async {
                        await access.downloads.unlock(
                          expectedPrincipal: access.principal,
                          prompt: kIsWeb
                              ? ({required initial}) => openPreparedPassphrase(
                                  context,
                                  initial: initial,
                                )
                              : null,
                        );
                        return await access.downloads.reconcile(
                              access.authority!,
                            )
                            ? null
                            : 'Current access could not be verified. The saved revision is kept.';
                      }),
                      child: const Text('Verify download'),
                    ),
                  if (state != null && state != DownloadState.absent)
                    TextButton(
                      onPressed: () => remove(access),
                      child: const Text('Remove download'),
                    ),
                ],
              ),
          ],
        );
      },
    );
  }
}
