import 'dart:math' as math;

import 'package:flutter/foundation.dart' show listEquals;
import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';

import 'v7_components.dart';
import 'v7_models.dart';
import 'v7_public_links.dart';
import 'v7_tokens.dart';

typedef V7MapStop = ({V7Place place, String label});

/// An offline location overview. Coordinates describe the pins, with no road geometry.
class V7CoordinateMap extends StatefulWidget {
  const V7CoordinateMap({
    super.key,
    required this.title,
    required this.stops,
    required this.isVietnamese,
    required this.emptyMessage,
    this.coverageLabel,
  });

  final String title;
  final List<V7MapStop> stops;
  final bool isVietnamese;
  final String emptyMessage;
  final String? coverageLabel;

  @override
  State<V7CoordinateMap> createState() => _V7CoordinateMapState();
}

class _V7CoordinateMapState extends State<V7CoordinateMap> {
  String? _selectedPlaceId;

  String _t(String vi, String en) => v7T(widget.isVietnamese, vi, en);

  @override
  Widget build(BuildContext context) {
    final colors = context.v7;
    final stops = widget.stops;
    final selectedIndex = stops.indexWhere((stop) => stop.place.id == _selectedPlaceId);
    final activeIndex = selectedIndex < 0 ? 0 : selectedIndex;
    final activeStop = stops.isEmpty ? null : stops[activeIndex];

    return V7SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(widget.title, style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 8),
          if (widget.coverageLabel case final label?)
            Text(label, style: Theme.of(context).textTheme.bodyMedium),
          if (activeStop == null)
            Padding(
              padding: const EdgeInsets.only(top: 6),
              child: Text(widget.emptyMessage),
            )
          else ...[
            const SizedBox(height: 8),
            ClipRRect(
              borderRadius: BorderRadius.circular(V7Radius.sm),
              child: SizedBox(
                width: double.infinity,
                height: 156,
                child: LayoutBuilder(
                  builder: (context, constraints) {
                    final points = _fitPoints(stops, constraints.biggest);
                    return Semantics(
                      image: true,
                      label: _t('Sơ đồ vị trí, hướng Bắc ở trên', 'Location overview, north at the top'),
                      child: GestureDetector(
                        excludeFromSemantics: true,
                        onTapUp: (event) {
                          var distance = 24.0;
                          var nearest = activeIndex;
                          for (var index = 0; index < points.length; index++) {
                            final candidate = (event.localPosition - points[index]).distance;
                            if (candidate < distance) {
                              nearest = index;
                              distance = candidate;
                            }
                          }
                          if (nearest != activeIndex) {
                            setState(() => _selectedPlaceId = stops[nearest].place.id);
                          }
                        },
                        child: CustomPaint(
                          painter: _MapPins(
                            points: points,
                            activeIndex: activeIndex,
                            background: colors.surfaceSubtle,
                            grid: colors.border,
                            inactivePin: colors.surface,
                            activePin: colors.accentInk,
                            ink: colors.inkPrimary,
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
            ),
            const SizedBox(height: 5),
            Text(_t('Sơ đồ tọa độ · Bắc ở trên', 'Coordinate overview · North at the top'),
              style: Theme.of(context).textTheme.bodySmall),
            const SizedBox(height: 8),
            if (stops.length > 1)
              Wrap(
                spacing: 6,
                runSpacing: 4,
                children: [
                  for (final (index, stop) in stops.indexed)
                    ChoiceChip(
                      label: Text('${index + 1} · ${stop.label}'),
                      selected: activeIndex == index,
                      onSelected: (_) => setState(() => _selectedPlaceId = stop.place.id),
                    ),
                ],
              ),
            const SizedBox(height: 6),
            Text(activeStop.label, style: Theme.of(context).textTheme.titleSmall),
            Text('${activeStop.place.lat.toStringAsFixed(4)}, ${activeStop.place.lng.toStringAsFixed(4)}'),
            Wrap(
              spacing: 6,
              children: [
                TextButton(
                  onPressed: () => context.go('/place/${activeStop.place.id}'),
                  child: Text(_t('Mở địa điểm', 'Open place')),
                ),
                TextButton.icon(
                  onPressed: () => openV7ExternalLink(
                    context,
                    Uri.https('www.google.com', '/maps/search/', {
                      'api': '1', 'query': '${activeStop.place.lat},${activeStop.place.lng}',
                    }),
                    vi: widget.isVietnamese,
                  ),
                  icon: const Icon(Icons.open_in_new_rounded, size: 16),
                  label: Text(_t('Mở Google Maps', 'Open Google Maps')),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

List<Offset> _fitPoints(List<V7MapStop> stops, Size size) {
  final referenceLongitude = stops.first.place.lng;
  final meanLatitude = stops.fold(0.0, (sum, stop) => sum + stop.place.lat) / stops.length;
  final longitudeScale = math.cos(meanLatitude * math.pi / 180);
  final projected = [
    for (final stop in stops)
      Offset(((stop.place.lng - referenceLongitude + 540) % 360 - 180) * longitudeScale,
        -stop.place.lat),
  ];
  var minX = projected.first.dx;
  var maxX = minX;
  var minY = projected.first.dy;
  var maxY = minY;
  for (final point in projected.skip(1)) {
    minX = math.min(minX, point.dx);
    maxX = math.max(maxX, point.dx);
    minY = math.min(minY, point.dy);
    maxY = math.max(maxY, point.dy);
  }
  final center = Offset((minX + maxX) / 2, (minY + maxY) / 2);
  final scale = math.min(
    math.max(0.0, size.width - 48) / math.max(maxX - minX, 0.00001),
    math.max(0.0, size.height - 48) / math.max(maxY - minY, 0.00001),
  );
  return [for (final point in projected) size.center(Offset.zero) + (point - center) * scale];
}

class _MapPins extends CustomPainter {
  const _MapPins({required this.points, required this.activeIndex, required this.background,
    required this.grid, required this.inactivePin, required this.activePin, required this.ink});

  final List<Offset> points;
  final int activeIndex;
  final Color background;
  final Color grid;
  final Color inactivePin;
  final Color activePin;
  final Color ink;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.drawRect(Offset.zero & size, Paint()..color = background);
    final gridPaint = Paint()..color = grid;
    for (double x = size.width / 2 % 28; x < size.width; x += 28) {
      canvas.drawLine(Offset(x, 0), Offset(x, size.height), gridPaint);
    }
    for (double y = size.height / 2 % 28; y < size.height; y += 28) {
      canvas.drawLine(Offset(0, y), Offset(size.width, y), gridPaint);
    }

    void drawPin(int index) {
      final selected = index == activeIndex;
      final point = points[index];
      canvas.drawCircle(point, 13, Paint()..color = selected ? activePin : inactivePin);
      if (!selected) {
        canvas.drawCircle(point, 13, Paint()..color = grid..style = PaintingStyle.stroke);
      }
      final label = TextPainter(
        text: TextSpan(text: '${index + 1}', style: TextStyle(
          color: selected ? Colors.white : ink, fontSize: 11, fontWeight: FontWeight.w700,
        )),
        textDirection: TextDirection.ltr,
      )..layout();
      label.paint(canvas, point - Offset(label.width / 2, label.height / 2));
      label.dispose();
    }

    for (var index = 0; index < points.length; index++) {
      if (index != activeIndex) drawPin(index);
    }
    drawPin(activeIndex);
  }

  @override
  bool shouldRepaint(_MapPins previous) =>
      activeIndex != previous.activeIndex || !listEquals(points, previous.points) ||
      background != previous.background || grid != previous.grid || inactivePin != previous.inactivePin ||
      activePin != previous.activePin || ink != previous.ink;
}
