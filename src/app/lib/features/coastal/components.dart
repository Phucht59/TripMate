part of 'app.dart';

void showPhotoCredits(BuildContext context, Iterable<String> ids) {
  final photos = ids.map(demo(context).photo).nonNulls.toList();
  void open(BuildContext dialog, String value) async {
    if (openCatalogSource(value)) return;
    await Clipboard.setData(ClipboardData(text: value));
    if (dialog.mounted) notice(dialog, 'Source link copied');
  }

  showDialog<void>(
    context: context,
    animationStyle: CoastalMotion.dialogStyle(context),
    builder: (dialog) => AlertDialog(
      title: const CoastalText('Image sources'),
      content: SizedBox(
        width: 530,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              for (final photo in photos)
                Padding(
                  padding: const EdgeInsets.only(bottom: 16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        photo.title,
                        style: Theme.of(dialog).textTheme.titleMedium,
                      ),
                      Text('${photo.author} · ${photo.licence}'),
                      Wrap(
                        spacing: 6,
                        children: [
                          actionLink(
                            'Wikimedia file',
                            () => open(dialog, photo.source),
                            icon: Icons.open_in_new,
                          ),
                          actionLink(
                            'License',
                            () => open(dialog, photo.licenceUrl),
                            icon: Icons.open_in_new,
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(dialog),
          child: const CoastalText('Close'),
        ),
      ],
    ),
  );
}

ImageProvider? _coastPhotoProvider(
  CoastalDemoRepository repo,
  String photo, {
  bool small = false,
}) {
  final catalog = repo.photo(photo);
  if (!repo.isSample && catalog != null) {
    return NetworkImage(small ? catalog.thumbnail : catalog.url);
  }
  if ((repo.isSample || repo.catalog == null) && photo.isNotEmpty) {
    return AssetImage('assets/coastal/$photo${small ? '-thumb' : ''}.webp');
  }
  return null;
}

Future<void> _prepareCoastPhoto(BuildContext context, String photo) async {
  final provider = _coastPhotoProvider(demo(context), photo);
  if (provider != null) {
    await precacheImage(provider, context, onError: (_, _) {});
  }
}

class CoastPhoto extends StatefulWidget {
  const CoastPhoto(
    this.photo, {
    this.height,
    this.radius = 14,
    this.small = false,
    this.hover = false,
    this.fit = BoxFit.cover,
    this.alignment,
    this.label,
    this.onTap,
    super.key,
  });
  final String photo;
  final double? height;
  final double radius;
  final bool small, hover;
  final BoxFit fit;
  final Alignment? alignment;
  final String? label;
  final VoidCallback? onTap;
  @override
  State<CoastPhoto> createState() => _CoastPhotoState();
}

class _CoastPhotoState extends State<CoastPhoto> {
  bool over = false;
  @override
  Widget build(BuildContext context) {
    final duration = durationOf(context, CoastalMotion.media);
    final repo = demo(context);
    final cloud = repo.photo(widget.photo);
    final label = widget.label == 'Singapore travel photography'
        ? cloud?.title ?? widget.label
        : widget.label;
    final alignment =
        widget.alignment ??
        switch (widget.photo) {
          'bay' || 'gallery' || 'kampong' => Alignment.topCenter,
          _ => Alignment.center,
        };
    Widget fallback() => ColoredBox(
      color: selection(context),
      child: const Center(
        child: Icon(Icons.image_not_supported_outlined, size: 24),
      ),
    );
    Widget frame(
      BuildContext context,
      Widget child,
      int? frame,
      bool synchronous,
    ) => synchronous || (duration == Duration.zero && frame != null)
        ? child
        : ColoredBox(
            color: selection(context),
            child: duration == Duration.zero
                ? child
                : AnimatedOpacity(
                    opacity: frame == null ? 0 : 1,
                    duration: duration,
                    curve: CoastalMotion.curve,
                    child: child,
                  ),
          );
    Widget photoImage({bool small = false}) {
      final provider = _coastPhotoProvider(repo, widget.photo, small: small);
      return provider == null
          ? fallback()
          : Image(
              image: provider,
              fit: widget.fit,
              alignment: alignment,
              semanticLabel: label,
              excludeFromSemantics: label == null || widget.onTap != null,
              frameBuilder: frame,
              errorBuilder: (_, _, _) => fallback(),
            );
    }

    Widget image = !repo.isSample && cloud != null && widget.small
        ? LayoutBuilder(
            builder: (context, size) => photoImage(
              small:
                  size.maxWidth * MediaQuery.devicePixelRatioOf(context) <= 400,
            ),
          )
        : photoImage(small: widget.small);
    if (widget.hover) {
      image = AnimatedScale(
        scale: over && duration != Duration.zero ? 1.035 : 1,
        duration: duration,
        curve: CoastalMotion.curve,
        child: image,
      );
    }
    if (widget.onTap != null) {
      image = Stack(
        fit: StackFit.expand,
        children: [
          image,
          Material(
            type: MaterialType.transparency,
            child: Semantics(
              label: widget.label,
              child: InkWell(onTap: widget.onTap),
            ),
          ),
        ],
      );
    }
    if (widget.hover) {
      image = MouseRegion(
        onEnter: (_) => setState(() => over = true),
        onExit: (_) => setState(() => over = false),
        child: image,
      );
    }
    return RepaintBoundary(
      child: SizedBox(
        height: widget.height,
        width: double.infinity,
        child: ClipRRect(
          borderRadius: BorderRadius.circular(widget.radius),
          child: SizedBox.expand(child: image),
        ),
      ),
    );
  }
}

class EditorialFeature extends StatelessWidget {
  const EditorialFeature({
    required this.title,
    required this.photo,
    required this.copy,
    this.kicker,
    this.actions = const [],
    this.dark = true,
    this.reverse = false,
    this.height = 258,
    super.key,
  });
  final String title, photo, copy;
  final String? kicker;
  final List<Widget> actions;
  final bool dark, reverse;
  final double height;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      final fg = dark ? Colors.white : scheme(context).onSurface;
      final narrow = box.maxWidth < 610;
      final text = Container(
        padding: EdgeInsets.all(narrow ? 21 : 28),
        constraints: BoxConstraints(
          minHeight: narrow || photo.isEmpty ? 0 : height,
        ),
        color: dark ? Coastal.night : selection(context),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            if (kicker != null) ...[
              Eyebrow(
                kicker!,
                color: dark ? Coastal.sun : scheme(context).primary,
              ),
              const SizedBox(height: 8),
            ],
            Semantics(
              header: true,
              child: Text(
                title,
                style: Theme.of(context).textTheme.displaySmall!
                    .copyWith(color: fg, fontSize: narrow ? 34 : 42),
              ),
            ),
            const SizedBox(height: 10),
            Text(copy, style: TextStyle(color: fg, height: 1.45)),
            if (actions.isNotEmpty) ...[
              const SizedBox(height: 13),
              Wrap(spacing: 8, runSpacing: 7, children: actions),
            ],
          ],
        ),
      );
      if (photo.isEmpty) {
        return ClipRRect(borderRadius: BorderRadius.circular(11), child: text);
      }
      final image = CoastPhoto(
        photo,
        radius: 0,
        label: 'Singapore travel photography',
      );
      if (narrow) {
        return ClipRRect(
          borderRadius: BorderRadius.circular(11),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              SizedBox(height: 196, child: image),
              text,
            ],
          ),
        );
      }
      final imageWidth = box.maxWidth * (reverse ? 5 / 9 : 6 / 10);
      final textColumn = SizedBox(
        width: box.maxWidth,
        child: Padding(
          padding: reverse
              ? EdgeInsetsDirectional.only(start: imageWidth)
              : EdgeInsetsDirectional.only(end: imageWidth),
          child: text,
        ),
      );
      final imageColumn = PositionedDirectional(
        top: 0,
        bottom: 0,
        start: reverse ? 0 : null,
        end: reverse ? null : 0,
        width: imageWidth,
        child: image,
      );
      return ClipRRect(
        borderRadius: BorderRadius.circular(11),
        child: Stack(
          children: reverse
              ? [imageColumn, textColumn]
              : [textColumn, imageColumn],
        ),
      );
    },
  );
}

class CoastalState extends StatelessWidget {
  const CoastalState(
    this.icon,
    this.title, {
    this.message,
    this.action,
    this.flat = false,
    super.key,
  });
  final IconData icon;
  final String title;
  final String? message;
  final Widget? action;
  final bool flat;
  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    padding: const EdgeInsets.all(24),
    decoration: BoxDecoration(
      color: flat ? Colors.transparent : paper(context),
      borderRadius: BorderRadius.circular(10),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, color: scheme(context).primary),
        const SizedBox(height: 9),
        CoastalText(title, style: Theme.of(context).textTheme.titleLarge),
        if (message != null) ...[
          const SizedBox(height: 4),
          CoastalText(message!),
        ],
        if (action != null) ...[const SizedBox(height: 11), action!],
      ],
    ),
  );
}

Widget unavailable(
  BuildContext context,
  String back, {
  String title = 'This item isn’t available',
}) => Frame(
  'unavailable',
  children: [
    CoastalState(
      Icons.lock_outline,
      title,
      message: 'Check that you have access or return to the previous page.',
      action: TextButton(
        onPressed: () => backOr(context, back),
        child: const CoastalText('Go back'),
      ),
    ),
  ],
);

Widget offlineItineraryUnavailable(BuildContext context, String title) => Frame(
  'offline-itinerary',
  children: [
    CoastalState(
      Icons.cloud_off_outlined,
      title,
      message: 'Reconnect or open a prepared copy.',
      action: primary('See prepared trips', () => context.go('/downloads')),
    ),
  ],
);

class Skeleton extends StatelessWidget {
  const Skeleton({this.rows = 3, super.key});
  final int rows;
  @override
  Widget build(BuildContext context) {
    final base = selection(context);
    final duration = durationOf(context, CoastalMotion.loadingPulse);
    Widget placeholders(Color? fill) => Column(
      children: [
        for (var index = 0; index < rows; index++)
          Container(
            width: double.infinity,
            height: 54,
            margin: const EdgeInsets.only(top: 11),
            decoration: BoxDecoration(
              color: fill,
              borderRadius: BorderRadius.circular(8),
            ),
          ),
      ],
    );
    return Semantics(
      label: coastalLabel(context, 'Loading'),
      liveRegion: true,
      child: duration == Duration.zero
          ? placeholders(base)
          : TweenAnimationBuilder<double>(
              duration: duration,
              tween: Tween(begin: 0, end: 1),
              builder: (context, progress, _) {
                final wave = math.sin(progress * math.pi * 2);
                return placeholders(
                  Color.lerp(base, surface(context), .35 * wave * wave),
                );
              },
            ),
    );
  }
}

class Tile extends StatelessWidget {
  const Tile({
    required this.title,
    required this.meta,
    required this.photo,
    required this.onOpen,
    this.bookmark,
    this.height = 156,
    super.key,
  });
  final String title, meta, photo;
  final VoidCallback onOpen;
  final ContentKey? bookmark;
  final double height;
  @override
  Widget build(BuildContext context) => photo.isEmpty
      ? ListTile(
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
          tileColor: paper(context),
          leading: const Icon(Icons.place_outlined),
          title: Text(title),
          subtitle: Text(meta),
          onTap: onOpen,
          trailing: bookmark == null
              ? const Icon(Icons.chevron_right)
              : Bookmark(bookmark!, compact: true),
        )
      : Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Stack(
              children: [
                CoastPhoto(
                  photo,
                  height: height,
                  small: true,
                  hover: true,
                  label: 'Open $title',
                  onTap: onOpen,
                ),
                if (bookmark case final key?)
                  Positioned(
                    top: 6,
                    right: 6,
                    child: Material(
                      color: surface(context),
                      shape: const CircleBorder(),
                      child: Bookmark(key, compact: true),
                    ),
                  ),
              ],
            ),
            InkWell(
              onTap: onOpen,
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 7),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title, style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 2),
                    Text(meta, style: Theme.of(context).textTheme.bodySmall),
                  ],
                ),
              ),
            ),
          ],
        );
}

class Bookmark extends StatelessWidget {
  const Bookmark(this.item, {this.compact = false, super.key});
  final ContentKey item;
  final bool compact;
  @override
  Widget build(BuildContext context) {
    final repo = demo(context);
    final selected = repo.saved.contains(item);
    final label = coastalLabel(
      context,
      selected ? 'Remove from Saved' : 'Save ${item.kind.name}',
    );
    final icon = AnimatedSwitcher(
      duration: durationOf(context, CoastalMotion.toggle),
      switchInCurve: CoastalMotion.curve,
      switchOutCurve: CoastalMotion.curve.flipped,
      child: Icon(
        selected ? Icons.bookmark : Icons.bookmark_border,
        key: ValueKey(selected),
        size: 19,
        color: scheme(context).primary,
      ),
    );
    void onTap() {
      repo.toggleSave(item);
      notice(
        context,
        selected ? 'Removed from Saved' : 'Saved to your library',
      );
    }

    return compact
        ? IconButton(
            tooltip: label,
            onPressed: onTap,
            icon: icon,
            isSelected: selected,
          )
        : OutlinedButton.icon(
            onPressed: onTap,
            icon: icon,
            label: Text(selected ? coastalLabel(context, 'Saved') : label),
          );
  }
}

Widget placeTile(BuildContext context, Place place) => Tile(
  title: place.title,
  meta: '${place.area} · ${coastalLabel(context, place.category)}',
  photo: place.photo,
  bookmark: place.key,
  onOpen: () => openContent(context, place.key),
);

Widget guideTile(BuildContext context, Guide guide) => Tile(
  title: guide.title,
  meta: guideMeta(context, guide.days.length),
  photo: guide.photo,
  bookmark: guide.key,
  onOpen: () => openContent(context, guide.key),
);

Widget storyTile(BuildContext context, Story story) => Tile(
  title: story.title,
  meta:
      demo(context).profile(story.author)?.name ??
      coastalLabel(context, 'Travel story'),
  photo: story.photos.firstOrNull ?? '',
  bookmark: story.key,
  onOpen: () => openContent(context, story.key),
);

Widget primary(String title, VoidCallback? action, {IconData? icon}) =>
    icon == null
    ? FilledButton(onPressed: action, child: CoastalText(title))
    : FilledButton.icon(
        onPressed: action,
        icon: Icon(icon, size: 17),
        label: CoastalText(title),
      );

Widget actionLink(
  String title,
  VoidCallback action, {
  IconData icon = Icons.arrow_forward,
}) => TextButton.icon(
  onPressed: action,
  iconAlignment: IconAlignment.end,
  icon: Icon(icon, size: 16),
  label: CoastalText(title),
);

Widget coastField(
  String label,
  TextEditingController controller, {
  int lines = 1,
  String? Function(String?)? validate,
  String? hint,
  int? maxLength,
  bool obscureText = false,
  bool readOnly = false,
  bool flat = false,
  TextInputType? keyboardType,
  ValueChanged<String>? onChanged,
}) => Builder(
  builder: (context) => Padding(
    padding: const EdgeInsets.only(bottom: 14),
    child: TextFormField(
      controller: controller,
      maxLines: lines,
      keyboardType: keyboardType,
      obscureText: obscureText,
      readOnly: readOnly,
      maxLength: maxLength,
      onChanged: onChanged,
      validator: validate == null
          ? null
          : (value) {
              final error = validate(value);
              return error == null ? null : coastalLabel(context, error);
            },
      decoration: InputDecoration(
        labelText: coastalLabel(context, label),
        hintText: hint == null ? null : coastalLabel(context, hint),
        filled: flat ? false : null,
        contentPadding: flat ? const EdgeInsets.symmetric(vertical: 13) : null,
        border: flat ? const UnderlineInputBorder() : null,
        enabledBorder: flat
            ? UnderlineInputBorder(borderSide: BorderSide(color: line(context)))
            : null,
        focusedBorder: flat
            ? UnderlineInputBorder(
                borderSide: BorderSide(
                  color: scheme(context).primary,
                  width: 2,
                ),
              )
            : null,
      ),
    ),
  ),
);

Widget coastSelect<T>(
  String label,
  T value,
  Map<T, String> choices,
  ValueChanged<T>? change, {
  bool localizeChoices = false,
  IconData? rowIcon,
}) => Focus(
  canRequestFocus: false,
  skipTraversal: true,
  child: Builder(
    builder: (context) => Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: PopupMenuButton<T>(
        initialValue: value,
        enabled: change != null && choices.isNotEmpty,
        position: PopupMenuPosition.under,
        popUpAnimationStyle: CoastalMotion.popoverStyle(context),
        tooltip: '',
        onSelected: change,
        itemBuilder: (context) => [
          for (final option in choices.entries)
            PopupMenuItem<T>(
              value: option.key,
              child: Semantics(
                selected: option.key == value,
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        localizeChoices
                            ? coastalLabel(context, option.value)
                            : option.value,
                      ),
                    ),
                    const SizedBox(width: 8),
                    SizedBox(
                      width: 18,
                      child: option.key == value
                          ? Icon(
                              Icons.check,
                              size: 18,
                              color: scheme(context).primary,
                            )
                          : null,
                    ),
                  ],
                ),
              ),
            ),
        ],
        child: rowIcon == null
            ? InputDecorator(
                isFocused: Focus.of(context).hasFocus,
                decoration: InputDecoration(
                  enabled: change != null && choices.isNotEmpty,
                  labelText: coastalLabel(context, label),
                  suffixIcon: const Icon(Icons.expand_more),
                ),
                child: Text(
                  localizeChoices
                      ? coastalLabel(context, choices[value] ?? '')
                      : choices[value] ?? '',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              )
            : Padding(
                padding: const EdgeInsets.symmetric(vertical: 11),
                child: Row(
                  children: [
                    Icon(rowIcon, size: 19, color: scheme(context).primary),
                    const SizedBox(width: 10),
                    Expanded(child: CoastalText(label)),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        localizeChoices
                            ? coastalLabel(context, choices[value] ?? '')
                            : choices[value] ?? '',
                        textAlign: TextAlign.end,
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                    ),
                    const SizedBox(width: 6),
                    const Icon(Icons.chevron_right, size: 18),
                  ],
                ),
              ),
      ),
    ),
  ),
);

String? requiredText(String? value) =>
    value == null || value.trim().isEmpty ? 'Enter a value to continue.' : null;

void notice(BuildContext context, String message) {
  final messenger = ScaffoldMessenger.of(context);
  messenger.hideCurrentSnackBar();
  final duration = durationOf(context, CoastalMotion.toast);
  messenger.showSnackBar(
    SnackBar(
      content: CoastalText(message),
      width: MediaQuery.sizeOf(context).width > 600 ? 420 : null,
    ),
    snackBarAnimationStyle: AnimationStyle(
      duration: duration,
      reverseDuration: durationOf(context, CoastalMotion.exit),
    ),
  );
}

Future<bool> confirm(
  BuildContext context,
  String title,
  String message,
  String label,
) async {
  return await showDialog<bool>(
        context: context,
        animationStyle: CoastalMotion.dialogStyle(context),
        builder: (dialog) => AlertDialog(
          title: CoastalText(title),
          content: CoastalText(message),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialog, false),
              child: const CoastalText('Cancel'),
            ),
            primary(label, () => Navigator.pop(dialog, true)),
          ],
        ),
      ) ??
      false;
}

Future<T?> openDrawer<T>(BuildContext context, String title, Widget child) {
  final duration = durationOf(context, CoastalMotion.panel);
  final width = math.min(MediaQuery.sizeOf(context).width, 438.0);
  final label = coastalLabel(context, title);
  return Navigator.of(context, rootNavigator: true).push(
    RawDialogRoute<T>(
      barrierDismissible: true,
      barrierLabel: coastalLabel(context, 'Close panel'),
      barrierColor: Colors.black38,
      traversalEdgeBehavior: TraversalEdgeBehavior.closedLoop,
      transitionDuration: duration,
      pageBuilder: (dialog, _, _) => SafeArea(
        minimum: EdgeInsets.only(
          bottom: MediaQuery.viewInsetsOf(dialog).bottom,
        ),
        child: Align(
          alignment: Alignment.centerRight,
          child: SizedBox(
            width: width,
            height: double.infinity,
            child: Semantics(
              role: SemanticsRole.dialog,
              label: label,
              namesRoute: true,
              explicitChildNodes: true,
              child: Material(
                color: surface(dialog),
                elevation: 12,
                child: child,
              ),
            ),
          ),
        ),
      ),
      transitionBuilder: (_, animation, _, child) => SlideTransition(
        position: animation.drive(
          Tween(
            begin: const Offset(1, 0),
            end: Offset.zero,
          ).chain(CurveTween(curve: CoastalMotion.curve)),
        ),
        child: child,
      ),
    ),
  );
}

String dateText(BuildContext context, DateTime value) {
  if (demo(context).preferences.dateStyle == 'ISO') {
    return value.toIso8601String().split('T').first;
  }
  return MaterialLocalizations.of(context).formatMediumDate(value);
}

String clockText(BuildContext context, int? minute) {
  if (minute == null) return coastalLabel(context, 'Any time');
  return MaterialLocalizations.of(context).formatTimeOfDay(
    TimeOfDay(hour: minute ~/ 60, minute: minute % 60),
    alwaysUse24HourFormat: MediaQuery.alwaysUse24HourFormatOf(context),
  );
}

String tripDates(BuildContext context, CoastalTrip trip) =>
    '${dateText(context, trip.start)} – ${dateText(context, trip.end)}';

String guideMeta(BuildContext context, int days) => coastalLabel(
  context,
  days == 1 ? '{days} day · Singapore' : '{days} days · Singapore',
).replaceFirst('{days}', '$days');

String durationText(BuildContext context, int minutes) => coastalLabel(
  context,
  '{minutes} min',
).replaceFirst('{minutes}', '$minutes');

String plannerDayLabel(BuildContext context, int index) => coastalLabel(
  context,
  'Day {number}',
).replaceFirst('{number}', '${index + 1}');

String activityStatusLabel(BuildContext context, ActivityStatus status) =>
    coastalLabel(context, switch (status) {
      ActivityStatus.planned => 'Planned',
      ActivityStatus.completed => 'Completed',
      ActivityStatus.skipped => 'Skipped',
    });

class CalendarField extends StatelessWidget {
  const CalendarField(
    this.label,
    this.value,
    this.onChanged, {
    this.minimum,
    super.key,
  });
  final String label;
  final DateTime value;
  final DateTime? minimum;
  final ValueChanged<DateTime>? onChanged;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 14),
    child: InkWell(
      borderRadius: BorderRadius.circular(8),
      onTap: onChanged == null
          ? null
          : () async {
              final picked = await showDialog<DateTime>(
                context: context,
                animationStyle: CoastalMotion.dialogStyle(context),
                builder: (_) => DatePickerDialog(
                  initialDate: value,
                  firstDate: minimum ?? DateTime(2020),
                  lastDate: DateTime(math.max(2040, value.year), 12, 31),
                ),
              );
              if (picked != null && context.mounted) {
                onChanged?.call(
                  DateTime.utc(picked.year, picked.month, picked.day),
                );
              }
            },
      child: InputDecorator(
        decoration: InputDecoration(
          labelText: coastalLabel(context, label),
          enabled: onChanged != null,
          suffixIcon: const Icon(Icons.calendar_today_outlined, size: 17),
        ),
        child: Text(dateText(context, value)),
      ),
    ),
  );
}

class CoastalTabs extends StatefulWidget {
  const CoastalTabs(
    this.items,
    this.selected,
    this.change, {
    this.opensRoute = false,
    super.key,
  });
  final List<String> items;
  final String selected;
  final ValueChanged<String> change;
  final bool opensRoute;
  @override
  State<CoastalTabs> createState() => _CoastalTabsState();
}

class _CoastalTabsState extends State<CoastalTabs>
    with TickerProviderStateMixin {
  TabController? _controller;
  final _labels = <String, GlobalKey>{};
  int? _focusedTab;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _syncController();
  }

  @override
  void didUpdateWidget(covariant CoastalTabs oldWidget) {
    super.didUpdateWidget(oldWidget);
    _labels.removeWhere((value, _) => !widget.items.contains(value));
    _syncController();
  }

  KeyEventResult _handleKey(FocusNode _, KeyEvent event) {
    final focused = _focusedTab;
    if (event is! KeyDownEvent || focused == null || widget.items.length < 2) {
      return KeyEventResult.ignored;
    }
    final isRtl = Directionality.of(context) == TextDirection.rtl;
    final last = widget.items.length - 1;
    final next = switch (event.logicalKey) {
      LogicalKeyboardKey.arrowLeft => (focused + (isRtl ? 1 : -1)) % (last + 1),
      LogicalKeyboardKey.arrowRight =>
        (focused + (isRtl ? -1 : 1)) % (last + 1),
      LogicalKeyboardKey.home => 0,
      LogicalKeyboardKey.end => last,
      _ => null,
    };
    if (next == null) return KeyEventResult.ignored;
    final label = _labels[widget.items[next]]?.currentContext;
    if (label != null) Focus.maybeOf(label)?.requestFocus();
    return KeyEventResult.handled;
  }

  void _syncController() {
    final duration = durationOf(context, CoastalMotion.toggle);
    final index = math.max(0, widget.items.indexOf(widget.selected));
    final controller = _controller;
    if (controller == null ||
        controller.length != widget.items.length ||
        controller.animationDuration != duration) {
      controller?.dispose();
      _controller = TabController(
        length: widget.items.length,
        initialIndex: index,
        animationDuration: duration,
        vsync: this,
      );
    } else if (controller.index != index) {
      controller.animateTo(
        index,
        duration: duration,
        curve: CoastalMotion.curve,
      );
    }
  }

  @override
  void dispose() {
    _controller?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Focus(
    canRequestFocus: false,
    skipTraversal: true,
    onKeyEvent: _handleKey,
    child: TabBar(
      controller: _controller,
      isScrollable: true,
      tabAlignment: TabAlignment.start,
      indicatorSize: TabBarIndicatorSize.label,
      indicatorAnimation: TabIndicatorAnimation.linear,
      indicatorColor: scheme(context).primary,
      dividerColor: line(context),
      labelStyle: Theme.of(context).textTheme.labelLarge,
      labelPadding: EdgeInsets.symmetric(
        horizontal: MediaQuery.sizeOf(context).width < 480 ? 8 : 16,
      ),
      unselectedLabelColor: scheme(context).onSurfaceVariant,
      splashFactory: NoSplash.splashFactory,
      overlayColor: WidgetStateProperty.resolveWith(
        (states) => states.contains(WidgetState.focused)
            ? scheme(context).primary.withValues(alpha: .16)
            : Colors.transparent,
      ),
      tabs: [
        for (final value in widget.items)
          Tab(
            child: _CoastalHover(
              radius: 9,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 5),
                child: CoastalText(
                  value,
                  key: _labels.putIfAbsent(value, GlobalKey.new),
                ),
              ),
            ),
          ),
      ],
      onFocusChange: (focused, index) {
        if (focused) {
          _focusedTab = index;
        } else if (_focusedTab == index) {
          _focusedTab = null;
        }
      },
      onTap: (index) {
        if (widget.opensRoute) {
          // The destination route owns its selection. Keep the current route's
          // selection in sync even when the browser discards the pushed route.
          _controller!.index = math.max(
            0,
            widget.items.indexOf(widget.selected),
          );
        }
        widget.change(widget.items[index]);
      },
    ),
  );
}

/// Animates the new tab's content while keeping its layout and scrollable alive.
class _TabBody extends StatefulWidget {
  const _TabBody(this.selection, {required this.child}) : isSliver = false;
  const _TabBody.sliver(this.selection, {required this.child})
    : isSliver = true;

  final Object selection;
  final Widget child;
  final bool isSliver;

  @override
  State<_TabBody> createState() => _TabBodyState();
}

class _TabBodyState extends State<_TabBody>
    with SingleTickerProviderStateMixin {
  late final _controller = AnimationController(
    vsync: this,
    duration: CoastalMotion.toggle,
    value: 1,
  );
  late final _opacity = _controller
      .drive(CurveTween(curve: CoastalMotion.curve))
      .drive(Tween<double>(begin: .88, end: 1));

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.disableAnimationsOf(context)) _controller.value = 1;
  }

  @override
  void didUpdateWidget(covariant _TabBody oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.selection != widget.selection &&
        !MediaQuery.disableAnimationsOf(context)) {
      _controller.forward(from: 0);
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => widget.isSliver
      ? SliverFadeTransition(opacity: _opacity, sliver: widget.child)
      : FadeTransition(opacity: _opacity, child: widget.child);
}

Widget _motionLayers(Widget? current, List<Widget> previous) => Stack(
  children: [
    for (final child in previous)
      Positioned.fill(
        child: IgnorePointer(
          child: ExcludeFocus(child: ExcludeSemantics(child: child)),
        ),
      ),
    ?current,
  ],
);

class PhotoCarousel extends StatefulWidget {
  const PhotoCarousel(
    this.photos, {
    this.height = 375,
    this.initialIndex = 0,
    this.fit = BoxFit.cover,
    this.radius = 14,
    this.onChange,
    this.label,
    this.photoNames = const {},
    super.key,
  });
  final List<String> photos;
  final double height;
  final double radius;
  final int initialIndex;
  final BoxFit fit;
  final ValueChanged<int>? onChange;
  final String? label;
  final Map<String, String> photoNames;
  @override
  State<PhotoCarousel> createState() => _PhotoCarouselState();
}

class _PhotoCarouselState extends State<PhotoCarousel>
    with SingleTickerProviderStateMixin {
  late int index = widget.initialIndex.clamp(0, widget.photos.length - 1);
  late final position = AnimationController.unbounded(vsync: this);
  int direction = 0;
  int request = 0;
  double drag = 0;
  bool announceSelection = false;

  int neighbor(int step) => (index + step) % widget.photos.length;

  @override
  void didUpdateWidget(covariant PhotoCarousel oldWidget) {
    super.didUpdateWidget(oldWidget);
    final photosChanged = !listEquals(oldWidget.photos, widget.photos);
    if (oldWidget.initialIndex != widget.initialIndex || photosChanged) {
      final next = widget.initialIndex.clamp(0, widget.photos.length - 1);
      if (photosChanged || next != index) announceSelection = false;
      index = next;
      request++;
      direction = 0;
      position.value = 0;
    }
  }

  @override
  void dispose() {
    position.dispose();
    super.dispose();
  }

  void startDrag() {
    request++;
    position.stop();
    drag = position.value;
  }

  void updateDrag(double delta, double width) {
    drag = (drag + delta / width).clamp(-.98, .98);
    if (MediaQuery.disableAnimationsOf(context)) return;
    final step = drag < 0 ? 1 : -1;
    if (direction != step) setState(() => direction = step);
    position.value = drag;
  }

  void endDrag(double velocity) {
    if (drag.abs() >= .18 || velocity.abs() >= 400) {
      unawaited(change((drag.abs() >= .18 ? drag : velocity) < 0 ? 1 : -1));
    } else {
      unawaited(resetDrag());
    }
  }

  Future<void> resetDrag() async {
    final token = ++request;
    if (!await animateTo(0) || !mounted || token != request) return;
    setState(() => direction = 0);
  }

  Future<bool> animateTo(double target) async {
    try {
      await position
          .animateTo(
            target,
            duration: durationOf(context, CoastalMotion.carousel),
            curve: CoastalMotion.curve,
          )
          .orCancel;
      return true;
    } on TickerCanceled {
      return false;
    }
  }

  Future<void> change(int step) async {
    if (widget.photos.length < 2) return;
    final token = ++request;
    position.stop();
    final next = neighbor(step);
    await _prepareCoastPhoto(context, widget.photos[next]);
    if (!mounted || token != request) return;
    if (!MediaQuery.disableAnimationsOf(context)) {
      if (direction != step) {
        setState(() => direction = step);
        position.value = 0;
      }
      if (!await animateTo(-step.toDouble()) || !mounted || token != request) {
        return;
      }
    }
    setState(() {
      index = next;
      announceSelection = true;
      direction = 0;
      position.value = 0;
    });
    widget.onChange?.call(index);
  }

  @override
  Widget build(BuildContext context) {
    final photo = widget.photos[index];
    final name = widget.photoNames[photo];
    final title = widget.label;
    final positionLabel = title == null
        ? null
        : coastalLabel(context, '{title}, photo {number}')
              .replaceFirst('{number}', '${index + 1}')
              .replaceFirst('{title}', title);
    final description = name == null
        ? positionLabel
        : coastalLabel(context, name);
    final current = CoastPhoto(
      photo,
      fit: widget.fit,
      radius: 0,
      label: name != null && positionLabel != null
          ? '$positionLabel · $description'
          : description,
    );
    final multiple = widget.photos.length > 1;
    final incoming = direction == 0
        ? null
        : ExcludeSemantics(
            child: CoastPhoto(
              widget.photos[neighbor(direction)],
              fit: widget.fit,
              radius: 0,
            ),
          );
    return Stack(
      alignment: Alignment.center,
      children: [
        SizedBox(
          height: widget.height,
          width: double.infinity,
          child: ClipRRect(
            borderRadius: BorderRadius.circular(widget.radius),
            child: multiple
                ? LayoutBuilder(
                    builder: (context, bounds) {
                      final width = bounds.maxWidth;
                      return MouseRegion(
                        cursor: SystemMouseCursors.grab,
                        child: GestureDetector(
                          behavior: HitTestBehavior.opaque,
                          onHorizontalDragStart: (_) => startDrag(),
                          onHorizontalDragUpdate: (event) =>
                              updateDrag(event.delta.dx, width),
                          onHorizontalDragEnd: (event) =>
                              endDrag(event.primaryVelocity ?? 0),
                          onHorizontalDragCancel: () => unawaited(resetDrag()),
                          child: AnimatedBuilder(
                            animation: position,
                            child: current,
                            builder: (_, child) => Stack(
                              fit: StackFit.expand,
                              children: [
                                Transform.translate(
                                  offset: Offset(position.value * width, 0),
                                  child: child,
                                ),
                                if (incoming != null)
                                  Transform.translate(
                                    offset: Offset(
                                      (position.value + direction) * width,
                                      0,
                                    ),
                                    child: incoming,
                                  ),
                              ],
                            ),
                          ),
                        ),
                      );
                    },
                  )
                : current,
          ),
        ),
        if (multiple) ...[
          Positioned(
            left: 8,
            child: Material(
              shape: const CircleBorder(),
              color: surface(context),
              child: IconButton(
                tooltip: coastalLabel(context, 'Previous photo'),
                onPressed: () => change(-1),
                icon: const Icon(Icons.chevron_left),
              ),
            ),
          ),
          Positioned(
            right: 8,
            child: Material(
              shape: const CircleBorder(),
              color: surface(context),
              child: IconButton(
                tooltip: coastalLabel(context, 'Next photo'),
                onPressed: () => change(1),
                icon: const Icon(Icons.chevron_right),
              ),
            ),
          ),
          Positioned(
            bottom: 10,
            child: Semantics(
              liveRegion: announceSelection,
              excludeSemantics: true,
              label: coastalLabel(context, 'Photo {number} of {count}')
                  .replaceFirst('{number}', '${index + 1}')
                  .replaceFirst('{count}', '${widget.photos.length}'),
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color: surface(context),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 9,
                    vertical: 4,
                  ),
                  child: Text('${index + 1} / ${widget.photos.length}'),
                ),
              ),
            ),
          ),
        ],
      ],
    );
  }
}

Widget _photoFade(Widget child, Animation<double> animation) => AnimatedBuilder(
  animation: animation,
  child: child,
  builder: (_, child) => Opacity(
    // The outgoing photograph fills the frame while the new one fades in.
    opacity: animation.status == AnimationStatus.reverse ? 1 : animation.value,
    child: child,
  ),
);
