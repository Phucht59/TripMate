import 'package:material_ui/material_ui.dart';

/// Session actions made available to routes opened above the desktop shell.
class SessionControls extends InheritedWidget {
  const SessionControls({
    required this.signOut,
    required super.child,
    super.key,
  });

  final VoidCallback? signOut;

  static SessionControls? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<SessionControls>();

  @override
  bool updateShouldNotify(SessionControls oldWidget) =>
      oldWidget.signOut != signOut;
}
