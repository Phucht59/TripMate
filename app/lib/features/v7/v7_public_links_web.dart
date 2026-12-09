import 'package:web/web.dart' as web;

bool openPublicPage(String url) {
  web.window.open(url, '_blank', 'noopener,noreferrer');
  return true;
}
