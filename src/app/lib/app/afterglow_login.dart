import 'package:material_ui/material_ui.dart';

import 'afterglow.dart';
import 'afterglow_language.dart';

class AfterglowLogin extends StatelessWidget {
  const AfterglowLogin({required this.form, super.key});

  final Widget form;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Column(
      children: [
        Material(
          color: colors.surface,
          child: DecoratedBox(
            decoration: BoxDecoration(
              border: Border(bottom: BorderSide(color: colors.outlineVariant)),
            ),
            child: SafeArea(
              bottom: false,
              child: SizedBox(
                height: AfterglowLayout.headerHeight,
                width: double.infinity,
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 24),
                  child: Row(
                    children: [
                      const AfterglowBrand(showName: true, markSize: 32),
                      const Spacer(),
                      ValueListenableBuilder<Locale>(
                        valueListenable: AfterglowLanguage.instance,
                        builder: (context, locale, _) {
                          final isVi = locale.languageCode == 'vi';
                          return TextButton.icon(
                            key: const ValueKey('login-language-toggle'),
                            onPressed: () => AfterglowLanguage.instance.select(
                              isVi ? 'en' : 'vi',
                            ),
                            icon: const Icon(Icons.language, size: 17),
                            label: Text(isVi ? 'VI' : 'EN'),
                          );
                        },
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
        Expanded(
          child: LayoutBuilder(
            builder: (context, constraints) {
              if (constraints.maxWidth >= 900) {
                return Row(
                  children: [
                    const Expanded(flex: 10, child: _SingaporePhoto()),
                    Expanded(flex: 11, child: SafeArea(top: false, child: form)),
                  ],
                );
              }
              return ListView(
                padding: EdgeInsets.zero,
                children: [
                  const SizedBox(height: 176, child: _SingaporePhoto(compact: true)),
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    child: form,
                  ),
                ],
              );
            },
          ),
        ),
      ],
    );
  }
}

class _SingaporePhoto extends StatelessWidget {
  const _SingaporePhoto({this.compact = false});

  final bool compact;

  @override
  Widget build(BuildContext context) {
    final vi = afterglowVietnamese(context);
    return Stack(
      fit: StackFit.expand,
      children: [
        Image.asset(
          'assets/coastal/bay.webp',
          fit: BoxFit.cover,
          alignment: Alignment.center,
          excludeFromSemantics: true,
          errorBuilder: (_, _, _) => const ColoredBox(color: Afterglow.ink),
        ),
        DecoratedBox(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: const Alignment(0, .05),
              end: Alignment.bottomCenter,
              colors: [
                Colors.transparent,
                Colors.black.withValues(alpha: compact ? 0.45 : 0.72),
              ],
            ),
          ),
        ),
        if (!compact)
          Align(
            alignment: Alignment.bottomLeft,
            child: Padding(
              padding: const EdgeInsets.all(40),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    vi
                        ? 'Đi xa hơn.\nTrải nghiệm sâu hơn.'
                        : 'Go further.\nExperience deeper.',
                    style: Theme.of(context).textTheme.displaySmall?.copyWith(
                      color: Colors.white,
                      fontWeight: FontWeight.w800,
                      height: 1.1,
                    ),
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }
}
