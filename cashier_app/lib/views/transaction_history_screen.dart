// ignore_for_file: deprecated_member_use, use_null_aware_elements
import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../core/ramainkan_theme.dart';
import '../models/pos_order.dart';
import '../services/pos_service.dart';

class TransactionHistoryScreen extends StatefulWidget {
  const TransactionHistoryScreen({super.key});

  @override
  State<TransactionHistoryScreen> createState() =>
      _TransactionHistoryScreenState();
}

class _TransactionHistoryScreenState
    extends State<TransactionHistoryScreen> {
  final _posService = PosService();
  List<PosOrder> _transactions = [];
  bool _loading = true;
  String? _errorMessage;
  String _filter = 'today';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _errorMessage = null;
    });
    try {
      final txs = await _posService.getTransactions(filter: _filter);
      if (mounted) {
        setState(() {
          _transactions = txs;
          _errorMessage = null;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _errorMessage = 'Gagal memuat riwayat: ${e.toString().replaceAll('Exception: ', '')}';
        });
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  String _formatDate(DateTime dt) {
    try {
      return DateFormat('dd MMM yyyy, HH:mm', 'id').format(dt.toLocal());
    } catch (_) {
      try {
        return DateFormat('dd MMM yyyy, HH:mm').format(dt.toLocal());
      } catch (_) {
        return '${dt.day}/${dt.month}/${dt.year} ${dt.hour.toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')}';
      }
    }
  }

  Color _statusColor(String status) {
    switch (status) {
      case 'COMPLETED':
        return const Color(0xFF10B981);
      case 'PENDING_CONFIRMATION':
        return const Color(0xFFF59E0B);
      case 'CANCELLED':
      case 'EXPIRED':
        return const Color(0xFFEF4444);
      default:
        return Colors.grey;
    }
  }

  String _statusLabel(String status) {
    switch (status) {
      case 'COMPLETED':
        return 'Selesai';
      case 'PENDING_CONFIRMATION':
        return 'Menunggu';
      case 'CANCELLED':
        return 'Dibatalkan';
      case 'EXPIRED':
        return 'Kedaluwarsa';
      default:
        return status;
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final textPrimary = RamaiKanTheme.textPrimary(isDark);
    final textSecondary = RamaiKanTheme.textSecondary(isDark);
    final textMuted = RamaiKanTheme.textMuted(isDark);
    const coral = RamaiKanTheme.coral;

    final currency =
        NumberFormat.currency(locale: 'id_ID', symbol: 'Rp ', decimalDigits: 0);

    return Scaffold(
      backgroundColor: Colors.transparent,
      extendBodyBehindAppBar: true,
      appBar: PreferredSize(
        preferredSize: const Size.fromHeight(108),
        child: ClipRRect(
          child: BackdropFilter(
            filter: ImageFilter.blur(sigmaX: 18, sigmaY: 18),
            child: Container(
              color: RamaiKanTheme.card(isDark).withAlpha(isDark ? 165 : 195),
              child: SafeArea(
                bottom: false,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    AppBar(
                      backgroundColor: Colors.transparent,
                      elevation: 0,
                      centerTitle: false,
                      iconTheme: IconThemeData(color: textPrimary),
                      title: Text(
                        'Riwayat Transaksi Kasir',
                        style: TextStyle(
                          color: textPrimary,
                          fontWeight: FontWeight.w900,
                          fontSize: 18,
                        ),
                      ),
                      actions: [
                        IconButton(
                          icon: const Icon(Icons.refresh_rounded, color: coral),
                          onPressed: _load,
                          tooltip: 'Segarkan',
                        ),
                      ],
                    ),
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                      child: Row(
                        children: [
                          _FilterChip(
                            label: 'Hari Ini',
                            active: _filter == 'today',
                            isDark: isDark,
                            onTap: () {
                              setState(() => _filter = 'today');
                              _load();
                            },
                          ),
                          const SizedBox(width: 8),
                          _FilterChip(
                            label: 'Kemarin',
                            active: _filter == 'yesterday',
                            isDark: isDark,
                            onTap: () {
                              setState(() => _filter = 'yesterday');
                              _load();
                            },
                          ),
                          const SizedBox(width: 8),
                          _FilterChip(
                            label: 'Semua Riwayat',
                            active: _filter == '',
                            isDark: isDark,
                            onTap: () {
                              setState(() => _filter = '');
                              _load();
                            },
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
      body: RamaiKanBackground(
        isDark: isDark,
        child: SafeArea(
          child: _loading
              ? const Center(child: CircularProgressIndicator(color: coral))
              : _errorMessage != null
                  ? Center(
                      child: Padding(
                        padding: const EdgeInsets.all(24),
                        child: GlassCard(
                          borderRadius: 24,
                          padding: const EdgeInsets.all(28),
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(Icons.error_outline_rounded, color: Color(0xFFEF4444), size: 48),
                              const SizedBox(height: 14),
                              Text(
                                'Gagal Memuat Riwayat',
                                style: TextStyle(color: textPrimary, fontSize: 16, fontWeight: FontWeight.bold),
                              ),
                              const SizedBox(height: 6),
                              Text(
                                _errorMessage!,
                                style: TextStyle(color: textSecondary, fontSize: 12),
                                textAlign: TextAlign.center,
                              ),
                              const SizedBox(height: 18),
                              ElevatedButton.icon(
                                onPressed: _load,
                                icon: const Icon(Icons.refresh_rounded, size: 18),
                                label: const Text('Coba Lagi'),
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: coral,
                                  foregroundColor: Colors.white,
                                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    )
                  : _transactions.isEmpty
                      ? Center(
                          child: GlassCard(
                            borderRadius: 24,
                            padding: const EdgeInsets.all(32),
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Icon(Icons.receipt_long_rounded, color: textMuted, size: 56),
                                const SizedBox(height: 14),
                                Text(
                                  'Belum Ada Transaksi',
                                  style: TextStyle(
                                    color: textPrimary,
                                    fontSize: 16,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  'Transaksi kasir shift ini akan dicatat di sini.',
                                  style: TextStyle(color: textSecondary, fontSize: 12),
                                ),
                              ],
                            ),
                          ),
                        )
                      : RefreshIndicator(
                          onRefresh: _load,
                          color: coral,
                          child: ListView.separated(
                            padding: const EdgeInsets.fromLTRB(16, 60, 16, 24),
                            itemCount: _transactions.length,
                            separatorBuilder: (_, __) => const SizedBox(height: 10),
                            itemBuilder: (_, i) {
                              final tx = _transactions[i];
                              final statColor = _statusColor(tx.status);

                              return GlassCard(
                                borderRadius: 20,
                                padding: const EdgeInsets.all(16),
                                child: Row(
                                  children: [
                                    Container(
                                      width: 44,
                                      height: 44,
                                      decoration: BoxDecoration(
                                        color: statColor.withAlpha(isDark ? 36 : 24),
                                        borderRadius: BorderRadius.circular(14),
                                        border: Border.all(color: statColor.withAlpha(80)),
                                      ),
                                      child: Icon(
                                        tx.isCompleted
                                            ? Icons.check_circle_rounded
                                            : tx.isPending
                                                ? Icons.hourglass_top_rounded
                                                : Icons.cancel_rounded,
                                        color: statColor,
                                        size: 24,
                                      ),
                                    ),
                                    const SizedBox(width: 14),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            '#${tx.orderNumber}',
                                            style: TextStyle(
                                              color: textPrimary,
                                              fontWeight: FontWeight.w800,
                                              fontFamily: 'monospace',
                                              fontSize: 14,
                                            ),
                                          ),
                                          const SizedBox(height: 3),
                                          Text(
                                            _formatDate(tx.createdAt),
                                            style: TextStyle(
                                              color: textSecondary,
                                              fontSize: 11,
                                            ),
                                          ),
                                          const SizedBox(height: 2),
                                          Text(
                                            '${tx.items.length} item pesanan',
                                            style: TextStyle(
                                              color: textMuted,
                                              fontSize: 11,
                                              fontWeight: FontWeight.w500,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                Column(
                                  crossAxisAlignment: CrossAxisAlignment.end,
                                  children: [
                                    Text(
                                      currency.format(tx.totalAmount),
                                      style: TextStyle(
                                        color: tx.isCompleted
                                            ? const Color(0xFF10B981)
                                            : coral,
                                        fontWeight: FontWeight.w900,
                                        fontSize: 15,
                                      ),
                                    ),
                                    const SizedBox(height: 6),
                                    Container(
                                      padding: const EdgeInsets.symmetric(
                                          horizontal: 10, vertical: 3),
                                      decoration: BoxDecoration(
                                        color: statColor.withAlpha(isDark ? 36 : 24),
                                        borderRadius: BorderRadius.circular(12),
                                        border: Border.all(color: statColor.withAlpha(120)),
                                      ),
                                      child: Text(
                                        _statusLabel(tx.status),
                                        style: TextStyle(
                                          color: statColor,
                                          fontSize: 10,
                                          fontWeight: FontWeight.w800,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          );
                        },
                      ),
                    ),
        ),
      ),
    );
  }
}

class _FilterChip extends StatelessWidget {
  final String label;
  final bool active;
  final bool isDark;
  final VoidCallback onTap;

  const _FilterChip({
    required this.label,
    required this.active,
    required this.isDark,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
        decoration: BoxDecoration(
          gradient: active ? RamaiKanTheme.primaryGradient : null,
          color: active
              ? null
              : RamaiKanTheme.cardInner(isDark).withAlpha(150),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: active
                ? RamaiKanTheme.coral
                : RamaiKanTheme.border(isDark).withAlpha(140),
          ),
          boxShadow: active
              ? [
                  BoxShadow(
                    color: RamaiKanTheme.coral.withAlpha(70),
                    blurRadius: 8,
                    offset: const Offset(0, 2),
                  ),
                ]
              : null,
        ),
        child: Text(
          label,
          style: TextStyle(
            color: active ? Colors.white : RamaiKanTheme.textSecondary(isDark),
            fontWeight: active ? FontWeight.w800 : FontWeight.w500,
            fontSize: 12,
          ),
        ),
      ),
    );
  }
}
