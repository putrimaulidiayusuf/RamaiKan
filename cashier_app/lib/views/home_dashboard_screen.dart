// ignore_for_file: deprecated_member_use, use_null_aware_elements
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../core/ramainkan_theme.dart';
import '../main.dart';
import '../services/cashier_auth_service.dart';
import '../services/pos_service.dart';
import '../models/cashier_assignment.dart';
import 'login_screen.dart';
import 'pos_catalog_screen.dart';
import 'transaction_history_screen.dart';

class HomeDashboardScreen extends StatefulWidget {
  const HomeDashboardScreen({super.key});

  @override
  State<HomeDashboardScreen> createState() => _HomeDashboardScreenState();
}

class _HomeDashboardScreenState extends State<HomeDashboardScreen> {
  final _authService = CashierAuthService();
  final _posService = PosService();
  CashierAssignment? _assignment;
  Map<String, dynamic> _stats = {};
  bool _loading = true;
  String? _cashierName;
  String? _vendorName;

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  Future<void> _loadData() async {
    setState(() => _loading = true);
    try {
      final results = await Future.wait([
        _authService.getAssignment(),
        _posService.getCashierStats(),
        _authService.getCashierName(),
        _authService.getVendorName(),
      ]);
      if (!mounted) return;
      setState(() {
        _assignment = results[0] as CashierAssignment?;
        _stats = results[1] as Map<String, dynamic>;
        _cashierName = results[2] as String;
        _vendorName = results[3] as String;
        _loading = false;
      });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _logout() async {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final textPrimary = RamaiKanTheme.textPrimary(isDark);
    final textSecondary = RamaiKanTheme.textSecondary(isDark);

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        backgroundColor: RamaiKanTheme.card(isDark),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
        title: Text(
          'Keluar dari Sesi Kasir?',
          style: TextStyle(color: textPrimary, fontWeight: FontWeight.w800, fontSize: 18),
        ),
        content: Text(
          'Apakah Anda yakin ingin mengakhiri sesi kasir ini? Anda perlu login ulang untuk memproses transaksi.',
          style: TextStyle(color: textSecondary, fontSize: 14),
        ),
        actionsPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text('Batal', style: TextStyle(color: textSecondary, fontWeight: FontWeight.w700)),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFFDC2626),
              foregroundColor: Colors.white,
              elevation: 0,
              padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
            ),
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Keluar', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w800)),
          ),
        ],
      ),
    );
    if (confirmed == true) {
      await _authService.logout();
      if (!mounted) return;
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(builder: (_) => const LoginScreen()),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final textPrimary = RamaiKanTheme.textPrimary(isDark);
    final textSecondary = RamaiKanTheme.textSecondary(isDark);
    final textMuted = RamaiKanTheme.textMuted(isDark);
    const coral = RamaiKanTheme.coral;

    final currency = NumberFormat.currency(locale: 'id_ID', symbol: 'Rp ', decimalDigits: 0);
    final todaySales = (_stats['todaySales'] as num?)?.toDouble() ?? 0;
    final todayTx = (_stats['todayTransactions'] as num?)?.toInt() ?? 0;

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: RamaiKanBackground(
        isDark: isDark,
        child: SafeArea(
          child: _loading
              ? const Center(child: CircularProgressIndicator(color: coral))
              : RefreshIndicator(
                  onRefresh: _loadData,
                  color: coral,
                  child: SingleChildScrollView(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 18),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        // 1. Header Profile Glass Card
                        GlassCard(
                          borderRadius: 24,
                          padding: const EdgeInsets.all(16),
                          child: Row(
                            children: [
                              Container(
                                width: 50,
                                height: 50,
                                decoration: BoxDecoration(
                                  gradient: RamaiKanTheme.primaryGradient,
                                  borderRadius: BorderRadius.circular(16),
                                  boxShadow: [
                                    BoxShadow(
                                      color: coral.withAlpha(90),
                                      blurRadius: 10,
                                      offset: const Offset(0, 4),
                                    ),
                                  ],
                                ),
                                child: const Icon(Icons.point_of_sale_rounded, color: Colors.white, size: 26),
                              ),
                              const SizedBox(width: 14),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      children: [
                                        Text(
                                          'Selamat bertugas,',
                                          style: TextStyle(color: textMuted, fontSize: 11, fontWeight: FontWeight.w600),
                                        ),
                                        const SizedBox(width: 6),
                                        Container(
                                          padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                                          decoration: BoxDecoration(
                                            color: const Color(0xFF10B981).withAlpha(35),
                                            borderRadius: BorderRadius.circular(8),
                                            border: Border.all(color: const Color(0xFF10B981).withAlpha(100)),
                                          ),
                                          child: const Text(
                                            'KASIR POS',
                                            style: TextStyle(
                                              color: Color(0xFF10B981),
                                              fontSize: 9,
                                              fontWeight: FontWeight.w900,
                                              letterSpacing: 0.5,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 2),
                                    Text(
                                      _cashierName ?? 'Petugas Kasir',
                                      style: TextStyle(
                                        color: textPrimary,
                                        fontSize: 18,
                                        fontWeight: FontWeight.w900,
                                        letterSpacing: -0.2,
                                      ),
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                    if (_vendorName != null) ...[
                                      const SizedBox(height: 2),
                                      Row(
                                        children: [
                                          const Icon(Icons.storefront_rounded, size: 13, color: coral),
                                          const SizedBox(width: 4),
                                          Expanded(
                                            child: Text(
                                              _vendorName!,
                                              style: const TextStyle(
                                                color: coral,
                                                fontSize: 12,
                                                fontWeight: FontWeight.w700,
                                              ),
                                              overflow: TextOverflow.ellipsis,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ],
                                  ],
                                ),
                              ),
                              const SizedBox(width: 8),
                              // Theme Switcher Button
                              IconButton(
                                style: IconButton.styleFrom(
                                  backgroundColor: isDark ? const Color(0xFF281418) : const Color(0xFFFAF3EC),
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(14),
                                    side: BorderSide(color: RamaiKanTheme.border(isDark)),
                                  ),
                                ),
                                onPressed: () async {
                                  final app = CashierApp.of(context);
                                  final prefs = await SharedPreferences.getInstance();
                                  final current = prefs.getBool('cashier_dark_theme') ?? true;
                                  await prefs.setBool('cashier_dark_theme', !current);
                                  if (!mounted) return;
                                  app?.setTheme(!current);
                                },
                                icon: Icon(
                                  isDark ? Icons.light_mode_rounded : Icons.dark_mode_rounded,
                                  color: const Color(0xFFFFB800),
                                  size: 20,
                                ),
                                tooltip: 'Ganti Tema',
                              ),
                              const SizedBox(width: 6),
                              // Logout Button
                              IconButton(
                                style: IconButton.styleFrom(
                                  backgroundColor: const Color(0xFFDC2626).withAlpha(isDark ? 36 : 20),
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(14),
                                    side: BorderSide(color: const Color(0xFFDC2626).withAlpha(80)),
                                  ),
                                ),
                                onPressed: _logout,
                                icon: const Icon(Icons.logout_rounded, color: Color(0xFFEF4444), size: 20),
                                tooltip: 'Keluar Akun',
                              ),
                            ],
                          ),
                        ),

                        const SizedBox(height: 18),

                        // 2. Assignment Glass Card
                        if (_assignment != null)
                          _AssignmentCard(assignment: _assignment!)
                        else
                          _NoAssignmentCard(onRefresh: _loadData),

                        const SizedBox(height: 20),

                        // 3. Section Title: Performance Ringkasan
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              'Ringkasan Shift Hari Ini',
                              style: TextStyle(
                                color: textPrimary,
                                fontSize: 15,
                                fontWeight: FontWeight.w900,
                                letterSpacing: -0.2,
                              ),
                            ),
                            Text(
                              DateFormat('d MMM yyyy', 'id').format(DateTime.now()),
                              style: TextStyle(
                                color: textSecondary,
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),

                        // 4. Stats Row with GlassCard
                        Row(
                          children: [
                            Expanded(
                              child: _StatCard(
                                label: 'Total Penjualan',
                                value: currency.format(todaySales),
                                subtitle: 'Omzet shift ini',
                                icon: Icons.payments_rounded,
                                accentColor: const Color(0xFF10B981),
                                isDark: isDark,
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: _StatCard(
                                label: 'Transaksi',
                                value: '$todayTx Struk',
                                subtitle: 'Berhasil dibayar',
                                icon: Icons.receipt_long_rounded,
                                accentColor: const Color(0xFFFFB800),
                                isDark: isDark,
                              ),
                            ),
                          ],
                        ),

                        const SizedBox(height: 24),

                        // 5. Section Title: Aksi POS
                        Text(
                          'Aksi Kasir & POS',
                          style: TextStyle(
                            color: textPrimary,
                            fontSize: 15,
                            fontWeight: FontWeight.w900,
                            letterSpacing: -0.2,
                          ),
                        ),
                        const SizedBox(height: 12),

                        // High-Impact Primary Button: Buka POS
                        Container(
                          height: 72,
                          decoration: BoxDecoration(
                            gradient: RamaiKanTheme.primaryGradient,
                            borderRadius: BorderRadius.circular(22),
                            boxShadow: [
                              BoxShadow(
                                color: coral.withAlpha(120),
                                blurRadius: 20,
                                offset: const Offset(0, 8),
                              ),
                            ],
                          ),
                          child: Material(
                            color: Colors.transparent,
                            child: InkWell(
                              borderRadius: BorderRadius.circular(22),
                              onTap: _assignment != null
                                  ? () => Navigator.of(context).push(
                                        MaterialPageRoute(builder: (_) => const PosCatalogScreen()),
                                      )
                                  : null,
                              child: Padding(
                                padding: const EdgeInsets.symmetric(horizontal: 20),
                                child: Row(
                                  children: [
                                    Container(
                                      padding: const EdgeInsets.all(10),
                                      decoration: BoxDecoration(
                                        color: Colors.white.withAlpha(40),
                                        borderRadius: BorderRadius.circular(16),
                                      ),
                                      child: const Icon(Icons.shopping_cart_checkout_rounded, color: Colors.white, size: 26),
                                    ),
                                    const SizedBox(width: 16),
                                    const Expanded(
                                      child: Column(
                                        mainAxisAlignment: MainAxisAlignment.center,
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            'BUKA KATALOG POS',
                                            style: TextStyle(
                                              color: Colors.white,
                                              fontSize: 16,
                                              fontWeight: FontWeight.w900,
                                              letterSpacing: 0.3,
                                            ),
                                          ),
                                          SizedBox(height: 2),
                                          Text(
                                            'Pilih item, checkout & proses pembayaran langsung',
                                            style: TextStyle(
                                              color: Colors.white70,
                                              fontSize: 11,
                                              fontWeight: FontWeight.w500,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                    const Icon(Icons.arrow_forward_ios_rounded, color: Colors.white70, size: 18),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        ),

                        const SizedBox(height: 12),

                        // Secondary Action: Riwayat Transaksi GlassCard
                        GlassCard(
                          borderRadius: 20,
                          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 16),
                          onTap: () => Navigator.of(context).push(
                            MaterialPageRoute(builder: (_) => const TransactionHistoryScreen()),
                          ),
                          child: Row(
                            children: [
                              Container(
                                padding: const EdgeInsets.all(10),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFFFB800).withAlpha(isDark ? 36 : 24),
                                  borderRadius: BorderRadius.circular(14),
                                ),
                                child: const Icon(Icons.history_rounded, color: Color(0xFFFFB800), size: 22),
                              ),
                              const SizedBox(width: 14),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'Riwayat Transaksi POS',
                                      style: TextStyle(
                                        color: textPrimary,
                                        fontSize: 14,
                                        fontWeight: FontWeight.w800,
                                      ),
                                    ),
                                    const SizedBox(height: 2),
                                    Text(
                                      'Periksa daftar pembayaran masuk & audit struk',
                                      style: TextStyle(color: textMuted, fontSize: 11),
                                    ),
                                  ],
                                ),
                              ),
                              Icon(Icons.chevron_right_rounded, color: textMuted, size: 22),
                            ],
                          ),
                        ),

                        const SizedBox(height: 24),

                        // Pull to refresh hint
                        Center(
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(Icons.swipe_down_rounded, size: 14, color: textMuted),
                              const SizedBox(width: 6),
                              Text(
                                'Tarik ke bawah untuk sinkronisasi data',
                                style: TextStyle(color: textMuted, fontSize: 11, fontWeight: FontWeight.w500),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 12),
                      ],
                    ),
                  ),
                ),
        ),
      ),
    );
  }
}

class _AssignmentCard extends StatelessWidget {
  final CashierAssignment assignment;
  const _AssignmentCard({required this.assignment});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [Color(0xFFEC5B13), Color(0xFFC2410C)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(24),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFFEC5B13).withAlpha(100),
            blurRadius: 20,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: Colors.white.withAlpha(40),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: const Icon(Icons.storefront_rounded, color: Colors.white, size: 20),
                  ),
                  const SizedBox(width: 10),
                  const Text(
                    'PENUGASAN BOOTH',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 11,
                      fontWeight: FontWeight.w900,
                      letterSpacing: 1.0,
                    ),
                  ),
                ],
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  color: Colors.white.withAlpha(40),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: Colors.white.withAlpha(80), width: 1),
                ),
                child: const Row(
                  children: [
                    Icon(Icons.fiber_manual_record_rounded, size: 8, color: Color(0xFF34D399)),
                    SizedBox(width: 5),
                    Text(
                      'AKTIF',
                      style: TextStyle(
                        color: Colors.white,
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
          Text(
            assignment.boothName,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 20,
              fontWeight: FontWeight.w900,
              letterSpacing: -0.3,
            ),
            overflow: TextOverflow.ellipsis,
          ),
          if (assignment.boothLocation != null) ...[
            const SizedBox(height: 6),
            Row(
              children: [
                const Icon(Icons.location_on_rounded, size: 14, color: Colors.white70),
                const SizedBox(width: 4),
                Expanded(
                  child: Text(
                    assignment.boothLocation!,
                    style: const TextStyle(
                      color: Colors.white70,
                      fontSize: 12,
                      fontWeight: FontWeight.w500,
                    ),
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class _NoAssignmentCard extends StatelessWidget {
  final VoidCallback onRefresh;
  const _NoAssignmentCard({required this.onRefresh});

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final textPrimary = RamaiKanTheme.textPrimary(isDark);
    final textMuted = RamaiKanTheme.textMuted(isDark);

    return GlassCard(
      borderRadius: 22,
      padding: const EdgeInsets.all(20),
      customBorderColor: const Color(0xFFFFB800).withAlpha(120),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: const Color(0xFFFFB800).withAlpha(30),
                  borderRadius: BorderRadius.circular(14),
                ),
                child: const Icon(Icons.warning_amber_rounded, color: Color(0xFFFFB800), size: 24),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Belum Ada Penugasan Booth',
                      style: TextStyle(
                        color: textPrimary,
                        fontWeight: FontWeight.w800,
                        fontSize: 15,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      'Hubungi Vendor Anda untuk mendaftarkan akun kasir ini ke booth.',
                      style: TextStyle(color: textMuted, fontSize: 12),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              onPressed: onRefresh,
              icon: const Icon(Icons.refresh_rounded, size: 16),
              label: const Text('Cek Ulang Penugasan'),
              style: OutlinedButton.styleFrom(
                foregroundColor: const Color(0xFFFFB800),
                side: const BorderSide(color: Color(0xFFFFB800)),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _StatCard extends StatelessWidget {
  final String label;
  final String value;
  final String subtitle;
  final IconData icon;
  final Color accentColor;
  final bool isDark;

  const _StatCard({
    required this.label,
    required this.value,
    required this.subtitle,
    required this.icon,
    required this.accentColor,
    required this.isDark,
  });

  @override
  Widget build(BuildContext context) {
    final textPrimary = RamaiKanTheme.textPrimary(isDark);
    final textMuted = RamaiKanTheme.textMuted(isDark);

    return GlassCard(
      borderRadius: 20,
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: accentColor.withAlpha(isDark ? 36 : 24),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(icon, color: accentColor, size: 20),
              ),
              Container(
                width: 8,
                height: 8,
                decoration: BoxDecoration(
                  color: accentColor,
                  shape: BoxShape.circle,
                  boxShadow: [
                    BoxShadow(
                      color: accentColor.withAlpha(150),
                      blurRadius: 6,
                      spreadRadius: 1,
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Text(
            value,
            style: TextStyle(
              color: textPrimary,
              fontSize: 16,
              fontWeight: FontWeight.w900,
              letterSpacing: -0.3,
            ),
            overflow: TextOverflow.ellipsis,
            maxLines: 1,
          ),
          const SizedBox(height: 3),
          Text(
            label,
            style: TextStyle(
              color: textMuted,
              fontSize: 11,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 1),
          Text(
            subtitle,
            style: TextStyle(
              color: textMuted.withAlpha(180),
              fontSize: 10,
            ),
          ),
        ],
      ),
    );
  }
}
