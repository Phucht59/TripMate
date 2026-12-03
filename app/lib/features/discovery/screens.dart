import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/design.dart';
import '../social/composer.dart';
import '../social/living_guide.dart';
import '../social/repository.dart';
import '../trips/creation.dart';
import '../trips/editor_panels.dart';
import '../trips/repository.dart';
import 'repository.dart';
import 'views.dart';

part 'explore.dart';
part 'community.dart';
part 'details.dart';
part 'guide_library.dart';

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
) => openPanel(context, 'Profile', CommunityScreen(repo, author: id));
Future<bool?> openSaved(BuildContext context, DiscoveryRepository repo) =>
    openPanel(context, 'Saved', _SavedScreen(repo));
