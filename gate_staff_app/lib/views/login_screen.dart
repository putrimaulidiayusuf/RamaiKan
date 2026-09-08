import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../services/auth_service.dart';
import 'home_assignment_screen.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> with TickerProviderStateMixin {
  final _formKey = GlobalKey<FormState>();
  final _staffCodeController = TextEditingController();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _authService = AuthService();

  bool _isLoading = false;
  bool _obscurePassword = true;
  bool _isDark = true;
  String? _errorMessage;
  bool _showScanner = false;
  bool _scanDone = false;
  MobileScannerController? _scannerController;
  bool _isFrontCamera = false;

  late AnimationController _fadeCtrl;
  late Animation<double> _fadeAnim;

  // RamaiKan brand colors
  static const _coral = Color(0xFFEC5B13);
  static const _darkBg = Color(0xFF140A0C);
  static const _darkCard = Color(0xFF1A0A0D);
  static const _darkBorder = Color(0xFF381015);
  static const _cream = Color(0xFFFFFDF8);
  static const _creamCard = Color(0xFFFFFAF0);
  static const _lightBorder = Color(0xFFEBDCC4);

  @override
  void initState() {
    super.initState();
    _loadTheme();
    _fadeCtrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 600));
    _fadeAnim = CurvedAnimation(parent: _fadeCtrl, curve: Curves.easeOut);
    _fadeCtrl.forward();
  }

  Future<void> _loadTheme() async {
    final prefs = await SharedPreferences.getInstance();
    if (mounted) {
      setState(() {
        _isDark = prefs.getBool('gate_dark_theme') ?? true;
      });
    }
  }

  Future<void> _toggleTheme() async {
    final prefs = await SharedPreferences.getInstance();
    setState(() => _isDark = !_isDark);
    await prefs.setBool('gate_dark_theme', _isDark);
  }

  void _openScanner() {
    _scannerController = MobileScannerController(
      facing: CameraFacing.back,
      torchEnabled: false,
    );
    _isFrontCamera = false;
    setState(() {
      _showScanner = true;
      _scanDone = false;
    });
  }

  void _closeScanner() {
    _scannerController?.dispose();
    _scannerController = null;
    setState(() => _showScanner = false);
  }

  Future<void> _toggleCamera() async {
    if (_scannerController == null) return;
    await _scannerController!.switchCamera();
    if (mounted) {
      setState(() {
        _isFrontCamera = !_isFrontCamera;
      });
    }
  }

  @override
  void dispose() {
    _scannerController?.dispose();
    _staffCodeController.dispose();
    _emailController.dispose();
    _passwordController.dispose();
    _fadeCtrl.dispose();
    super.dispose();
  }

  Future<void> _handleLogin() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() { _isLoading = true; _errorMessage = null; });
    try {
      await _authService.login(
        staffCode: _staffCodeController.text.trim().toUpperCase(),
        email: _emailController.text.trim(),
        password: _passwordController.text,
      );
      if (!mounted) return;
      Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => const HomeAssignmentScreen()));
    } catch (e) {
      setState(() { _errorMessage = e.toString().replaceAll('Exception: ', ''); });
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  void _onQRDetected(BarcodeCapture capture) {
    if (_scanDone) return;
    final raw = capture.barcodes.firstOrNull?.rawValue;
    if (raw == null) return;
    try {
      final data = json.decode(raw) as Map<String, dynamic>;
      if (data['type'] == 'RAMAIKAN_STAFF_BADGE') {
        _scanDone = true;
        _closeScanner();
        setState(() {
          _emailController.text = data['email'] ?? '';
          _staffCodeController.text = data['staffCode'] ?? '';
        });
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            backgroundColor: const Color(0xFF1A3A1A),
            content: Row(children: [
              const Icon(Icons.check_circle_rounded, color: Colors.greenAccent, size: 18),
              const SizedBox(width: 8),
              Expanded(child: Text('Kartu tugas terdeteksi: ${data['staffCode']}', style: const TextStyle(color: Colors.white, fontSize: 12))),
            ]),
            duration: const Duration(seconds: 2),
          ),
        );
      }
    } catch (_) {
      // not a badge QR, ignore
    }
  }

  Color get _bg => _isDark ? _darkBg : _cream;
  Color get _cardBg => _isDark ? _darkCard : _creamCard;
  Color get _border => _isDark ? _darkBorder : _lightBorder;
  Color get _textPrimary => _isDark ? const Color(0xFFFFF8EB) : const Color(0xFF2C1710);
  Color get _textSecondary => _isDark ? const Color(0xFFCBB59D) : const Color(0xFF7A5C48);
  Color get _inputFill => _isDark ? const Color(0xFF250D11) : Colors.white;
  Color get _enabledBorder => _isDark ? const Color(0xFF45141B) : _lightBorder;

  InputDecoration _inputDeco({
    required String hint,
    required IconData icon,
    Widget? suffix,
  }) {
    return InputDecoration(
      hintText: hint,
      hintStyle: TextStyle(color: _textSecondary.withAlpha(128), fontSize: 13),
      prefixIcon: Icon(icon, color: _coral, size: 18),
      suffixIcon: suffix,
      filled: true,
      fillColor: _inputFill,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: _enabledBorder)),
      focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: const BorderSide(color: _coral, width: 1.5)),
      errorBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: const BorderSide(color: Colors.redAccent)),
      focusedErrorBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: const BorderSide(color: Colors.redAccent, width: 1.5)),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: _bg,
      body: SafeArea(
        child: FadeTransition(
          opacity: _fadeAnim,
          child: Stack(
            children: [
              Center(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 32),
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 440),
                    child: Container(
                      padding: const EdgeInsets.all(28),
                      decoration: BoxDecoration(
                        color: _cardBg,
                        borderRadius: BorderRadius.circular(28),
                        border: Border.all(color: _border, width: 1.5),
                        boxShadow: [BoxShadow(color: Colors.black.withAlpha(100), blurRadius: 30, offset: const Offset(0, 15))],
                      ),
                      child: Form(
                        key: _formKey,
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            // ─── Header ───
                            Center(
                              child: Container(
                                width: 68, height: 68,
                                decoration: BoxDecoration(
                                  gradient: const LinearGradient(colors: [_coral, Color(0xFFDC2626)], begin: Alignment.topLeft, end: Alignment.bottomRight),
                                  borderRadius: BorderRadius.circular(22),
                                  boxShadow: [BoxShadow(color: _coral.withAlpha(89), blurRadius: 18, offset: const Offset(0, 6))],
                                ),
                                child: const Icon(Icons.qr_code_scanner_rounded, size: 36, color: Colors.white),
                              ),
                            ),
                            const SizedBox(height: 16),
                            Text('RamaiKan Gate Staff', textAlign: TextAlign.center, style: TextStyle(fontSize: 22, fontWeight: FontWeight.w900, color: _textPrimary, letterSpacing: -0.5)),
                            const SizedBox(height: 6),
                            Text('Portal Petugas Lapangan Validasi Tiket Mobile', textAlign: TextAlign.center, style: TextStyle(fontSize: 12, color: _textSecondary)),
                            const SizedBox(height: 20),

                            // ─── QR Scan Button ───
                            GestureDetector(
                              onTap: _openScanner,
                              child: Container(
                                padding: const EdgeInsets.symmetric(vertical: 12),
                                decoration: BoxDecoration(
                                  gradient: const LinearGradient(colors: [Color(0xFF1A3A20), Color(0xFF1E2E1A)]),
                                  borderRadius: BorderRadius.circular(16),
                                  border: Border.all(color: Colors.greenAccent.withAlpha(80)),
                                ),
                                child: const Row(
                                  mainAxisAlignment: MainAxisAlignment.center,
                                  children: [
                                    Icon(Icons.qr_code_rounded, color: Colors.greenAccent, size: 20),
                                    SizedBox(width: 8),
                                    Text('Scan QR Kartu Tugas', style: TextStyle(color: Colors.greenAccent, fontWeight: FontWeight.w800, fontSize: 13)),
                                  ],
                                ),
                              ),
                            ),
                            const SizedBox(height: 16),

                            Row(children: [
                              Expanded(child: Divider(color: _border)),
                              Padding(padding: const EdgeInsets.symmetric(horizontal: 8), child: Text('atau isi manual', style: TextStyle(color: _textSecondary, fontSize: 11))),
                              Expanded(child: Divider(color: _border)),
                            ]),
                            const SizedBox(height: 16),

                            // ─── Error ───
                            if (_errorMessage != null) ...[
                              Container(
                                padding: const EdgeInsets.all(12),
                                decoration: BoxDecoration(color: Colors.red.withAlpha(31), border: Border.all(color: Colors.red.withAlpha(102)), borderRadius: BorderRadius.circular(14)),
                                child: Row(children: [
                                  const Icon(Icons.error_outline_rounded, color: Colors.redAccent, size: 18),
                                  const SizedBox(width: 8),
                                  Expanded(child: Text(_errorMessage!, style: const TextStyle(color: Colors.redAccent, fontSize: 12, fontWeight: FontWeight.w600))),
                                ]),
                              ),
                              const SizedBox(height: 16),
                            ],

                            // ─── Kode Staff ───
                            Text('KODE STAFF *', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w900, letterSpacing: 0.8, color: _textSecondary)),
                            const SizedBox(height: 6),
                            TextFormField(
                              controller: _staffCodeController,
                              textCapitalization: TextCapitalization.characters,
                              style: TextStyle(color: const Color(0xFFFCA5A5), fontFamily: 'monospace', fontWeight: FontWeight.w900, fontSize: 14, letterSpacing: 1.2),
                              decoration: _inputDeco(hint: 'Contoh: STF-1234', icon: Icons.vpn_key_rounded),
                              validator: (v) => (v == null || v.trim().isEmpty) ? 'Masukkan Kode Staff' : null,
                            ),
                            const SizedBox(height: 14),

                            // ─── Email ───
                            Text('EMAIL PETUGAS GATE *', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w900, letterSpacing: 0.8, color: _textSecondary)),
                            const SizedBox(height: 6),
                            TextFormField(
                              controller: _emailController,
                              keyboardType: TextInputType.emailAddress,
                              style: TextStyle(color: _textPrimary, fontSize: 13),
                              decoration: _inputDeco(hint: 'Contoh: staff@gmail.com', icon: Icons.email_outlined),
                              validator: (v) => (v == null || v.trim().isEmpty) ? 'Masukkan email petugas' : null,
                            ),
                            const SizedBox(height: 14),

                            // ─── Password ───
                            Text('KATA SANDI *', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w900, letterSpacing: 0.8, color: _textSecondary)),
                            const SizedBox(height: 6),
                            TextFormField(
                              controller: _passwordController,
                              obscureText: _obscurePassword,
                              style: TextStyle(color: _textPrimary, fontSize: 13),
                              decoration: _inputDeco(
                                hint: 'Minimal 6 karakter',
                                icon: Icons.lock_outline_rounded,
                                suffix: IconButton(
                                  icon: Icon(_obscurePassword ? Icons.visibility_off_rounded : Icons.visibility_rounded, color: _textSecondary, size: 18),
                                  onPressed: () => setState(() => _obscurePassword = !_obscurePassword),
                                ),
                              ),
                              validator: (v) => (v == null || v.trim().isEmpty) ? 'Masukkan kata sandi' : null,
                            ),
                            const SizedBox(height: 24),

                            // ─── Login Button ───
                            Container(
                              height: 48,
                              decoration: BoxDecoration(
                                gradient: const LinearGradient(colors: [_coral, Color(0xFFDC2626)], begin: Alignment.centerLeft, end: Alignment.centerRight),
                                borderRadius: BorderRadius.circular(14),
                                boxShadow: [BoxShadow(color: _coral.withAlpha(89), blurRadius: 14, offset: const Offset(0, 4))],
                              ),
                              child: ElevatedButton(
                                onPressed: _isLoading ? null : _handleLogin,
                                style: ElevatedButton.styleFrom(backgroundColor: Colors.transparent, shadowColor: Colors.transparent, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14))),
                                child: _isLoading
                                    ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                                    : const Text('Masuk sebagai Gate Staff →', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w900, color: Colors.white)),
                              ),
                            ),
                            const SizedBox(height: 20),

                            // ─── Info ───
                            Container(
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(color: _textSecondary.withAlpha(20), borderRadius: BorderRadius.circular(14), border: Border.all(color: _border)),
                              child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                Icon(Icons.info_outline_rounded, color: _coral, size: 16),
                                const SizedBox(width: 8),
                                Expanded(child: Text('Kredensial login dan Kode Staff dibuat oleh Organizer melalui Web Dashboard di menu "Pintu & Staff Gate". Atau scan QR Kartu Tugas dari Organizer.',
                                  style: TextStyle(fontSize: 11, color: _textSecondary.withAlpha(230), height: 1.4))),
                              ]),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),

              // ─── Theme Toggle ───
              Positioned(
                top: 8, right: 8,
                child: IconButton(
                  onPressed: _toggleTheme,
                  tooltip: _isDark ? 'Mode Terang' : 'Mode Gelap',
                  icon: Icon(_isDark ? Icons.light_mode_rounded : Icons.dark_mode_rounded, color: _isDark ? Colors.amber : const Color(0xFF2C1710), size: 22),
                ),
              ),

              // ─── QR Scanner Overlay ───
              if (_showScanner)
                Positioned.fill(
                  child: Container(
                    color: Colors.black.withAlpha(235),
                    child: Column(
                      children: [
                        const SizedBox(height: 40),
                        const Text('Scan QR Kartu Tugas Petugas', style: TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w800)),
                        const SizedBox(height: 6),
                        const Text('Arahkan kamera ke QR di halaman web Organizer', style: TextStyle(color: Colors.white54, fontSize: 12)),
                        const SizedBox(height: 16),

                        // Switch Camera (Depan / Belakang) & Flash Control Bar
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 24),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              ElevatedButton.icon(
                                onPressed: _toggleCamera,
                                icon: const Icon(Icons.cameraswitch_rounded, color: Colors.white, size: 18),
                                label: Text(
                                  _isFrontCamera ? 'Kamera: Depan (Ubah ke Belakang)' : 'Kamera: Belakang (Ubah ke Depan)',
                                  style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.bold),
                                ),
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: const Color(0xFF1E293B),
                                  foregroundColor: Colors.white,
                                  side: const BorderSide(color: _coral, width: 1.5),
                                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
                                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                                ),
                              ),
                              const SizedBox(width: 10),
                              Container(
                                decoration: BoxDecoration(
                                  color: const Color(0xFF1E293B),
                                  shape: BoxShape.circle,
                                  border: Border.all(color: Colors.white24),
                                ),
                                child: IconButton(
                                  icon: const Icon(Icons.flash_on_rounded, color: Colors.amber, size: 20),
                                  tooltip: 'Flashlight',
                                  onPressed: () => _scannerController?.toggleTorch(),
                                ),
                              ),
                            ],
                          ),
                        ),

                        const SizedBox(height: 16),
                        Expanded(
                          child: Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 32),
                            child: ClipRRect(
                              borderRadius: BorderRadius.circular(24),
                              child: Stack(
                                children: [
                                  if (_scannerController != null)
                                    MobileScanner(
                                      controller: _scannerController!,
                                      onDetect: _onQRDetected,
                                    ),
                                  Center(
                                    child: Container(
                                      width: 200,
                                      height: 200,
                                      decoration: BoxDecoration(
                                        border: Border.all(color: _coral, width: 3),
                                        borderRadius: BorderRadius.circular(16),
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(height: 20),
                        TextButton.icon(
                          onPressed: _closeScanner,
                          icon: const Icon(Icons.close_rounded, color: Colors.white),
                          label: const Text('Tutup Scanner', style: TextStyle(color: Colors.white)),
                        ),
                        const SizedBox(height: 40),
                      ],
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
