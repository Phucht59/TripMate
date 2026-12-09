import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tripmate/features/discovery/repository.dart';
import 'package:tripmate/features/discovery/screens.dart';

class DelayedFollowing implements FollowingRepository {
  final reads = <Completer<Set<String>>>[];
  final write = Completer<void>();
  final writes = <(String, bool)>[];

  @override
  Future<Set<String>> followedProfiles(Set<String> targets) {
    final pending = Completer<Set<String>>();
    reads.add(pending);
    return pending.future;
  }

  @override
  Future<void> setFollowing(String target, bool follow) {
    writes.add((target, follow));
    return write.future;
  }
}

void main() {
  testWidgets('late follow status from an old account is ignored', (
    tester,
  ) async {
    final previous = DelayedFollowing();
    final next = DelayedFollowing();
    FollowingRepository active = previous;
    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          home: StatefulBuilder(
            builder: (context, update) => Scaffold(
              body: Column(
                children: [
                  TextButton(
                    onPressed: () => update(() => active = next),
                    child: const Text('Switch account'),
                  ),
                  ProfileFollow(active, 'theo'),
                ],
              ),
            ),
          ),
        ),
      ),
    );
    await tester.pump();
    expect(previous.reads, hasLength(1));
    await tester.tap(find.text('Switch account'));
    await tester.pump();
    expect(next.reads, hasLength(1));
    previous.reads.single.complete({'theo'});
    await tester.pump();
    expect(find.text('Unfollow'), findsNothing);
    expect(find.text('Checking follow status…'), findsOneWidget);
    next.reads.single.complete({});
    await tester.pumpAndSettle();
    expect(find.text('Follow'), findsOneWidget);
  });

  testWidgets('late write is ignored after switching away and back', (
    tester,
  ) async {
    final previous = DelayedFollowing();
    final next = DelayedFollowing();
    FollowingRepository active = previous;
    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          home: StatefulBuilder(
            builder: (context, update) => Scaffold(
              body: Column(
                children: [
                  TextButton(
                    onPressed: () => update(
                      () => active = identical(active, previous)
                          ? next
                          : previous,
                    ),
                    child: const Text('Switch account'),
                  ),
                  ProfileFollow(active, 'theo', initial: false),
                ],
              ),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('Follow'));
    await tester.pump();
    expect(previous.writes, [('theo', true)]);
    await tester.tap(find.text('Switch account'));
    await tester.pump();
    await tester.tap(find.text('Switch account'));
    await tester.pump();
    previous.write.complete();
    await tester.pumpAndSettle();
    expect(previous.reads, isEmpty);
    expect(find.text('Follow'), findsOneWidget);
    expect(find.text('Unfollow'), findsNothing);
    expect(
      tester.widget<FilledButton>(find.byType(FilledButton)).onPressed,
      isNotNull,
    );
  });
}
