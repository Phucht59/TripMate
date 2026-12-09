import 'package:flutter_test/flutter_test.dart';
import 'package:tripmate/core/domain/revision_guard.dart';

void main() {
  test('FND-U01 valid intent at exact revision', () {
    const i = RenameIntent(
      operationId: 'op-a',
      expectedRevision: 7,
      title: 'City trip',
    );
    expect(i.validateAgainst(7), isNull);
    expect(i.validateAgainst(8), 'REVISION_CONFLICT');
  });
  test('FND-U02 malformed operation and empty title denied', () {
    expect(
      const RenameIntent(
        operationId: 'bad/path',
        expectedRevision: 1,
        title: 'x',
      ).validateAgainst(1),
      'INVALID_INTENT',
    );
    expect(
      const RenameIntent(
        operationId: 'ok',
        expectedRevision: 1,
        title: ' ',
      ).validateAgainst(1),
      'INVALID_INTENT',
    );
  });
  test('FND-U03 no false saved for unknown/submitted', () {
    for (final s in CommandStatus.values) {
      expect(isConfirmed(s), s == CommandStatus.confirmed);
    }
  });
}
