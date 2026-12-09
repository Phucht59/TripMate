import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart'
    show DocumentSnapshot, FirebaseException, QuerySnapshot;
import 'package:flutter/rendering.dart' show RenderAbstractViewport;
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/afterglow.dart';
import '../../app/afterglow_language.dart';
import '../../app/design.dart';
import '../social/composer.dart';
import '../social/discussion.dart';
import '../social/living_guide.dart';
import '../social/media_gallery.dart';
import '../social/media_repository.dart';
import '../social/post_reactions.dart';
import '../social/repository.dart';
import '../trips/creation.dart';
import '../trips/editor_panels.dart';
import '../trips/repository.dart';
import 'afterglow_create.dart';
import 'afterglow_media.dart';
import 'member_directory.dart';
import 'moments.dart';
import 'place_reviews.dart';
import 'repository.dart';
import 'views.dart';

part 'explore.dart';
part 'community.dart';
part 'details.dart';
part 'guide_library.dart';
part 'today_discovery.dart';

Future<bool?> _openDiscoveryCard(
  BuildContext context,
  DiscoveryRepository repo,
  ContentRef ref,
) {
  if (afterglowEnabled &&
      ref.kind == ContentKind.place &&
      MediaQuery.sizeOf(context).width >= Editorial.wide) {
    context.go('/explore/place/${Uri.encodeComponent(ref.id)}');
    return Future.value(null);
  }
  if (afterglowEnabled &&
      ref.kind == ContentKind.guide &&
      MediaQuery.sizeOf(context).width >= Editorial.wide) {
    context.go(
      '/explore/guide/${Uri.encodeComponent(ref.id)}/${Uri.encodeComponent(ref.version)}',
    );
    return Future.value(null);
  }
  if (afterglowEnabled &&
      ref.kind == ContentKind.post &&
      MediaQuery.sizeOf(context).width >= Editorial.wide) {
    context.go('/community/post/${Uri.encodeComponent(ref.id)}');
    return Future.value(null);
  }
  return openContent(context, repo, ref);
}

Future<bool?> openContent(
  BuildContext context,
  DiscoveryRepository repo,
  ContentRef ref, {
  String? title,
}) => openPanel(context, title ?? ref.kind.label, _ContentDetail(repo, ref));
Future<bool?> openProfile(
  BuildContext context,
  DiscoveryRepository repo,
  String id,
) {
  if (afterglowEnabled &&
      MediaQuery.sizeOf(context).width >= Editorial.wide &&
      ModalRoute.of(context) is PageRoute &&
      GoRouter.maybeOf(context) != null) {
    context.go('/community/profile/${Uri.encodeComponent(id)}');
    return Future.value(null);
  }
  return openPanel(context, 'Profile', CommunityScreen(repo, author: id));
}

Future<bool?> openSaved(BuildContext context, DiscoveryRepository repo) =>
    openPanel(context, 'Saved', SavedScreen(repo, asPanel: true));

class CommunityVisibility extends InheritedWidget {
  const CommunityVisibility(this.active, {required super.child, super.key});
  final bool active;
  static bool of(BuildContext context) =>
      context
          .dependOnInheritedWidgetOfExactType<CommunityVisibility>()
          ?.active ??
      true;
  @override
  bool updateShouldNotify(CommunityVisibility oldWidget) =>
      active != oldWidget.active;
}

class SavedVisibility extends InheritedWidget {
  const SavedVisibility(this.active, {required super.child, super.key});

  final bool active;

  static bool of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<SavedVisibility>()?.active ??
      true;

  @override
  bool updateShouldNotify(SavedVisibility oldWidget) =>
      active != oldWidget.active;
}
