import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/afterglow_language.dart';
import '../../app/design.dart';
import '../trips/creation.dart';
import '../trips/repository.dart';
import 'package.dart';
import 'passphrase.dart';
import 'platform.dart';
import 'service.dart';
import 'status.dart';

class OfflineDownloadsScreen extends ConsumerStatefulWidget {
  const OfflineDownloadsScreen({
    required this.access,
    required this.trips,
    this.enterOffline,
    this.reconnect,
    super.key,
  });

  final PreparedAccess access;
  final TripRepository trips;
  final Future<void> Function(PreparedPrompt)? enterOffline;
  final VoidCallback? reconnect;

  @override
  ConsumerState<OfflineDownloadsScreen> createState() =>
      _OfflineDownloadsScreenState();
}

class _OfflineDownloadsScreenState extends ConsumerState<OfflineDownloadsScreen>
    with WidgetsBindingObserver {
  PreparedAccess get access => widget.access;
  late Future<DownloadInventory> _inventory = _readInventory();
  late Future<TripPage> _trips = _listTrips();
  bool _loadingMore = false;
  bool _switching = false;
  String? _busyTrip;
  String? _notice;
  PreparationStage? _stage;
  final _errors = <String, String>{};
  Timer? _sharedExpiry;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && mounted) {
      setState(() {
        _inventory = _readInventory();
      });
    }
  }

  @override
  void dispose() {
    _sharedExpiry?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  void _scheduleSharedExpiry() {
    _sharedExpiry?.cancel();
    final now = access.downloads.clock();
    DateTime? earliest;
    for (final entry
        in access.downloads.unlocked?.entries.values ??
            const <PreparedEntry>[]) {
      final package = entry.shared;
      if (package == null || !package.usableAt(now)) continue;
      var end = package.savedAt.add(authorizationLifetime);
      if (package.expiresAt case final DateTime value?
          when value.isBefore(end)) {
        end = value;
      }
      if (earliest == null || end.isBefore(earliest)) earliest = end;
    }
    if (earliest != null) {
      final delay = earliest.difference(now);
      _sharedExpiry = Timer(delay.isNegative ? Duration.zero : delay, () {
        if (mounted) {
          setState(() {
            _inventory = _readInventory();
          });
        }
      });
    }
  }

  Future<DownloadInventory> _readInventory() =>
      access.downloads.inventory(access.principal);

  Future<TripPage> _listTrips() => access.offline
      ? Future.value(const TripPage([], null))
      : widget.trips.list();

  Future<String?> _prompt({required bool initial}) =>
      openPreparedPassphrase(context, initial: initial);

  Future<void> _more(TripPage previous) async {
    setState(() => _loadingMore = true);
    try {
      final next = await widget.trips.list(after: previous.next);
      if (mounted) {
        setState(
          () => _trips = Future.value(
            TripPage([...previous.trips, ...next.trips], next.next),
          ),
        );
      }
    } catch (_) {
      if (mounted) {
        setState(() => _notice = 'Could not load more trips. Try again.');
      }
    } finally {
      if (mounted) setState(() => _loadingMore = false);
    }
  }

  Future<void> _prepare(String id) async {
    final authority = access.authority;
    if (_busyTrip != null || authority == null) return;
    setState(() {
      _busyTrip = id;
      _stage = PreparationStage.storage;
      _errors.remove(id);
      _notice = null;
    });
    try {
      await access.downloads.prepare(
        authority,
        id,
        prompt: _prompt,
        onStage: (stage) {
          if (mounted) setState(() => _stage = stage);
        },
      );
    } on DownloadFailure catch (failure) {
      _errors[id] = failure.issue == DownloadIssue.connection
          ? 'Download interrupted. Try again.'
          : failure.message;
    } catch (_) {
      _errors[id] = 'Download could not be saved. Try again.';
    } finally {
      if (mounted) {
        setState(() {
          _busyTrip = null;
          _stage = null;
          _inventory = _readInventory();
        });
      }
    }
  }

  Future<void> _remove(String id) async {
    if (_busyTrip != null ||
        !await confirmPreparedRemoval(context) ||
        !mounted) {
      return;
    }
    if (_busyTrip != null) return;
    setState(() {
      _busyTrip = id;
      _errors.remove(id);
      _notice = null;
    });
    try {
      await access.downloads.remove(access.principal, id);
      if (mounted) {
        _notice = 'Download removed from this device.';
        if (access.offline) ref.read(tripRefreshProvider.notifier).changed();
      }
    } catch (_) {
      _errors[id] = 'Could not remove this download. Try again.';
    } finally {
      if (mounted) {
        setState(() {
          _busyTrip = null;
          _inventory = _readInventory();
        });
      }
    }
  }

  Future<void> _switch(bool offline) async {
    if (!offline) {
      widget.reconnect?.call();
      return;
    }
    final enter = widget.enterOffline;
    if (enter == null) return;
    setState(() {
      _switching = true;
      _notice = null;
    });
    try {
      await enter(_prompt);
    } on DownloadFailure catch (failure) {
      _notice = failure.message;
    } catch (_) {
      _notice = 'Prepared downloads could not be opened.';
    } finally {
      if (mounted) {
        setState(() {
          _switching = false;
          _inventory = _readInventory();
        });
      }
    }
  }

  void _manageStorage(
    DownloadInventory inventory,
    Map<String, TripSummary> titles,
  ) {
    showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Manage storage'),
        content: SizedBox(
          width: 390,
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _Usage(inventory),
                for (final entry in inventory.entries)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text(
                      titles[entry.id]?.title ??
                          access.savedShared(entry.id)?.view.destination ??
                          'Locked download',
                    ),
                    trailing: IconButton(
                      tooltip: 'Remove download',
                      onPressed: () {
                        Navigator.pop(context);
                        _remove(entry.id);
                      },
                      icon: const Icon(Icons.delete_outline),
                    ),
                  ),
              ],
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Done'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) => FutureBuilder(
    future: _inventory,
    builder: (context, storage) => FutureBuilder(
      future: _trips,
      builder: (context, online) => _page(storage, online),
    ),
  );

  Widget _page(
    AsyncSnapshot<DownloadInventory> storage,
    AsyncSnapshot<TripPage> online,
  ) {
    _scheduleSharedExpiry();
    final theme = Theme.of(context);
    final inventory = storage.data;
    final entries = inventory?.entries ?? const <LocalDownload>[];
    final page = online.data;
    final titles = {
      for (final trip in page?.trips ?? const <TripSummary>[]) trip.id: trip,
      for (final entry in entries)
        if (access.saved(entry.id) case final package?)
          entry.id: package.itinerary.trip,
    };
    final saved = entries.map((entry) => entry.id).toSet();
    final busy = _busyTrip != null || _switching;
    return PageFrame(
      maxWidth: 800,
      children: [
        OverflowBar(
          alignment: MainAxisAlignment.spaceBetween,
          overflowAlignment: OverflowBarAlignment.start,
          overflowSpacing: 10,
          spacing: 10,
          children: [
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  afterglowText(context, 'Offline and downloads'),
                  style: theme.textTheme.headlineLarge,
                ),
                const SizedBox(height: 4),
                Text(
                  afterglowText(
                    context,
                    'Prepare itineraries for when you have no connection.',
                  ),
                  style: TextStyle(color: theme.colorScheme.onSurfaceVariant),
                ),
              ],
            ),
            OutlinedButton.icon(
              onPressed: inventory == null || busy
                  ? null
                  : () => _manageStorage(inventory, titles),
              icon: const Icon(Icons.settings_outlined),
              label: Text(afterglowText(context, 'Manage storage')),
            ),
          ],
        ),
        const SizedBox(height: 24),
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          secondary: const Icon(Icons.offline_pin_outlined),
          title: Text(afterglowText(context, 'Offline mode')),
          subtitle: Text(afterglowText(context, 'Use prepared itineraries')),
          value: access.offline,
          onChanged:
              busy ||
                  (!access.offline &&
                      !entries.any(
                        (row) => row.state != DownloadState.restricted,
                      ))
              ? null
              : _switch,
        ),
        if (access.offline || _notice != null || _switching) ...[
          const SizedBox(height: 10),
          Semantics(
            liveRegion: true,
            child: EditorialPanel(
              child: Text(
                _notice ??
                    (_switching
                        ? afterglowText(context, 'Checking prepared downloads…')
                        : afterglowText(
                            context,
                            'Offline mode is on. Prepared itineraries are read-only.',
                          )),
              ),
            ),
          ),
        ],
        const SizedBox(height: 24),
        Text(
          afterglowText(context, 'Prepared trips'),
          style: theme.textTheme.titleLarge,
        ),
        const SizedBox(height: 10),
        if (inventory == null)
          if (storage.hasError)
            OutlinedButton(
              onPressed: () => setState(() {
                _inventory = _readInventory();
              }),
              child: const Text('Retry reading downloads'),
            )
          else
            const LinearProgressIndicator(minHeight: 3)
        else if (entries.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 12),
            child: Text('No trips prepared on this device.'),
          )
        else
          for (final entry in entries) _savedRow(entry, titles[entry.id], busy),
        if (!access.offline) ...[
          const SizedBox(height: 30),
          Text('Prepare more trips', style: theme.textTheme.titleLarge),
          const SizedBox(height: 10),
          if (page == null)
            if (online.hasError)
              OutlinedButton(
                onPressed: () => setState(() => _trips = _listTrips()),
                child: const Text('Retry loading trips'),
              )
            else
              const LinearProgressIndicator(minHeight: 3)
          else ...[
            for (final trip in page.trips.where(
              (trip) => !saved.contains(trip.id),
            ))
              _candidate(trip, busy || inventory == null),
            if (page.trips.every((trip) => saved.contains(trip.id)) &&
                page.next == null)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 12),
                child: Text('No other trips in your Trips list.'),
              ),
            if (page.next != null)
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: TextButton(
                  onPressed: _loadingMore || busy ? null : () => _more(page),
                  child: Text(_loadingMore ? 'Loading…' : 'Load more trips'),
                ),
              ),
          ],
        ],
        if (inventory != null) ...[
          const SizedBox(height: 30),
          Text('Storage', style: theme.textTheme.titleLarge),
          const SizedBox(height: 12),
          _Usage(inventory),
        ],
      ],
    );
  }

  Widget _savedRow(LocalDownload row, TripSummary? trip, bool busy) {
    final shared = access.savedShared(row.id);
    final status = switch (row.state) {
      DownloadState.ready => 'Available offline',
      DownloadState.stale => 'Older downloaded revision',
      DownloadState.restricted => 'Offline access restricted',
      DownloadState.invalid => 'Download expired or invalid',
      _ => 'Unlock to read the download',
    };
    return _DownloadRow(
      title:
          trip?.title ??
          shared?.view.destination ??
          (row.state == DownloadState.restricted
              ? 'Restricted download'
              : 'Locked download'),
      detail: _errors[row.id] ?? status,
      destination: access.offline ? null : trip?.destination,
      onOpen:
          (trip == null && shared == null) ||
              row.state == DownloadState.restricted ||
              row.state == DownloadState.invalid
          ? null
          : () => context.go(
              shared == null ? '/trips/${row.id}' : '/trips/shared/${row.id}',
            ),
      action: IconButton(
        tooltip:
            'Remove download${trip == null && shared == null ? '' : ' for ${trip?.title ?? shared!.view.destination}'}',
        onPressed: busy ? null : () => _remove(row.id),
        icon: const Icon(Icons.delete_outline),
      ),
    );
  }

  Widget _candidate(TripSummary trip, bool busy) {
    final stage = _busyTrip == trip.id ? _stage : null;
    final error = _errors[trip.id];
    final detail = stage == null
        ? error ?? trip.destination
        : switch (stage) {
            PreparationStage.storage => 'Checking download storage…',
            PreparationStage.itinerary => 'Reading the confirmed itinerary…',
            PreparationStage.encryption => 'Encrypting the download…',
            PreparationStage.authority => 'Checking current access…',
            PreparationStage.commit => 'Saving the verified download…',
          };
    return _DownloadRow(
      title: trip.title,
      detail: detail,
      destination: trip.destination,
      action: stage == null
          ? OutlinedButton.icon(
              onPressed: busy ? null : () => _prepare(trip.id),
              icon: const Icon(Icons.download_outlined),
              label: Text(
                error == null ? 'Prepare' : 'Retry',
                semanticsLabel: error == null
                    ? 'Prepare ${trip.title} offline'
                    : 'Retry ${trip.title} download',
              ),
            )
          : SizedBox(
              width: 100,
              child: LinearProgressIndicator(
                value: stage.index / PreparationStage.values.length,
                semanticsLabel: 'Preparing ${trip.title}',
              ),
            ),
    );
  }
}

class _DownloadRow extends StatelessWidget {
  const _DownloadRow({
    required this.title,
    required this.detail,
    required this.action,
    this.destination,
    this.onOpen,
  });

  final String title;
  final String detail;
  final String? destination;
  final VoidCallback? onOpen;
  final Widget action;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      ListTile(
        contentPadding: EdgeInsets.zero,
        leading: destination == 'Singapore'
            ? ClipRRect(
                borderRadius: BorderRadius.circular(10),
                child: Image.asset(
                  'assets/coastal/bay-thumb.webp',
                  width: 60,
                  height: 48,
                  fit: BoxFit.cover,
                  excludeFromSemantics: true,
                ),
              )
            : const Icon(Icons.luggage_outlined),
        title: Text(title),
        subtitle: Semantics(liveRegion: true, child: Text(detail)),
        onTap: onOpen,
        trailing: action,
      ),
      const Divider(height: 1),
    ],
  );
}

class _Usage extends StatelessWidget {
  const _Usage(this.inventory);
  final DownloadInventory inventory;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    mainAxisSize: MainAxisSize.min,
    children: [
      Text('${inventory.entries.length} of $maximumDownloads download slots'),
      const SizedBox(height: 10),
      LinearProgressIndicator(
        value: (inventory.bytes / downloadStorageBudget)
            .clamp(0.0, 1.0)
            .toDouble(),
      ),
      const SizedBox(height: 8),
      Text(
        '${(inventory.bytes / 1024).toStringAsFixed(1)} KiB in encrypted downloads',
      ),
    ],
  );
}
