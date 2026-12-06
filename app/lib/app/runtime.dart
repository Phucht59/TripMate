import 'package:firebase_core/firebase_core.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

const fixtureProject = 'demo-tripmate-foundation';

enum RuntimeEnvironment {
  localFixture('LOCAL_FIXTURE'),
  cloudSandbox('CLOUD_SANDBOX'),
  production('PRODUCTION');

  const RuntimeEnvironment(this.label);
  final String label;
}

class RuntimeIdentity {
  const RuntimeIdentity._(this.environment, this.project, {this.emulatorHost});

  final RuntimeEnvironment environment;
  final String project;
  final String? emulatorHost;
  bool get fixture => environment == RuntimeEnvironment.localFixture;
  bool get production => environment == RuntimeEnvironment.production;
  String get namespace => '${environment.label}/$project';

  // The local format already exists in B12 journals.
  String get journalNamespace => fixture ? project : namespace;
}

final runtimeProvider = Provider<RuntimeIdentity?>((ref) => null);
final localPwaProvider = Provider<bool>((ref) => false);
final localWorkspaceProvider = Provider<bool>((ref) => false);

bool loopbackOrigin(Uri uri) =>
    (uri.scheme == 'http' || uri.scheme == 'https') &&
    const ['127.0.0.1', 'localhost'].contains(uri.host);

RuntimeIdentity selectFixture({
  required String mode,
  required String host,
  required bool android,
  Uri? webOrigin,
}) {
  if (mode != RuntimeEnvironment.localFixture.label ||
      (host != '127.0.0.1' && !(android && host == '10.0.2.2')) ||
      (webOrigin != null && !loopbackOrigin(webOrigin))) {
    throw const FormatException('Local environment selection rejected.');
  }
  return RuntimeIdentity._(
    RuntimeEnvironment.localFixture,
    fixtureProject,
    emulatorHost: host,
  );
}

/// Public Firebase web configuration paired with a reviewed admission record.
/// Provisioning and owner approval take place outside the application.
class ReviewedSandbox {
  const ReviewedSandbox({required this.options, required this.review});
  final FirebaseOptions options;
  final String review;
}

RuntimeIdentity selectSandbox({
  required String mode,
  required String project,
  required String emulatorHost,
  required Uri? webOrigin,
  required ReviewedSandbox? reviewed,
}) {
  if (mode != RuntimeEnvironment.cloudSandbox.label ||
      emulatorHost.isNotEmpty ||
      webOrigin == null ||
      !loopbackOrigin(webOrigin) ||
      reviewed == null ||
      reviewed.review.trim().isEmpty ||
      project != reviewed.options.projectId ||
      !RegExp(r'^[a-z][a-z0-9-]{4,28}[a-z0-9]$').hasMatch(project) ||
      project.startsWith('demo-') ||
      reviewed.options.appId.isEmpty ||
      !reviewed.options.appId.contains(':web:') ||
      reviewed.options.apiKey.isEmpty) {
    throw const FormatException('Cloud sandbox admission is closed.');
  }
  return RuntimeIdentity._(RuntimeEnvironment.cloudSandbox, project);
}

RuntimeIdentity selectProduction({
  required String mode,
  required String project,
  required Uri? webOrigin,
  required FirebaseOptions options,
}) {
  if (mode != RuntimeEnvironment.production.label ||
      webOrigin == null ||
      webOrigin.scheme != 'https' ||
      webOrigin.host == 'localhost' ||
      webOrigin.host == '127.0.0.1' ||
      webOrigin.host.isEmpty ||
      project.trim().isEmpty ||
      project.startsWith('demo-') ||
      options.projectId != project ||
      options.apiKey.isEmpty ||
      options.appId.isEmpty ||
      !options.appId.contains(':web:') ||
      options.messagingSenderId.isEmpty) {
    throw const FormatException('Production environment selection rejected.');
  }
  return RuntimeIdentity._(RuntimeEnvironment.production, project);
}
