import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter/semantics.dart' show SemanticsRole;
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';

import '../social/media_repository.dart' show MediaFailure;
import '../social/media_selection.dart';
import 'v7_components.dart';
import 'v7_editor_keyboard_stub.dart'
    if (dart.library.js_interop) 'v7_editor_keyboard_web.dart';
import 'v7_models.dart';
import 'v7_state.dart';
import 'v7_tokens.dart';

/// Prompts Guest users to sign in or switch to a demo account (BR-02).
Future<bool> ensureV7SignedIn(
  BuildContext context,
  WidgetRef ref, {
  String actionLabel = 'thực hiện thao tác này',
}) async {
  final state = ref.read(v7StateProvider);
  if (!state.isGuest) return true;

  final signedIn = await showDialog<bool>(
    context: context,
    builder: (ctx) => AlertDialog(
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(V7Radius.xl),
      ),
      title: const Text('Đăng nhập để tiếp tục'),
      content: Text(
        'Bạn đang xem ở chế độ Khách (Guest). Đăng nhập bằng tài khoản TripMate để $actionLabel mà không mất trang hiện tại.',
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(ctx).pop(false),
          child: const Text('Để sau'),
        ),
        FilledButton(
          onPressed: () {
            ref.read(v7StateProvider.notifier).switchAccount('u_phuc');
            Navigator.of(ctx).pop(true);
          },
          child: const Text('Đăng nhập (@phuc)'),
        ),
      ],
    ),
  );
  return signedIn == true;
}

/// Destructive or Unsaved Changes confirmation dialog (04-popups-and-overlays.png #9 & BR-12).
Future<bool> showV7ConfirmDialog(
  BuildContext context, {
  required String title,
  required String message,
  required String confirmLabel,
  String cancelLabel = 'Huỷ',
  bool isDestructive = true,
}) async {
  final c = context.v7;
  final result = await showDialog<bool>(
    context: context,
    builder: (ctx) => AlertDialog(
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(V7Radius.xl),
      ),
      title: Text(title),
      content: Text(message),
      actions: [
        OutlinedButton(
          onPressed: () => Navigator.of(ctx).pop(false),
          child: Text(cancelLabel),
        ),
        FilledButton(
          style: isDestructive
              ? FilledButton.styleFrom(backgroundColor: c.danger)
              : null,
          onPressed: () => Navigator.of(ctx).pop(true),
          child: Text(confirmLabel),
        ),
      ],
    ),
  );
  return result == true;
}

Future<void> showV7PostAppealDialog(BuildContext context, WidgetRef ref, V7Post post) =>
    _showV7ModerationRequest(context, ref, post: post);

Future<void> showV7CatalogCorrectionDialog(BuildContext context, WidgetRef ref, V7Place place) async {
  if (!await ensureV7SignedIn(context, ref, actionLabel: 'đề xuất hiệu chỉnh') || !context.mounted) return;
  await _showV7ModerationRequest(context, ref, place: place);
}

Future<void> _showV7ModerationRequest(
  BuildContext context,
  WidgetRef ref, {
  V7Post? post,
  V7Place? place,
}) async {
  assert((post == null) != (place == null));
  final owner = ref.read(v7StateProvider).currentUserId;
  final form = GlobalKey<FormState>();
  var reason = '';
  String? hours;
  String? price;
  String? error;
  await showDialog<void>(
    context: context,
    builder: (dialogContext) => StatefulBuilder(
      builder: (formContext, update) => AlertDialog(
        scrollable: true,
        title: Text(place == null ? 'Khiếu nại về bài viết' : 'Đề xuất hiệu chỉnh'),
        content: Form(
          key: form,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (place != null) ...[
                Text(place.name),
                const SizedBox(height: 8),
                TextFormField(
                  decoration: const InputDecoration(labelText: 'Giờ mở cửa đề xuất'),
                  onChanged: (value) => hours = value.trim(),
                ),
                const SizedBox(height: 8),
                TextFormField(
                  decoration: const InputDecoration(labelText: 'Chi phí đề xuất'),
                  onChanged: (value) => price = value.trim(),
                ),
                const SizedBox(height: 8),
              ],
              TextFormField(
                decoration: const InputDecoration(labelText: 'Lý do'),
                maxLines: 3,
                onChanged: (value) => reason = value.trim(),
                validator: (_) => reason.isEmpty ? 'Nhập lý do.' : null,
              ),
              if (error != null)
                Text(error!, style: TextStyle(color: formContext.v7.danger)),
            ],
          ),
        ),
        actions: [
          OutlinedButton(
            onPressed: () => Navigator.of(dialogContext).pop(),
            child: const Text('Huỷ'),
          ),
          FilledButton(
            onPressed: () {
              if (!form.currentState!.validate() || !context.mounted) return;
              final current = ref.read(v7StateProvider);
              if (current.currentUserId != owner) {
                Navigator.of(dialogContext).pop();
                return;
              }
              if (place != null && (hours == null || hours!.isEmpty || hours == place.openingHours) &&
                  (price == null || price!.isEmpty || price == place.priceHint)) {
                update(() => error = 'Nhập giờ mở cửa hoặc chi phí mới.');
                return;
              }
              final notifier = ref.read(v7StateProvider.notifier);
              final saved = place == null
                  ? notifier.submitPostAppeal(post!.id, reason)
                  : notifier.submitCatalogCorrection(place.id, (openingHours: hours, priceHint: price), reason);
              if (saved) {
                Navigator.of(dialogContext).pop();
              } else {
                update(() => error = 'Chưa thể gửi yêu cầu. Hãy thử lại.');
              }
            },
            child: Text(place == null ? 'Gửi khiếu nại' : 'Gửi đề xuất'),
          ),
        ],
      ),
    ),
  );
}

/// Add Place to Trip Modal (02-trips-and-planner.png #5).
Future<void> showV7AddToTripModal(
  BuildContext context,
  WidgetRef ref,
  V7Place place,
) async {
  if (!await ensureV7SignedIn(context, ref, actionLabel: 'thêm địa điểm vào chuyến đi')) {
    return;
  }
  final state = ref.read(v7StateProvider);
  final editableTrips = state.trips.where((trip) =>
      state.canEditTrip(trip) && trip.lifecycle != V7TripLifecycle.archived &&
      trip.days.isNotEmpty).toList();

  if (!context.mounted) return;
  if (editableTrips.isEmpty) {
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Bạn chưa có chuyến đi nào có quyền chỉnh sửa.')),
    );
    return;
  }

  String selectedTripId = editableTrips.first.id;
  int selectedDay = editableTrips.first.days.first.dayNumber;
  String selectedTime = '';
  const title = 'Thêm vào chuyến đi';

  await showDialog<void>(
    context: context,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, setState) {
        final trip = editableTrips.firstWhere((t) => t.id == selectedTripId);
        final phone = v7UsesPhoneLayout(MediaQuery.sizeOf(ctx).width);
        final dialog = Dialog(
          semanticsRole: SemanticsRole.none,
          alignment: phone ? Alignment.bottomCenter : Alignment.center,
          insetPadding: phone ? EdgeInsets.zero : const EdgeInsets.symmetric(horizontal: 40, vertical: 24),
          shape: RoundedRectangleBorder(
            borderRadius: phone
                ? const BorderRadius.vertical(top: Radius.circular(V7Radius.xl))
                : BorderRadius.circular(V7Radius.xl),
          ),
          clipBehavior: Clip.antiAlias,
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 540),
            child: SingleChildScrollView(
              child: SizedBox(
                width: double.infinity,
                child: Padding(
              padding: const EdgeInsets.all(V7Space.xl),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          title,
                          style: Theme.of(ctx).textTheme.titleLarge,
                        ),
                      ),
                      IconButton(
                        tooltip: 'Đóng',
                        onPressed: () => Navigator.of(ctx).pop(),
                        icon: const Icon(Icons.close_rounded),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: ctx.v7.surfaceSubtle,
                      borderRadius: BorderRadius.circular(V7Radius.md),
                    ),
                    child: Row(
                      children: [
                        V7MediaImage(
                          assetPath: place.coverAsset,
                          isMissing: place.isMissingMedia,
                          width: 60,
                          height: 48,
                          borderRadius: BorderRadius.circular(V7Radius.sm),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(place.name,
                                  style: const TextStyle(
                                      fontWeight: FontWeight.w700)),
                              Text('${place.region} · ${place.category}',
                                  style: TextStyle(
                                      fontSize: 12.5,
                                      color: ctx.v7.inkSecondary)),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),
                  const Text('Chọn chuyến đi',
                      style: TextStyle(fontWeight: FontWeight.w600)),
                  const SizedBox(height: 6),
                  DropdownButtonFormField<String>(
                    initialValue: selectedTripId,
                    isExpanded: true,
                    items: editableTrips
                        .map((t) => DropdownMenuItem(
                              value: t.id,
                              child: Text('${t.title} (${t.days.length} ngày)'),
                            ))
                        .toList(),
                    onChanged: (val) {
                      if (val == null) return;
                      final next =
                          editableTrips.firstWhere((t) => t.id == val);
                      setState(() {
                        selectedTripId = val;
                        selectedDay = next.days.first.dayNumber;
                      });
                    },
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text('Ngày trong lịch trình',
                                style: TextStyle(fontWeight: FontWeight.w600)),
                            const SizedBox(height: 6),
                            DropdownButtonFormField<int>(
                              key: ValueKey(selectedTripId),
                              initialValue: selectedDay,
                              isExpanded: true,
                              items: trip.days
                                  .map((d) => DropdownMenuItem(
                                        value: d.dayNumber,
                                        child: Text('Ngày ${d.dayNumber} · ${d.dateLabel}'),
                                      ))
                                  .toList(),
                              onChanged: (v) {
                                if (v != null) setState(() => selectedDay = v);
                              },
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text('Khung giờ',
                                style: TextStyle(fontWeight: FontWeight.w600)),
                            const SizedBox(height: 6),
                            DropdownButtonFormField<String>(
                              initialValue: selectedTime,
                              isExpanded: true,
                              items: const [
                                DropdownMenuItem(value: '', child: Text('Chưa hẹn giờ')),
                                DropdownMenuItem(
                                    value: '08:30 – 10:30',
                                    child: Text('08:30 – 10:30')),
                                DropdownMenuItem(
                                    value: '14:00 – 16:00',
                                    child: Text('14:00 – 16:00')),
                                DropdownMenuItem(
                                    value: '17:00 – 19:00',
                                    child: Text('17:00 – 19:00')),
                              ],
                              onChanged: (v) {
                                if (v != null) setState(() => selectedTime = v);
                              },
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 20),
                  Wrap(
                    alignment: WrapAlignment.end,
                    spacing: 10,
                    runSpacing: 8,
                    children: [
                      OutlinedButton(
                        onPressed: () => Navigator.of(ctx).pop(),
                        child: const Text('Huỷ'),
                      ),
                      FilledButton.icon(
                        icon: const Icon(Icons.add_task_rounded, size: 18),
                        label: const Text('Thêm & mở Planner'),
                        onPressed: () {
                          ref.read(v7StateProvider.notifier).addPlaceToTrip(
                                tripId: selectedTripId,
                                dayNumber: selectedDay,
                                place: place,
                                timeRange: selectedTime,
                              );
                          Navigator.of(ctx).pop();
                          context.go('/trips/$selectedTripId/planner');
                        },
                      ),
                    ],
                  ),
                ],
                ),
              ),
            ),
            ),
          ),
        );
        return V7ModalSemantics(title: title, child: dialog);
      },
    ),
  );
}

/// Save to Collection modal (04-popups-and-overlays.png #3).
Future<void> showV7SaveToCollectionModal(
  BuildContext context,
  WidgetRef ref, {
  required V7SavedKind kind,
  required String targetId,
  required String title,
  required String subtitle,
  required String thumbnailAsset,
}) async {
  if (!await ensureV7SignedIn(context, ref, actionLabel: 'lưu vào bộ sưu tập')) {
    return;
  }
  if (ref.read(v7LiveProvider) != null) {
    ref.read(v7StateProvider.notifier).saveItemToCollection(
      kind: kind,
      targetId: targetId,
      title: title,
      subtitle: subtitle,
      thumbnailAsset: thumbnailAsset,
      collectionId: 'bookmarks',
    );
    return;
  }
  if (!context.mounted) return;
  final owner = ref.read(v7StateProvider).currentUserId;
  final newColController = TextEditingController();
  ({String? collectionId, String? name, bool saved})? retry;

  await showDialog<void>(
    context: context,
    builder: (ctx) => StatefulBuilder(builder: (ctx, update) => Consumer(
      builder: (ctx, ref, _) {
        final state = ref.watch(v7StateProvider);
        if (state.currentUserId != owner || !state.canSaveTarget(kind, targetId)) {
          return AlertDialog(
            title: const Text('Nội dung không còn khả dụng'),
            actions: [
              TextButton(onPressed: () => Navigator.of(ctx).pop(), child: const Text('Đóng')),
            ],
          );
        }

        void apply(({String? collectionId, String? name, bool saved}) attempt) {
          final current = ref.read(v7StateProvider);
          if (current.currentUserId != owner || !current.canSaveTarget(kind, targetId)) return;
          if (current.simulateOffline || current.simulateMutationError) {
            update(() => retry = attempt);
            return;
          }
          final actions = ref.read(v7StateProvider.notifier);
          final collectionId = attempt.collectionId ?? actions.createCollection(attempt.name!);
          if (collectionId == null) return;
          final applied = actions.saveItemToCollection(
            kind: kind,
            targetId: targetId,
            title: title,
            subtitle: subtitle,
            thumbnailAsset: thumbnailAsset,
            collectionId: collectionId,
            saved: attempt.saved,
          );
          update(() => retry = applied ? null : attempt);
          if (applied && attempt.name != null) newColController.clear();
        }

        return Dialog(
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(V7Radius.xl),
          ),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 440),
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(V7Space.xl),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text('Lưu vào bộ sưu tập',
                            style: Theme.of(ctx).textTheme.titleLarge),
                      ),
                      IconButton(
                        tooltip: 'Đóng bộ sưu tập',
                        onPressed: () => Navigator.of(ctx).pop(),
                        icon: const Icon(Icons.close_rounded),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text(title,
                      style: TextStyle(
                          fontWeight: FontWeight.w600,
                          color: ctx.v7.inkSecondary)),
                  const SizedBox(height: 12),
                  if (retry case final pending?)
                    Semantics(
                      liveRegion: true,
                      child: Wrap(
                        spacing: 8,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          Text('Chưa cập nhật mục đã lưu.',
                              style: TextStyle(color: ctx.v7.danger)),
                          TextButton(onPressed: () => apply(pending), child: const Text('Thử lại')),
                          if (const bool.fromEnvironment('TRIPMATE_V71_QA') &&
                              (state.simulateOffline || state.simulateMutationError))
                            TextButton(
                              onPressed: () {
                                final actions = ref.read(v7StateProvider.notifier);
                                actions.setSimulateOffline(false);
                                actions.setSimulateMutationError(false);
                              },
                              child: const Text('Tắt mô phỏng'),
                            ),
                        ],
                      ),
                    ),
                  ...state.myCollections.map((col) {
                    final saved = state.savedItems.any((s) =>
                        s.kind == kind &&
                        s.targetId == targetId &&
                        s.collectionId == col.id);
                    final count = state.savedItems
                        .where((s) => s.collectionId == col.id)
                        .length;
                    return CheckboxListTile(
                      value: saved,
                      contentPadding: EdgeInsets.zero,
                      title: Text(col.name,
                          style: const TextStyle(fontWeight: FontWeight.w600)),
                      subtitle: Text('$count mục'),
                      secondary: V7MediaImage(
                        assetPath: col.coverAsset,
                        width: 40,
                        height: 40,
                        borderRadius: BorderRadius.circular(8),
                      ),
                      onChanged: (value) => apply((collectionId: col.id, name: null, saved: value == true)),
                    );
                  }),
                  const Divider(height: 20),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: newColController,
                          autofillHints: null,
                          decoration: const InputDecoration(
                            labelText: 'Tên bộ sưu tập mới',
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      FilledButton(
                        onPressed: () {
                          final name = newColController.text.trim();
                          if (name.isEmpty) return;
                          apply((collectionId: null, name: name, saved: true));
                        },
                        child: const Text('Tạo'),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        );
      },
    )),
  );
  newColController.dispose();
}

/// Publish Sanitized Snapshot Modal (04-popups-and-overlays.png #7 & BR-05).
Future<void> showV7PublishTripModal(
  BuildContext context,
  WidgetRef ref,
  V7Trip trip,
) async {
  V7Audience audience = V7Audience.public;
  bool allowCopy = true;
  final summaryCtrl = TextEditingController(
    text:
        'Lịch trình ${trip.title} (${trip.days.length} ngày) đã tự động ẩn toàn bộ ghi chú riêng tư, mã đặt chỗ và chi phí nội bộ.',
  );

  await showDialog<void>(
    context: context,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, setState) => Dialog(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(V7Radius.xl),
        ),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 560),
          child: Padding(
            padding: const EdgeInsets.all(V7Space.xl),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text('Xuất bản bản snapshot công khai',
                            style: Theme.of(ctx).textTheme.titleLarge),
                      ),
                      IconButton(
                        onPressed: () => Navigator.of(ctx).pop(),
                        icon: const Icon(Icons.close_rounded),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: ctx.v7.successSoft,
                      borderRadius: BorderRadius.circular(V7Radius.md),
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Icon(Icons.verified_user_outlined,
                            color: ctx.v7.success, size: 20),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            'Bảo vệ quyền riêng tư (BR-05): Ghi chú riêng tư, tài liệu cá nhân (${trip.privateDocuments.length} mục), chi phí nội bộ và email thành viên sẽ KHÔNG xuất hiện trong bản xuất bản.',
                            style: TextStyle(
                                fontSize: 13, color: ctx.v7.inkPrimary),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                  TextField(
                    autofillHints: null,
                    controller: summaryCtrl,
                    maxLines: 2,
                    decoration: const InputDecoration(
                      labelText: 'Giới thiệu ngắn cho người xem',
                    ),
                  ),
                  const SizedBox(height: 14),
                  const Text('Chế độ hiển thị',
                      style: TextStyle(fontWeight: FontWeight.w600)),
                  RadioGroup<V7Audience>(
                    groupValue: audience,
                    onChanged: (v) {
                      if (v != null) setState(() => audience = v);
                    },
                    child: const Column(
                      children: [
                        RadioListTile<V7Audience>(
                          value: V7Audience.public,
                          contentPadding: EdgeInsets.zero,
                          title: Text('Công khai'),
                          subtitle: Text(
                              'Hiển thị trên cộng đồng và cho phép mở qua liên kết'),
                        ),
                        RadioListTile<V7Audience>(
                          value: V7Audience.linkOnly,
                          contentPadding: EdgeInsets.zero,
                          title: Text('Chỉ người có liên kết'),
                          subtitle:
                              Text('Không xuất hiện trên bảng tin khám phá'),
                        ),
                      ],
                    ),
                  ),
                  SwitchListTile(
                    value: allowCopy,
                    contentPadding: EdgeInsets.zero,
                    title: const Text('Cho phép sao chép độc lập'),
                    subtitle: const Text(
                        'Người khác có thể dùng làm mẫu mà không ảnh hưởng chuyến gốc'),
                    onChanged: (v) => setState(() => allowCopy = v),
                  ),
                  const SizedBox(height: 16),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      OutlinedButton(
                        onPressed: () => Navigator.of(ctx).pop(),
                        child: const Text('Huỷ'),
                      ),
                      const SizedBox(width: 10),
                      FilledButton.icon(
                        icon: const Icon(Icons.publish_rounded, size: 18),
                        label: const Text('Xuất bản & xem bản công khai'),
                        onPressed: () {
                          final pubId = ref
                              .read(v7StateProvider.notifier)
                              .publishTripSnapshot(
                                tripId: trip.id,
                                audience: audience,
                                allowCopy: allowCopy,
                                customSummary: summaryCtrl.text,
                              );
                          Navigator.of(ctx).pop();
                          if (pubId != null) {
                            context.go('/publication/$pubId');
                          }
                        },
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    ),
  );
  summaryCtrl.dispose();
}

/// Independent Copy Preview Modal (BR-06, BR-07: select all or partial days).
Future<void> showV7CopyItineraryModal(
  BuildContext context,
  WidgetRef ref, {
  required String sourceTitle,
  required List<V7TripDay> days,
  required String? Function(Set<int> days, Set<String>? places,
      ({String tripId, int dayNumber})? destination) onConfirmCopy,
}) async {
  if (!await ensureV7SignedIn(context, ref, actionLabel: 'sao chép lịch trình này')) {
    return;
  }
  final selectedDays = days.map((d) => d.dayNumber).toSet();
  final state = ref.read(v7StateProvider);
  final places = {
    for (final day in days)
      for (final activity in day.activities)
        ?activity.placeId: state.placeById(activity.placeId!)?.name ?? activity.title,
  };
  final selectedPlaces = <String>{};
  final destinations = state.trips.where((trip) =>
      state.canEditTrip(trip) && trip.days.isNotEmpty &&
      trip.lifecycle != V7TripLifecycle.archived &&
      trip.lifecycle != V7TripLifecycle.completed).toList();
  V7Trip? destination;
  int? destinationDay;
  String? error;
  var selectPlaces = false;
  if (!context.mounted) return;

  await showDialog<void>(
    context: context,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, setState) => Dialog(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(V7Radius.xl),
        ),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 480),
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(V7Space.xl),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Dùng lịch trình này',
                    style: Theme.of(ctx).textTheme.titleLarge),
                const SizedBox(height: 6),
                Text(
                  'Chọn nội dung từ "$sourceTitle" để đưa vào lịch trình của bạn.',
                  style: Theme.of(ctx).textTheme.bodyMedium,
                ),
                const SizedBox(height: 12),
                if (places.isNotEmpty)
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    title: const Text('Chọn theo địa điểm'),
                    value: selectPlaces,
                    onChanged: (enabled) => setState(() => selectPlaces = enabled),
                  ),
                if (selectPlaces)
                  for (final entry in places.entries)
                    CheckboxListTile(
                      value: selectedPlaces.contains(entry.key),
                      contentPadding: EdgeInsets.zero,
                      title: Text(entry.value),
                      onChanged: (value) => setState(() {
                        if (value == true) {
                          selectedPlaces.add(entry.key);
                        } else {
                          selectedPlaces.remove(entry.key);
                        }
                      }),
                    )
                else ...days.map((d) {
                  final checked = selectedDays.contains(d.dayNumber);
                  return CheckboxListTile(
                    value: checked,
                    contentPadding: EdgeInsets.zero,
                    title: Text('Ngày ${d.dayNumber}: ${d.title}'),
                    subtitle: Text('${d.activities.length} hoạt động'),
                    onChanged: (v) {
                      setState(() {
                        if (v == true) {
                          selectedDays.add(d.dayNumber);
                        } else if (selectedDays.length > 1) {
                          selectedDays.remove(d.dayNumber);
                        }
                      });
                    },
                  );
                }),
                const SizedBox(height: 16),
                if (destinations.isNotEmpty)
                  DropdownButtonFormField<String>(
                    isExpanded: true,
                    initialValue: '',
                    decoration: const InputDecoration(labelText: 'Đích sao chép'),
                    items: [
                      const DropdownMenuItem(value: '', child: Text('Tạo chuyến đi mới')),
                      for (final trip in destinations)
                        DropdownMenuItem(
                          value: trip.id,
                          child: Text('Thêm vào ${trip.title}', overflow: TextOverflow.ellipsis),
                        ),
                    ],
                    onChanged: (id) => setState(() {
                      destination = destinations.where((trip) => trip.id == id).firstOrNull;
                      destinationDay = destination?.days.first.dayNumber;
                      error = null;
                    }),
                  ),
                if (destination case final trip?) ...[
                  const SizedBox(height: 10),
                  DropdownButtonFormField<int>(
                    key: ValueKey(trip.id),
                    isExpanded: true,
                    initialValue: destinationDay,
                    decoration: const InputDecoration(labelText: 'Ngày đích'),
                    items: [
                      for (final day in trip.days)
                        DropdownMenuItem(
                          value: day.dayNumber,
                          child: Text('Ngày ${day.dayNumber} · ${day.title}',
                              overflow: TextOverflow.ellipsis),
                        ),
                    ],
                    onChanged: (day) => setState(() => destinationDay = day),
                  ),
                ],
                if (error != null) Padding(
                  padding: const EdgeInsets.only(top: 10),
                  child: Text(error!, style: TextStyle(color: ctx.v7.danger)),
                ),
                const SizedBox(height: 16),
                Wrap(
                  spacing: 10,
                  runSpacing: 8,
                  alignment: WrapAlignment.end,
                  children: [
                    OutlinedButton(
                      onPressed: () => Navigator.of(ctx).pop(),
                      child: const Text('Huỷ'),
                    ),
                    FilledButton(
                      onPressed: selectPlaces && selectedPlaces.isEmpty ? null : () {
                        final target = (destination != null && destinationDay != null)
                            ? (tripId: destination!.id, dayNumber: destinationDay!)
                            : null;
                        final tripId = onConfirmCopy(
                          selectPlaces ? days.map((day) => day.dayNumber).toSet() : selectedDays,
                          selectPlaces ? selectedPlaces : null,
                          target,
                        );
                        if (tripId == null) {
                          setState(() => error = 'Không thể sao chép lịch trình vào đích đã chọn.');
                          return;
                        }
                        Navigator.of(ctx).pop();
                        context.go('/trips/$tripId/planner${target == null ? '' : '?day=${target.dayNumber}'}');
                      },
                      child: Text(selectPlaces
                          ? 'Sao chép (${selectedPlaces.length} địa điểm)'
                          : 'Sao chép (${selectedDays.length} ngày)'),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    ),
  );
}

/// Invite & Manage Collaborators Modal (04-popups-and-overlays.png #4 & BR-08).
Future<void> showV7InviteCollaboratorsModal(
  BuildContext context,
  WidgetRef ref,
  String tripId,
) async {
  await showDialog<void>(
    context: context,
    builder: (ctx) => Consumer(
      builder: (ctx, ref, _) {
        final state = ref.watch(v7StateProvider);
        final trip = state.tripById(tripId);
        if (trip == null) return const SizedBox.shrink();
        final isOwner = trip.ownerId == state.currentUserId;

        return Dialog(
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(V7Radius.xl),
          ),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 500),
            child: Padding(
              padding: const EdgeInsets.all(V7Space.xl),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text('Mời cộng tác viên & phân quyền',
                            style: Theme.of(ctx).textTheme.titleLarge),
                      ),
                      IconButton(
                        onPressed: () => Navigator.of(ctx).pop(),
                        icon: const Icon(Icons.close_rounded),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  ...state.users
                      .where((u) => !u.isModerator && u.id != trip.ownerId)
                      .map((user) {
                    final member = trip.members
                        .cast<V7TripMember?>()
                        .firstWhere((m) => m?.userId == user.id && m?.revoked == false,
                            orElse: () => null);
                    return ListTile(
                      contentPadding: EdgeInsets.zero,
                      leading: V7Avatar.user(user, size: 36),
                      title: Text(user.displayName,
                          style: const TextStyle(fontWeight: FontWeight.w600)),
                      subtitle: Text('@${user.handle}${member != null && !member.accepted ? ' · Đang chờ chấp nhận' : ''}'),
                      trailing: isOwner
                          ? Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                if (member == null)
                                  FilledButton.tonal(
                                    onPressed: () {
                                      ref
                                          .read(v7StateProvider.notifier)
                                          .inviteOrUpdateMember(
                                            tripId: trip.id,
                                            userId: user.id,
                                            role: V7MemberRole.editor,
                                          );
                                    },
                                    child: const Text('Mời Editor'),
                                  )
                                else ...[
                                  DropdownButton<V7MemberRole>(
                                    value: member.role,
                                    underline: const SizedBox.shrink(),
                                    items: const [
                                      DropdownMenuItem(
                                        value: V7MemberRole.editor,
                                        child: Text('Editor'),
                                      ),
                                      DropdownMenuItem(
                                        value: V7MemberRole.viewer,
                                        child: Text('Viewer'),
                                      ),
                                    ],
                                    onChanged: (role) {
                                      if (role == null) return;
                                      ref
                                          .read(v7StateProvider.notifier)
                                          .inviteOrUpdateMember(
                                            tripId: trip.id,
                                            userId: user.id,
                                            role: role,
                                          );
                                    },
                                  ),
                                  IconButton(
                                    tooltip: 'Thu hồi quyền',
                                    icon: Icon(Icons.person_remove_outlined,
                                        color: ctx.v7.danger),
                                    onPressed: () {
                                      ref
                                          .read(v7StateProvider.notifier)
                                          .revokeMember(
                                            tripId: trip.id,
                                            userId: user.id,
                                          );
                                    },
                                  ),
                                ],
                              ],
                            )
                          : V7PillBadge(
                              label: member == null
                                  ? 'Chưa tham gia'
                                  : member.role.name.toUpperCase(),
                            ),
                    );
                  }),
                ],
              ),
            ),
          ),
        );
      },
    ),
  );
}

enum V7EditorExit { keepEditing, discard, saveDraft }

Widget guardV7EditorClose({required VoidCallback close, required Widget child}) =>
    _V7EditorCloseGuard(close: close, child: child);

class _V7EditorCloseGuard extends StatefulWidget {
  const _V7EditorCloseGuard({required this.close, required this.child});

  final VoidCallback close;
  final Widget child;

  @override
  State<_V7EditorCloseGuard> createState() => _V7EditorCloseGuardState();
}

class _V7EditorCloseGuardState extends State<_V7EditorCloseGuard> {
  late final VoidCallback _stopListening;

  @override
  void initState() {
    super.initState();
    HardwareKeyboard.instance.addHandler(_handleKeyboard);
    _stopListening = listenForEditorEscape(_closeCurrentEditor);
  }

  @override
  void dispose() {
    HardwareKeyboard.instance.removeHandler(_handleKeyboard);
    _stopListening();
    super.dispose();
  }

  bool _handleKeyboard(KeyEvent event) {
    return event is KeyDownEvent &&
        event.logicalKey == LogicalKeyboardKey.escape && _closeCurrentEditor();
  }

  bool _closeCurrentEditor() {
    if (!mounted || ModalRoute.of(context)?.isCurrent != true) return false;
    widget.close();
    return true;
  }

  @override
  Widget build(BuildContext context) => PopScope(
      canPop: false,
      onPopInvokedWithResult: (popped, _) {
        if (!popped) widget.close();
      },
      child: widget.child,
    );
}

Future<V7EditorExit> confirmV7EditorExit(BuildContext context, String editor) async {
  final choice = await showDialog<V7EditorExit>(
    context: context,
    builder: (dialog) => AlertDialog(
      title: const Text('Bạn có thay đổi chưa lưu'),
      content: Text('Bạn muốn lưu bản nháp cho $editor trước khi đóng?'),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(dialog, V7EditorExit.keepEditing),
          child: const Text('Tiếp tục chỉnh sửa'),
        ),
        TextButton(
          onPressed: () => Navigator.pop(dialog, V7EditorExit.discard),
          child: const Text('Bỏ thay đổi'),
        ),
        FilledButton(
          onPressed: () => Navigator.pop(dialog, V7EditorExit.saveDraft),
          child: const Text('Lưu nháp'),
        ),
      ],
    ),
  );
  return choice ?? V7EditorExit.keepEditing;
}

/// Canonical review editor with a private draft for each place.
Future<void> showV7ReviewEditorModal(
  BuildContext context,
  WidgetRef ref,
  V7Place place,
) async {
  if (!await ensureV7SignedIn(context, ref, actionLabel: 'viết đánh giá địa điểm')) {
    return;
  }
  final state = ref.read(v7StateProvider);
  final owner = state.currentUserId;
  if (owner == null || !context.mounted) return;
  final drafts = ref.read(v7ReviewEditDraftsProvider);
  final key = (owner, place.id);
  final existing = state.reviews.cast<V7Review?>().firstWhere(
        (r) => r?.placeId == place.id && r?.authorId == owner,
        orElse: () => null,
      );

  final draft = drafts[key];
  var rating = draft?.rating ?? existing?.rating ?? 5;
  var body = draft?.body ?? existing?.body ?? '';
  var confirming = false;

  await showDialog<void>(
    context: context,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, setState) {
        Future<void> close() async {
          if (confirming) return;
          final dirty = rating != (draft?.rating ?? existing?.rating ?? 5) ||
              body != (draft?.body ?? existing?.body ?? '');
          if (dirty) {
            confirming = true;
            final choice = await confirmV7EditorExit(ctx, 'đánh giá này');
            confirming = false;
            if (!ctx.mounted || choice == V7EditorExit.keepEditing) return;
            if (choice == V7EditorExit.saveDraft &&
                ref.read(v7StateProvider).currentUserId == owner) {
              drafts[key] = (rating: rating, body: body);
            }
          }
          if (ctx.mounted) Navigator.of(ctx).pop();
        }

        return guardV7EditorClose(
          close: close,
          child: Dialog(
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(V7Radius.xl),
            ),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 480),
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(V7Space.xl),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      existing == null ? 'Viết đánh giá' : 'Cập nhật đánh giá chuẩn của bạn',
                      style: Theme.of(ctx).textTheme.titleLarge,
                    ),
                    const SizedBox(height: 6),
                    if (draft != null) const Text('Đã khôi phục bản nháp'),
                    Text(
                      '${place.name} · Mỗi tài khoản giữ 1 đánh giá chuẩn (BR-11).',
                      style: Theme.of(ctx).textTheme.bodyMedium,
                    ),
                    const SizedBox(height: 14),
                    Wrap(
                      children: List.generate(5, (i) {
                        final star = i + 1;
                        return IconButton(
                          tooltip: '$star sao',
                          onPressed: () => setState(() => rating = star),
                          icon: Icon(
                            star <= rating
                                ? Icons.star_rounded
                                : Icons.star_outline_rounded,
                            color: const Color(0xFFE59A1D),
                            size: 32,
                          ),
                        );
                      }),
                    ),
                    const SizedBox(height: 8),
                    TextFormField(
                      autofillHints: null,
                      initialValue: body,
                      onChanged: (value) => body = value,
                      maxLines: 4,
                      decoration: const InputDecoration(
                        labelText: 'Nội dung đánh giá',
                        hintText: 'Chia sẻ trải nghiệm thực tế, thời điểm nên đi, lưu ý...',
                      ),
                    ),
                    const SizedBox(height: 16),
                    Wrap(
                      alignment: WrapAlignment.end,
                      spacing: 10,
                      children: [
                        OutlinedButton(
                          onPressed: close,
                          child: const Text('Huỷ'),
                        ),
                        FilledButton(
                          onPressed: () {
                            if (body.trim().isEmpty ||
                                ref.read(v7StateProvider).currentUserId != owner) {
                              return;
                            }
                            ref.read(v7StateProvider.notifier).upsertReview(
                                  placeId: place.id,
                                  rating: rating,
                                  body: body,
                                );
                            drafts.remove(key);
                            Navigator.of(ctx).pop();
                          },
                          child: Text(existing == null ? 'Đăng đánh giá' : 'Lưu cập nhật'),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    ),
  );
}

/// Share Post Modal (01-community-post-and-composer.png #5).
Future<void> showV7SharePostModal(
  BuildContext context,
  WidgetRef ref,
  V7Post post,
) async {
  final initial = ref.read(v7StateProvider);
  final source = post.repostOfId == null ? post : initial.postById(post.repostOfId!);
  if (source == null || !initial.canViewPost(source)) return;
  final selections = <String>{};
  var query = '';
  final local = ref.read(v7LiveProvider) == null;
  const title = 'Chia sẻ bài viết';

  Widget body(BuildContext context) => Consumer(builder: (context, ref, _) {
    final snapshot = ref.watch(v7StateProvider);
    return StatefulBuilder(builder: (context, set) {
      final conversations = snapshot.visibleConversations
          .where((row) => row.requestAccepted && row.title.toLowerCase().contains(query))
          .toList();
      return ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 460),
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Row(children: [
              Expanded(child: Text(title, style: Theme.of(context).textTheme.titleLarge)),
              IconButton(tooltip: 'Đóng chia sẻ', autofocus: true,
                onPressed: () => Navigator.of(context).pop(), icon: const Icon(Icons.close_rounded)),
            ]),
            if (local && !snapshot.isGuest) ...[
              TextField(
                decoration: const InputDecoration(
                  labelText: 'Tìm cuộc trò chuyện', prefixIcon: Icon(Icons.search_rounded),
                ),
                onChanged: (value) => set(() => query = value.trim().toLowerCase()),
              ),
              for (final conversation in conversations)
                CheckboxListTile(
                  value: selections.contains(conversation.id),
                  title: Text(conversation.title),
                  onChanged: (checked) => set(() {
                    if (checked == true) {
                      selections.add(conversation.id);
                    } else {
                      selections.remove(conversation.id);
                    }
                  }),
                ),
              if (selections.isNotEmpty)
                FilledButton(
                  onPressed: () {
                    final actions = ref.read(v7StateProvider.notifier);
                    for (final id in selections) {
                      actions.sendMessage(
                        conversationId: id, body: 'Đã chia sẻ một bài viết',
                        attachedPostId: source.id,
                      );
                    }
                    final failed = snapshot.simulateMutationError || snapshot.simulateOffline;
                    Navigator.of(context).pop(failed ? 'Thao tác chưa gửi được. Thử lại trong Tin nhắn.'
                        : 'Đã gửi bài viết vào các cuộc trò chuyện đã chọn.');
                  },
                  child: Text('Gửi (${selections.length})'),
                ),
              const Divider(height: 20),
            ],
            ListTile(
              leading: const Icon(Icons.link_rounded),
              title: const Text('Sao chép liên kết bài viết'),
              onTap: () async {
                final url = Uri.base.replace(fragment: '/post/${source.id}').toString();
                try {
                  await Clipboard.setData(ClipboardData(text: url));
                  if (context.mounted) Navigator.of(context).pop('Đã sao chép liên kết bài viết.');
                } catch (_) {
                  if (context.mounted) Navigator.of(context).pop('Không thể sao chép liên kết.');
                }
              },
            ),
            if (local && !snapshot.isGuest &&
                source.audience == V7Audience.public && source.authorId != snapshot.currentUserId)
              ListTile(
                leading: const Icon(Icons.repeat_rounded),
                title: const Text('Đăng lại kèm nguồn'),
                onTap: () {
                  final id = ref.read(v7StateProvider.notifier).repostPost(source.id);
                  Navigator.of(context).pop(id == null ? 'Bài viết đã được đăng lại hoặc không còn khả dụng.'
                      : 'Đã đăng lại bài viết kèm nguồn.');
                },
              ),
          ]),
        ),
      );
    });
  });

  final result = v7UsesPhoneLayout(MediaQuery.sizeOf(context).width)
    ? await showModalBottomSheet<String>(
        context: context, useRootNavigator: true, useSafeArea: true, isScrollControlled: true,
        showDragHandle: true,
        builder: (context) => Padding(
          padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
          child: V7ModalSemantics(
            title: title,
            dismissOnWebEscape: true,
            child: body(context),
          ),
        ),
      )
    : await showDialog<String>(
        context: context,
        builder: (context) => V7ModalSemantics(
          title: title,
          child: Dialog(semanticsRole: SemanticsRole.none, child: body(context)),
        ),
      );
  if (result != null && context.mounted) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(result)));
  }
}

/// Story playback is paused while the viewer is typing or has requested less motion.
Future<void> showV7StoryViewerModal(
  BuildContext context,
  WidgetRef ref,
  V7Story story, {
  bool archived = false,
}) async {
  final state = ref.read(v7StateProvider);
  final stories = state.stories
      .where(archived ? state.canViewArchivedStory : state.canViewStory)
      .toList();
  final index = stories.indexWhere((item) => item.id == story.id);
  if (index < 0) return;
  final router = GoRouter.of(context);
  final destination = await showDialog<String>(
    context: context,
    builder: (_) => _V7StoryViewer(
      stories: stories,
      initialIndex: index,
      viewerId: state.currentUserId,
      archived: archived,
    ),
  );
  if (destination != null && context.mounted) router.go(destination);
}

Future<void> showV7StoryArchive(BuildContext context, WidgetRef ref) async {
  final ownerId = ref.read(v7StateProvider).currentUserId;
  if (ownerId == null) return;
  final story = await showDialog<V7Story>(
    context: context,
    builder: (context) => Consumer(builder: (context, ref, _) {
      final state = ref.watch(v7StateProvider);
      final now = ref.watch(v7StoryClockProvider);
      final stories = [
        if (state.currentUserId == ownerId)
          ...state.stories.where((story) => state.canViewArchivedStory(story, now: now)),
      ]..sort((a, b) => b.expiresAt!.compareTo(a.expiresAt!));
      return AlertDialog(
        title: const Text('Kho Story của tôi'),
        scrollable: true,
        content: stories.isEmpty
            ? const Text('Chưa có Story hết hạn trong phiên này.')
            : Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text('Chỉ bạn có thể xem các Story đã hết hạn trong phiên này.'),
                  const SizedBox(height: 8),
                  for (final item in stories)
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text(item.overlayText.isEmpty ? 'Story' : item.overlayText),
                      subtitle: Text(MaterialLocalizations.of(context)
                          .formatMediumDate(item.expiresAt!.subtract(const Duration(hours: 24)))),
                      trailing: const Icon(Icons.chevron_right_rounded),
                      onTap: () => Navigator.of(context).pop(item),
                    ),
                ],
              ),
        actions: [
          TextButton(onPressed: () => Navigator.of(context).pop(), child: const Text('Đóng kho Story')),
        ],
      );
    }),
  );
  if (story != null && context.mounted) {
    await showV7StoryViewerModal(context, ref, story, archived: true);
  }
}

class _V7StoryViewer extends ConsumerStatefulWidget {
  const _V7StoryViewer({
    required this.stories,
    required this.initialIndex,
    required this.viewerId,
    required this.archived,
  });

  final List<V7Story> stories;
  final int initialIndex;
  final String? viewerId;
  final bool archived;

  @override
  ConsumerState<_V7StoryViewer> createState() => _V7StoryViewerState();
}

class _V7StoryViewerState extends ConsumerState<_V7StoryViewer>
    with SingleTickerProviderStateMixin {
  late int _index = widget.initialIndex;
  late final AnimationController _progress;
  final _reply = TextEditingController();
  final _focus = FocusNode();
  bool _paused = false;
  bool _reduced = false;
  String? _conversationId;
  String? _result;

  V7Story get _story => widget.stories[_index];

  @override
  void initState() {
    super.initState();
    _progress = AnimationController(vsync: this, duration: const Duration(seconds: 12))
      ..addStatusListener((status) {
        if (status == AnimationStatus.completed) _move(1);
      });
    _focus.addListener(_syncPlayback);
    if (!widget.archived) _markViewed();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _reduced = widget.archived || MediaQuery.disableAnimationsOf(context);
    _syncPlayback();
  }

  @override
  void dispose() {
    _focus.dispose();
    _reply.dispose();
    _progress.dispose();
    super.dispose();
  }

  void _markViewed() {
    final id = _story.id;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && _story.id == id) {
        ref.read(v7StateProvider.notifier).markStoryViewed(id);
      }
    });
  }

  void _syncPlayback() {
    if (_paused || _focus.hasFocus || _reduced ||
        _reply.text.trim().isNotEmpty || _conversationId != null) {
      _progress.stop();
    } else {
      _progress.forward();
    }
  }

  void _move(int step) {
    final state = ref.read(v7StateProvider);
    final now = DateTime.now();
    final canView = widget.archived ? state.canViewArchivedStory : state.canViewStory;
    var next = _index + step;
    while (next >= 0 && next < widget.stories.length &&
        !canView(widget.stories[next], now: now)) {
      next += step;
    }
    if (next >= widget.stories.length) {
      Navigator.of(context).pop();
      return;
    }
    if (next < 0) return;
    setState(() {
      _index = next;
      _result = null;
      _conversationId = null;
      _reply.clear();
      _progress.reset();
    });
    _focus.unfocus();
    if (!widget.archived) _markViewed();
    _syncPlayback();
  }

  void _send(String body) {
    final viewer = widget.viewerId;
    if (viewer == null || _conversationId != null || body.trim().isEmpty) return;
    final id = ref.read(v7StateProvider.notifier).replyToStory(
      storyId: _story.id,
      viewerId: viewer,
      body: body,
    );
    if (id == null) {
      setState(() => _result = 'Không thể gửi phản hồi cho Story này.');
      return;
    }
    final message = ref.read(v7StateProvider).visibleConversations
        .firstWhere((row) => row.id == id).messages.last;
    setState(() {
      _conversationId = id;
      _result = message.isFailed
          ? 'Gửi thất bại. Bạn có thể thử lại trong cuộc trò chuyện.'
          : 'Đã gửi phản hồi.';
      _reply.clear();
    });
    _focus.unfocus();
    _syncPlayback();
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(v7StateProvider);
    final now = ref.watch(v7StoryClockProvider);
    final story = state.stories.where((item) => item.id == _story.id).firstOrNull;
    if (story == null || state.currentUserId != widget.viewerId ||
        !(widget.archived ? state.canViewArchivedStory(story, now: now) : state.canViewStory(story, now: now))) {
      _progress.stop();
      return AlertDialog(
        title: const Text('Story không còn khả dụng'),
        content: const Text('Story đã hết hạn hoặc quyền xem đã thay đổi.'),
        actions: [
          TextButton(onPressed: () => Navigator.of(context).pop(), child: const Text('Đóng Story')),
        ],
      );
    }
    final author = state.userById(story.authorId);
    final ownStory = story.authorId == widget.viewerId;
    final canReply = !widget.archived && !ownStory && widget.viewerId != null;
    final dateLabel = widget.archived
        ? MaterialLocalizations.of(context)
            .formatMediumDate(story.expiresAt!.subtract(const Duration(hours: 24)))
        : story.createdAtLabel;
    final media = MediaQuery.sizeOf(context);
    final compact = v7UsesPhoneLayout(media.width);
    return Dialog(
      insetPadding: compact ? EdgeInsets.zero : const EdgeInsets.all(24),
      clipBehavior: Clip.antiAlias,
      backgroundColor: context.v7.inkPrimary,
      child: SizedBox(
        width: compact ? 480 : 420,
        height: compact ? media.height : 710,
        child: Stack(
          fit: StackFit.expand,
          children: [
            if (story.localMedia?.localBytes case final bytes?)
              Image.memory(bytes, fit: BoxFit.contain, errorBuilder: (_, _, _) =>
                const V7MediaImage(assetPath: '', isMissing: true))
            else
              V7MediaImage(assetPath: story.mediaAsset, fit: BoxFit.contain),
            const DecoratedBox(
              decoration: BoxDecoration(gradient: LinearGradient(
                colors: [Color(0xE6000000), Color(0x00000000), Color(0xF0000000)],
                stops: [0, .46, 1],
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
              )),
            ),
            Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (!widget.archived)
                    Row(children: [
                      for (var i = 0; i < widget.stories.length; i++)
                        Expanded(child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 2),
                          child: i == _index && !_reduced
                            ? AnimatedBuilder(
                                animation: _progress,
                                builder: (_, _) => _progressBar(_progress.value),
                              )
                            : _progressBar(i <= _index ? 1 : 0),
                        )),
                    ]),
                  const SizedBox(height: 12),
                  Row(children: [
                    V7Avatar.user(author, fallbackInitial: 'T', size: 34),
                    const SizedBox(width: 8),
                    Expanded(child: Semantics(
                      container: true,
                      child: Text(
                        '${author?.displayName ?? 'TripMate'}\n$dateLabel${story.closeFriendsOnly ? ' · Bạn thân' : ''}',
                        maxLines: 3,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600),
                      ),
                    )),
                    if (!_reduced)
                      _storyButton(
                        label: _paused ? 'Tiếp tục Story' : 'Tạm dừng Story',
                        icon: _paused ? Icons.play_arrow_rounded : Icons.pause_rounded,
                        onPressed: () {
                          setState(() => _paused = !_paused);
                          _syncPlayback();
                        },
                      ),
                    _storyButton(
                      label: 'Đóng Story',
                      icon: Icons.close_rounded,
                      onPressed: () => Navigator.of(context).pop(),
                    ),
                  ]),
                  Expanded(child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      _storyButton(label: 'Story trước', icon: Icons.chevron_left_rounded,
                          onPressed: _index == 0 ? null : () => _move(-1)),
                      _storyButton(label: 'Story tiếp theo', icon: Icons.chevron_right_rounded,
                          onPressed: widget.archived && _index == widget.stories.length - 1
                              ? null : () => _move(1)),
                    ],
                  )),
                  if (story.placeName != null && story.placeId != null)
                    Align(alignment: Alignment.centerLeft, child: V7LocationTagChip(
                      label: story.placeName!,
                      darkOverlay: true,
                      onTap: () => Navigator.of(context).pop('/place/${story.placeId}'),
                    )),
                  if (story.overlayText.isNotEmpty)
                    Semantics(
                      container: true,
                      label: story.overlayText,
                      excludeSemantics: true,
                      child: Text(story.overlayText, maxLines: 3, overflow: TextOverflow.ellipsis,
                        style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w700)),
                    ),
                  if (story.mentionHandles.isNotEmpty)
                    Wrap(children: [
                      for (final handle in story.mentionHandles)
                        TextButton(
                          onPressed: () => Navigator.of(context).pop('/profile/$handle'),
                          child: Text('@$handle', style: const TextStyle(color: Colors.white)),
                        ),
                    ]),
                  const SizedBox(height: 8),
                  if (_result case final result?)
                    Text(result, style: const TextStyle(color: Colors.white)),
                  if (_conversationId case final id?)
                    FilledButton.tonal(
                      onPressed: () => Navigator.of(context).pop(
                        Uri(path: '/inbox', queryParameters: {'conversation': id}).toString(),
                      ),
                      child: const Text('Mở cuộc trò chuyện'),
                    )
                  else if (canReply)
                    Row(children: [
                      Expanded(child: TextField(
                        autofillHints: null,
                        controller: _reply,
                        focusNode: _focus,
                        style: const TextStyle(color: Colors.white),
                        decoration: const InputDecoration(
                          labelText: 'Trả lời Story',
                          hintStyle: TextStyle(color: Colors.white70),
                          filled: true,
                          fillColor: Colors.black54,
                        ),
                        onSubmitted: _send,
                      )),
                      _storyButton(label: 'Thả tim Story', icon: Icons.favorite_border,
                          onPressed: () => _send('❤️')),
                      _storyButton(label: 'Gửi phản hồi Story', icon: Icons.send_rounded,
                          onPressed: () => _send(_reply.text)),
                    ]),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _progressBar(double value) => LinearProgressIndicator(
    value: value, color: Colors.white, backgroundColor: Colors.white30,
    borderRadius: BorderRadius.circular(99),
  );

  Widget _storyButton({
    required String label,
    required IconData icon,
    required VoidCallback? onPressed,
  }) => IconButton(
    tooltip: label,
    color: Colors.white,
    disabledColor: Colors.white38,
    onPressed: onPressed,
    icon: Icon(icon),
  );
}

/// Local Story editor. The preview shows the same overlay and media used by playback.
Future<void> showV7StoryComposerModal(BuildContext context, WidgetRef ref) async {
  if (!await ensureV7SignedIn(context, ref, actionLabel: 'tạo Story') ||
      !context.mounted) {
    return;
  }
  if (ref.read(v7LiveProvider) != null) return;
  await showDialog<void>(
    context: context,
    builder: (_) => const _V7StoryEditor(),
  );
}

class _V7StoryEditor extends ConsumerStatefulWidget {
  const _V7StoryEditor();
  @override
  ConsumerState<_V7StoryEditor> createState() => _V7StoryEditorState();
}

class _V7StoryEditorState extends ConsumerState<_V7StoryEditor> {
  final _text = TextEditingController();
  final _mentions = TextEditingController();
  final _friends = <String>{};
  V7PostMedia? _media;
  String? _place;
  String? _error;
  String _audience = 'public';
  bool _preview = false;
  bool _reading = false;

  @override
  void dispose() {
    _text.dispose();
    _mentions.dispose();
    super.dispose();
  }

  Future<void> _choose() async {
    if (_reading) return;
    final actor = ref.read(v7StateProvider).currentUserId;
    setState(() => _reading = true);
    try {
      final images = await choosePhotos(1, imagesOnly: true);
      if (!mounted || ref.read(v7StateProvider).currentUserId != actor) return;
      final image = images.firstOrNull;
      if (image != null) {
        setState(() {
        _error = null;
        _media = V7PostMedia(assetPath: '', localBytes: image.bytes, contentType: image.contentType);
      });
      }
    } on MediaFailure catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _reading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(v7StateProvider);
    final place = _place == null ? null : state.placeById(_place!);
    final available = state.places.where((row) => row.coverAsset.isNotEmpty);
    final mentionHandles = RegExp(r'@?([a-zA-Z0-9_.]+)')
        .allMatches(_mentions.text)
        .map((match) => match[1]!)
        .where((handle) => state.userByHandle(handle) != null).toSet().toList();
    final canPost = _media != null && (_audience != 'friends' || _friends.isNotEmpty);
    final bytes = _media?.localBytes;
    final viewport = MediaQuery.sizeOf(context);
    final phone = v7UsesPhoneLayout(viewport.width);
    return Dialog(
      clipBehavior: Clip.antiAlias,
      insetPadding: phone ? EdgeInsets.zero : const EdgeInsets.all(12),
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: phone ? v7PhoneContentWidth : 760),
        child: LayoutBuilder(builder: (context, box) {
          final compact = phone || box.maxWidth < 700;
          final preview = ClipRRect(
            borderRadius: BorderRadius.circular(V7Radius.lg),
            child: SizedBox(
              height: phone ? (viewport.height * .46).clamp(220.0, 420.0) : (compact ? 275 : 530),
              child: Stack(fit: StackFit.expand, children: [
                if (bytes != null)
                  Image.memory(bytes, fit: BoxFit.contain,
                    errorBuilder: (_, _, _) => const V7MediaImage(assetPath: '', isMissing: true))
                else if (_media case final media?)
                  V7MediaImage(assetPath: media.assetPath, fit: BoxFit.cover)
                else
                  const V7MediaImage(assetPath: '', isMissing: true),
                if (_media != null)
                  const DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(
                    colors: [Colors.transparent, Colors.black87],
                    begin: Alignment.topCenter, end: Alignment.bottomCenter,
                    stops: [.35, 1],
                  ))),
                Positioned(
                  left: 12, right: 12, bottom: 12,
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    if (place != null)
                      Text(place.name, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
                    if (_text.text.trim().isNotEmpty)
                      Text(_text.text, maxLines: 4, overflow: TextOverflow.ellipsis,
                        style: const TextStyle(color: Colors.white, fontSize: 21, fontWeight: FontWeight.w700)),
                    if (mentionHandles.isNotEmpty)
                      Text(mentionHandles.map((handle) => '@$handle').join('  '),
                        style: const TextStyle(color: Colors.white)),
                  ]),
                ),
              ]),
            ),
          );
          final options = Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            if (!_preview) ...[
              OutlinedButton.icon(onPressed: _reading ? null : _choose,
                icon: const Icon(Icons.image_outlined),
                label: Text(_reading ? 'Đang đọc ảnh…' : 'Chọn ảnh từ thiết bị')),
              PopupMenuButton<V7Place>(
                initialValue: place,
                tooltip: 'Ảnh địa điểm có sẵn',
                onSelected: (value) => setState(() {
                  _media = V7PostMedia(assetPath: value.coverAsset);
                  _place = value.id;
                }),
                itemBuilder: (_) => [
                  for (final item in available) PopupMenuItem(value: item, child: Text(item.name)),
                ],
                child: const Padding(
                  padding: EdgeInsets.symmetric(vertical: 12),
                  child: Text('Hoặc dùng ảnh địa điểm có sẵn'),
                ),
              ),
              TextField(autofillHints: null, controller: _text, maxLength: 180, maxLines: 2,
                decoration: const InputDecoration(labelText: 'Chữ trên Story'),
                onChanged: (_) => setState(() {})),
              TextField(autofillHints: null, controller: _mentions,
                decoration: const InputDecoration(labelText: 'Nhắc người dùng (@tài_khoản)'),
                onChanged: (_) => setState(() {})),
              const SizedBox(height: 8),
              DropdownButtonFormField<String>(
                key: ValueKey(_place), initialValue: _place ?? '', isExpanded: true,
                decoration: const InputDecoration(labelText: 'Nhãn địa điểm'),
                items: [
                  const DropdownMenuItem(value: '', child: Text('Không gắn địa điểm')),
                  for (final item in state.places)
                    DropdownMenuItem(value: item.id, child: Text(item.name, overflow: TextOverflow.ellipsis)),
                ],
                onChanged: (value) => setState(() => _place = value == '' ? null : value),
              ),
            ],
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              initialValue: _audience, isExpanded: true,
              decoration: const InputDecoration(labelText: 'Ai được xem'),
              items: const [
                DropdownMenuItem(value: 'public', child: Text('Công khai')),
                DropdownMenuItem(value: 'followers', child: Text('Người theo dõi')),
                DropdownMenuItem(value: 'friends', child: Text('Bạn thân đã chọn')),
              ],
              onChanged: (value) => setState(() => _audience = value ?? 'public'),
            ),
            if (_audience == 'friends')
              Wrap(spacing: 6, children: [
                for (final friend in state.users.where((user) => user.id != state.currentUserId &&
                    !user.isModerator && !state.hasBlockWith(user.id)))
                  FilterChip(label: Text(friend.displayName), selected: _friends.contains(friend.id),
                    onSelected: (selected) => setState(() {
                      if (selected) {
                        _friends.add(friend.id);
                      } else {
                        _friends.remove(friend.id);
                      }
                    })),
              ]),
            if (_error case final error?) Text(error, style: TextStyle(color: context.v7.danger)),
            const Padding(padding: EdgeInsets.symmetric(vertical: 12),
              child: Text('Story hết hạn sau 24 giờ. Ảnh và phản hồi ở phiên thử nghiệm hiện tại.')),
            if (_preview)
              FilledButton(
                onPressed: canPost ? () {
                  ref.read(v7StateProvider.notifier).createStory(
                    overlayText: _text.text, mediaAsset: _media!.assetPath,
                    localMedia: _media, placeId: _place,
                    audience: _audience == 'followers' ? V7Audience.followers : V7Audience.public,
                    closeFriendsOnly: _audience == 'friends', closeFriendIds: _friends,
                    mentionHandles: mentionHandles,
                  );
                  Navigator.of(context).pop();
                } : null,
                child: const Text('Đăng Story'),
              )
            else
              FilledButton(onPressed: canPost ? () => setState(() => _preview = true) : null,
                child: const Text('Xem trước Story')),
            if (_preview)
              TextButton(onPressed: () => setState(() => _preview = false), child: const Text('Chỉnh sửa')),
          ]);
          return SingleChildScrollView(
            padding: const EdgeInsets.all(16),
            child: Column(children: [
              Row(children: [
                Expanded(child: Text(_preview ? 'Xem trước Story' : 'Tạo Story',
                  style: Theme.of(context).textTheme.titleLarge)),
                IconButton(tooltip: 'Đóng trình chỉnh sửa Story',
                  onPressed: () => Navigator.of(context).pop(), icon: const Icon(Icons.close_rounded)),
              ]),
              const SizedBox(height: 12),
              if (compact) ...[preview, const SizedBox(height: 16), options]
              else Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Expanded(child: preview), const SizedBox(width: 20), Expanded(child: options),
              ]),
            ]),
          );
        }),
      ),
    );
  }
}
