import 'package:material_ui/material_ui.dart';
import 'package:flutter_svg/flutter_svg.dart';

import 'v7_models.dart';
import 'v7_tokens.dart';

/// Existing TripMate brand mark & wordmark (no V7 badge, no third-party logos).
class V7BrandMark extends StatelessWidget {
  const V7BrandMark({super.key, this.compact = false});

  final bool compact;

  @override
  Widget build(BuildContext context) {
    final c = context.v7;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        SvgPicture.asset(
          'assets/afterglow/brand/mark.svg',
          width: 28,
          height: 28,
          semanticsLabel: 'TripMate logo',
        ),
        if (!compact) ...[
          const SizedBox(width: 8),
          Flexible(
            child: Text(
              'TripMate',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontFamily: 'AfterglowSans',
                fontSize: 19,
                fontWeight: FontWeight.w800,
                letterSpacing: -0.4,
                color: c.inkPrimary,
              ),
            ),
          ),
        ],
      ],
    );
  }
}

/// Safe local asset image with honest missing-media placeholder (BR-13).
class V7MediaImage extends StatelessWidget {
  const V7MediaImage({
    super.key,
    required this.assetPath,
    this.width,
    this.height,
    this.fit = BoxFit.cover,
    this.borderRadius,
    this.isMissing = false,
    this.semanticsLabel,
  });

  final String assetPath;
  final double? width;
  final double? height;
  final BoxFit fit;
  final BorderRadius? borderRadius;
  final bool isMissing;
  final String? semanticsLabel;

  @override
  Widget build(BuildContext context) {
    final c = context.v7;
    Widget child;
    if (isMissing || assetPath.isEmpty) {
      child = Container(
        width: width,
        height: height,
        color: c.surfaceSubtle,
        alignment: Alignment.center,
        padding: const EdgeInsets.all(12),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.image_not_supported_outlined,
                color: c.inkMuted, size: 28),
            const SizedBox(height: 6),
            Text(
              'Ảnh chưa khả dụng',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 12, color: c.inkMuted),
            ),
          ],
        ),
      );
    } else {
      child = Image.asset(
        assetPath,
        width: width,
        height: height,
        fit: fit,
        semanticLabel: semanticsLabel,
        errorBuilder: (_, _, _) => Container(
          width: width,
          height: height,
          color: c.surfaceSubtle,
          alignment: Alignment.center,
          child: Icon(Icons.broken_image_outlined, color: c.inkMuted, size: 26),
        ),
      );
    }

    if (borderRadius != null) {
      return ClipRRect(borderRadius: borderRadius!, child: child);
    }
    return child;
  }
}

/// Avatar with optional Instagram-style warm Story ring.
class V7Avatar extends StatelessWidget {
  const V7Avatar({
    super.key,
    required this.assetPath,
    required this.fallbackInitial,
    this.size = 38,
    this.hasStoryRing = false,
    this.storyViewed = false,
  });

  final String assetPath;
  final String fallbackInitial;
  final double size;
  final bool hasStoryRing;
  final bool storyViewed;

  @override
  Widget build(BuildContext context) {
    final c = context.v7;
    final inner = ClipOval(
      child: assetPath.isNotEmpty
          ? Image.asset(
              assetPath,
              width: size,
              height: size,
              fit: BoxFit.cover,
              errorBuilder: (_, _, _) => _initialBox(c),
            )
          : _initialBox(c),
    );

    if (!hasStoryRing) return inner;

    return Container(
      padding: const EdgeInsets.all(2.5),
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        gradient: storyViewed
            ? null
            : const LinearGradient(
                colors: [Color(0xFFE06348), Color(0xFFF39C6B), Color(0xFFC4452B)],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
        border: storyViewed ? Border.all(color: c.border, width: 2) : null,
      ),
      child: Container(
        padding: const EdgeInsets.all(2),
        decoration: BoxDecoration(
          color: c.surface,
          shape: BoxShape.circle,
        ),
        child: inner,
      ),
    );
  }

  Widget _initialBox(V7Colors c) {
    return Container(
      width: size,
      height: size,
      color: c.accentSoft,
      alignment: Alignment.center,
      child: Text(
        fallbackInitial.isEmpty ? '?' : fallbackInitial[0].toUpperCase(),
        style: TextStyle(
          color: c.accentInk,
          fontWeight: FontWeight.w700,
          fontSize: size * 0.42,
        ),
      ),
    );
  }
}

/// Warm Apple-Travel surface card with 1px hairline border.
class V7SurfaceCard extends StatelessWidget {
  const V7SurfaceCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(V7Space.md),
    this.radius = V7Radius.lg,
    this.onTap,
    this.color,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final double radius;
  final VoidCallback? onTap;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final c = context.v7;
    final box = Container(
      decoration: BoxDecoration(
        color: color ?? c.surface,
        borderRadius: BorderRadius.circular(radius),
        border: Border.all(color: c.border),
        boxShadow: c.cardShadow,
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(radius),
        child: Material(
          color: Colors.transparent,
          child: onTap != null
              ? InkWell(
                  onTap: onTap,
                  child: Padding(padding: padding, child: child),
                )
              : Padding(padding: padding, child: child),
        ),
      ),
    );
    return box;
  }
}

/// Editorial Section Header matching 00-today-approved-direction.png.
class V7SectionHeader extends StatelessWidget {
  const V7SectionHeader({
    super.key,
    required this.title,
    this.subtitle,
    this.actionLabel,
    this.onAction,
  });

  final String title;
  final String? subtitle;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    final c = context.v7;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: Theme.of(context).textTheme.titleLarge,
              ),
              if (subtitle != null) ...[
                const SizedBox(height: 2),
                Text(
                  subtitle!,
                  style: Theme.of(context).textTheme.bodyMedium,
                ),
              ],
            ],
          ),
        ),
        if (actionLabel != null && onAction != null)
          TextButton(
            onPressed: onAction,
            style: TextButton.styleFrom(
              foregroundColor: c.inkSecondary,
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  actionLabel!,
                  style: TextStyle(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w600,
                    color: c.inkSecondary,
                  ),
                ),
                const SizedBox(width: 2),
                Icon(Icons.chevron_right_rounded,
                    size: 18, color: c.inkSecondary),
              ],
            ),
          ),
      ],
    );
  }
}

/// AuthorIdentity contract: avatar + displayName + subtitle/location.
class V7AuthorRow extends StatelessWidget {
  const V7AuthorRow({
    super.key,
    required this.user,
    required this.subtitle,
    this.onTap,
    this.trailing,
  });

  final V7User user;
  final String subtitle;
  final VoidCallback? onTap;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final c = context.v7;
    return Row(
      children: [
        Expanded(
          child: InkWell(
            onTap: onTap,
            borderRadius: BorderRadius.circular(V7Radius.sm),
            child: Row(
              children: [
                V7Avatar(
                  assetPath: user.avatarAsset,
                  fallbackInitial: user.displayName,
                  size: 38,
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        user.displayName,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 14.5,
                          fontWeight: FontWeight.w700,
                          color: c.inkPrimary,
                        ),
                      ),
                      Text(
                        subtitle,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 12.5,
                          color: c.inkSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        if (trailing != null) ?trailing,
      ],
    );
  }
}

/// LocationTag contract: clickable place chip (can be placed on photo or below post).
class V7LocationTagChip extends StatelessWidget {
  const V7LocationTagChip({
    super.key,
    required this.label,
    required this.onTap,
    this.darkOverlay = false,
  });

  final String label;
  final VoidCallback onTap;
  final bool darkOverlay;

  @override
  Widget build(BuildContext context) {
    final c = context.v7;
    return Material(
      color: darkOverlay ? const Color(0xCC181615) : c.accentSoft,
      borderRadius: BorderRadius.circular(V7Radius.pill),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(V7Radius.pill),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                Icons.location_on_rounded,
                size: 14,
                color: darkOverlay ? Colors.white : c.accentInk,
              ),
              const SizedBox(width: 4),
              Flexible(
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w600,
                    color: darkOverlay ? Colors.white : c.accentInk,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// TripAttachment contract: inline itinerary/snapshot card inside a Post or Inbox message.
class V7TripAttachmentCard extends StatelessWidget {
  const V7TripAttachmentCard({
    super.key,
    required this.title,
    required this.subtitle,
    required this.coverAsset,
    required this.ctaLabel,
    required this.onTap,
    this.isRevoked = false,
  });

  final String title;
  final String subtitle;
  final String coverAsset;
  final String ctaLabel;
  final VoidCallback onTap;
  final bool isRevoked;

  @override
  Widget build(BuildContext context) {
    final c = context.v7;
    if (isRevoked) {
      return Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: c.surfaceSubtle,
          borderRadius: BorderRadius.circular(V7Radius.md),
          border: Border.all(color: c.border),
        ),
        child: Row(
          children: [
            Icon(Icons.lock_outline_rounded, color: c.inkMuted, size: 20),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                'Lịch trình đính kèm không còn khả dụng hoặc đã thu hồi quyền truy cập.',
                style: TextStyle(fontSize: 13, color: c.inkSecondary),
              ),
            ),
          ],
        ),
      );
    }

    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: c.surfaceSubtle,
        borderRadius: BorderRadius.circular(V7Radius.md),
        border: Border.all(color: c.border),
      ),
      child: Row(
        children: [
          V7MediaImage(
            assetPath: coverAsset,
            width: 56,
            height: 48,
            borderRadius: BorderRadius.circular(V7Radius.sm),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                    color: c.inkPrimary,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  subtitle,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontSize: 12.5, color: c.inkSecondary),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          FilledButton(
            onPressed: onTap,
            style: FilledButton.styleFrom(
              minimumSize: const Size(0, 36),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
            ),
            child: Text(ctaLabel, style: const TextStyle(fontSize: 12.5)),
          ),
        ],
      ),
    );
  }
}

/// Honest empty, offline, revoked, or permission-denied card.
class V7EmptyStateCard extends StatelessWidget {
  const V7EmptyStateCard({
    super.key,
    required this.icon,
    required this.title,
    required this.description,
    this.actionLabel,
    this.onAction,
  });

  final IconData icon;
  final String title;
  final String description;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    final c = context.v7;
    return V7SurfaceCard(
      padding: const EdgeInsets.all(V7Space.xl),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 52,
            height: 52,
            decoration: BoxDecoration(
              color: c.accentSoft,
              shape: BoxShape.circle,
            ),
            child: Icon(icon, color: c.accentInk, size: 26),
          ),
          const SizedBox(height: 12),
          Text(
            title,
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.titleMedium,
          ),
          const SizedBox(height: 6),
          Text(
            description,
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.bodyMedium,
          ),
          if (actionLabel != null && onAction != null) ...[
            const SizedBox(height: 16),
            FilledButton(onPressed: onAction, child: Text(actionLabel!)),
          ],
        ],
      ),
    );
  }
}

/// Compact pill tag used across cards and filters.
class V7PillBadge extends StatelessWidget {
  const V7PillBadge({
    super.key,
    required this.label,
    this.backgroundColor,
    this.textColor,
    this.icon,
  });

  final String label;
  final Color? backgroundColor;
  final Color? textColor;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final c = context.v7;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: backgroundColor ?? c.surfaceSubtle,
        borderRadius: BorderRadius.circular(V7Radius.pill),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 13, color: textColor ?? c.inkSecondary),
            const SizedBox(width: 4),
          ],
          Text(
            label,
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: textColor ?? c.inkSecondary,
            ),
          ),
        ],
      ),
    );
  }
}
