import 'package:flutter/material.dart';
import 'services/auth_service.dart';
import 'views/home_assignment_screen.dart';
import 'views/login_screen.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const GateStaffApp());
}

class GateStaffApp extends StatelessWidget {
  const GateStaffApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'RamaiKan Gate Staff',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        brightness: Brightness.dark,
        primaryColor: const Color(0xFFEC5B13),
        scaffoldBackgroundColor: const Color(0xFF140A0C),
        colorScheme: const ColorScheme.dark(
          primary: Color(0xFFEC5B13),
          surface: Color(0xFF1F1013),
        ),
        useMaterial3: true,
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
      return const Scaffold(
        backgroundColor: Color(0xFF140A0C),
        body: Center(
          child: CircularProgressIndicator(color: Color(0xFFEC5B13)),
        ),
      );
    }

    if (_isLoggedIn) {
      return const HomeAssignmentScreen();
    }

    return const LoginScreen();
  }
}
