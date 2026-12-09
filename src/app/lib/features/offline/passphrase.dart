import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

Future<String?> openPreparedPassphrase(
  BuildContext context, {
  required bool initial,
}) => showDialog<String>(
  context: context,
  barrierDismissible: false,
  builder: (context) => AlertDialog(
    title: Text(
      initial ? 'Set an offline passphrase' : 'Unlock prepared trips',
    ),
    content: SizedBox(
      width: 370,
      child: PreparedPassphraseForm(
        initial: initial,
        onResult: (result) => Navigator.pop(context, result),
      ),
    ),
  ),
);

class PreparedPassphraseForm extends StatefulWidget {
  const PreparedPassphraseForm({
    required this.initial,
    required this.onResult,
    super.key,
  });

  final bool initial;
  final ValueChanged<String?> onResult;

  @override
  State<PreparedPassphraseForm> createState() => _PreparedPassphraseFormState();
}

class _PreparedPassphraseFormState extends State<PreparedPassphraseForm> {
  final _passphrase = TextEditingController();
  final _confirmation = TextEditingController();
  String? _error;

  void submit() {
    final value = _passphrase.text;
    final error = switch (value) {
      final text when text.length < 14 || text.length > 256 =>
        'Use 14 to 256 characters.',
      final text when widget.initial && text != _confirmation.text =>
        'The passphrases must match.',
      _ => null,
    };
    if (error != null) {
      setState(() => _error = error);
      return;
    }
    finish(value);
  }

  void finish(String? result) {
    _passphrase.clear();
    _confirmation.clear();
    FocusManager.instance.primaryFocus?.unfocus();
    TextInput.finishAutofillContext(shouldSave: false);
    widget.onResult(result);
  }

  @override
  void dispose() {
    _passphrase.clear();
    _confirmation.clear();
    _passphrase.dispose();
    _confirmation.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
    child: Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (widget.initial) ...[
          const Text(
            'Use a separate passphrase to protect the trips stored in this browser.',
          ),
          const SizedBox(height: 12),
        ],
        TextField(
          autofocus: true,
          controller: _passphrase,
          obscureText: true,
          autocorrect: false,
          enableSuggestions: false,
          textInputAction: widget.initial
              ? TextInputAction.next
              : TextInputAction.done,
          onSubmitted: widget.initial ? null : (_) => submit(),
          decoration: InputDecoration(
            labelText: 'Offline passphrase',
            errorText: _error,
          ),
        ),
        if (widget.initial) ...[
          const SizedBox(height: 10),
          TextField(
            controller: _confirmation,
            obscureText: true,
            autocorrect: false,
            enableSuggestions: false,
            textInputAction: TextInputAction.done,
            onSubmitted: (_) => submit(),
            decoration: const InputDecoration(labelText: 'Confirm passphrase'),
          ),
        ],
        const SizedBox(height: 14),
        OverflowBar(
          alignment: MainAxisAlignment.end,
          spacing: 8,
          children: [
            TextButton(
              onPressed: () => finish(null),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: submit,
              child: Text(widget.initial ? 'Continue' : 'Unlock'),
            ),
          ],
        ),
      ],
    ),
  );
}
