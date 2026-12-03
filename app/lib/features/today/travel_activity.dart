import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../discovery/repository.dart';
import '../trips/editing.dart';
import '../trips/repository.dart';
import 'travel_day.dart';

class TravelActivityRow extends StatelessWidget {
  const TravelActivityRow(
    this.item,
    this.plan,
    this.resolve,
    this.reviewDate, {
    this.prepared = false,
    this.onProgress,
    super.key,
  });
  final TravelActivity item;
  final TripPlan plan;
  final Future<TargetResult> Function(ContentRef)? resolve;
  final bool prepared;
  final DateTime? reviewDate;
  final ValueChanged<String>? onProgress;

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    child: ExpansionTile(
      internalAddSemanticForOnTap: true,
      tilePadding: EdgeInsets.zero,
      childrenPadding: const EdgeInsets.fromLTRB(12, 0, 12, 14),
      expandedCrossAxisAlignment: CrossAxisAlignment.start,
      expandedAlignment: Alignment.centerLeft,
      dense: true,
      title: Text(item.title),
      subtitle: Text([item.timeLabel(plan), ?item.progressLabel].join(' · ')),
      children: [
        if (item.unresolved(plan))
          const Text('This timing cannot be placed on the dated itinerary.'),
        Text(
          item.duration == null
              ? 'Duration unknown'
              : 'Planned duration · ${item.duration} min',
        ),
        if (onProgress case final update?)
          Wrap(
            spacing: 8,
            children: [
              if (item.progressLabel == null) ...[
                FilledButton(
                  onPressed: () => update('COMPLETED'),
                  child: const Text('Mark complete'),
                ),
                TextButton(
                  onPressed: () => update('SKIPPED'),
                  child: const Text('Skip activity'),
                ),
              ] else
                OutlinedButton(
                  onPressed: () => update('PLANNED'),
                  child: const Text('Undo progress'),
                ),
            ],
          ),
        if (item.place case final id?)
          if (resolve case final lookup?)
            _TravelPlace(
              () => lookup(ContentRef(ContentKind.place, id)),
              reviewDate,
              prepared,
            )
          else
            const Text('Place details unavailable.'),
      ],
    ),
  );
}

class _TravelPlace extends StatefulWidget {
  const _TravelPlace(this.lookup, this.reviewDate, this.prepared);
  final Future<TargetResult> Function() lookup;
  final bool prepared;
  final DateTime? reviewDate;

  @override
  State<_TravelPlace> createState() => _TravelPlaceState();
}

class _TravelPlaceState extends State<_TravelPlace> {
  late Future<AsyncValue<TargetResult>> request = resolve();
  bool copying = false;
  Future<AsyncValue<TargetResult>> resolve() => AsyncValue.guard(
    () => widget.lookup().timeout(const Duration(seconds: 12)),
  );

  String? copyableText(TargetResult result) {
    final card = result.card;
    final allowed = result.source?['placeTextCopy'] as List?;
    if (result.status != TargetStatus.available ||
        card == null ||
        allowed == null) {
      return null;
    }
    final lines = [
      if (allowed.contains('name')) card.title,
      if (allowed.contains('address')) ?(card.data['address'] as String?),
    ];
    return lines.isEmpty ? null : lines.join('\n');
  }

  Future<void> copy() async {
    setState(() => copying = true);
    final current = await resolve();
    if (!mounted) return;
    final value = current.value;
    final text = value == null ? null : copyableText(value);
    var feedback = 'Place text no longer available to copy';
    try {
      if (text != null) {
        await Clipboard.setData(ClipboardData(text: text));
        feedback = 'Place text copied';
      }
    } catch (_) {
      feedback = 'Clipboard unavailable';
    }
    if (!mounted) return;
    setState(() {
      copying = false;
      if (text == null) request = Future.value(current);
    });
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(feedback)));
  }

  @override
  Widget build(BuildContext context) => FutureBuilder(
    future: request,
    builder: (context, snapshot) {
      if (snapshot.connectionState != ConnectionState.done) {
        return const Text('Checking eligible place details…');
      }
      if (snapshot.requireData.hasError) {
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Place details could not be verified.'),
            TextButton(
              onPressed: () => setState(() {
                request = resolve();
              }),
              child: const Text('Retry place details'),
            ),
          ],
        );
      }
      final value = snapshot.requireData.requireValue;
      final card = value.card;
      if (value.status != TargetStatus.available ||
          card == null ||
          value.source == null) {
        return const Text(
          'Place details unavailable. Your activity remains in the itinerary.',
        );
      }
      final address = card.data['address'] as String?;
      final source = value.source?['attribution'] as String?;
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const SizedBox(height: 8),
          Text(card.title, style: Theme.of(context).textTheme.titleSmall),
          Text(address ?? 'Address unavailable'),
          if (card.data['freshness'] == 'stale')
            Text(
              'Historical catalog record · ${card.data['observedOn']}. Current address and access are unverified.',
            ),
          Text(
            source == null
                ? (widget.prepared
                      ? 'Prepared catalog source'
                      : 'Current catalog source')
                : '${widget.prepared ? 'Prepared catalog source' : 'Current catalog source'} · $source',
          ),
          for (final fact in card.data['facts'] as List? ?? const []) ...[
            Text(
              '${fact['label']} · ${widget.reviewDate == null ? 'Date unconfirmed' : factStatusFor(asRow(fact), widget.reviewDate!)}',
            ),
            if (widget.prepared && fact['value'] is String)
              Text(fact['value'] as String),
          ],
          if (copyableText(value) != null)
            TextButton.icon(
              onPressed: copying ? null : copy,
              icon: const Icon(Icons.copy_outlined),
              label: const Text('Copy place text'),
            ),
          const Text('Map and directions unavailable'),
        ],
      );
    },
  );
}
