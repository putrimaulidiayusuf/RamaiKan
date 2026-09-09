// ignore_for_file: deprecated_member_use, use_null_aware_elements
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../core/constants.dart';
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
  String _filter = 'today';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final txs = await _posService.getTransactions(filter: _filter);
      if (mounted) setState(() => _transactions = txs);
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Color _statusColor(String status) {
    switch (status) {
      case 'COMPLETED':
        return AppConstants.success;
      case 'PENDING_CONFIRMATION':
        return AppConstants.warning;
      case 'CANCELLED':
      case 'EXPIRED':
        return AppConstants.error;
      default:
        return AppConstants.textMuted;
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
    final currency =
        NumberFormat.currency(locale: 'id_ID', symbol: 'Rp ', decimalDigits: 0);

    return Scaffold(
      backgroundColor: AppConstants.surface,
      appBar: AppBar(
        backgroundColor: AppConstants.surfaceCard,
        title: const Text('Riwayat Transaksi',
            style: TextStyle(
                color: AppConstants.textPrimary, fontWeight: FontWeight.w700)),
        iconTheme: const IconThemeData(color: AppConstants.textPrimary),
        elevation: 0,
      ),
      body: Column(
        children: [
          // Filter chips
          Container(
            color: AppConstants.surfaceCard,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
            child: Row(
              children: [
                _FilterChip(
                  label: 'Hari Ini',
                  active: _filter == 'today',
                  onTap: () {
                    setState(() => _filter = 'today');
                    _load();
                  },
                ),
                const SizedBox(width: 8),
                _FilterChip(
                  label: 'Kemarin',
                  active: _filter == 'yesterday',
                  onTap: () {
                    setState(() => _filter = 'yesterday');
                    _load();
                  },
                ),
                const SizedBox(width: 8),
                _FilterChip(
                  label: 'Semua',
                  active: _filter == '',
                  onTap: () {
                    setState(() => _filter = '');
                    _load();
                  },
                ),
              ],
            ),
          ),

          // List
          Expanded(
            child: _loading
                ? const Center(
                    child:
                        CircularProgressIndicator(color: AppConstants.primary))
                : _transactions.isEmpty
                    ? const Center(
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(Icons.receipt_long_rounded,
                                color: AppConstants.textMuted, size: 56),
                            SizedBox(height: 12),
                            Text('Belum ada transaksi',
                                style: TextStyle(
                                    color: AppConstants.textSecondary)),
                          ],
                        ),
                      )
                    : RefreshIndicator(
                        onRefresh: _load,
                        color: AppConstants.primary,
                        child: ListView.separated(
                          padding: const EdgeInsets.all(16),
                          itemCount: _transactions.length,
                          separatorBuilder: (_, __) => const SizedBox(height: 8),
                          itemBuilder: (_, i) {
                            final tx = _transactions[i];
                            return Container(
                              padding: const EdgeInsets.all(14),
                              decoration: BoxDecoration(
                                color: AppConstants.surfaceCard,
                                borderRadius: BorderRadius.circular(14),
                              ),
                              child: Row(
                                children: [
                                  Container(
                                    width: 42,
                                    height: 42,
                                    decoration: BoxDecoration(
                                      color: _statusColor(tx.status)
                                          .withOpacity(0.15),
                                      borderRadius: BorderRadius.circular(10),
                                    ),
                                    child: Icon(
                                      tx.isCompleted
                                          ? Icons.check_circle_rounded
                                          : tx.isPending
                                              ? Icons.hourglass_top_rounded
                                              : Icons.cancel_rounded,
                                      color: _statusColor(tx.status),
                                      size: 22,
                                    ),
                                  ),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          '#${tx.orderNumber}',
                                          style: const TextStyle(
                                            color: AppConstants.textPrimary,
                                            fontWeight: FontWeight.w700,
                                          ),
                                        ),
                                        Text(
                                          DateFormat('dd MMM, HH:mm', 'id')
                                              .format(tx.createdAt.toLocal()),
                                          style: const TextStyle(
                                              color: AppConstants.textMuted,
                                              fontSize: 12),
                                        ),
                                        Text(
                                          '${tx.items.length} item',
                                          style: const TextStyle(
                                              color: AppConstants.textMuted,
                                              fontSize: 11),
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
                                              ? AppConstants.success
                                              : AppConstants.textPrimary,
                                          fontWeight: FontWeight.w800,
                                        ),
                                      ),
                                      Container(
                                        margin: const EdgeInsets.only(top: 4),
                                        padding: const EdgeInsets.symmetric(
                                            horizontal: 8, vertical: 2),
                                        decoration: BoxDecoration(
                                          color: _statusColor(tx.status)
                                              .withOpacity(0.15),
                                          borderRadius:
                                              BorderRadius.circular(20),
                                        ),
                                        child: Text(
                                          _statusLabel(tx.status),
                                          style: TextStyle(
                                            color: _statusColor(tx.status),
                                            fontSize: 11,
                                            fontWeight: FontWeight.w700,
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
        ],
      ),
    );
  }
}

class _FilterChip extends StatelessWidget {
  final String label;
  final bool active;
  final VoidCallback onTap;

  const _FilterChip(
      {required this.label, required this.active, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
        decoration: BoxDecoration(
          color: active ? AppConstants.primary : AppConstants.surface,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: active
                ? AppConstants.primary
                : AppConstants.textMuted.withOpacity(0.3),
          ),
        ),
        child: Text(
          label,
          style: TextStyle(
            color: active ? Colors.white : AppConstants.textSecondary,
            fontWeight: active ? FontWeight.w700 : FontWeight.w400,
            fontSize: 13,
          ),
        ),
      ),
    );
  }
}
