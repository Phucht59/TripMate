import '../discovery/repository.dart' show normalizeSearch;

final _titleSeparators = RegExp(r'\s+[-‐‑‒–—−·&/]\s+');

String normalizeV7Search(String text) =>
    normalizeSearch(text.replaceAll(_titleSeparators, ' '));
