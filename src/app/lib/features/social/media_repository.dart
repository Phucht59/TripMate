import 'dart:convert';
import 'dart:math';
import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:http/http.dart' as http;

import '../../app/afterglow.dart';

const afterglowMediaEnabled =
    afterglowEnabled && bool.fromEnvironment('TRIPMATE_AFTERGLOW_MEDIA');
const afterglowVideoEnabled =
    afterglowMediaEnabled && bool.fromEnvironment('TRIPMATE_AFTERGLOW_VIDEO');
final afterglowMediaProvider = Provider<AfterglowMedia?>((ref) => null);

class SelectedPhoto {
  const SelectedPhoto(this.bytes, this.contentType);

  final Uint8List bytes;
  final String contentType;
}

class MediaFailure implements Exception {
  const MediaFailure(this.message);

  final String message;
}

class UploadedPhoto {
  UploadedPhoto.fromData(Map data)
    : id = data['id'] as String,
      width = data['width'] as int,
      height = data['height'] as int,
      video = data['kind'] == 'video';

  final String id;
  final int width;
  final int height;
  final bool video;
}

class AfterglowMedia {
  const AfterglowMedia(this.getToken, {required this.endpoint});

  final Future<String?> Function() getToken;
  final Uri endpoint;

  static const maxImageBytes = 10 * 1024 * 1024;
  static const maxVideoBytes = 32 * 1024 * 1024;
  static const maxPhotos = 4;
  static const configuredEndpoint = String.fromEnvironment(
    'TRIPMATE_AFTERGLOW_MEDIA_ENDPOINT',
  );
  static const deadline = Duration(seconds: 20);

  static Uri? endpointFor({required bool fixture}) {
    final value = Uri.tryParse(configuredEndpoint);
    if (value == null || value.host.isEmpty || value.userInfo.isNotEmpty ||
        value.hasQuery || value.hasFragment || !value.path.endsWith('/v5/media')) {
      return null;
    }
    if (fixture) {
      return value.scheme == 'http' &&
              const ['127.0.0.1', 'localhost'].contains(value.host)
          ? value
          : null;
    }
    return value.scheme == 'https' &&
            !const ['127.0.0.1', 'localhost'].contains(value.host)
        ? value
        : null;
  }

  static String newUploadScope() {
    final random = Random.secure();
    return List.generate(
      16,
      (_) => random.nextInt(256).toRadixString(16).padLeft(2, '0'),
    ).join();
  }

  Future<Map<String, String>> _identity() async {
    final token = await getToken();
    if (token == null || token.isEmpty) {
      throw const MediaFailure('Sign in to open this photo.');
    }
    return {'Authorization': 'Bearer $token'};
  }

  Uri _resource(String path, {Map<String, String>? queryParameters}) =>
      endpoint.replace(
        path: '${endpoint.path}/$path',
        queryParameters: queryParameters,
      );

  Future<UploadedPhoto> upload(SelectedPhoto photo, String scope) async {
    final response = await http
        .post(
          _resource('drafts', queryParameters: {'scope': scope}),
          headers: {
            ...await _identity(),
            'Content-Type': photo.contentType.isEmpty
                ? 'application/octet-stream'
                : photo.contentType,
          },
          body: photo.bytes,
        )
        .timeout(
          photo.contentType.startsWith('video/')
              ? const Duration(seconds: 65)
              : deadline,
        );
    if (response.statusCode != 200) {
      final video = photo.contentType.startsWith('video/');
      throw MediaFailure(switch (response.statusCode) {
        413 when video => 'Each video must be 32 MB or smaller.',
        413 => 'Each image must be 10 MB or smaller.',
        422 when video =>
          'Choose a supported MP4 or WebM clip up to 30 seconds.',
        422 => 'Choose a valid JPEG, PNG or WebP photo.',
        429 => 'Uploads are busy. Try again shortly.',
        _ => 'The file could not be uploaded. Check the connection and retry.',
      });
    }
    return UploadedPhoto.fromData(jsonDecode(response.body) as Map);
  }

  Future<Uint8List> photo(
    UploadedPhoto photo, {
    String? post,
    bool thumb = false,
  }) async {
    final variant = thumb ? 'thumb' : 'display';
    final path = post == null
        ? 'drafts/${Uri.encodeComponent(photo.id)}/$variant'
        : 'posts/${Uri.encodeComponent(post)}/${Uri.encodeComponent(photo.id)}/$variant';
    final response = await http
        .get(_resource(path), headers: await _identity())
        .timeout(deadline);
    if (response.statusCode != 200) {
      throw const MediaFailure('Photo unavailable.');
    }
    return response.bodyBytes;
  }
}
