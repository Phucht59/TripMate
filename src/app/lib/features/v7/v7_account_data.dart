import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'v7_account_download_stub.dart'
    if (dart.library.js_interop) 'v7_account_download_web.dart';
import 'v7_account_export.dart';
import 'v7_live.dart';
import 'v7_overlays.dart';
import 'v7_public_links.dart';
import 'v7_state.dart';
import 'v7_tokens.dart';

class V7AccountData extends StatefulWidget {
  const V7AccountData({super.key, required this.repository, required this.vi});

  final V7LiveRepository repository;
  final bool vi;

  @override
  State<V7AccountData> createState() => _V7AccountDataState();
}

class _V7AccountDataState extends State<V7AccountData> {
  late Future<bool> _request = widget.repository.hasDeletionRequest();
  bool _submitting = false;

  String _text(String vi, String en) => widget.vi ? vi : en;

  Future<void> _submit() async {
    final accepted = await showV7ConfirmDialog(
      context,
      title: _text('Gửi yêu cầu xóa tài khoản?', 'Request account deletion?'),
      message: _text(
        'TripMate sẽ xem xét yêu cầu đối với tài khoản và dữ liệu liên quan. Tài khoản vẫn hoạt động trong lúc chờ xử lý.',
        'TripMate will review the request for your account and related data. Your account stays active while the request is reviewed.',
      ),
      confirmLabel: _text('Gửi yêu cầu', 'Submit request'),
    );
    if (!mounted || !accepted) return;
    setState(() => _submitting = true);
    try {
      await widget.repository.requestAccountDeletion();
      if (mounted) setState(() => _request = Future.value(true));
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            _text(
              'Chưa gửi được yêu cầu. Vui lòng thử lại.',
              'The request could not be sent. Please try again.',
            ),
          ),
        ),
      );
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      V7PublicLinks(isVietnamese: widget.vi),
      FutureBuilder<bool>(
        future: _request,
        builder: (context, snapshot) {
          if (snapshot.hasError) {
            return TextButton(
              onPressed: () => setState(
                () => _request = widget.repository.hasDeletionRequest(),
              ),
              child: Text(
                _text('Tải lại trạng thái yêu cầu', 'Reload request status'),
              ),
            );
          }
          if (snapshot.data == true) {
            return ListTile(
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.check_circle_outline),
              title: Text(
                _text(
                  'TripMate đã nhận yêu cầu xóa dữ liệu.',
                  'TripMate received your data deletion request.',
                ),
              ),
            );
          }
          return OutlinedButton.icon(
            onPressed: _submitting || !snapshot.hasData ? null : _submit,
            icon: const Icon(Icons.delete_outline),
            label: Text(
              _text('Yêu cầu xóa tài khoản', 'Request account deletion'),
            ),
          );
        },
      ),
    ],
  );
}

class V7LocalAccountData extends ConsumerWidget {
  const V7LocalAccountData({super.key});

  Future<void> _export(BuildContext context, V7AppState state) async {
    final data = v7PersonalData(state);
    if (data == null) return;
    final json = const JsonEncoder.withIndent('  ').convert(data);
    final vi = state.isVietnamese;
    try {
      if (v7CanDownloadJson) {
        downloadV7Json('tripmate-${state.currentUser!.handle}.json', json);
        return;
      }
      await Clipboard.setData(ClipboardData(text: json));
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text(v7T(vi, 'Đã sao chép dữ liệu JSON.', 'JSON copied.')),
        ));
      }
    } catch (_) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text(v7T(vi, 'Chưa thể xuất dữ liệu. Hãy thử lại.', 'Could not export data. Try again.')),
        ));
      }
    }
  }

  Future<void> _request(BuildContext context, WidgetRef ref, String accountId, bool vi) async {
    final confirmed = await showV7ConfirmDialog(
      context,
      title: v7T(vi, 'Yêu cầu xoá tài khoản?', 'Request account deletion?'),
      message: v7T(vi,
        'Yêu cầu được ghi trong phiên thử nghiệm cục bộ. Tài khoản vẫn hoạt động trong lúc chờ xử lý.',
        'The request is recorded in this local session. Your account stays active while the request is pending.'),
      confirmLabel: v7T(vi, 'Gửi yêu cầu', 'Submit request'),
    );
    if (!context.mounted || !confirmed || ref.read(v7StateProvider).currentUserId != accountId) return;
    if (!ref.read(v7StateProvider.notifier).requestLocalAccountDeletion(accountId)) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(v7T(vi, 'Chưa ghi được yêu cầu. Hãy thử lại.', 'Could not record the request. Try again.')),
      ));
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(v7StateProvider);
    final vi = state.isVietnamese;
    final id = state.currentUserId;
    if (id == null) {
      return Text(v7T(vi, 'Đăng nhập để quản lý dữ liệu tài khoản.', 'Sign in to manage account data.'));
    }
    final pending = state.pendingAccountDeletionIds.contains(id);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(v7T(vi,
          'JSON chứa dữ liệu của bạn trong phiên hiện tại và thông tin mô tả ảnh, video.',
          'The JSON includes your current session data and photo and video metadata.')),
        const SizedBox(height: 8),
        Wrap(
          spacing: 10,
          runSpacing: 10,
          children: [
            OutlinedButton.icon(
              icon: Icon(v7CanDownloadJson ? Icons.download_outlined : Icons.copy_outlined),
              label: Text(v7CanDownloadJson
                  ? v7T(vi, 'Xuất dữ liệu cá nhân (JSON)', 'Export personal data (JSON)')
                  : v7T(vi, 'Sao chép dữ liệu cá nhân (JSON)', 'Copy personal data (JSON)')),
              onPressed: () => _export(context, ref.read(v7StateProvider)),
            ),
            if (!pending)
              OutlinedButton.icon(
                style: OutlinedButton.styleFrom(foregroundColor: context.v7.danger),
                icon: const Icon(Icons.delete_outline),
                label: Text(v7T(vi, 'Yêu cầu xoá tài khoản', 'Request account deletion')),
                onPressed: () => _request(context, ref, id, vi),
              ),
          ],
        ),
        if (pending)
          Semantics(
            liveRegion: true,
            child: ListTile(
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.schedule_rounded),
              title: Text(v7T(vi, 'Yêu cầu xoá tài khoản đang chờ xử lý', 'Account deletion request pending')),
              subtitle: Text(v7T(vi, 'Đã ghi nhận trong phiên cục bộ.', 'Recorded in this local session.')),
            ),
          ),
      ],
    );
  }
}
