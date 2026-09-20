// ignore_for_file: deprecated_member_use
import 'dart:async';
import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../core/network_service.dart';
import '../core/ramainkan_theme.dart';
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
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: RamaiKanTheme.card(isDark),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
        title: Text(
          'Konfirmasi Logout',
          style: TextStyle(
            color: RamaiKanTheme.textPrimary(isDark),
            fontWeight: FontWeight.bold,
          ),
        ),
        content: Text(
          'Apakah Anda yakin ingin keluar dari aplikasi Gate Staff?',
          style: TextStyle(color: RamaiKanTheme.textSecondary(isDark)),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: Text('Batal', style: TextStyle(color: RamaiKanTheme.textMuted(isDark))),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFFDC2626),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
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
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final textPrimary = RamaiKanTheme.textPrimary(isDark);
    final textSecondary = RamaiKanTheme.textSecondary(isDark);
    const coral = RamaiKanTheme.coral;

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: RamaiKanBackground(
        isDark: isDark,
        child: SafeArea(
          child: Column(
            children: [
              // ── Glassmorphic Top Bar ──────────────────────────────────────────
              ClipRRect(
                child: BackdropFilter(
                  filter: ImageFilter.blur(sigmaX: 16, sigmaY: 16),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                    decoration: BoxDecoration(
                      color: RamaiKanTheme.card(isDark).withAlpha(isDark ? 160 : 190),
                      border: Border(
                        bottom: BorderSide(
                          color: RamaiKanTheme.border(isDark).withAlpha(160),
                          width: 0.9,
                        ),
                      ),
                    ),
                    child: Row(
                      children: [
                        Container(
                          width: 38,
                          height: 38,
                          decoration: BoxDecoration(
                            gradient: RamaiKanTheme.primaryGradient,
                            borderRadius: BorderRadius.circular(12),
                            boxShadow: [
                              BoxShadow(
                                color: coral.withAlpha(80),
                                blurRadius: 10,
                                offset: const Offset(0, 3),
                              ),
                            ],
                          ),
                          child: const Icon(Icons.qr_code_scanner_rounded, size: 22, color: Colors.white),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'RamaiKan Gate Staff',
                                style: TextStyle(
                                  color: textPrimary,
                                  fontSize: 16,
                                  fontWeight: FontWeight.w900,
                                  letterSpacing: -0.3,
                                ),
                              ),
                              Text(
                                'Portal Scanner & Validasi Tiket HD',
                                style: TextStyle(
                                  color: textSecondary,
                                  fontSize: 10,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          icon: const Icon(Icons.refresh_rounded, color: coral),
                          onPressed: _loadData,
                          tooltip: 'Perbarui Data',
                        ),
                        IconButton(
                          icon: Icon(
                            isDark ? Icons.light_mode_rounded : Icons.dark_mode_rounded,
                            color: isDark ? const Color(0xFFFFD580) : const Color(0xFF5A3825),
                          ),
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
                          icon: const Icon(Icons.logout_rounded, color: Color(0xFFEF4444)),
                          onPressed: _handleLogout,
                          tooltip: 'Keluar',
                        ),
                      ],
                    ),
                  ),
                ),
              ),

              // ── Frosted Connectivity Pill Bar ─────────────────────────────────
              ClipRRect(
                child: BackdropFilter(
                  filter: ImageFilter.blur(sigmaX: 10, sigmaY: 10),
                  child: Container(
                    width: double.infinity,
                    padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 16),
                    decoration: BoxDecoration(
                      color: _isOnline
                          ? (isDark ? const Color(0xFF064E3B).withAlpha(140) : const Color(0xFFD1FAE5).withAlpha(200))
                          : (isDark ? const Color(0xFF78350F).withAlpha(140) : const Color(0xFFFEF3C7).withAlpha(200)),
                      border: Border(
                        bottom: BorderSide(
                          color: _isOnline
                              ? (isDark ? const Color(0xFF059669).withAlpha(180) : const Color(0xFFA7F3D0))
                              : (isDark ? const Color(0xFFD97706).withAlpha(180) : const Color(0xFFFDE68A)),
                          width: 0.8,
                        ),
                      ),
                    ),
                    child: Row(
                      children: [
                        Container(
                          width: 8,
                          height: 8,
                          decoration: BoxDecoration(
                            color: _isOnline ? const Color(0xFF10B981) : Colors.amber,
                            shape: BoxShape.circle,
                            boxShadow: [
                              BoxShadow(
                                color: (_isOnline ? const Color(0xFF10B981) : Colors.amber).withAlpha(200),
                                blurRadius: 6,
                                spreadRadius: 1,
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            _isOnline
                                ? 'Server RamaiKan Terhubung (Validasi Real-Time Aktif)'
                                : 'Mode Offline (Menyimpan ke Database Sqflite Lokal)',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w800,
                              color: _isOnline
                                  ? (isDark ? const Color(0xFF34D399) : const Color(0xFF065F46))
                                  : (isDark ? const Color(0xFFFBBF24) : const Color(0xFF92400E)),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),

              // ── Main Scrollable Body ──────────────────────────────────────────
              Expanded(
                child: _isLoading
                    ? const Center(child: CircularProgressIndicator(color: coral))
                    : Center(
                        child: SingleChildScrollView(
                          padding: const EdgeInsets.all(20),
                          child: ConstrainedBox(
                            constraints: const BoxConstraints(maxWidth: 500),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                // 1. Staff Identity Glass Card
                                GlassCard(
                                  borderRadius: 24,
                                  padding: const EdgeInsets.all(20),
                                  child: Column(
                                    children: [
                                      Row(
                                        children: [
                                          Container(
                                            width: 52,
                                            height: 52,
                                            decoration: BoxDecoration(
                                              gradient: RamaiKanTheme.primaryGradient,
                                              borderRadius: BorderRadius.circular(18),
                                              boxShadow: [
                                                BoxShadow(
                                                  color: coral.withAlpha(80),
                                                  blurRadius: 12,
                                                  offset: const Offset(0, 4),
                                                ),
                                              ],
                                            ),
                                            child: const Icon(Icons.badge_rounded, color: Colors.white, size: 28),
                                          ),
                                          const SizedBox(width: 14),
                                          Expanded(
                                            child: Column(
                                              crossAxisAlignment: CrossAxisAlignment.start,
                                              children: [
                                                Text(
                                                  _assignment?.staffName ?? _currentUser?.name ?? 'Petugas Scanner',
                                                  style: TextStyle(
                                                    color: textPrimary,
                                                    fontSize: 16,
                                                    fontWeight: FontWeight.w900,
                                                    letterSpacing: -0.2,
                                                  ),
                                                ),
                                                const SizedBox(height: 2),
                                                Text(
                                                  _currentUser?.email ?? 'petugas@ramaikan.com',
                                                  style: TextStyle(
                                                    color: textSecondary,
                                                    fontSize: 12,
                                                    fontWeight: FontWeight.w500,
                                                  ),
                                                ),
                                              ],
                                            ),
                                          ),
                                          Container(
                                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                                            decoration: BoxDecoration(
                                              color: coral.withAlpha(35),
                                              borderRadius: BorderRadius.circular(20),
                                              border: Border.all(color: coral.withAlpha(90)),
                                            ),
                                            child: const Row(
                                              mainAxisSize: MainAxisSize.min,
                                              children: [
                                                Icon(Icons.verified_rounded, size: 12, color: coral),
                                                SizedBox(width: 4),
                                                Text(
                                                  'GATE STAFF',
                                                  style: TextStyle(
                                                    color: coral,
                                                    fontSize: 10,
                                                    fontWeight: FontWeight.w900,
                                                    letterSpacing: 0.5,
                                                  ),
                                                ),
                                              ],
                                            ),
                                          ),
                                        ],
                                      ),
                                      const SizedBox(height: 16),
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                                        decoration: BoxDecoration(
                                          color: RamaiKanTheme.cardInner(isDark).withAlpha(180),
                                          borderRadius: BorderRadius.circular(16),
                                          border: Border.all(color: RamaiKanTheme.border(isDark).withAlpha(150)),
                                        ),
                                        child: Row(
                                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                          children: [
                                            Row(
                                              children: [
                                                const Icon(Icons.key_rounded, size: 16, color: coral),
                                                const SizedBox(width: 8),
                                                Text(
                                                  'Kode Identitas Staf:',
                                                  style: TextStyle(
                                                    color: textSecondary,
                                                    fontSize: 11,
                                                    fontWeight: FontWeight.w700,
                                                  ),
                                                ),
                                                const SizedBox(width: 8),
                                                Text(
                                                  _assignment?.staffCode ?? '-',
                                                  style: const TextStyle(
                                                    color: coral,
                                                    fontFamily: 'monospace',
                                                    fontWeight: FontWeight.w900,
                                                    fontSize: 13,
                                                  ),
                                                ),
                                              ],
                                            ),
                                            if (_assignment?.position != null)
                                              Text(
                                                _assignment!.position!,
                                                style: TextStyle(color: textSecondary, fontSize: 11, fontWeight: FontWeight.w600),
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
                                    padding: const EdgeInsets.all(14),
                                    decoration: BoxDecoration(
                                      color: Colors.red.withAlpha(30),
                                      borderRadius: BorderRadius.circular(16),
                                      border: Border.all(color: Colors.redAccent.withAlpha(100)),
                                    ),
                                    child: Row(
                                      children: [
                                        const Icon(Icons.error_outline_rounded, color: Colors.redAccent, size: 18),
                                        const SizedBox(width: 10),
                                        Expanded(
                                          child: Text(
                                            _error!,
                                            style: const TextStyle(color: Colors.redAccent, fontSize: 12, fontWeight: FontWeight.w600),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  const SizedBox(height: 18),
                                ],

                                // 2. Assignment Details Glass Card
                                Text(
                                  'INFORMASI PENUGASAN LAPANGAN',
                                  style: TextStyle(
                                    color: textSecondary,
                                    fontSize: 11,
                                    fontWeight: FontWeight.w900,
                                    letterSpacing: 0.8,
                                  ),
                                ),
                                const SizedBox(height: 8),
                                GlassCard(
                                  borderRadius: 24,
                                  padding: const EdgeInsets.all(22),
                                  child: Column(
                                    children: [
                                      _buildDetailRow(
                                        context: context,
                                        icon: Icons.festival_rounded,
                                        label: 'Acara / Konser',
                                        value: _assignment?.event?.title ?? 'Event Belum Ditugaskan',
                                      ),
                                      Divider(color: RamaiKanTheme.border(isDark).withAlpha(120), height: 24),
                                      _buildDetailRow(
                                        context: context,
                                        icon: Icons.door_front_door_rounded,
                                        label: 'Pintu Masuk (Gate)',
                                        value: _assignment?.gate != null
                                            ? '${_assignment!.gate!.name}${_assignment!.gate!.location != null ? ' (${_assignment!.gate!.location})' : ''}'
                                            : 'Pintu Gerbang Utama',
                                      ),
                                      Divider(color: RamaiKanTheme.border(isDark).withAlpha(120), height: 24),
                                      _buildDetailRow(
                                        context: context,
                                        icon: Icons.corporate_fare_rounded,
                                        label: 'Penyelenggara (Promotor)',
                                        value: _assignment?.organizerName ?? 'RamaiKan Partner',
                                      ),
                                      Divider(color: RamaiKanTheme.border(isDark).withAlpha(120), height: 24),
                                      _buildDetailRow(
                                        context: context,
                                        icon: Icons.schedule_rounded,
                                        label: 'Jam Operasional Scan',
                                        value: _assignment?.gate != null
                                            ? '${_assignment!.gate!.scanStartTime ?? '16:00'} - ${_assignment!.gate!.scanEndTime ?? '23:00'} WIB'
                                            : '16:00 - 23:00 WIB',
                                      ),
                                      Divider(color: RamaiKanTheme.border(isDark).withAlpha(120), height: 24),

                                      // Gate Status Indicator Pill (OPEN vs CLOSED)
                                      Row(
                                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                        children: [
                                          Row(
                                            children: [
                                              Icon(Icons.timer_outlined, color: textSecondary, size: 18),
                                              const SizedBox(width: 8),
                                              Column(
                                                crossAxisAlignment: CrossAxisAlignment.start,
                                                children: [
                                                  Text(
                                                    'Status Gerbang Masuk',
                                                    style: TextStyle(color: textSecondary, fontSize: 11, fontWeight: FontWeight.w700),
                                                  ),
                                                  if (_assignment?.serverTime != null)
                                                    Text(
                                                      DateFormat('HH:mm:ss WIB').format(_assignment!.serverTime),
                                                      style: TextStyle(color: textSecondary.withAlpha(150), fontSize: 10),
                                                    ),
                                                ],
                                              ),
                                            ],
                                          ),
                                          Container(
                                            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
                                            decoration: BoxDecoration(
                                              color: isGateOpen
                                                  ? (isDark ? const Color(0xFF064E3B).withAlpha(160) : const Color(0xFFD1FAE5))
                                                  : (isDark ? const Color(0xFF7F1D1D).withAlpha(160) : const Color(0xFFFEE2E2)),
                                              border: Border.all(
                                                color: isGateOpen ? const Color(0xFF10B981) : const Color(0xFFEF4444),
                                                width: 1.2,
                                              ),
                                              borderRadius: BorderRadius.circular(20),
                                              boxShadow: [
                                                BoxShadow(
                                                  color: (isGateOpen ? Colors.green : Colors.red).withAlpha(70),
                                                  blurRadius: 8,
                                                  offset: const Offset(0, 2),
                                                ),
                                              ],
                                            ),
                                            child: Row(
                                              children: [
                                                Icon(
                                                  isGateOpen ? Icons.check_circle_rounded : Icons.lock_clock_rounded,
                                                  size: 14,
                                                  color: isGateOpen ? const Color(0xFF10B981) : const Color(0xFFEF4444),
                                                ),
                                                const SizedBox(width: 6),
                                                Text(
                                                  isGateOpen ? 'OPEN (TERBUKA)' : 'CLOSED (DITUTUP)',
                                                  style: TextStyle(
                                                    color: isGateOpen
                                                        ? (isDark ? const Color(0xFF34D399) : const Color(0xFF065F46))
                                                        : (isDark ? const Color(0xFFF87171) : const Color(0xFF991B1B)),
                                                    fontSize: 11,
                                                    fontWeight: FontWeight.w900,
                                                    letterSpacing: 0.3,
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

                                // 3. High-Impact Primary Button: Open QR Scanner
                                RamaiKanGradientButton(
                                  height: 56,
                                  borderRadius: 20,
                                  icon: Icons.qr_code_scanner_rounded,
                                  text: 'MULAI SCAN TIKET PENGUNJUNG',
                                  onPressed: () {
                                    Navigator.push(
                                      context,
                                      MaterialPageRoute(
                                        builder: (_) => ScannerScreen(assignment: _assignment),
                                      ),
                                    );
                                  },
                                ),
                                const SizedBox(height: 14),

                                // 4. Secondary Glass Action Buttons: History & Sync
                                Row(
                                  children: [
                                    Expanded(
                                      child: GlassCard(
                                        borderRadius: 16,
                                        padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 12),
                                        onTap: () {
                                          Navigator.push(
                                            context,
                                            MaterialPageRoute(builder: (_) => const ScanHistoryScreen()),
                                          );
                                        },
                                        child: Row(
                                          mainAxisAlignment: MainAxisAlignment.center,
                                          children: [
                                            Icon(Icons.history_rounded, color: textSecondary, size: 18),
                                            const SizedBox(width: 8),
                                            Text(
                                              'Riwayat Scan',
                                              style: TextStyle(color: textPrimary, fontSize: 12, fontWeight: FontWeight.bold),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ),
                                    const SizedBox(width: 12),
                                    Expanded(
                                      child: GlassCard(
                                        borderRadius: 16,
                                        padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 12),
                                        customBorderColor: coral.withAlpha(140),
                                        onTap: () {
                                          Navigator.push(
                                            context,
                                            MaterialPageRoute(builder: (_) => SyncStatusScreen(assignment: _assignment)),
                                          );
                                        },
                                        child: const Row(
                                          mainAxisAlignment: MainAxisAlignment.center,
                                          children: [
                                            Icon(Icons.sync_rounded, color: coral, size: 18),
                                            SizedBox(width: 8),
                                            Text(
                                              'Status Sinkron',
                                              style: TextStyle(color: coral, fontSize: 12, fontWeight: FontWeight.bold),
                                            ),
                                          ],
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
      ),
    );
  }

  Widget _buildDetailRow({
    required BuildContext context,
    required IconData icon,
    required String label,
    required String value,
  }) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final textPrimary = RamaiKanTheme.textPrimary(isDark);
    final textSecondary = RamaiKanTheme.textSecondary(isDark);
    const coral = RamaiKanTheme.coral;

    return Row(
      children: [
        Container(
          padding: const EdgeInsets.all(9),
          decoration: BoxDecoration(
            color: coral.withAlpha(isDark ? 36 : 24),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Icon(icon, color: coral, size: 18),
        ),
        const SizedBox(width: 14),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                label,
                style: TextStyle(color: textSecondary, fontSize: 10, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 3),
              Text(
                value,
                style: TextStyle(
                  color: textPrimary,
                  fontSize: 13,
                  fontWeight: FontWeight.w800,
                  letterSpacing: -0.1,
                ),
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
