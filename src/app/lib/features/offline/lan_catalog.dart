import 'dart:convert';

import '../discovery/repository.dart';
import '../trips/editing.dart';
import '../trips/repository.dart';
import 'lan_pilot.dart';

class LanCatalog {
  LanCatalog(this.read);
  final Future<String> Function() read;
  Future<TripData>? _loading;

  Future<TripData> load() => _loading ??= _load();

  Future<TripData> _load() async {
    try {
      return asRow(jsonDecode(await read()));
    } catch (_) {
      _loading = null;
      rethrow;
    }
  }

  List<ContentCard> _cards(TripData data, ContentKind kind) {
    final rows = asRows(data[kind == ContentKind.place ? 'places' : 'guides']);
    return [
      for (final row in rows)
        ContentCard(
          ContentRef(
            kind,
            row['id'] as String,
            version: kind == ContentKind.guide ? row['version'] as String : '',
          ),
          row,
        ),
    ]..sort((a, b) => a.title.compareTo(b.title));
  }

  Future<Catalog> browse() async {
    final data = await load();
    return Catalog(
      asRows(data['destinations']),
      _cards(data, ContentKind.place),
      _cards(data, ContentKind.guide),
      notice:
          data['sources']['stb-tourist-attractions']['attribution'] as String,
    );
  }

  Future<TargetResult> resolve(ContentRef ref) async {
    if (ref.kind == ContentKind.place && ref.id == LanPilotPlaces.placeId) {
      return const LanPilotPlaces().resolve(ref);
    }
    const missing = TargetResult(TargetStatus.unavailable);
    if (ref.kind == ContentKind.post) return missing;
    final data = await load();
    for (final card in _cards(data, ref.kind)) {
      if (card.ref.id != ref.id) continue;
      if (card.ref.version != ref.version) {
        return TargetResult(TargetStatus.superseded, card: card);
      }
      return TargetResult(
        TargetStatus.available,
        card: card,
        source: asRow(data['sources'][card.data['sourceId']]),
      );
    }
    return missing;
  }

  Future<TripSource?> preview(String key) async {
    final source = (await load())['tripSources'][key];
    return source == null ? null : TripSource(asRow(source));
  }

  Future<TripData?> placeForPlan(String id) async {
    final data = await load();
    for (final row in asRows(data['places'])) {
      if (row['id'] != id) continue;
      final policy = data['policies'][row['sourceId']];
      final fields = policy?['fields']?['places'] as List? ?? const [];
      if (policy?['status'] == 'eligible' &&
          policy?['privateTripCopy'] == 'durable-v1' &&
          fields.contains('id') &&
          fields.contains('name')) {
        return {'name': row['name']};
      }
    }
    return null;
  }
}
