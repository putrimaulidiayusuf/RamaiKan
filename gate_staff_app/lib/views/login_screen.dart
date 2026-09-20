// ignore_for_file: deprecated_member_use
import 'dart:convert';
import 'dart:ui';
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
  final _authService = AuthService();

  bool _isLoading = false;
  bool _isDark = true;
  String? _errorMessage;
  bool _showScanner = false;
  bool _scanDone = false;
  MobileScannerController? _scannerController;
  bool _isFrontCamera = false;

  late AnimationController _fadeCtrl;
  late Animation<double> _fadeAnim;

  // ── RamaiKan Brand Colors ────────────────────────────────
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
    _fadeCtrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 700));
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
    _fadeCtrl.dispose();
    super.dispose();
  }

  Future<void> _handleLogin({String? code}) async {
    final staffCode = (code ?? _staffCodeController.text).trim().toUpperCase();
    if (staffCode.isEmpty) {
      setState(() => _errorMessage = 'Masukkan Login Code terlebih dahulu.');
      return;
    }

    setState(() { _isLoading = true; _errorMessage = null; });
    try {
      await _authService.loginWithStaffCode(staffCode);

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

    String detectedCode = '';
    try {
      final data = json.decode(raw);
      if (data is Map<String, dynamic>) {
        detectedCode = (data['staffCode'] ?? data['loginCode'] ?? data['code'] ?? '').toString().trim();
      }
    } catch (_) {
      detectedCode = raw.trim();
    }

    if (detectedCode.isNotEmpty) {
      _scanDone = true;
      _closeScanner();
      setState(() {
        _staffCodeController.text = detectedCode;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          backgroundColor: const Color(0xFF1A3A1A),
          content: Row(children: [
            const Icon(Icons.check_circle_rounded, color: Colors.greenAccent, size: 18),
            const SizedBox(width: 8),
            Expanded(child: Text('Kartu Petugas terdeteksi! Login otomatis…', style: const TextStyle(color: Colors.white, fontSize: 12))),
          ]),
          duration: const Duration(seconds: 2),
        ),
      );
      _handleLogin(code: detectedCode);
    }
  }

  // ── Theming helpers ──────────────────────────────────────
  Color get _bg => _isDark ? _darkBg : _cream;
  Color get _cardBg => _isDark ? _darkCard : _creamCard;
  Color get _border => _isDark ? _darkBorder : _lightBorder;
  Color get _textPrimary => _isDark ? const Color(0xFFFFF8EB) : const Color(0xFF2C1710);
  Color get _textSecondary => _isDark ? const Color(0xFFCBB59D) : const Color(0xFF7A5C48);
  Color get _inputFill => _isDark ? const Color(0xFF250D11) : Colors.white;
  Color get _inputBorder => _isDark ? const Color(0xFF45141B) : _lightBorder;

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
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 16),
      enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: _inputBorder)),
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
              // ── Visitor-Inspired Ambient Glowing Popcorn Background & Grid ───
              _AmbientPopcornBackground(isDark: _isDark),

              // ── Main login form ───────────────────────────────────
              Center(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 32),
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 440),
                    child: Container(
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(28),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withAlpha(_isDark ? 140 : 40),
                            blurRadius: 32,
                            offset: const Offset(0, 16),
                          ),
                          if (_isDark)
                            BoxShadow(
                              color: _coral.withAlpha(25),
                              blurRadius: 24,
                              offset: const Offset(0, 4),
                            ),
                        ],
                      ),
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(28),
                        child: BackdropFilter(
                          filter: ImageFilter.blur(sigmaX: 18, sigmaY: 18),
                          child: Container(
                            padding: const EdgeInsets.all(28),
                            decoration: BoxDecoration(
                              color: _cardBg.withAlpha(_isDark ? 190 : 220),
                              borderRadius: BorderRadius.circular(28),
                              border: Border.all(color: _border, width: 1.5),
                            ),
                            child: Form(
                              key: _formKey,
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            // Logo
                            Center(
                              child: Container(
                                width: 72, height: 72,
                                decoration: BoxDecoration(
                                  gradient: const LinearGradient(colors: [_coral, Color(0xFFDC2626)], begin: Alignment.topLeft, end: Alignment.bottomRight),
                                  borderRadius: BorderRadius.circular(22),
                                  boxShadow: [BoxShadow(color: _coral.withAlpha(89), blurRadius: 18, offset: const Offset(0, 6))],
                                ),
                                child: const Icon(Icons.qr_code_scanner_rounded, size: 38, color: Colors.white),
                              ),
                            ),
                            const SizedBox(height: 18),
                            Text('RamaiKan Gate Staff', textAlign: TextAlign.center, style: TextStyle(fontSize: 22, fontWeight: FontWeight.w900, color: _textPrimary, letterSpacing: -0.5)),
                            const SizedBox(height: 6),
                            Text('Portal Petugas Lapangan Validasi Tiket', textAlign: TextAlign.center, style: TextStyle(fontSize: 12, color: _textSecondary)),
                            const SizedBox(height: 24),

                            // ── QR Scan Button (Identical to Cashier 2-line green banner) ───
                            GestureDetector(
                              onTap: _openScanner,
                              child: Container(
                                padding: const EdgeInsets.symmetric(vertical: 13),
                                decoration: BoxDecoration(
                                  gradient: const LinearGradient(colors: [Color(0xFF1A3A20), Color(0xFF1A2E20)]),
                                  borderRadius: BorderRadius.circular(16),
                                  border: Border.all(color: Colors.greenAccent.withAlpha(80)),
                                ),
                                child: const Row(
                                  mainAxisAlignment: MainAxisAlignment.center,
                                  children: [
                                    Icon(Icons.qr_code_scanner_rounded, color: Colors.greenAccent, size: 22),
                                    SizedBox(width: 10),
                                    Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text('Scan Barcode / QR Petugas', style: TextStyle(color: Colors.greenAccent, fontWeight: FontWeight.w800, fontSize: 13)),
                                        Text('Dari Kartu Petugas (Web Organizer Dashboard)', style: TextStyle(color: Colors.greenAccent, fontWeight: FontWeight.w400, fontSize: 10)),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                            ),
                            const SizedBox(height: 18),

                            Row(children: [
                              Expanded(child: Divider(color: _border)),
                              Padding(padding: const EdgeInsets.symmetric(horizontal: 8), child: Text('atau ketik kode', style: TextStyle(color: _textSecondary, fontSize: 11))),
                              Expanded(child: Divider(color: _border)),
                            ]),
                            const SizedBox(height: 18),

                            // ── Error ───
                            if (_errorMessage != null) ...[
                              Container(
                                padding: const EdgeInsets.all(12),
                                decoration: BoxDecoration(color: Colors.red.withAlpha(31), border: Border.all(color: Colors.red.withAlpha(89)), borderRadius: BorderRadius.circular(14)),
                                child: Row(children: [
                                  const Icon(Icons.error_outline_rounded, color: Colors.redAccent, size: 18),
                                  const SizedBox(width: 8),
                                  Expanded(child: Text(_errorMessage!, style: const TextStyle(color: Colors.redAccent, fontSize: 12, fontWeight: FontWeight.w600))),
                                ]),
                              ),
                              const SizedBox(height: 14),
                            ],

                            // ── Staff Code Field (Identical typography & layout to Cashier) ───
                            Text('LOGIN CODE / PIN GATE *', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w900, letterSpacing: 1, color: _textSecondary)),
                            const SizedBox(height: 6),
                            TextFormField(
                              controller: _staffCodeController,
                              textCapitalization: TextCapitalization.characters,
                              style: const TextStyle(color: Color(0xFFFCA5A5), fontFamily: 'monospace', fontWeight: FontWeight.w900, fontSize: 18, letterSpacing: 2),
                              textAlign: TextAlign.center,
                              decoration: _inputDeco(hint: 'Contoh: STF-XXXXXX', icon: Icons.key_rounded),
                              onFieldSubmitted: (_) => _handleLogin(),
                            ),
                            const SizedBox(height: 8),

                            Container(
                              padding: const EdgeInsets.all(10),
                              decoration: BoxDecoration(color: _coral.withAlpha(20), borderRadius: BorderRadius.circular(10), border: Border.all(color: _coral.withAlpha(60))),
                              child: Row(children: [
                                const Icon(Icons.info_outline_rounded, color: _coral, size: 15),
                                const SizedBox(width: 6),
                                Expanded(child: Text('Login Code diberikan oleh Organizer di web dashboard menu "Pintu & Staff Gate". Atau scan QR Kartu Tugas.',
                                  style: TextStyle(fontSize: 10, color: _textSecondary, height: 1.4))),
                              ]),
                            ),
                            const SizedBox(height: 24),

                            // ── Login Button (Identical to Cashier) ───
                            Container(
                              height: 50,
                              decoration: BoxDecoration(
                                gradient: const LinearGradient(colors: [_coral, Color(0xFFDC2626)]),
                                borderRadius: BorderRadius.circular(14),
                                boxShadow: [BoxShadow(color: _coral.withAlpha(89), blurRadius: 14, offset: const Offset(0, 4))],
                              ),
                              child: ElevatedButton(
                                onPressed: _isLoading ? null : () => _handleLogin(),
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: Colors.transparent,
                                  shadowColor: Colors.transparent,
                                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                                ),
                                child: _isLoading
                                    ? const SizedBox(height: 22, width: 22, child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white))
                                    : const Text('Masuk sebagai Gate Staff →', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: Colors.white)),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),

              // ── Theme toggle button ───────────────────────────────
              Positioned(
                top: 8, right: 8,
                child: IconButton(
                  tooltip: _isDark ? 'Mode Terang' : 'Mode Gelap',
                  onPressed: _toggleTheme,
                  icon: Icon(
                    _isDark ? Icons.light_mode_rounded : Icons.dark_mode_rounded,
                    color: _isDark ? Colors.amber : const Color(0xFF2C1710),
                    size: 22,
                  ),
                ),
              ),

              // ── QR Scanner Overlay ────────────────────────────────
              if (_showScanner)
                Positioned.fill(
                  child: Container(
                    color: Colors.black.withAlpha(240),
                    child: Column(
                      children: [
                        const SizedBox(height: 48),
                        const Text('Scan QR Kartu Tugas Petugas', style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w900)),
                        const SizedBox(height: 6),
                        const Text('Arahkan ke QR Petugas di Web Organizer Dashboard', style: TextStyle(color: Colors.white54, fontSize: 12)),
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
                            padding: const EdgeInsets.symmetric(horizontal: 28),
                            child: ClipRRect(
                              borderRadius: BorderRadius.circular(24),
                              child: Stack(
                                children: [
                                  if (_scannerController != null)
                                    MobileScanner(
                                      controller: _scannerController!,
                                      onDetect: _onQRDetected,
                                    ),
                                  // Scanning frame overlay
                                  Center(
                                    child: Container(
                                      width: 200, height: 200,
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
                          label: const Text('Batal / Tutup Scanner', style: TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.w700)),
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

// ── Visitor-Inspired Ambient Glowing Popcorn Mesh Background ────────────────
class _AmbientPopcornBackground extends StatelessWidget {
  final bool isDark;
  const _AmbientPopcornBackground({required this.isDark});

  @override
  Widget build(BuildContext context) {
    return Positioned.fill(
      child: IgnorePointer(
        child: Stack(
          children: [
            // Top ambient radial glow
            Positioned(
              top: -80,
              left: 0,
              right: 0,
              height: 320,
              child: Container(
                decoration: BoxDecoration(
                  gradient: RadialGradient(
                    center: Alignment.topCenter,
                    radius: 1.0,
                    colors: [
                      const Color(0xFFEC5B13).withAlpha(isDark ? 45 : 30),
                      Colors.transparent,
                    ],
                  ),
                ),
              ),
            ),
            // Glowing Blob 1: Top-Left Cherry & Rose
            Positioned(
              top: -50,
              left: -50,
              width: 240,
              height: 240,
              child: Container(
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: RadialGradient(
                    colors: [
                      const Color(0xFFDC2626).withAlpha(isDark ? 60 : 40),
                      const Color(0xFFFB7185).withAlpha(isDark ? 35 : 20),
                      Colors.transparent,
                    ],
                  ),
                ),
              ),
            ),
            // Glowing Blob 2: Top-Right Melted Butter Amber
            Positioned(
              top: 70,
              right: -60,
              width: 250,
              height: 250,
              child: Container(
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: RadialGradient(
                    colors: [
                      const Color(0xFFF59E0B).withAlpha(isDark ? 50 : 35),
                      const Color(0xFFFEF08A).withAlpha(isDark ? 30 : 15),
                      Colors.transparent,
                    ],
                  ),
                ),
              ),
            ),
            // Glowing Blob 3: Bottom-Left Crimson
            Positioned(
              bottom: 40,
              left: -40,
              width: 230,
              height: 230,
              child: Container(
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: RadialGradient(
                    colors: [
                      const Color(0xFFB91C1C).withAlpha(isDark ? 50 : 30),
                      Colors.transparent,
                    ],
                  ),
                ),
              ),
            ),
            // Glowing Blob 4: Bottom-Right Warm Caramel
            Positioned(
              bottom: -40,
              right: -30,
              width: 240,
              height: 240,
              child: Container(
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: RadialGradient(
                    colors: [
                      const Color(0xFFEA580C).withAlpha(isDark ? 45 : 25),
                      Colors.transparent,
                    ],
                  ),
                ),
              ),
            ),
            // Popcorn Grid Overlay (Exact mirror of visitor [size:32px_32px])
            Positioned.fill(
              child: CustomPaint(
                painter: _GridPatternPainter(
                  gridColor: isDark
                      ? Colors.white.withAlpha(12)
                      : const Color(0xFFB91C1C).withAlpha(14),
                  step: 32.0,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _GridPatternPainter extends CustomPainter {
  final Color gridColor;
  final double step;

  _GridPatternPainter({required this.gridColor, required this.step});

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = gridColor
      ..strokeWidth = 1.0;

    for (double x = 0; x < size.width; x += step) {
      canvas.drawLine(Offset(x, 0), Offset(x, size.height), paint);
    }
    for (double y = 0; y < size.height; y += step) {
      canvas.drawLine(Offset(0, y), Offset(size.width, y), paint);
    }
  }

  @override
  bool shouldRepaint(covariant _GridPatternPainter oldDelegate) {
    return oldDelegate.gridColor != gridColor || oldDelegate.step != step;
  }
}

