import 'dart:async';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../core/network_service.dart';
import '../main.dart';
import '../models/gate_assignment.dart';
import '../models/user_model.dart';
import '../services/auth_service.dart';
import '../services/gate_service.dart';
import 'login_screen.dart';
import 'scan_history_screen.dart';
import 'scanner_screen.dart';
import 'sync_status_screen.dart';

class HomeAssignmentScreen extends StatefulWidget {
  const HomeAssignmentScreen({super.key});

  @override
  State<HomeAssignmentScreen> createState() => _HomeAssignmentScreenState();
}

class _HomeAssignmentScreenState extends State<HomeAssignmentScreen> {
  final AuthService _authService = AuthService();
  final GateService _gateService = GateService();
  final NetworkService _networkService = NetworkService();

  UserModel? _currentUser;
  GateAssignment? _assignment;
  bool _isLoading = true;
  String? _error;
  bool _isOnline = true;
  StreamSubscription<bool>? _networkSubscription;

  @override
  void initState() {
    super.initState();
    _networkService.initialize();
    _isOnline = _networkService.isOnline;
    _networkSubscription = _networkService.onConnectivityChanged.listen((online) {
      if (mounted) {
        setState(() {
          _isOnline = online;
        });
      }
    });
    _loadData();
  }

  @override
  void dispose() {
    _networkSubscription?.cancel();
    super.dispose();
  }

  Future<void> _loadData() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final user = await _authService.getCurrentUser();
      _currentUser = user;

      if (_isOnline) {
        final assignment = await _gateService.getAssignment();
        _assignment = assignment;
      }
    } catch (e) {
      _error = e.toString().replaceAll('Exception: ', '');
    } finally {
      if (mounted) {
        setState(() {
          _isLoading = false;
        });
      }
    }
  }

  Future<void> _handleLogout() async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: const Color(0xFF1F1013),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: const Text('Konfirmasi Logout', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
        content: const Text(
          'Apakah Anda yakin ingin keluar dari aplikasi Gate Staff?',
          style: TextStyle(color: Color(0xFFCBB59D)),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Batal', style: TextStyle(color: Colors.grey)),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFFDC2626),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
            ),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Keluar', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
          ),
        ],
      ),
    );

    if (confirm == true) {
      await _authService.logout();
      if (!mounted) return;
      Navigator.pushReplacement(
        context,
        MaterialPageRoute(builder: (_) => const LoginScreen()),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final isGateOpen = _assignment?.gateStatus == 'OPEN';

    return Scaffold(
      backgroundColor: const Color(0xFF140A0C),
      appBar: AppBar(
        backgroundColor: const Color(0xFF1A0A0D),
        elevation: 0,
        centerTitle: false,
        title: Row(
          children: [
            Container(
              width: 32,
              height: 32,
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [Color(0xFFEC5B13), Color(0xFFDC2626)],
                ),
                borderRadius: BorderRadius.circular(10),
              ),
              child: const Icon(Icons.qr_code_scanner_rounded, size: 18, color: Colors.white),
            ),
            const SizedBox(width: 10),
            const Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'RamaiKan Gate Staff',
                  style: TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w900),
                ),
                Text(
                  'Portal Scanner Lapangan',
                  style: TextStyle(color: Color(0xFFCBB59D), fontSize: 10),
                ),
              ],
            ),
          ],
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh_rounded, color: Color(0xFFEC5B13)),
            onPressed: _loadData,
            tooltip: 'Perbarui Data',
          ),
          IconButton(
            icon: const Icon(Icons.brightness_6_rounded, color: Color(0xFFFFD580)),
            tooltip: 'Toggle Tema',
            onPressed: () async {
              final app = GateStaffApp.of(context);
              final prefs = await SharedPreferences.getInstance();
              final current = prefs.getBool('gate_dark_theme') ?? true;
              await prefs.setBool('gate_dark_theme', !current);
              if (!mounted) return;
              app?.setTheme(!current);
            },
          ),
          IconButton(
            icon: const Icon(Icons.logout_rounded, color: Color(0xFFFCA5A5)),
            onPressed: _handleLogout,
            tooltip: 'Keluar',
          ),
        ],
      ),
      body: SafeArea(
        child: Column(
          children: [
            // Connectivity Banner
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 16),
              color: _isOnline ? const Color(0xFF10B981).withAlpha(46) : Colors.amber.withAlpha(46),
              child: Row(
                children: [
                  Icon(
                    _isOnline ? Icons.wifi_rounded : Icons.wifi_off_rounded,
                    size: 16,
                    color: _isOnline ? const Color(0xFF34D399) : Colors.amber,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      _isOnline ? 'Terhubung ke Server RamaiKan (Validasi Real-Time)' : 'Mode Luring / Offline (Penyimpanan Lokal)',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.bold,
                        color: _isOnline ? const Color(0xFF34D399) : Colors.amber,
                      ),
                    ),
                  ),
                ],
              ),
            ),

            Expanded(
              child: _isLoading
                  ? const Center(child: CircularProgressIndicator(color: Color(0xFFEC5B13)))
                  : Center(
                      child: SingleChildScrollView(
                        padding: const EdgeInsets.all(20),
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(maxWidth: 480),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              // Staff Identity Card
                              Container(
                                padding: const EdgeInsets.all(18),
                                decoration: BoxDecoration(
                                  color: const Color(0xFF1A0A0D),
                                  borderRadius: BorderRadius.circular(22),
                                  border: Border.all(color: const Color(0xFF381015), width: 1.2),
                                  boxShadow: [
                                    BoxShadow(
                                      color: Colors.black.withAlpha(102),
                                      blurRadius: 16,
                                      offset: const Offset(0, 4),
                                    ),
                                  ],
                                ),
                                child: Column(
                                  children: [
                                    Row(
                                      children: [
                                        Container(
                                          width: 46,
                                          height: 46,
                                          decoration: BoxDecoration(
                                            gradient: const LinearGradient(
                                              colors: [Color(0xFFEC5B13), Color(0xFFDC2626)],
                                            ),
                                            borderRadius: BorderRadius.circular(16),
                                          ),
                                          child: const Icon(Icons.person_outline_rounded, color: Colors.white, size: 24),
                                        ),
                                        const SizedBox(width: 14),
                                        Expanded(
                                          child: Column(
                                            crossAxisAlignment: CrossAxisAlignment.start,
                                            children: [
                                              Text(
                                                _assignment?.staffName ?? _currentUser?.name ?? 'Petugas Scanner',
                                                style: const TextStyle(
                                                  color: Colors.white,
                                                  fontSize: 16,
                                                  fontWeight: FontWeight.w900,
                                                ),
                                              ),
                                              Text(
                                                _currentUser?.email ?? '',
                                                style: const TextStyle(
                                                  color: Color(0xFFCBB59D),
                                                  fontSize: 12,
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                        Container(
                                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                          decoration: BoxDecoration(
                                            color: const Color(0xFFEC5B13).withAlpha(46),
                                            borderRadius: BorderRadius.circular(20),
                                            border: Border.all(color: const Color(0xFFEC5B13).withAlpha(102)),
                                          ),
                                          child: const Text(
                                            'GATE_STAFF',
                                            style: TextStyle(
                                              color: Color(0xFFEC5B13),
                                              fontSize: 10,
                                              fontWeight: FontWeight.w900,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 14),
                                    Container(
                                      padding: const EdgeInsets.all(12),
                                      decoration: BoxDecoration(
                                        color: const Color(0xFF250D11),
                                        borderRadius: BorderRadius.circular(14),
                                        border: Border.all(color: const Color(0xFF45141B)),
                                      ),
                                      child: Row(
                                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                        children: [
                                          Row(
                                            children: [
                                              const Icon(Icons.vpn_key_rounded, size: 16, color: Color(0xFFEC5B13)),
                                              const SizedBox(width: 8),
                                              const Text(
                                                'Kode Staff:',
                                                style: TextStyle(color: Color(0xFFDECBAA), fontSize: 11, fontWeight: FontWeight.bold),
                                              ),
                                              const SizedBox(width: 6),
                                              Text(
                                                _assignment?.staffCode ?? '-',
                                                style: const TextStyle(
                                                  color: Color(0xFFFCA5A5),
                                                  fontFamily: 'monospace',
                                                  fontWeight: FontWeight.w900,
                                                  fontSize: 12,
                                                ),
                                              ),
                                            ],
                                          ),
                                          if (_assignment?.position != null)
                                            Text(
                                              _assignment!.position!,
                                              style: const TextStyle(color: Color(0xFFCBB59D), fontSize: 11),
                                            ),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(height: 18),

                              if (_error != null) ...[
                                Container(
                                  padding: const EdgeInsets.all(12),
                                  decoration: BoxDecoration(
                                    color: Colors.red.withAlpha(38),
                                    borderRadius: BorderRadius.circular(14),
                                    border: Border.all(color: Colors.redAccent.withAlpha(102)),
                                  ),
                                  child: Text(
                                    _error!,
                                    style: const TextStyle(color: Colors.redAccent, fontSize: 12),
                                  ),
                                ),
                                const SizedBox(height: 18),
                              ],

                              // Assignment Details Card
                              const Text(
                                'INFORMASI PENUGASAN GATE',
                                style: TextStyle(
                                  color: Color(0xFFDECBAA),
                                  fontSize: 11,
                                  fontWeight: FontWeight.w900,
                                  letterSpacing: 0.8,
                                ),
                              ),
                              const SizedBox(height: 8),
                              Container(
                                padding: const EdgeInsets.all(20),
                                decoration: BoxDecoration(
                                  color: const Color(0xFF1A0A0D),
                                  borderRadius: BorderRadius.circular(22),
                                  border: Border.all(color: const Color(0xFF381015)),
                                ),
                                child: Column(
                                  children: [
                                    _buildDetailRow(
                                      icon: Icons.event_rounded,
                                      label: 'Event Ditugaskan',
                                      value: _assignment?.event?.title ?? 'Event Belum Ditugaskan',
                                    ),
                                    const Divider(color: Color(0xFF381015), height: 22),
                                    _buildDetailRow(
                                      icon: Icons.door_front_door_rounded,
                                      label: 'Pintu Gate Masuk',
                                      value: _assignment?.gate != null
                                          ? '${_assignment!.gate!.name}${_assignment!.gate!.location != null ? ' (${_assignment!.gate!.location})' : ''}'
                                          : 'Gate Utama',
                                    ),
                                    const Divider(color: Color(0xFF381015), height: 22),
                                    _buildDetailRow(
                                      icon: Icons.corporate_fare_rounded,
                                      label: 'Penyelenggara (Organizer)',
                                      value: _assignment?.organizerName ?? 'RamaiKan Organizer',
                                    ),
                                    const Divider(color: Color(0xFF381015), height: 22),
                                    _buildDetailRow(
                                      icon: Icons.access_time_filled_rounded,
                                      label: 'Jam Operasional Scan Pintu',
                                      value: _assignment?.gate != null
                                          ? '${_assignment!.gate!.scanStartTime ?? '16:00'} - ${_assignment!.gate!.scanEndTime ?? '23:00'} WIB'
                                          : '16:00 - 23:00 WIB',
                                    ),
                                    const Divider(color: Color(0xFF381015), height: 22),

                                    // Status Gate Indicator (OPEN vs CLOSED)
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                      children: [
                                        Row(
                                          children: [
                                            const Icon(Icons.timer_outlined, color: Color(0xFFCBB59D), size: 18),
                                            const SizedBox(width: 8),
                                            Column(
                                              crossAxisAlignment: CrossAxisAlignment.start,
                                              children: [
                                                const Text(
                                                  'Status Gate (Server)',
                                                  style: TextStyle(color: Color(0xFFCBB59D), fontSize: 11),
                                                ),
                                                if (_assignment?.serverTime != null)
                                                  Text(
                                                    DateFormat('HH:mm:ss WIB').format(_assignment!.serverTime),
                                                    style: const TextStyle(color: Colors.white60, fontSize: 10),
                                                  ),
                                              ],
                                            ),
                                          ],
                                        ),
                                        Container(
                                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                                          decoration: BoxDecoration(
                                            color: isGateOpen ? Colors.green.withAlpha(46) : Colors.red.withAlpha(46),
                                            border: Border.all(
                                              color: isGateOpen ? Colors.green : Colors.redAccent,
                                            ),
                                            borderRadius: BorderRadius.circular(20),
                                          ),
                                          child: Row(
                                            children: [
                                              Icon(
                                                isGateOpen ? Icons.check_circle_rounded : Icons.lock_rounded,
                                                size: 14,
                                                color: isGateOpen ? Colors.greenAccent : Colors.redAccent,
                                              ),
                                              const SizedBox(width: 6),
                                              Text(
                                                isGateOpen ? 'OPEN (TERBUKA)' : 'CLOSED (DITUTUP)',
                                                style: TextStyle(
                                                  color: isGateOpen ? Colors.greenAccent : Colors.redAccent,
                                                  fontSize: 11,
                                                  fontWeight: FontWeight.w900,
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(height: 24),

                              // Main Action Button: Open QR Scanner
                              Container(
                                height: 54,
                                decoration: BoxDecoration(
                                  gradient: const LinearGradient(
                                    colors: [Color(0xFFEC5B13), Color(0xFFDC2626)],
                                    begin: Alignment.centerLeft,
                                    end: Alignment.centerRight,
                                  ),
                                  borderRadius: BorderRadius.circular(16),
                                  boxShadow: [
                                    BoxShadow(
                                      color: const Color(0xFFEC5B13).withAlpha(102),
                                      blurRadius: 18,
                                      offset: const Offset(0, 6),
                                    ),
                                  ],
                                ),
                                child: ElevatedButton.icon(
                                  onPressed: () {
                                    Navigator.push(
                                      context,
                                      MaterialPageRoute(
                                        builder: (_) => ScannerScreen(assignment: _assignment),
                                      ),
                                    );
                                  },
                                  icon: const Icon(Icons.qr_code_scanner_rounded, size: 22, color: Colors.white),
                                  label: const Text(
                                    'BUKA SCANNER TIKET',
                                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: Colors.white),
                                  ),
                                  style: ElevatedButton.styleFrom(
                                    backgroundColor: Colors.transparent,
                                    shadowColor: Colors.transparent,
                                    shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(16),
                                    ),
                                  ),
                                ),
                              ),
                              const SizedBox(height: 12),

                              // Secondary Buttons: History & Sync
                              Row(
                                children: [
                                  Expanded(
                                    child: OutlinedButton.icon(
                                      onPressed: () {
                                        Navigator.push(
                                          context,
                                          MaterialPageRoute(builder: (_) => const ScanHistoryScreen()),
                                        );
                                      },
                                      icon: const Icon(Icons.history_rounded, color: Color(0xFFCBB59D), size: 18),
                                      label: const Text('Riwayat Scan', style: TextStyle(color: Colors.white, fontSize: 12)),
                                      style: OutlinedButton.styleFrom(
                                        side: const BorderSide(color: Color(0xFF381015)),
                                        backgroundColor: const Color(0xFF1A0A0D),
                                        padding: const EdgeInsets.symmetric(vertical: 14),
                                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                                      ),
                                    ),
                                  ),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: OutlinedButton.icon(
                                      onPressed: () {
                                        Navigator.push(
                                          context,
                                          MaterialPageRoute(builder: (_) => SyncStatusScreen(assignment: _assignment)),
                                        );
                                      },
                                      icon: const Icon(Icons.sync_rounded, color: Color(0xFFEC5B13), size: 18),
                                      label: const Text('Status Sinkron', style: TextStyle(color: Colors.white, fontSize: 12)),
                                      style: OutlinedButton.styleFrom(
                                        side: const BorderSide(color: Color(0xFFEC5B13)),
                                        backgroundColor: const Color(0xFF1A0A0D),
                                        padding: const EdgeInsets.symmetric(vertical: 14),
                                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildDetailRow({required IconData icon, required String label, required String value}) {
    return Row(
      children: [
        Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: const Color(0xFFEC5B13).withAlpha(31),
            borderRadius: BorderRadius.circular(10),
          ),
          child: Icon(icon, color: const Color(0xFFEC5B13), size: 18),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(label, style: const TextStyle(color: Color(0xFFCBB59D), fontSize: 10, fontWeight: FontWeight.w600)),
              const SizedBox(height: 2),
              Text(
                value,
                style: const TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.bold),
                overflow: TextOverflow.ellipsis,
                maxLines: 2,
              ),
            ],
          ),
        ),
      ],
    );
  }
}
