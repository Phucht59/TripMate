import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/afterglow.dart';
import '../../app/afterglow_language.dart';
import '../discovery/afterglow_media.dart';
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
      shape: afterglowEnabled
          ? Border(bottom: BorderSide(color: Theme.of(context).dividerColor))
          : null,
      collapsedShape: afterglowEnabled
          ? Border(bottom: BorderSide(color: Theme.of(context).dividerColor))
          : null,
      leading: afterglowEnabled
          ? _ActivityLeading(item, plan, prepared: prepared)
          : null,
      title: Text(item.title),
      subtitle: Text(
        afterglowEnabled
            ? [
                if (item.duration case final minutes?)
                  afterglowVietnamese(context)
                      ? '$minutes phút'
                      : '$minutes min'
                else
                  afterglowText(context, 'Duration unknown'),
                if (item.progressLabel case final progress?)
                  afterglowText(context, progress),
              ].join(' · ')
            : [
                afterglowTravelTime(context, item.timeLabel(plan)),
                if (item.progressLabel case final progress?)
                  afterglowText(context, progress),
              ].join(' · '),
      ),
      children: [
        if (item.unresolved(plan))
          Text(
            afterglowText(
              context,
              'This timing cannot be placed on the dated itinerary.',
            ),
          ),
        Text(
          item.duration == null
              ? afterglowText(context, 'Duration unknown')
              : afterglowVietnamese(context)
              ? 'Thời lượng dự kiến · ${item.duration} phút'
              : 'Planned duration · ${item.duration} min',
        ),
        if (onProgress case final update?)
          Wrap(
            spacing: 8,
            children: [
              if (item.progressLabel == null) ...[
                FilledButton(
                  onPressed: () => update('COMPLETED'),
                  child: Text(afterglowText(context, 'Mark complete')),
                ),
                TextButton(
                  onPressed: () => update('SKIPPED'),
                  child: Text(afterglowText(context, 'Skip activity')),
                ),
              ] else
                OutlinedButton(
                  onPressed: () => update('PLANNED'),
                  child: Text(afterglowText(context, 'Undo progress')),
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
            Text(afterglowText(context, 'Place details unavailable.')),
      ],
    ),
  );
}

class _ActivityLeading extends StatelessWidget {
  const _ActivityLeading(this.item, this.plan, {required this.prepared});
  final TravelActivity item;
  final TripPlan plan;
  final bool prepared;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final time = afterglowTravelTime(context, item.timeLabel(plan));
    final photo = prepared ? null : SingaporePhoto.places[item.place];
    final showThumbSlot = !prepared && MediaQuery.sizeOf(context).width >= 360;
    final timeWidth = time.length > 8 ? 104.0 : 54.0;
    return SizedBox(
      width: timeWidth + 20 + (showThumbSlot ? 74 : 4),
      child: Row(
        children: [
          SizedBox(
            width: timeWidth,
            child: Semantics(
              label: time,
              child: ExcludeSemantics(
                child: Text(
                  time,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.labelMedium?.copyWith(
                    color: colors.primary,
                    fontWeight: FontWeight.w700,
                    fontFeatures: const [FontFeature.tabularFigures()],
                  ),
                ),
              ),
            ),
          ),
          const SizedBox(width: 6),
          Container(
            width: 9,
            height: 9,
            decoration: BoxDecoration(
              color: item.progressLabel == 'Completed'
                  ? colors.primary
                  : colors.surface,
              shape: BoxShape.circle,
              border: Border.all(color: colors.primary, width: 2),
            ),
          ),
          if (showThumbSlot) ...[
            const SizedBox(width: 10),
            ClipRRect(
              borderRadius: BorderRadius.circular(10),
              child: SizedBox(
                width: 64,
                height: 50,
                child: photo != null
                    ? photo.image(height: 50, thumbnail: true)
                    : Container(
                        color: colors.secondaryContainer.withValues(alpha: 0.65),
                        alignment: Alignment.center,
                        child: Icon(
                          item.title.toLowerCase().contains('lunch') ||
                                  item.title.toLowerCase().contains('dinner') ||
                                  item.title.toLowerCase().contains('food')
                              ? Icons.restaurant_outlined
                              : Icons.place_outlined,
                          size: 20,
                          color: colors.primary,
                        ),
                      ),
              ),
            ),
          ],
        ],
      ),
    );
  }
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
      final theme = Theme.of(context);
      final colors = theme.colorScheme;
      final muted = theme.textTheme.bodySmall?.copyWith(
        color: colors.onSurfaceVariant,
        height: 1.45,
      );
      return Container(
        margin: const EdgeInsets.only(top: 12),
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: colors.surface,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: colors.outlineVariant),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              card.title,
              style: theme.textTheme.titleSmall?.copyWith(
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              address ?? 'Address unavailable',
              style: theme.textTheme.bodyMedium,
            ),
            if (card.data['freshness'] == 'stale') ...[
              const SizedBox(height: 8),
              Text(
                'Historical catalog record · ${card.data['observedOn']}. Current address and access are unverified.',
                style: muted,
              ),
            ],
            const SizedBox(height: 6),
            Text(
              source == null
                  ? (widget.prepared
                        ? 'Prepared catalog source'
                        : 'Current catalog source')
                  : '${widget.prepared ? 'Prepared catalog source' : 'Current catalog source'} · $source',
              style: muted,
            ),
            for (final fact in card.data['facts'] as List? ?? const []) ...[
              const SizedBox(height: 4),
              Text(
                '${fact['label']} · ${widget.reviewDate == null ? 'Date unconfirmed' : factStatusFor(asRow(fact), widget.reviewDate!)}',
                style: muted,
              ),
              if (widget.prepared && fact['value'] is String)
                Text(fact['value'] as String, style: muted),
            ],
            const SizedBox(height: 8),
            Row(
              children: [
                if (copyableText(value) != null)
                  OutlinedButton.icon(
                    onPressed: copying ? null : copy,
                    icon: const Icon(Icons.copy_outlined, size: 16),
                    label: const Text('Copy place text'),
                  ),
                if (copyableText(value) != null) const SizedBox(width: 12),
                Expanded(
                  child: Text('Map and directions unavailable', style: muted),
                ),
              ],
            ),
          ],
        ),
      );
    },
  );
}
