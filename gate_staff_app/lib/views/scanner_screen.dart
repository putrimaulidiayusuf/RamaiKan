// ignore_for_file: deprecated_member_use
import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import '../core/network_service.dart';
import '../core/ramainkan_theme.dart';
import '../models/gate_assignment.dart';
import '../models/validation_result.dart';
import '../services/auth_service.dart';
import '../services/gate_service.dart';
import '../services/sync_service.dart';
import 'validation_result_screen.dart';
import 'help_support_screen.dart';

class ScannerScreen extends StatefulWidget {
  final GateAssignment? assignment;
  const ScannerScreen({super.key, this.assignment});

  @override
  State<ScannerScreen> createState() => _ScannerScreenState();
}

class _ScannerScreenState extends State<ScannerScreen> {
  final MobileScannerController _cameraController = MobileScannerController();
  final GateService _gateService = GateService();
  final SyncService _syncService = SyncService();
  final NetworkService _networkService = NetworkService();
  final AuthService _authService = AuthService();

  bool _isProcessing = false;
  bool _isFrontCamera = false;
  final TextEditingController _manualCodeController = TextEditingController();

  Future<void> _switchCamera() async {
    await _cameraController.switchCamera();
    if (mounted) {
      setState(() {
        _isFrontCamera = !_isFrontCamera;
      });
    }
  }

  @override
  void dispose() {
    _cameraController.dispose();
    _manualCodeController.dispose();
    super.dispose();
  }

  Future<void> _processScannedCode(String code) async {
    if (_isProcessing || code.trim().isEmpty) return;
    setState(() {
      _isProcessing = true;
    });

    final isOnline = await _networkService.checkCurrentStatus();
    final user = await _authService.getCurrentUser();

    final gateId = widget.assignment?.gate?.id ?? 'gate-default';
    final deviceId = widget.assignment?.defaultDevice?.id ?? 'device-default';
    final eventId = widget.assignment?.event?.id ?? 'event-default';
    final gateName = widget.assignment?.gate?.name ?? 'Gate Utama';
    final staffId = user?.id ?? 'staff-01';

    ValidationResult result;

    try {
      if (isOnline) {
        result = await _gateService.validateOnline(
          dynamicQrToken: code.trim(),
          gateId: gateId,
          deviceId: deviceId,
        );
        _syncService.saveOnlineScanToHistory(
          ticketCode: result.ticketCode.isNotEmpty ? result.ticketCode : code.trim(),
          gateId: gateId,
          deviceId: deviceId,
          staffId: staffId,
          eventId: eventId,
          result: result.isValid ? 'SUCCESS' : 'FAILED',
          errorReason: result.errorReason,
        );
      } else {
        result = await _syncService.validateOffline(
          ticketCode: code.trim(),
          gateId: gateId,
          deviceId: deviceId,
          staffId: staffId,
          eventId: eventId,
          gateName: gateName,
        );
      }

      if (!mounted) return;
      await Navigator.push(
        context,
        MaterialPageRoute(
          builder: (_) => ValidationResultScreen(result: result),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Error: ${e.toString().replaceAll('Exception: ', '')}'),
          backgroundColor: Colors.redAccent,
        ),
      );
    } finally {
      if (mounted) {
        setState(() {
          _isProcessing = false;
        });
      }
    }
  }

  void _showManualInputModal() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) {
        return ClipRRect(
          borderRadius: const BorderRadius.vertical(top: Radius.circular(28)),
          child: BackdropFilter(
            filter: ImageFilter.blur(sigmaX: 20, sigmaY: 20),
            child: Container(
              padding: EdgeInsets.only(
                bottom: MediaQuery.of(ctx).viewInsets.bottom + 24,
                top: 24,
                left: 24,
                right: 24,
              ),
              decoration: BoxDecoration(
                color: const Color(0xFF1C0D11).withAlpha(240),
                borderRadius: const BorderRadius.vertical(top: Radius.circular(28)),
                border: Border(
                  top: BorderSide(color: RamaiKanTheme.coral.withAlpha(120), width: 1.5),
                ),
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Center(
                    child: Container(
                      width: 44,
                      height: 4,
                      decoration: BoxDecoration(
                        color: Colors.white.withAlpha(60),
                        borderRadius: BorderRadius.circular(2),
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  const Text(
                    'Input Kode Tiket Manual (Fallback)',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    'Ketik 16 digit kode tiket pengunjung jika QR Code fisik rusak/tidak terbaca.',
                    style: TextStyle(color: Color(0xFFDECBAA), fontSize: 12),
                  ),
                  const SizedBox(height: 20),
                  TextField(
                    controller: _manualCodeController,
                    autofocus: true,
                    style: const TextStyle(
                      color: Color(0xFFFCA5A5),
                      fontFamily: 'monospace',
                      fontWeight: FontWeight.w900,
                      fontSize: 16,
                      letterSpacing: 1.5,
                    ),
                    textCapitalization: TextCapitalization.characters,
                    decoration: InputDecoration(
                      labelText: 'KODE TIKET (MISAL: TCK-99123-X)',
                      labelStyle: const TextStyle(color: Color(0xFFDECBAA), fontSize: 12),
                      filled: true,
                      fillColor: const Color(0xFF261217),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(16),
                        borderSide: const BorderSide(color: Color(0xFF381015)),
                      ),
                      focusedBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(16),
                        borderSide: const BorderSide(color: RamaiKanTheme.coral, width: 1.5),
                      ),
                    ),
                  ),
                  const SizedBox(height: 20),
                  RamaiKanGradientButton(
                    text: 'Validasi Kode Tiket',
                    icon: Icons.check_circle_rounded,
                    onPressed: () {
                      final text = _manualCodeController.text;
                      _manualCodeController.clear();
                      Navigator.pop(ctx);
                      _processScannedCode(text);
                    },
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      extendBodyBehindAppBar: true,
      appBar: PreferredSize(
        preferredSize: const Size.fromHeight(kToolbarHeight),
        child: ClipRRect(
          child: BackdropFilter(
            filter: ImageFilter.blur(sigmaX: 16, sigmaY: 16),
            child: AppBar(
              backgroundColor: Colors.black.withAlpha(140),
              elevation: 0,
              iconTheme: const IconThemeData(color: Colors.white),
              title: const Text(
                'QR Scanner Validasi Tiket HD',
                style: TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.bold),
              ),
              actions: [
                IconButton(
                  icon: ValueListenableBuilder(
                    valueListenable: _cameraController,
                    builder: (context, state, child) {
                      switch (state.torchState) {
                        case TorchState.on:
                          return const Icon(Icons.flash_on, color: Colors.amber);
                        default:
                          return const Icon(Icons.flash_off, color: Colors.white70);
                      }
                    },
                  ),
                  onPressed: () => _cameraController.toggleTorch(),
                ),
                IconButton(
                  tooltip: 'Bantuan AI & CS WhatsApp',
                  icon: const Icon(Icons.support_agent_rounded, color: Colors.white),
                  onPressed: () {
                    Navigator.push(
                      context,
                      MaterialPageRoute(builder: (_) => const HelpSupportScreen()),
                    );
                  },
                ),
                IconButton(
                  tooltip: _isFrontCamera ? 'Ganti ke Kamera Belakang' : 'Ganti ke Kamera Depan',
                  icon: const Icon(Icons.cameraswitch_rounded, color: Colors.white),
                  onPressed: _switchCamera,
                ),
              ],
            ),
          ),
        ),
      ),
      body: Stack(
        children: [
          MobileScanner(
            controller: _cameraController,
            onDetect: (capture) {
              final List<Barcode> barcodes = capture.barcodes;
              for (final barcode in barcodes) {
                if (barcode.rawValue != null) {
                  _processScannedCode(barcode.rawValue!);
                  break;
                }
              }
            },
          ),

          // Floating Top Camera Switch Pill with Glassmorphism
          Positioned(
            top: 80,
            left: 20,
            right: 20,
            child: Center(
              child: GlassCard(
                borderRadius: 20,
                blurSigma: 16,
                customBgColor: Colors.black.withAlpha(170),
                customBorderColor: RamaiKanTheme.coral.withAlpha(180),
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                onTap: _switchCamera,
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.cameraswitch_rounded, color: RamaiKanTheme.coral, size: 18),
                    const SizedBox(width: 8),
                    Text(
                      _isFrontCamera ? 'Kamera Depan Aktif (Tap switch)' : 'Kamera Belakang Aktif (Tap switch)',
                      style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w700),
                    ),
                  ],
                ),
              ),
            ),
          ),

          // Scanner Overlay Frame with Coral Glow
          Center(
            child: Container(
              width: 260,
              height: 260,
              decoration: BoxDecoration(
                border: Border.all(color: RamaiKanTheme.coral, width: 2.8),
                borderRadius: BorderRadius.circular(24),
                boxShadow: [
                  BoxShadow(
                    color: RamaiKanTheme.coral.withAlpha(50),
                    blurRadius: 20,
                    spreadRadius: 2,
                  ),
                ],
              ),
            ),
          ),

          // Bottom Action Bar: Manual Input with GlassCard
          Positioned(
            bottom: 30,
            left: 20,
            right: 20,
            child: GlassCard(
              borderRadius: 24,
              blurSigma: 18,
              customBgColor: const Color(0xFF140A0C).withAlpha(210),
              customBorderColor: Colors.white.withAlpha(35),
              padding: const EdgeInsets.all(18),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Text(
                    'Arahkan kamera ke QR Code Tiket fisik / digital pengunjung',
                    style: TextStyle(color: Color(0xFFDECBAA), fontSize: 12, fontWeight: FontWeight.w500),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 12),
                  RamaiKanGradientButton(
                    text: 'Input Kode Tiket Manual (Ketik)',
                    icon: Icons.keyboard_rounded,
                    height: 48,
                    borderRadius: 14,
                    onPressed: _showManualInputModal,
                  ),
                ],
              ),
            ),
          ),

          if (_isProcessing)
            Container(
              color: Colors.black.withAlpha(190),
              child: const Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    CircularProgressIndicator(color: RamaiKanTheme.coral),
                    SizedBox(height: 16),
                    Text(
                      'Memvalidasi Tiket...',
                      style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 16),
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}
