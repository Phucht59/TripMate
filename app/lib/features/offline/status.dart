import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/design.dart';
import '../../app/runtime.dart';
import '../discovery/repository.dart';
import '../trips/creation.dart';
import 'authority.dart';
import 'package.dart';
import 'service.dart';

final preparedAccessProvider = Provider<PreparedAccess?>((ref) => null);

class PreparedAccess {
  const PreparedAccess(this.downloads, this.principal, {this.authority});
  final PreparedDownloads downloads;
  final String principal;
  final PreparedAuthority? authority;
  bool get offline => authority == null;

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
    final proceed = await showDialog<bool>(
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
    );
    if (proceed != true || !mounted) return;
    await run(access, 'Removing download…', () async {
      await access.downloads.remove(access.principal, widget.tripId);
      return 'Download removed from this device.';
    }, tripsChanged: access.offline);
  }

  @override
  Widget build(BuildContext context) {
    if (ref.watch(localPwaProvider)) return const Text('Stored on this device');
    final access = ref.watch(preparedAccessProvider);
    if (access == null) return const Text('Offline preparation unavailable');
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
                'Saved ${format.formatFullDate(time)} · ${format.formatTimeOfDay(TimeOfDay.fromDateTime(time))} · revision ${package.revision}',
                style: const TextStyle(color: Editorial.quiet),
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
