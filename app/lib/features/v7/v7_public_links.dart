import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'v7_public_links_stub.dart'
    if (dart.library.js_interop) 'v7_public_links_web.dart';

Future<void> openV7ExternalLink(BuildContext context, Uri uri, {required bool vi}) async {
  final url = uri.toString();
  if (openPublicPage(url)) return;
  await Clipboard.setData(ClipboardData(text: url));
  if (context.mounted) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(vi ? 'Đã sao chép liên kết.' : 'Link copied.')),
    );
  }
}

class V7PublicLinks extends StatelessWidget {
  const V7PublicLinks({super.key, this.isVietnamese});

  final bool? isVietnamese;

  Future<void> _open(BuildContext context, String path, bool vi) =>
      openV7ExternalLink(context, Uri.https('heytripmate.me', '/$path'), vi: vi);

  @override
  Widget build(BuildContext context) {
    final vi =
        isVietnamese ?? Localizations.localeOf(context).languageCode == 'vi';
    return Wrap(
      alignment: WrapAlignment.center,
      children: [
        TextButton(
          onPressed: () => _open(context, 'privacy', vi),
          child: Text(vi ? 'Quyền riêng tư' : 'Privacy policy'),
        ),
        TextButton(
          onPressed: () => _open(context, 'data-deletion', vi),
          child: Text(vi ? 'Xóa dữ liệu' : 'Data deletion'),
        ),
      ],
    );
  }
}
