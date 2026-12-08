import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'v7_components.dart';
import 'v7_fixtures.dart';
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
  final editableTrips =
      state.trips.where((t) => state.canEditTrip(t)).toList();

  if (!context.mounted) return;
  if (editableTrips.isEmpty) {
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Bạn chưa có chuyến đi nào có quyền chỉnh sửa.')),
    );
    return;
  }

  String selectedTripId = editableTrips.first.id;
  int selectedDay = editableTrips.first.days.first.dayNumber;
  String selectedTime = '14:00 – 16:00';

  await showDialog<void>(
    context: context,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, setState) {
        final trip = editableTrips.firstWhere((t) => t.id == selectedTripId);
        return Dialog(
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(V7Radius.xl),
          ),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 540),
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
                          'Thêm vào chuyến đi',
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
                              initialValue: selectedDay,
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
                              items: const [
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
                  Row(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      OutlinedButton(
                        onPressed: () => Navigator.of(ctx).pop(),
                        child: const Text('Huỷ'),
                      ),
                      const SizedBox(width: 10),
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
        );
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
  final newColController = TextEditingController();
  if (!context.mounted) return;

  await showDialog<void>(
    context: context,
    builder: (ctx) => Consumer(
      builder: (ctx, ref, _) {
        final state = ref.watch(v7StateProvider);
        return Dialog(
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(V7Radius.xl),
          ),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 440),
            child: Padding(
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
                  ...state.collections.map((col) {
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
                      onChanged: (_) {
                        ref.read(v7StateProvider.notifier).saveItemToCollection(
                              kind: kind,
                              targetId: targetId,
                              title: title,
                              subtitle: subtitle,
                              thumbnailAsset: thumbnailAsset,
                              collectionId: col.id,
                            );
                      },
                    );
                  }),
                  const Divider(height: 20),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: newColController,
                          decoration: const InputDecoration(
                            hintText: 'Tạo bộ sưu tập mới...',
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      FilledButton(
                        onPressed: () {
                          final name = newColController.text.trim();
                          if (name.isEmpty) return;
                          final id = ref
                              .read(v7StateProvider.notifier)
                              .createCollection(name);
                          if (id != null) {
                            ref
                                .read(v7StateProvider.notifier)
                                .saveItemToCollection(
                                  kind: kind,
                                  targetId: targetId,
                                  title: title,
                                  subtitle: subtitle,
                                  thumbnailAsset: thumbnailAsset,
                                  collectionId: id,
                                );
                            newColController.clear();
                          }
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
    ),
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
  required String? Function(Set<int> selectedDays) onConfirmCopy,
}) async {
  if (!await ensureV7SignedIn(context, ref, actionLabel: 'sao chép lịch trình này')) {
    return;
  }
  final selectedDays = days.map((d) => d.dayNumber).toSet();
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
          child: Padding(
            padding: const EdgeInsets.all(V7Space.xl),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Dùng lịch trình này',
                    style: Theme.of(ctx).textTheme.titleLarge),
                const SizedBox(height: 6),
                Text(
                  'Tạo bản sao độc lập từ "$sourceTitle". Mọi chỉnh sửa của bạn không làm thay đổi bản gốc (BR-06).',
                  style: Theme.of(ctx).textTheme.bodyMedium,
                ),
                const SizedBox(height: 12),
                ...days.map((d) {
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
                Row(
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    OutlinedButton(
                      onPressed: () => Navigator.of(ctx).pop(),
                      child: const Text('Huỷ'),
                    ),
                    const SizedBox(width: 10),
                    FilledButton(
                      onPressed: () {
                        final newTripId = onConfirmCopy(selectedDays);
                        Navigator.of(ctx).pop();
                        if (newTripId != null) {
                          context.go('/trips/$newTripId/planner');
                        }
                      },
                      child: Text('Sao chép (${selectedDays.length} ngày)'),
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
                      leading: V7Avatar(
                        assetPath: user.avatarAsset,
                        fallbackInitial: user.displayName,
                        size: 36,
                      ),
                      title: Text(user.displayName,
                          style: const TextStyle(fontWeight: FontWeight.w600)),
                      subtitle: Text('@${user.handle}'),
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

/// Canonical Review Editor Modal (04-popups-and-overlays.png #8 & BR-11).
Future<void> showV7ReviewEditorModal(
  BuildContext context,
  WidgetRef ref,
  V7Place place,
) async {
  if (!await ensureV7SignedIn(context, ref, actionLabel: 'viết đánh giá địa điểm')) {
    return;
  }
  final state = ref.read(v7StateProvider);
  final existing = state.reviews.cast<V7Review?>().firstWhere(
        (r) => r?.placeId == place.id && r?.authorId == state.currentUserId,
        orElse: () => null,
      );

  int rating = existing?.rating ?? 5;
  final bodyCtrl = TextEditingController(text: existing?.body ?? '');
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
          child: Padding(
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
                Text(
                  '${place.name} · Mỗi tài khoản giữ 1 đánh giá chuẩn (BR-11).',
                  style: Theme.of(ctx).textTheme.bodyMedium,
                ),
                const SizedBox(height: 14),
                Row(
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
                TextField(
                  controller: bodyCtrl,
                  maxLines: 4,
                  decoration: const InputDecoration(
                    hintText: 'Chia sẻ trải nghiệm thực tế, thời điểm nên đi, lưu ý...',
                  ),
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
                    FilledButton(
                      onPressed: () {
                        if (bodyCtrl.text.trim().isEmpty) return;
                        ref.read(v7StateProvider.notifier).upsertReview(
                              placeId: place.id,
                              rating: rating,
                              body: bodyCtrl.text,
                            );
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
    ),
  );
  bodyCtrl.dispose();
}

/// Share Post Modal (01-community-post-and-composer.png #5).
Future<void> showV7SharePostModal(
  BuildContext context,
  WidgetRef ref,
  V7Post post,
) async {
  final state = ref.read(v7StateProvider);
  await showDialog<void>(
    context: context,
    builder: (ctx) => Dialog(
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(V7Radius.xl),
      ),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 440),
        child: Padding(
          padding: const EdgeInsets.all(V7Space.xl),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text('Chia sẻ bài viết',
                        style: Theme.of(ctx).textTheme.titleLarge),
                  ),
                  IconButton(
                    onPressed: () => Navigator.of(ctx).pop(),
                    icon: const Icon(Icons.close_rounded),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Text(post.caption,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(ctx).textTheme.bodyMedium),
              const SizedBox(height: 14),
              const Text('Gửi nhanh qua Tin nhắn',
                  style: TextStyle(fontWeight: FontWeight.w600)),
              const SizedBox(height: 8),
              ...state.conversations.map((conv) => ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: V7Avatar(
                      assetPath: conv.avatarAsset,
                      fallbackInitial: conv.title,
                      size: 36,
                    ),
                    title: Text(conv.title),
                    trailing: FilledButton.tonal(
                      onPressed: () {
                        ref.read(v7StateProvider.notifier).sendMessage(
                              conversationId: conv.id,
                              body: 'Đã chia sẻ bài viết: "${post.caption.substring(0, post.caption.length.clamp(0, 48))}..."',
                            );
                        Navigator.of(ctx).pop();
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(content: Text('Đã gửi tới ${conv.title}')),
                        );
                      },
                      child: const Text('Gửi'),
                    ),
                  )),
              const Divider(height: 20),
              ListTile(
                contentPadding: EdgeInsets.zero,
                leading: const Icon(Icons.link_rounded),
                title: const Text('Sao chép liên kết bài viết'),
                subtitle: Text('/post/${post.id}'),
                onTap: () {
                  Navigator.of(ctx).pop();
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(content: Text('Đã sao chép liên kết /post/${post.id}')),
                  );
                },
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

/// 24h Story Viewer Modal.
Future<void> showV7StoryViewerModal(
  BuildContext context,
  WidgetRef ref,
  V7Story story,
) async {
  ref.read(v7StateProvider.notifier).markStoryViewed(story.id);
  final author = ref.read(v7StateProvider).userById(story.authorId);
  final replyCtrl = TextEditingController();

  await showDialog<void>(
    context: context,
    builder: (ctx) => Dialog(
      backgroundColor: Colors.black,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(V7Radius.xl),
      ),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 400, maxHeight: 680),
        child: Stack(
          fit: StackFit.expand,
          children: [
            V7MediaImage(
              assetPath: story.mediaAsset,
              borderRadius: BorderRadius.circular(V7Radius.xl),
            ),
            Container(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(V7Radius.xl),
                gradient: const LinearGradient(
                  colors: [Color(0xAA000000), Colors.transparent, Color(0xCC000000)],
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                ),
              ),
            ),
            Positioned(
              top: 16,
              left: 16,
              right: 16,
              child: Column(
                children: [
                  LinearProgressIndicator(
                    value: 0.72,
                    color: Colors.white,
                    backgroundColor: Colors.white30,
                    borderRadius: BorderRadius.circular(99),
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      if (author != null)
                        V7Avatar(
                          assetPath: author.avatarAsset,
                          fallbackInitial: author.displayName,
                          size: 34,
                        ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              author?.displayName ?? 'TripMate',
                              style: const TextStyle(
                                color: Colors.white,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            Text(
                              '${story.createdAtLabel}${story.closeFriendsOnly ? ' · Bạn thân' : ''}',
                              style: const TextStyle(
                                color: Colors.white70,
                                fontSize: 12,
                              ),
                            ),
                          ],
                        ),
                      ),
                      IconButton(
                        onPressed: () => Navigator.of(ctx).pop(),
                        icon: const Icon(Icons.close_rounded, color: Colors.white),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            Positioned(
              left: 20,
              right: 20,
              bottom: 84,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (story.placeName != null && story.placeId != null)
                    V7LocationTagChip(
                      label: story.placeName!,
                      darkOverlay: true,
                      onTap: () {
                        Navigator.of(ctx).pop();
                        context.go('/place/${story.placeId}');
                      },
                    ),
                  const SizedBox(height: 8),
                  Text(
                    story.overlayText,
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 18,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ],
              ),
            ),
            Positioned(
              left: 16,
              right: 16,
              bottom: 16,
              child: Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: replyCtrl,
                      style: const TextStyle(color: Colors.white),
                      decoration: InputDecoration(
                        hintText: 'Trả lời Story...',
                        hintStyle: const TextStyle(color: Colors.white70),
                        fillColor: Colors.white12,
                        filled: true,
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(V7Radius.pill),
                          borderSide: const BorderSide(color: Colors.white38),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  IconButton.filled(
                    onPressed: () {
                      if (replyCtrl.text.trim().isEmpty) return;
                      final conv = ref.read(v7StateProvider).conversations.first;
                      ref.read(v7StateProvider.notifier).sendMessage(
                            conversationId: conv.id,
                            body: 'Trả lời Story: ${replyCtrl.text.trim()}',
                          );
                      Navigator.of(ctx).pop();
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('Đã gửi phản hồi Story vào Tin nhắn.')),
                      );
                    },
                    icon: const Icon(Icons.send_rounded),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    ),
  );
  replyCtrl.dispose();
}

/// 24h Story Composer Modal.
Future<void> showV7StoryComposerModal(
  BuildContext context,
  WidgetRef ref,
) async {
  if (!await ensureV7SignedIn(context, ref, actionLabel: 'tạo Story 24h')) {
    return;
  }
  final textCtrl = TextEditingController();
  String selectedAsset = V7Fixtures.imgTerrace;
  String? selectedPlaceId = 'pl_dalat';
  bool closeFriends = false;

  if (!context.mounted) return;
  await showDialog<void>(
    context: context,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, setState) => Dialog(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(V7Radius.xl),
        ),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 460),
          child: Padding(
            padding: const EdgeInsets.all(V7Space.xl),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Tạo Story 24h (Prototype)',
                    style: Theme.of(ctx).textTheme.titleLarge),
                const SizedBox(height: 12),
                SizedBox(
                  height: 76,
                  child: ListView(
                    scrollDirection: Axis.horizontal,
                    children: [
                      V7Fixtures.imgTerrace,
                      V7Fixtures.imgChinatown,
                      V7Fixtures.imgHarbor,
                      V7Fixtures.imgSingapore,
                      V7Fixtures.imgBay,
                    ].map((asset) {
                      final active = asset == selectedAsset;
                      return Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: InkWell(
                          onTap: () => setState(() => selectedAsset = asset),
                          child: Container(
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(10),
                              border: Border.all(
                                color: active ? ctx.v7.accent : Colors.transparent,
                                width: 2.5,
                              ),
                            ),
                            child: V7MediaImage(
                              assetPath: asset,
                              width: 72,
                              height: 72,
                              borderRadius: BorderRadius.circular(8),
                            ),
                          ),
                        ),
                      );
                    }).toList(),
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: textCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Chữ hiển thị trên Story',
                    hintText: 'VD: Sáng sớm ở Đà Lạt...',
                  ),
                ),
                const SizedBox(height: 8),
                SwitchListTile(
                  value: closeFriends,
                  contentPadding: EdgeInsets.zero,
                  title: const Text('Chỉ chia sẻ với Bạn thân'),
                  onChanged: (v) => setState(() => closeFriends = v),
                ),
                const SizedBox(height: 12),
                Row(
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    OutlinedButton(
                      onPressed: () => Navigator.of(ctx).pop(),
                      child: const Text('Huỷ'),
                    ),
                    const SizedBox(width: 10),
                    FilledButton(
                      onPressed: () {
                        ref.read(v7StateProvider.notifier).createStory(
                              overlayText: textCtrl.text,
                              mediaAsset: selectedAsset,
                              placeId: selectedPlaceId,
                              closeFriendsOnly: closeFriends,
                            );
                        Navigator.of(ctx).pop();
                      },
                      child: const Text('Đăng Story'),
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
  textCtrl.dispose();
}
