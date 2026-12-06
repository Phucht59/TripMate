import 'package:material_ui/material_ui.dart';

import 'afterglow.dart';

class AfterglowLogin extends StatelessWidget {
  const AfterglowLogin({required this.form, super.key});

  final Widget form;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) => Row(
      children: [
        if (constraints.maxWidth >= 900)
          const Expanded(flex: 10, child: _SingaporePhoto()),
        Expanded(
          flex: 11,
          child: SafeArea(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Padding(
                  padding: EdgeInsets.fromLTRB(26, 16, 26, 0),
                  child: AfterglowBrand(),
                ),
                Expanded(child: form),
              ],
            ),
          ),
        ),
      ],
    ),
  );
}

class _SingaporePhoto extends StatelessWidget {
  const _SingaporePhoto();

  @override
  Widget build(BuildContext context) => Stack(
    fit: StackFit.expand,
    children: [
      Image.asset(
        'assets/coastal/kampong.webp',
        fit: BoxFit.cover,
        alignment: const Alignment(-.18, -.15),
        excludeFromSemantics: true,
        errorBuilder: (_, _, _) => const ColoredBox(color: Afterglow.ink),
      ),
      const DecoratedBox(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment(0, .12),
            end: Alignment.bottomCenter,
            colors: [Colors.transparent, Color(0xe61f2430)],
          ),
        ),
      ),
      Align(
        alignment: Alignment.bottomLeft,
        child: Padding(
          padding: const EdgeInsets.all(36),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                'Sultan Mosque, Singapore',
                style: Theme.of(context).textTheme.headlineSmall
                    ?.copyWith(color: Colors.white),
              ),
              const SizedBox(height: 6),
              const Text(
                'Ypsilon from Finland · CC0 1.0',
                style: TextStyle(color: Colors.white),
              ),
            ],
          ),
        ),
      ),
    ],
  );
}
