/// Pure B03 command-envelope skeleton. Not authorization or a datastore.
class RenameIntent {
  const RenameIntent({
    required this.operationId,
    required this.expectedRevision,
    required this.title,
  });
  final String operationId;
  final int expectedRevision;
  final String title;
  String? validateAgainst(int confirmedRevision) {
    if (!RegExp(r'^[A-Za-z0-9_-]{1,64}$').hasMatch(operationId) ||
        expectedRevision < 1 ||
        title.trim().isEmpty ||
        title.length > 120) {
      return 'INVALID_INTENT';
    }
    if (expectedRevision != confirmedRevision) return 'REVISION_CONFLICT';
    return null;
  }
}

enum CommandStatus { draft, submitted, confirmed, rejected, conflict, unknown }

/// UI must not label an unknown or queued operation as saved.
bool isConfirmed(CommandStatus status) => status == CommandStatus.confirmed;
