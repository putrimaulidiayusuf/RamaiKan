// ignore_for_file: deprecated_member_use
import 'dart:ui';
import 'package:flutter/material.dart';

/// RamaiKan Universal Theme & Glassmorphism System
class RamaiKanTheme {
  RamaiKanTheme._();

  // Brand Accents
  static const Color coral = Color(0xFFEC5B13);
  static const Color crimson = Color(0xFFDC2626);
  static const Color amber = Color(0xFFF59E0B);
  static const Color caramel = Color(0xFFD97706);
  static const Color rose = Color(0xFFF43F5E);
  static const Color emerald = Color(0xFF10B981);

  // Dark Palette (Obsidian Cherry)
  static const Color darkBg = Color(0xFF140A0C);
  static const Color darkCard = Color(0xFF1C0D11);
  static const Color darkCardInner = Color(0xFF261217);
  static const Color darkBorder = Color(0xFF381015);
  static const Color darkBorderHighlight = Color(0x33EC5B13); // Coral 20%
  static const Color textPrimaryDark = Color(0xFFFFF8EB);
  static const Color textSecondaryDark = Color(0xFFDECBAA);
  static const Color textMutedDark = Color(0xFF9E8474);

  // Light Palette (Warm Milk-Tea Cream)
  static const Color lightBg = Color(0xFFFFFDF8);
  static const Color lightCard = Color(0xFFFFFAF0);
  static const Color lightCardInner = Color(0xFFF7EDD9);
  static const Color lightBorder = Color(0xFFEBDCC4);
  static const Color lightBorderHighlight = Color(0x33EC5B13);
  static const Color textPrimaryLight = Color(0xFF2C1710);
  static const Color textSecondaryLight = Color(0xFF7A5C48);
  static const Color textMutedLight = Color(0xFFA89487);

  static Color bg(bool isDark) => isDark ? darkBg : lightBg;
  static Color card(bool isDark) => isDark ? darkCard : lightCard;
  static Color cardInner(bool isDark) => isDark ? darkCardInner : lightCardInner;
  static Color border(bool isDark) => isDark ? darkBorder : lightBorder;
  static Color textPrimary(bool isDark) => isDark ? textPrimaryDark : textPrimaryLight;
  static Color textSecondary(bool isDark) => isDark ? textSecondaryDark : textSecondaryLight;
  static Color textMuted(bool isDark) => isDark ? textMutedDark : textMutedLight;

  static const LinearGradient primaryGradient = LinearGradient(
    colors: [coral, crimson],
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
  );

  static const LinearGradient amberGradient = LinearGradient(
    colors: [caramel, amber],
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
  );
}

/// Subtle 32px Grid Lines
class GridPatternPainter extends CustomPainter {
  final bool isDark;
  const GridPatternPainter({required this.isDark});

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = isDark
          ? Colors.white.withAlpha(14)
          : const Color(0xFFB91C1C).withAlpha(16)
      ..strokeWidth = 0.85;

    const step = 32.0;
    for (double x = 0; x < size.width; x += step) {
      canvas.drawLine(Offset(x, 0), Offset(x, size.height), paint);
    }
    for (double y = 0; y < size.height; y += step) {
      canvas.drawLine(Offset(0, y), Offset(size.width, y), paint);
    }
  }

  @override
  bool shouldRepaint(covariant GridPatternPainter oldDelegate) =>
      oldDelegate.isDark != isDark;
}

/// Signature RamaiKan Ambient Background with Mesh Glows & 4 Glowing Blobs
class RamaiKanBackground extends StatefulWidget {
  final Widget child;
  final bool? isDark;

  const RamaiKanBackground({
    super.key,
    required this.child,
    this.isDark,
  });

  @override
  State<RamaiKanBackground> createState() => _RamaiKanBackgroundState();
}

class _RamaiKanBackgroundState extends State<RamaiKanBackground>
    with SingleTickerProviderStateMixin {
  late AnimationController _animCtrl;
  late Animation<double> _anim;

  @override
  void initState() {
    super.initState();
    _animCtrl = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 8),
    )..repeat(reverse: true);
    _anim = CurvedAnimation(parent: _animCtrl, curve: Curves.easeInOut);
  }

  @override
  void dispose() {
    _animCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = widget.isDark ??
        (Theme.of(context).brightness == Brightness.dark);
    final size = MediaQuery.of(context).size;

    return Stack(
      fit: StackFit.expand,
      children: [
        // 1. Solid Base Background
        Container(
          color: RamaiKanTheme.bg(isDark),
        ),

        // 2. Subtle 32px Grid Lines
        CustomPaint(
          size: size,
          painter: GridPatternPainter(isDark: isDark),
        ),

        // 3. Top Ambient Radial Glow
        Positioned(
          top: -160,
          left: -80,
          right: -80,
          height: 480,
          child: IgnorePointer(
            child: Container(
              decoration: BoxDecoration(
                shape: BoxShape.rectangle,
                gradient: RadialGradient(
                  center: Alignment.topCenter,
                  radius: 0.9,
                  colors: [
                    const Color(0xFFEC5B13).withAlpha(isDark ? 55 : 45),
                    const Color(0xFFF59E0B).withAlpha(isDark ? 30 : 25),
                    Colors.transparent,
                  ],
                ),
              ),
            ),
          ),
        ),

        // 4. Animated Floating Glowing Blobs
        AnimatedBuilder(
          animation: _anim,
          builder: (context, _) {
            final val = _anim.value;
            return Stack(
              children: [
                // Blob 1: Cherry Red (Top Left)
                Positioned(
                  top: -60 + (val * 24),
                  left: -50 + (val * 16),
                  width: 280,
                  height: 280,
                  child: IgnorePointer(
                    child: Container(
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        gradient: RadialGradient(
                          colors: [
                            const Color(0xFFDC2626).withAlpha(isDark ? 42 : 32),
                            Colors.transparent,
                          ],
                        ),
                      ),
                    ),
                  ),
                ),

                // Blob 2: Melted Butter Amber (Top Right)
                Positioned(
                  top: 80 - (val * 20),
                  right: -70 + (val * 22),
                  width: 290,
                  height: 290,
                  child: IgnorePointer(
                    child: Container(
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        gradient: RadialGradient(
                          colors: [
                            const Color(0xFFF59E0B).withAlpha(isDark ? 40 : 30),
                            Colors.transparent,
                          ],
                        ),
                      ),
                    ),
                  ),
                ),

                // Blob 3: Crimson Rose (Center Bottom)
                Positioned(
                  bottom: 120 + (val * 28),
                  left: -60 - (val * 14),
                  width: 320,
                  height: 320,
                  child: IgnorePointer(
                    child: Container(
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        gradient: RadialGradient(
                          colors: [
                            const Color(0xFFF43F5E).withAlpha(isDark ? 36 : 26),
                            Colors.transparent,
                          ],
                        ),
                      ),
                    ),
                  ),
                ),

                // Blob 4: Warm Caramel (Bottom Right)
                Positioned(
                  bottom: -80 - (val * 18),
                  right: -60 + (val * 15),
                  width: 310,
                  height: 310,
                  child: IgnorePointer(
                    child: Container(
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        gradient: RadialGradient(
                          colors: [
                            const Color(0xFFD97706).withAlpha(isDark ? 38 : 28),
                            Colors.transparent,
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            );
          },
        ),

        // 5. Content Foreground
        widget.child,
      ],
    );
  }
}

/// Premium HD Frosted Glass Card with Real BackdropFilter
class GlassCard extends StatelessWidget {
  final Widget child;
  final double borderRadius;
  final EdgeInsetsGeometry? padding;
  final EdgeInsetsGeometry? margin;
  final Color? customBgColor;
  final Color? customBorderColor;
  final double borderWidth;
  final VoidCallback? onTap;
  final double blurSigma;
  final List<BoxShadow>? customShadows;

  const GlassCard({
    super.key,
    required this.child,
    this.borderRadius = 22.0,
    this.padding,
    this.margin,
    this.customBgColor,
    this.customBorderColor,
    this.borderWidth = 1.0,
    this.onTap,
    this.blurSigma = 16.0,
    this.customShadows,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final defaultBg = isDark
        ? const Color(0xFF1C0D11).withAlpha(200)
        : const Color(0xFFFFFFFF).withAlpha(218);

    final defaultBorder = isDark
        ? const Color(0xFF381015).withAlpha(220)
        : const Color(0xFFEBDCC4).withAlpha(230);

    final defaultShadows = customShadows ?? [
      BoxShadow(
        color: isDark ? Colors.black.withAlpha(90) : const Color(0xFF7A3515).withAlpha(18),
        blurRadius: 18,
        offset: const Offset(0, 7),
      ),
      BoxShadow(
        color: const Color(0xFFEC5B13).withAlpha(isDark ? 16 : 8),
        blurRadius: 12,
        offset: const Offset(0, 2),
      ),
    ];

    Widget cardWidget = Container(
      margin: margin,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(borderRadius),
        boxShadow: defaultShadows,
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(borderRadius),
        child: BackdropFilter(
          filter: ImageFilter.blur(sigmaX: blurSigma, sigmaY: blurSigma),
          child: Container(
            padding: padding ?? const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: customBgColor ?? defaultBg,
              borderRadius: BorderRadius.circular(borderRadius),
              border: Border.all(
                color: customBorderColor ?? defaultBorder,
                width: borderWidth,
              ),
            ),
            child: child,
          ),
        ),
      ),
    );

    if (onTap != null) {
      return Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(borderRadius),
          child: cardWidget,
        ),
      );
    }

    return cardWidget;
  }
}

/// Translucent Pill / Badge Container
class GlassContainer extends StatelessWidget {
  final Widget child;
  final double borderRadius;
  final EdgeInsetsGeometry padding;
  final Color? color;
  final Color? borderColor;

  const GlassContainer({
    super.key,
    required this.child,
    this.borderRadius = 16.0,
    this.padding = const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
    this.color,
    this.borderColor,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final bg = color ??
        (isDark
            ? const Color(0xFF261217).withAlpha(180)
            : const Color(0xFFF7EDD9).withAlpha(200));

    final border = borderColor ??
        (isDark
            ? const Color(0xFF381015).withAlpha(180)
            : const Color(0xFFEBDCC4).withAlpha(210));

    return ClipRRect(
      borderRadius: BorderRadius.circular(borderRadius),
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 10, sigmaY: 10),
        child: Container(
          padding: padding,
          decoration: BoxDecoration(
            color: bg,
            borderRadius: BorderRadius.circular(borderRadius),
            border: Border.all(color: border, width: 0.9),
          ),
          child: child,
        ),
      ),
    );
  }
}

/// Primary 50px Gradient Action Button with Glowing Shadow
class RamaiKanGradientButton extends StatelessWidget {
  final String text;
  final IconData? icon;
  final VoidCallback? onPressed;
  final bool isLoading;
  final double height;
  final double borderRadius;
  final Gradient? gradient;

  const RamaiKanGradientButton({
    super.key,
    required this.text,
    this.icon,
    required this.onPressed,
    this.isLoading = false,
    this.height = 50.0,
    this.borderRadius = 16.0,
    this.gradient,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final btnGrad = gradient ?? RamaiKanTheme.primaryGradient;

    return Container(
      height: height,
      decoration: BoxDecoration(
        gradient: onPressed == null || isLoading ? null : btnGrad,
        color: onPressed == null || isLoading
            ? (isDark ? const Color(0xFF381015) : const Color(0xFFEBDCC4))
            : null,
        borderRadius: BorderRadius.circular(borderRadius),
        boxShadow: onPressed == null || isLoading
            ? null
            : [
                BoxShadow(
                  color: const Color(0xFFEC5B13).withAlpha(85),
                  blurRadius: 16,
                  offset: const Offset(0, 5),
                ),
              ],
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: isLoading ? null : onPressed,
          borderRadius: BorderRadius.circular(borderRadius),
          child: Center(
            child: isLoading
                ? const SizedBox(
                    width: 22,
                    height: 22,
                    child: CircularProgressIndicator(
                      color: Colors.white,
                      strokeWidth: 2.4,
                    ),
                  )
                : Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (icon != null) ...[
                        Icon(icon, color: Colors.white, size: 20),
                        const SizedBox(width: 8),
                      ],
                      Text(
                        text,
                        style: const TextStyle(
                          color: Colors.white,
                          fontWeight: FontWeight.w800,
                          fontSize: 15,
                          letterSpacing: 0.2,
                        ),
                      ),
                    ],
                  ),
          ),
        ),
      ),
    );
  }
}
