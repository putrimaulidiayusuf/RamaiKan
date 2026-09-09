// ignore_for_file: deprecated_member_use, library_private_types_in_public_api, use_build_context_synchronously
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'core/constants.dart';
import 'services/cashier_auth_service.dart';
import 'views/login_screen.dart';
import 'views/home_dashboard_screen.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await initializeDateFormatting('id', null);
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(
      statusBarColor: Colors.transparent,
      statusBarIconBrightness: Brightness.light,
    ),
  );
  runApp(const CashierApp());
}

class CashierApp extends StatefulWidget {
  const CashierApp({super.key});

  static _CashierAppState? of(BuildContext context) =>
      context.findAncestorStateOfType<_CashierAppState>();

  @override
  State<CashierApp> createState() => _CashierAppState();
}

class _CashierAppState extends State<CashierApp> {
  bool _isDark = true;

  @override
  void initState() {
    super.initState();
    _loadTheme();
  }

  Future<void> _loadTheme() async {
    final prefs = await SharedPreferences.getInstance();
    if (mounted) {
      setState(() => _isDark = prefs.getBool('cashier_dark_theme') ?? true);
    }
  }

  void setTheme(bool dark) => setState(() => _isDark = dark);

  // ── RamaiKan palette
  static const _coral = Color(0xFFEC5B13);
  static const _darkBg = Color(0xFF140A0C);
  static const _darkSurface = Color(0xFF1A0A0D);
  static const _cream = Color(0xFFFFFDF8);
  static const _lightSurface = Color(0xFFFFFAF0);

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'RamaiKan Kasir',
      debugShowCheckedModeBanner: false,
      themeMode: _isDark ? ThemeMode.dark : ThemeMode.light,
      // ── Light Theme (Cream / Coral)
      theme: ThemeData(
        brightness: Brightness.light,
        useMaterial3: true,
        primaryColor: _coral,
        scaffoldBackgroundColor: _cream,
        colorScheme: const ColorScheme.light(
          primary: _coral,
          secondary: AppConstants.accent,
          surface: _lightSurface,
          error: AppConstants.error,
          onPrimary: Colors.white,
        ),
        appBarTheme: const AppBarTheme(
          backgroundColor: _cream,
          foregroundColor: Color(0xFF2C1710),
          elevation: 0,
          centerTitle: true,
          titleTextStyle: TextStyle(color: Color(0xFF2C1710), fontWeight: FontWeight.w900, fontSize: 17),
        ),
        elevatedButtonTheme: ElevatedButtonThemeData(
          style: ElevatedButton.styleFrom(
            backgroundColor: _coral,
            foregroundColor: Colors.white,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          ),
        ),
        textButtonTheme: TextButtonThemeData(
          style: TextButton.styleFrom(foregroundColor: _coral),
        ),
        cardTheme: CardThemeData(
          color: _lightSurface,
          elevation: 0,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        ),
      ),
      // ── Dark Theme (Obsidian / Coral)
      darkTheme: ThemeData(
        brightness: Brightness.dark,
        useMaterial3: true,
        primaryColor: _coral,
        scaffoldBackgroundColor: _darkBg,
        colorScheme: const ColorScheme.dark(
          primary: _coral,
          secondary: AppConstants.accent,
          surface: _darkSurface,
          error: AppConstants.error,
          onPrimary: Colors.white,
        ),
        appBarTheme: const AppBarTheme(
          backgroundColor: _darkBg,
          foregroundColor: Color(0xFFFFF8EB),
          elevation: 0,
          centerTitle: true,
          titleTextStyle: TextStyle(color: Color(0xFFFFF8EB), fontWeight: FontWeight.w900, fontSize: 17),
        ),
        elevatedButtonTheme: ElevatedButtonThemeData(
          style: ElevatedButton.styleFrom(
            backgroundColor: _coral,
            foregroundColor: Colors.white,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          ),
        ),
        textButtonTheme: TextButtonThemeData(
          style: TextButton.styleFrom(foregroundColor: _coral),
        ),
        cardTheme: CardThemeData(
          color: _darkSurface,
          elevation: 0,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        ),
      ),
      home: const _SplashRouter(),
    );
  }
}

/// Checks saved JWT and routes to login or dashboard.
class _SplashRouter extends StatefulWidget {
  const _SplashRouter();

  @override
  State<_SplashRouter> createState() => _SplashRouterState();
}

class _SplashRouterState extends State<_SplashRouter> {
  @override
  void initState() {
    super.initState();
    _route();
  }

  Future<void> _route() async {
    await Future.delayed(const Duration(milliseconds: 700));
    if (!mounted) return;
    final isLoggedIn = await CashierAuthService().isLoggedIn();
    if (!mounted) return;
    Navigator.of(context).pushReplacement(
      MaterialPageRoute(
        builder: (_) => isLoggedIn ? const HomeDashboardScreen() : const LoginScreen(),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    const coral = Color(0xFFEC5B13);
    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              width: 80, height: 80,
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [coral, Color(0xFFDC2626)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(24),
                boxShadow: [BoxShadow(color: coral.withOpacity(0.4), blurRadius: 20, offset: const Offset(0, 8))],
              ),
              child: const Icon(Icons.point_of_sale_rounded, color: Colors.white, size: 40),
            ),
            const SizedBox(height: 20),
            Text(
              'RamaiKan Kasir',
              style: TextStyle(
                color: Theme.of(context).colorScheme.onSurface,
                fontSize: 22,
                fontWeight: FontWeight.w900,
              ),
            ),
            const SizedBox(height: 6),
            Text('POS Terminal', style: TextStyle(color: Theme.of(context).colorScheme.onSurface.withOpacity(0.5), fontSize: 13)),
            const SizedBox(height: 32),
            const CircularProgressIndicator(color: coral, strokeWidth: 2.5),
          ],
        ),
      ),
    );
  }
}
