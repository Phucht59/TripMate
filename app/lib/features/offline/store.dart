import 'package:drift/drift.dart';

import 'package.dart';

enum SavedDownloadStatus { ready, stale, restricted }

typedef SealedGrant = ({String tag, Uint8List bytes});
typedef SealedDownload = ({
  String id,
  SavedDownloadStatus status,
  Uint8List? bytes,
});
typedef PreparedRecords = ({
  SealedGrant? grant,
  List<SealedDownload> downloads,
});

abstract interface class PreparedStorage {
  Future<SealedGrant?> grant();
  Future<List<SealedDownload>> downloads();
  Future<PreparedRecords> inventory();
  Future<bool> containsDownload(String id);
  Future<void> promote({
    required String id,
    required SealedGrant owner,
    required Uint8List sealed,
    required Future<void> Function(Uint8List staged) validateBeforeCommit,
  });
  Future<void> mark({
    required String tag,
    required SealedDownload expected,
    required SavedDownloadStatus status,
  });
  Future<void> remove(String tag, String id);
  Future<void> clear();
  Future<void> close();
}

class PreparedStore extends GeneratedDatabase implements PreparedStorage {
  PreparedStore(super.executor);

  @override
  int get schemaVersion => preparedSchema;

  @override
  List<TableInfo<Table, Object?>> get allTables => const [];

  @override
  List<DatabaseSchemaEntity> get allSchemaEntities => const [];

  @override
  MigrationStrategy get migration => MigrationStrategy(
    onCreate: (_) async {
      await customStatement('''
        CREATE TABLE prepared_grant (
          slot INTEGER PRIMARY KEY CHECK(slot = 1),
          tag TEXT NOT NULL CHECK(length(tag) = 64),
          sealed BLOB NOT NULL CHECK(length(sealed) <= 2048)
        )
      ''');
      await customStatement('''
        CREATE TABLE prepared_trip (
          trip_id TEXT PRIMARY KEY NOT NULL CHECK(length(trip_id) = 20),
          status INTEGER NOT NULL CHECK(status BETWEEN 0 AND 2),
          sealed BLOB CHECK(length(sealed) <= ${maximumPackageBytes + 64}),
          CHECK((status = 2) = (sealed IS NULL))
        )
      ''');
    },
    onUpgrade: (_, _, _) async =>
        throw const DownloadFailure(DownloadIssue.invalid),
  );

  @override
  Future<SealedGrant?> grant() async {
    final row = await customSelect('SELECT tag, sealed FROM prepared_grant')
        .getSingleOrNull();
    return row == null
        ? null
        : (tag: row.read<String>('tag'), bytes: row.read<Uint8List>('sealed'));
  }

  @override
  Future<List<SealedDownload>> downloads() async => [
    for (final row in await customSelect('''
      SELECT trip_id, status, sealed FROM prepared_trip ORDER BY trip_id
      LIMIT ${maximumDownloads + 1}
    ''').get())
      (
        id: row.read<String>('trip_id'),
        status: SavedDownloadStatus.values[row.read<int>('status')],
        bytes: row.readNullable<Uint8List>('sealed'),
      ),
  ];

  @override
  Future<bool> containsDownload(String id) async =>
      (await customSelect(
        'SELECT 1 FROM prepared_trip WHERE trip_id = ?',
        variables: [Variable.withString(id)],
      ).getSingleOrNull()) !=
      null;

  @override
  Future<PreparedRecords> inventory() => transaction(
    () async => (grant: await grant(), downloads: await downloads()),
  );

  Future<void> _assertTag(String tag) async {
    if ((await grant())?.tag != tag) {
      throw const DownloadFailure(DownloadIssue.restricted);
    }
  }

  /// Uncommitted rows are the staging area. SQLite publishes the complete grant
  /// and package together only after validation and the final authority check.
  @override
  Future<void> promote({
    required String id,
    required SealedGrant owner,
    required Uint8List sealed,
    required Future<void> Function(Uint8List staged) validateBeforeCommit,
  }) => transaction(() async {
    final previous = await grant();
    if (previous != null && previous.tag != owner.tag) {
      throw const DownloadFailure(DownloadIssue.restricted);
    }
    if (!await containsDownload(id) &&
        (await downloads()).length >= maximumDownloads) {
      throw const DownloadFailure(DownloadIssue.limit);
    }
    await customStatement(
      '''
      INSERT INTO prepared_trip(trip_id, status, sealed) VALUES (?, 0, ?)
      ON CONFLICT(trip_id) DO UPDATE SET status = 0, sealed = excluded.sealed
    ''',
      [id, sealed],
    );
    final staged = await customSelect(
      'SELECT sealed FROM prepared_trip WHERE trip_id = ?',
      variables: [Variable.withString(id)],
    ).getSingle();
    await validateBeforeCommit(staged.read<Uint8List>('sealed'));
    await customStatement(
      '''
      INSERT INTO prepared_grant(slot, tag, sealed) VALUES (1, ?, ?)
      ON CONFLICT(slot) DO UPDATE SET tag = excluded.tag, sealed = excluded.sealed
    ''',
      [owner.tag, owner.bytes],
    );
  });

  @override
  Future<void> mark({
    required String tag,
    required SealedDownload expected,
    required SavedDownloadStatus status,
  }) => transaction(() async {
    await _assertTag(tag);
    if (expected.bytes == null) return;
    await customStatement(
      '''
      UPDATE prepared_trip SET status = ?, sealed = CASE WHEN ? = 2 THEN NULL ELSE sealed END
      WHERE trip_id = ? AND sealed = ?
    ''',
      [status.index, status.index, expected.id, expected.bytes],
    );
  });

  @override
  Future<void> remove(String tag, String id) => transaction(() async {
    await _assertTag(tag);
    await customStatement('DELETE FROM prepared_trip WHERE trip_id = ?', [id]);
  });

  @override
  Future<void> clear() => transaction(() async {
    await customStatement('DELETE FROM prepared_trip');
    await customStatement('DELETE FROM prepared_grant');
  });
}
