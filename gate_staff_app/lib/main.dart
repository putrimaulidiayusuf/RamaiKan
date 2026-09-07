// ignore_for_file: library_private_types_in_public_api
import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'services/auth_service.dart';
import 'views/home_assignment_screen.dart';
import 'views/login_screen.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const GateStaffApp());
}

class GateStaffApp extends StatefulWidget {
  const GateStaffApp({super.key});

  static _GateStaffAppState? of(BuildContext context) =>
      context.findAncestorStateOfType<_GateStaffAppState>();

  @override
  State<GateStaffApp> createState() => _GateStaffAppState();
}

class _GateStaffAppState extends State<GateStaffApp> {
  bool _isDark = true;

  @override
  void initState() {
    super.initState();
    _loadTheme();
  }

  Future<void> _loadTheme() async {
    final prefs = await SharedPreferences.getInstance();
    if (mounted) {
      setState(() {
        _isDark = prefs.getBool('gate_dark_theme') ?? true;
      });
    }
  }

  void setTheme(bool dark) {
    setState(() => _isDark = dark);
  }

  // RamaiKan color palette
  static const _coral = Color(0xFFEC5B13);
  static const _darkBg = Color(0xFF140A0C);
  static const _darkSurface = Color(0xFF1F1013);
  static const _cream = Color(0xFFFFFDF8);
  static const _lightSurface = Color(0xFFFFFAF0);

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'RamaiKan Gate Staff',
      debugShowCheckedModeBanner: false,
      themeMode: _isDark ? ThemeMode.dark : ThemeMode.light,
      theme: ThemeData(
        brightness: Brightness.light,
        primaryColor: _coral,
        scaffoldBackgroundColor: _cream,
        colorScheme: const ColorScheme.light(
          primary: _coral,
          surface: _lightSurface,
          onPrimary: Colors.white,
        ),
        useMaterial3: true,
        appBarTheme: const AppBarTheme(
          backgroundColor: _cream,
          foregroundColor: Color(0xFF2C1710),
          elevation: 0,
        ),
      ),
      darkTheme: ThemeData(
        brightness: Brightness.dark,
        primaryColor: _coral,
        scaffoldBackgroundColor: _darkBg,
        colorScheme: const ColorScheme.dark(
          primary: _coral,
          surface: _darkSurface,
          onPrimary: Colors.white,
        ),
        useMaterial3: true,
        appBarTheme: const AppBarTheme(
          backgroundColor: _darkBg,
          foregroundColor: Color(0xFFFFF8EB),
          elevation: 0,
        ),
      ),
      home: const AuthWrapper(),
    );
  }
}

class AuthWrapper extends StatefulWidget {
  const AuthWrapper({super.key});

  @override
  State<AuthWrapper> createState() => _AuthWrapperState();
}

class _AuthWrapperState extends State<AuthWrapper> {
  final AuthService _authService = AuthService();
  bool _isLoading = true;
  bool _isLoggedIn = false;

  @override
  void initState() {
    super.initState();
    _checkAuth();
  }

  Future<void> _checkAuth() async {
    final user = await _authService.getCurrentUser();
    if (mounted) {
      setState(() {
        _isLoggedIn = user != null && user.role == 'GATE_STAFF';
        _isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return Scaffold(
        body: Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Container(
                width: 64, height: 64,
                decoration: BoxDecoration(
                  gradient: const LinearGradient(colors: [Color(0xFFEC5B13), Color(0xFFDC2626)], begin: Alignment.topLeft, end: Alignment.bottomRight),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: const Icon(Icons.qr_code_scanner_rounded, color: Colors.white, size: 32),
              ),
              const SizedBox(height: 24),
              const CircularProgressIndicator(color: Color(0xFFEC5B13)),
            ],
          ),
        ),
      );
    }
    return _isLoggedIn ? const HomeAssignmentScreen() : const LoginScreen();
  }
}
