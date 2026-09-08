import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import '../core/network_service.dart';
import '../models/gate_assignment.dart';
import '../models/validation_result.dart';
import '../services/auth_service.dart';
import '../services/gate_service.dart';
import '../services/sync_service.dart';
import 'validation_result_screen.dart';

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
      backgroundColor: const Color(0xFF1F1013),
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) {
        return Padding(
          padding: EdgeInsets.only(
            bottom: MediaQuery.of(ctx).viewInsets.bottom + 20,
            top: 24,
            left: 24,
            right: 24,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'Input Kode Tiket Manual (Fallback)',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 8),
              const Text(
                'Ketik 16 digit kode tiket pengunjung jika QR Code fisik rusak/tidak terbaca.',
                style: TextStyle(color: Color(0xFFCBB59D), fontSize: 12),
              ),
              const SizedBox(height: 20),
              TextField(
                controller: _manualCodeController,
                autofocus: true,
                style: const TextStyle(color: Colors.white),
                decoration: InputDecoration(
                  labelText: 'Kode Tiket (misal: TCK-99123-X)',
                  labelStyle: const TextStyle(color: Color(0xFFCBB59D)),
                  filled: true,
                  fillColor: const Color(0xFF2C1710),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                ),
              ),
              const SizedBox(height: 20),
              ElevatedButton(
                onPressed: () {
                  final text = _manualCodeController.text;
                  _manualCodeController.clear();
                  Navigator.pop(ctx);
                  _processScannedCode(text);
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFFEC5B13),
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                ),
                child: const Text('Validasi Kode Tiket', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
              ),
            ],
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        backgroundColor: Colors.black,
        iconTheme: const IconThemeData(color: Colors.white),
        title: const Text('QR Code Ticket Scanner', style: TextStyle(color: Colors.white)),
        actions: [
          IconButton(
            icon: ValueListenableBuilder(
              valueListenable: _cameraController,
              builder: (context, state, child) {
                switch (state.torchState) {
                  case TorchState.on:
                    return const Icon(Icons.flash_on, color: Colors.amber);
                  default:
                    return const Icon(Icons.flash_off, color: Colors.grey);
                }
              },
            ),
            onPressed: () => _cameraController.toggleTorch(),
          ),
          IconButton(
            tooltip: _isFrontCamera ? 'Ganti ke Kamera Belakang' : 'Ganti ke Kamera Depan',
            icon: const Icon(Icons.cameraswitch_rounded, color: Colors.white),
            onPressed: _switchCamera,
          ),
        ],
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

          // Floating Top Camera Switch Pill
          Positioned(
            top: 16,
            left: 20,
            right: 20,
            child: Center(
              child: InkWell(
                onTap: _switchCamera,
                borderRadius: BorderRadius.circular(20),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                  decoration: BoxDecoration(
                    color: Colors.black.withAlpha(200),
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: const Color(0xFFEC5B13), width: 1.5),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withAlpha(100),
                        blurRadius: 8,
                        offset: const Offset(0, 3),
                      ),
                    ],
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(Icons.cameraswitch_rounded, color: Color(0xFFEC5B13), size: 18),
                      const SizedBox(width: 8),
                      Text(
                        _isFrontCamera ? 'Aktif: Kamera Depan (Tap ganti ke Belakang)' : 'Aktif: Kamera Belakang (Tap ganti ke Depan)',
                        style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.bold),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),

          // Scanner Overlay Frame
          Center(
            child: Container(
              width: 260,
              height: 260,
              decoration: BoxDecoration(
                border: Border.all(color: const Color(0xFFEC5B13), width: 3),
                borderRadius: BorderRadius.circular(24),
              ),
            ),
          ),

          // Bottom Action Bar: Manual Input
          Positioned(
            bottom: 30,
            left: 20,
            right: 20,
            child: Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: const Color(0xFF140A0C).withAlpha(230),
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: Colors.white24),
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Text(
                    'Arahkan kamera ke QR Code Tiket pengunjung',
                    style: TextStyle(color: Colors.white, fontSize: 12),
                  ),
                  const SizedBox(height: 12),
                  OutlinedButton.icon(
                    onPressed: _showManualInputModal,
                    icon: const Icon(Icons.keyboard, color: Color(0xFFEC5B13)),
                    label: const Text('Input Kode Tiket Manual (Ketik)', style: TextStyle(color: Colors.white)),
                    style: OutlinedButton.styleFrom(
                      side: const BorderSide(color: Color(0xFFEC5B13)),
                      minimumSize: const Size(double.infinity, 46),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                  ),
                ],
              ),
            ),
          ),

          if (_isProcessing)
            Container(
              color: Colors.black.withAlpha(179),
              child: const Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    CircularProgressIndicator(color: Color(0xFFEC5B13)),
                    SizedBox(height: 16),
                    Text('Memvalidasi Tiket...', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}
