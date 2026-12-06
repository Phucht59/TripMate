import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/afterglow.dart';
import '../../app/design.dart';
import 'repository.dart';

Future<bool?> openPanel(BuildContext context, String title, Widget body) {
  final wide = MediaQuery.sizeOf(context).width >= Editorial.wide;
  Widget surface(BuildContext context) {
    final close = MaterialLocalizations.of(context).closeButtonTooltip;
    return Scaffold(
      appBar: AppBar(
        leading: afterglowEnabled
            ? Tooltip(
                message: close,
                excludeFromSemantics: true,
                child: IconButton(
                  icon: Icon(Icons.close, semanticLabel: close),
                  onPressed: () => Navigator.maybePop(context),
                ),
              )
            : const CloseButton(),
        title: Text(title),
      ),
      body: body,
    );
  }

  if (!wide) {
    return Navigator.of(
      context,
      rootNavigator: true,
    ).push<bool>(MaterialPageRoute(builder: surface, fullscreenDialog: true));
  }
  return showGeneralDialog<bool>(
    context: context,
    barrierLabel: 'Close $title',
    barrierDismissible: true,
    barrierColor: Colors.black38,
    transitionDuration: MediaQuery.disableAnimationsOf(context)
        ? Duration.zero
        : const Duration(milliseconds: 180),
    pageBuilder: (context, _, _) => Align(
      alignment: Alignment.centerRight,
      child: SizedBox(
        width: 490,
        height: double.infinity,
        child: surface(context),
      ),
    ),
  );
}

Widget loadingContent() => const Padding(
  padding: EdgeInsets.all(18),
  child: Center(child: CircularProgressIndicator(semanticsLabel: 'Loading')),
);

Widget failedContent(VoidCallback retry, {Object? error}) {
  final stale = error is StaleFeed;
  final quota =
      error is FirebaseException && error.code == 'resource-exhausted';
  return StatePanel(
    quota
        ? 'Quota unavailable'
        : stale
        ? 'This feed changed'
        : 'Could not load content',
    message: stale
        ? 'Refresh to see the current release.'
        : quota
        ? 'Try again after service access resets.'
        : 'Check the connection and try again.',
    action: quota
        ? null
        : OutlinedButton(onPressed: retry, child: const Text('Retry')),
  );
}

Widget loadContent<T>(
  Future<T> future,
  VoidCallback retry,
  Widget Function(T) content,
) => FutureBuilder<T>(
  future: future,
  builder: (context, snapshot) {
    if (snapshot.connectionState != ConnectionState.done) {
      return loadingContent();
    }
    if (snapshot.hasError) {
      return failedContent(retry, error: snapshot.error);
    }
    return content(snapshot.data as T);
  },
);
