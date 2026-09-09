// ignore_for_file: deprecated_member_use, use_null_aware_elements
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../core/constants.dart';
import '../models/pos_order.dart';
import 'home_dashboard_screen.dart';

class TransactionSuccessScreen extends StatefulWidget {
  final PosOrder order;

  const TransactionSuccessScreen({super.key, required this.order});

  @override
  State<TransactionSuccessScreen> createState() =>
      _TransactionSuccessScreenState();
}

class _TransactionSuccessScreenState extends State<TransactionSuccessScreen>
    with SingleTickerProviderStateMixin {
  late AnimationController _animController;
  late Animation<double> _scaleAnim;
  late Animation<double> _fadeAnim;

  @override
  void initState() {
    super.initState();
    _animController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 600),
    );
    _scaleAnim = Tween(begin: 0.5, end: 1.0).animate(
        CurvedAnimation(parent: _animController, curve: Curves.elasticOut));
    _fadeAnim = CurvedAnimation(parent: _animController, curve: Curves.easeOut);
    _animController.forward();
  }

  @override
  void dispose() {
    _animController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final currency =
        NumberFormat.currency(locale: 'id_ID', symbol: 'Rp ', decimalDigits: 0);
    final dateStr = DateFormat('dd MMM yyyy, HH:mm', 'id')
        .format(widget.order.createdAt.toLocal());

    return Scaffold(
      backgroundColor: AppConstants.surface,
      body: SafeArea(
        child: FadeTransition(
          opacity: _fadeAnim,
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              children: [
                const Spacer(),

                // Success icon
                ScaleTransition(
                  scale: _scaleAnim,
                  child: Container(
                    width: 120,
                    height: 120,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: const RadialGradient(
                        colors: [
                          Color(0xFF66BB6A),
                          Color(0xFF388E3C),
                        ],
                      ),
                      boxShadow: [
                        BoxShadow(
                          color: AppConstants.success.withOpacity(0.4),
                          blurRadius: 30,
                          offset: const Offset(0, 8),
                        ),
                      ],
                    ),
                    child: const Icon(Icons.check_rounded,
                        color: Colors.white, size: 64),
                  ),
                ),
                const SizedBox(height: 24),
                const Text(
                  'Pembayaran Berhasil!',
                  style: TextStyle(
                    color: AppConstants.textPrimary,
                    fontSize: 24,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  'Pesanan #${widget.order.orderNumber} telah selesai.',
                  style: const TextStyle(
                      color: AppConstants.textSecondary, fontSize: 14),
                  textAlign: TextAlign.center,
                ),

                const SizedBox(height: 32),

                // Order details card
                Container(
                  padding: const EdgeInsets.all(20),
                  decoration: BoxDecoration(
                    color: AppConstants.surfaceCard,
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(
                        color: AppConstants.success.withOpacity(0.3)),
                  ),
                  child: Column(
                    children: [
                      _ReceiptRow(label: 'No. Pesanan', value: '#${widget.order.orderNumber}'),
                      const Divider(color: AppConstants.surfaceElevated, height: 24),
                      ...widget.order.items.map((item) => Padding(
                            padding: const EdgeInsets.symmetric(vertical: 4),
                            child: _ReceiptRow(
                              label: '${item.quantity}× ${item.productName}',
                              value: currency.format(item.subtotal),
                            ),
                          )),
                      const Divider(color: AppConstants.surfaceElevated, height: 24),
                      _ReceiptRow(
                        label: 'TOTAL',
                        value: currency.format(widget.order.totalAmount),
                        highlight: true,
                      ),
                      const SizedBox(height: 8),
                      _ReceiptRow(label: 'Waktu', value: dateStr),
                    ],
                  ),
                ),

                const Spacer(),

                // Done button
                SizedBox(
                  width: double.infinity,
                  height: 54,
                  child: ElevatedButton(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppConstants.primary,
                      shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16)),
                    ),
                    onPressed: () {
                      Navigator.of(context).pushAndRemoveUntil(
                        MaterialPageRoute(
                            builder: (_) => const HomeDashboardScreen()),
                        (route) => false,
                      );
                    },
                    child: const Text(
                      'Transaksi Baru',
                      style: TextStyle(
                          color: Colors.white,
                          fontWeight: FontWeight.w700,
                          fontSize: 16),
                    ),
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

class _ReceiptRow extends StatelessWidget {
  final String label;
  final String value;
  final bool highlight;

  const _ReceiptRow({
    required this.label,
    required this.value,
    this.highlight = false,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Flexible(
          child: Text(
            label,
            style: TextStyle(
              color: highlight
                  ? AppConstants.textPrimary
                  : AppConstants.textSecondary,
              fontWeight:
                  highlight ? FontWeight.w700 : FontWeight.w400,
              fontSize: highlight ? 15 : 13,
            ),
            overflow: TextOverflow.ellipsis,
          ),
        ),
        const SizedBox(width: 8),
        Text(
          value,
          style: TextStyle(
            color:
                highlight ? AppConstants.primary : AppConstants.textPrimary,
            fontWeight: highlight ? FontWeight.w800 : FontWeight.w600,
            fontSize: highlight ? 16 : 13,
          ),
        ),
      ],
    );
  }
}
