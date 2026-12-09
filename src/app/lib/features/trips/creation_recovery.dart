import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/afterglow.dart';
import '../../app/design.dart';
import '../../app/afterglow_language.dart';
import '../privacy/recovery.dart';

/// Checks server-side operation bindings on demand without storing draft text.
class TripCreationRecovery extends StatefulWidget {
  const TripCreationRecovery({required this.load, super.key});
  final Future<List<RecoveryResult>> Function() load;

  @override
  State<TripCreationRecovery> createState() => _TripCreationRecoveryState();
}

class _TripCreationRecoveryState extends State<TripCreationRecovery> {
  Future<List<RecoveryResult>>? report;

  void check() {
    final next = Future.sync(widget.load);
    next.ignore(); // FutureBuilder attaches on the next frame.
    setState(() {
      report = next;
    });
  }

  @override
  void didUpdateWidget(covariant TripCreationRecovery oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.load != widget.load) report = null;
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      TextButton.icon(
        onPressed: report == null ? check : () => setState(() => report = null),
        icon: const Icon(Icons.history),
        label: Text(
          afterglowText(
            context,
            report == null ? 'Check recent creations' : 'Hide recent creations',
          ),
        ),
      ),
      if (report case final request?)
        FutureBuilder<List<RecoveryResult>>(
          future: request,
          builder: (context, snapshot) {
            if (snapshot.connectionState != ConnectionState.done) {
              return Text(afterglowText(context, 'Checking saved requests…'));
            }
            if (snapshot.hasError) {
              return StatePanel(
                afterglowText(context, 'Could not check requests'),
                message: afterglowText(context, 'Reconnect and try again.'),
                action: OutlinedButton(
                  onPressed: check,
                  child: Text(afterglowText(context, 'Retry')),
                ),
              );
            }
            final entries = snapshot.requireData
                .where((entry) => entry.intent.kind == 'CREATE')
                .toList();
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  afterglowText(
                    context,
                    'Checks up to 12 recent operations recorded online. Unsent trip details remain in the original session.',
                  ),
                ),
                if (entries.isEmpty)
                  Text(
                    afterglowText(context, 'No recent trip creation requests.'),
                  ),
                for (final entry in entries)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text(
                      entry.state == 'confirmed'
                          ? entry.title ??
                                afterglowText(context, 'Created trip')
                          : '${afterglowText(context, 'Trip creation')} · ${afterglowText(context, switch (entry.state) {
                              'uncertain' => 'not confirmed',
                              'expired' => 'retry window expired',
                              'unavailable' => 'no longer available',
                              'changed-intent' => 'details do not match',
                              _ => 'not completed',
                            })}',
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                    subtitle: Text(
                      '${AfterglowDates.format(context, entry.intent.issued.toLocal())} · '
                      '${MaterialLocalizations.of(context).formatTimeOfDay(TimeOfDay.fromDateTime(entry.intent.issued.toLocal()))}',
                    ),
                    trailing: entry.state == 'confirmed'
                        ? TextButton(
                            onPressed: () => context.go(
                              '/trips/${Uri.encodeComponent(entry.intent.target)}',
                            ),
                            child: Text(
                              afterglowText(context, 'Open trip'),
                              semanticsLabel:
                                  '${afterglowVietnamese(context) ? 'Mở' : 'Open'} ${entry.title ?? afterglowText(context, 'trip')}',
                            ),
                          )
                        : null,
                  ),
                TextButton.icon(
                  onPressed: check,
                  icon: const Icon(Icons.refresh),
                  label: Text(afterglowText(context, 'Recheck requests')),
                ),
              ],
            );
          },
        ),
    ],
  );
}
