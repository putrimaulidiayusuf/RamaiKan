// ignore_for_file: deprecated_member_use, use_null_aware_elements
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../core/ramainkan_theme.dart';
import '../models/pos_order.dart';
import 'home_dashboard_screen.dart';

class TransactionSuccessScreen extends StatefulWidget {
  final PosOrder order;
  final String paymentMethod;
  final double? cashGiven;
  final double? changeAmount;

  const TransactionSuccessScreen({
    super.key,
    required this.order,
    this.paymentMethod = 'Tunai (Cash)',
    this.cashGiven,
    this.changeAmount,
  });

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
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final textPrimary = RamaiKanTheme.textPrimary(isDark);
    final textSecondary = RamaiKanTheme.textSecondary(isDark);
    const emerald = Color(0xFF10B981);

    final currency =
        NumberFormat.currency(locale: 'id_ID', symbol: 'Rp ', decimalDigits: 0);
    final dateStr = DateFormat('dd MMM yyyy, HH:mm', 'id')
        .format(widget.order.createdAt.toLocal());

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: RamaiKanBackground(
        isDark: isDark,
        child: SafeArea(
          child: FadeTransition(
            opacity: _fadeAnim,
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                children: [
                  const Spacer(),

                  // Success Animated Icon with Glowing Ring
                  ScaleTransition(
                    scale: _scaleAnim,
                    child: Container(
                      width: 110,
                      height: 110,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        gradient: const RadialGradient(
                          colors: [
                            Color(0xFF34D399),
                            Color(0xFF059669),
                          ],
                        ),
                        boxShadow: [
                          BoxShadow(
                            color: emerald.withAlpha(isDark ? 100 : 70),
                            blurRadius: 32,
                            offset: const Offset(0, 8),
                          ),
                        ],
                      ),
                      child: const Icon(Icons.check_rounded, color: Colors.white, size: 64),
                    ),
                  ),
                  const SizedBox(height: 22),
                  Text(
                    'Pembayaran Berhasil!',
                    style: TextStyle(
                      color: textPrimary,
                      fontSize: 24,
                      fontWeight: FontWeight.w900,
                      letterSpacing: -0.3,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Pesanan #${widget.order.orderNumber} telah sukses dibayar.',
                    style: TextStyle(color: textSecondary, fontSize: 13, fontWeight: FontWeight.w500),
                    textAlign: TextAlign.center,
                  ),

                  const SizedBox(height: 28),

                  // Order Details Glass Card
                  GlassCard(
                    borderRadius: 24,
                    blurSigma: 18,
                    customBorderColor: emerald.withAlpha(140),
                    padding: const EdgeInsets.all(20),
                    child: Column(
                      children: [
                        _ReceiptRow(
                          label: 'No. Pesanan',
                          value: '#${widget.order.orderNumber}',
                          isDark: isDark,
                          isMonospace: true,
                        ),
                        _ReceiptRow(
                          label: 'Metode Pembayaran',
                          value: widget.paymentMethod,
                          isDark: isDark,
                        ),
                        Divider(color: RamaiKanTheme.border(isDark).withAlpha(100), height: 16),
                        ...widget.order.items.map((item) => Padding(
                              padding: const EdgeInsets.symmetric(vertical: 3),
                              child: _ReceiptRow(
                                label: '${item.quantity}× ${item.productName}',
                                value: currency.format(item.subtotal),
                                isDark: isDark,
                              ),
                            )),
                        Divider(color: RamaiKanTheme.border(isDark).withAlpha(100), height: 16),
                        _ReceiptRow(
                          label: 'TOTAL BELANJA',
                          value: currency.format(widget.order.totalAmount),
                          highlight: true,
                          isDark: isDark,
                        ),
                        if (widget.cashGiven != null && widget.cashGiven! > 0) ...[
                          const SizedBox(height: 6),
                          _ReceiptRow(
                            label: 'Uang Diterima',
                            value: currency.format(widget.cashGiven!),
                            isDark: isDark,
                          ),
                          const SizedBox(height: 4),
                          _ReceiptRow(
                            label: 'Kembalian',
                            value: currency.format(widget.changeAmount ?? 0),
                            isDark: isDark,
                          ),
                        ],
                        const SizedBox(height: 8),
                        _ReceiptRow(
                          label: 'Waktu Transaksi',
                          value: '$dateStr WIB',
                          isDark: isDark,
                        ),
                      ],
                    ),
                  ),

                  const Spacer(),

                  // New Transaction Button
                  RamaiKanGradientButton(
                    height: 56,
                    borderRadius: 18,
                    icon: Icons.add_circle_outline_rounded,
                    text: 'Transaksi Kasir Baru',
                    onPressed: () {
                      Navigator.of(context).pushAndRemoveUntil(
                        MaterialPageRoute(
                            builder: (_) => const HomeDashboardScreen()),
                        (route) => false,
                      );
                    },
                  ),
                ],
              ),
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
  final bool isDark;
  final bool isMonospace;

  const _ReceiptRow({
    required this.label,
    required this.value,
    this.highlight = false,
    required this.isDark,
    this.isMonospace = false,
  });

  @override
  Widget build(BuildContext context) {
    final textPrimary = RamaiKanTheme.textPrimary(isDark);
    final textSecondary = RamaiKanTheme.textSecondary(isDark);

    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Flexible(
          child: Text(
            label,
            style: TextStyle(
              color: highlight ? textPrimary : textSecondary,
              fontWeight: highlight ? FontWeight.w800 : FontWeight.w500,
              fontSize: highlight ? 14 : 12,
            ),
            overflow: TextOverflow.ellipsis,
          ),
        ),
        const SizedBox(width: 8),
        Text(
          value,
          style: TextStyle(
            color: highlight ? const Color(0xFF10B981) : textPrimary,
            fontWeight: highlight ? FontWeight.w900 : FontWeight.w700,
            fontSize: highlight ? 18 : 13,
            fontFamily: isMonospace ? 'monospace' : null,
          ),
        ),
      ],
    );
  }
}
