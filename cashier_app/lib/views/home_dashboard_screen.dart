// ignore_for_file: deprecated_member_use, use_null_aware_elements
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../core/constants.dart';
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
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        backgroundColor: AppConstants.surfaceCard,
        title: const Text('Keluar?',
            style: TextStyle(color: AppConstants.textPrimary)),
        content: const Text('Apakah Anda yakin ingin keluar dari sesi kasir ini?',
            style: TextStyle(color: AppConstants.textSecondary)),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Batal'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: AppConstants.error),
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Keluar', style: TextStyle(color: Colors.white)),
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
    final currency = NumberFormat.currency(locale: 'id_ID', symbol: 'Rp ', decimalDigits: 0);
    final todaySales = (_stats['todaySales'] as num?)?.toDouble() ?? 0;
    final todayTx = (_stats['todayTransactions'] as num?)?.toInt() ?? 0;

    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      body: SafeArea(
        child: _loading
            ? const Center(
                child: CircularProgressIndicator(color: AppConstants.primary))
            : RefreshIndicator(
                onRefresh: _loadData,
                color: AppConstants.primary,
                child: SingleChildScrollView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: const EdgeInsets.all(20),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // Header
                      Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'Selamat datang,',
                                  style: const TextStyle(
                                      color: AppConstants.textMuted, fontSize: 13),
                                ),
                                Text(
                                  _cashierName ?? 'Kasir',
                                  style: const TextStyle(
                                    color: AppConstants.textPrimary,
                                    fontSize: 20,
                                    fontWeight: FontWeight.w800,
                                  ),
                                  overflow: TextOverflow.ellipsis,
                                ),
                                if (_vendorName != null)
                                  Text(
                                    _vendorName!,
                                    style: const TextStyle(
                                        color: AppConstants.primary,
                                        fontSize: 13,
                                        fontWeight: FontWeight.w500),
                                  ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 8),
                          GestureDetector(
                            onTap: () async {
                              final app = CashierApp.of(context);
                              final prefs = await SharedPreferences.getInstance();
                              final current = prefs.getBool('cashier_dark_theme') ?? true;
                              await prefs.setBool('cashier_dark_theme', !current);
                              if (!mounted) return;
                              app?.setTheme(!current);
                            },
                            child: Container(
                              padding: const EdgeInsets.all(10),
                              decoration: BoxDecoration(
                                color: AppConstants.surfaceCard,
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(color: AppConstants.primary.withOpacity(0.3)),
                              ),
                              child: const Icon(Icons.brightness_6_rounded, color: AppConstants.primary, size: 22),
                            ),
                          ),
                          GestureDetector(
                            onTap: _logout,
                            child: Container(
                              padding: const EdgeInsets.all(10),
                              decoration: BoxDecoration(
                                color: AppConstants.surfaceCard,
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(
                                    color: AppConstants.error.withOpacity(0.4)),
                              ),
                              child: const Icon(Icons.logout_rounded,
                                  color: AppConstants.error, size: 22),
                            ),
                          ),
                        ],
                      ),

                      const SizedBox(height: 20),

                      // Assignment card
                      if (_assignment != null)
                        _AssignmentCard(assignment: _assignment!)
                      else
                        _NoAssignmentCard(),

                      const SizedBox(height: 16),

                      // Stats row
                      Row(
                        children: [
                          Expanded(
                            child: _StatCard(
                              label: 'Penjualan Hari Ini',
                              value: currency.format(todaySales),
                              icon: Icons.payments_rounded,
                              color: AppConstants.success,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: _StatCard(
                              label: 'Transaksi',
                              value: todayTx.toString(),
                              icon: Icons.receipt_long_rounded,
                              color: AppConstants.accent,
                            ),
                          ),
                        ],
                      ),

                      const SizedBox(height: 24),

                      // Quick actions
                      Text(
                        'Aksi Cepat',
                        style: const TextStyle(
                          color: AppConstants.textPrimary,
                          fontSize: 15,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: 12),
                      Row(
                        children: [
                          Expanded(
                            child: _QuickActionButton(
                              icon: Icons.shopping_cart_rounded,
                              label: 'Buka POS',
                              color: AppConstants.primary,
                              enabled: _assignment != null,
                              onTap: () => Navigator.of(context).push(
                                MaterialPageRoute(
                                    builder: (_) => const PosCatalogScreen()),
                              ),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: _QuickActionButton(
                              icon: Icons.history_rounded,
                              label: 'Riwayat',
                              color: AppConstants.surfaceElevated,
                              onTap: () => Navigator.of(context).push(
                                MaterialPageRoute(
                                    builder: (_) =>
                                        const TransactionHistoryScreen()),
                              ),
                            ),
                          ),
                        ],
                      ),

                      const SizedBox(height: 16),

                      // Refresh hint
                      Center(
                        child: Text(
                          'Tarik ke bawah untuk memperbarui',
                          style: TextStyle(
                              color: AppConstants.textMuted, fontSize: 12),
                        ),
                      ),
                    ],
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
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [AppConstants.primary, AppConstants.primaryDark],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(18),
        boxShadow: [
          BoxShadow(
            color: AppConstants.primary.withOpacity(0.35),
            blurRadius: 20,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: Row(
        children: [
          const Icon(Icons.storefront_rounded, color: Colors.white, size: 36),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Booth Aktif',
                    style: TextStyle(
                        color: Colors.white70, fontSize: 12)),
                Text(
                  assignment.boothName,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 17,
                    fontWeight: FontWeight.w800,
                  ),
                  overflow: TextOverflow.ellipsis,
                ),
                if (assignment.boothLocation != null)
                  Text(
                    assignment.boothLocation!,
                    style:
                        const TextStyle(color: Colors.white70, fontSize: 12),
                    overflow: TextOverflow.ellipsis,
                  ),
              ],
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
              color: Colors.white.withOpacity(0.2),
              borderRadius: BorderRadius.circular(20),
            ),
            child: const Text('AKTIF',
                style: TextStyle(
                    color: Colors.white,
                    fontSize: 11,
                    fontWeight: FontWeight.w700)),
          ),
        ],
      ),
    );
  }
}

class _NoAssignmentCard extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AppConstants.surfaceCard,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AppConstants.warning.withOpacity(0.4)),
      ),
      child: Row(
        children: [
          Icon(Icons.warning_amber_rounded,
              color: AppConstants.warning, size: 32),
          const SizedBox(width: 14),
          const Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Belum Ditugaskan',
                    style: TextStyle(
                        color: AppConstants.warning,
                        fontWeight: FontWeight.w700,
                        fontSize: 14)),
                SizedBox(height: 2),
                Text(
                  'Hubungi Vendor Anda untuk mendapat penugasan booth.',
                  style:
                      TextStyle(color: AppConstants.textSecondary, fontSize: 12),
                ),
              ],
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
  final IconData icon;
  final Color color;

  const _StatCard({
    required this.label,
    required this.value,
    required this.icon,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppConstants.surfaceCard,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: color.withOpacity(0.3)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: color, size: 24),
          const SizedBox(height: 10),
          Text(
            value,
            style: TextStyle(
              color: color,
              fontSize: 18,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 2),
          Text(label,
              style: const TextStyle(
                  color: AppConstants.textMuted, fontSize: 11)),
        ],
      ),
    );
  }
}

class _QuickActionButton extends StatelessWidget {
  final IconData icon;
  final String label;
  final Color color;
  final VoidCallback onTap;
  final bool enabled;

  const _QuickActionButton({
    required this.icon,
    required this.label,
    required this.color,
    required this.onTap,
    this.enabled = true,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: enabled ? onTap : null,
      child: AnimatedOpacity(
        opacity: enabled ? 1.0 : 0.5,
        duration: const Duration(milliseconds: 200),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 18),
          decoration: BoxDecoration(
            color: color,
            borderRadius: BorderRadius.circular(16),
          ),
          child: Column(
            children: [
              Icon(icon, color: Colors.white, size: 28),
              const SizedBox(height: 8),
              Text(
                label,
                style: const TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.w700,
                    fontSize: 13),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
