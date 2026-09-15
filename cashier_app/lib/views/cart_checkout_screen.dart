// ignore_for_file: deprecated_member_use, use_null_aware_elements
import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:uuid/uuid.dart';
import '../core/ramainkan_theme.dart';
import '../models/cart_item.dart';
import '../services/pos_service.dart';
import 'payment_qr_screen.dart';

class CartCheckoutScreen extends StatefulWidget {
  final List<CartItem> cartItems;

  const CartCheckoutScreen({super.key, required this.cartItems});

  @override
  State<CartCheckoutScreen> createState() => _CartCheckoutScreenState();
}

class _CartCheckoutScreenState extends State<CartCheckoutScreen> {
  final _posService = PosService();
  bool _loading = false;
  String? _error;

  double get _total =>
      widget.cartItems.fold(0.0, (sum, i) => sum + i.subtotal);

  Future<void> _placeOrder() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final idempotencyKey = const Uuid().v4();
      final order = await _posService.createOrder(
        widget.cartItems,
        idempotencyKey: idempotencyKey,
      );
      if (!mounted) return;
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(builder: (_) => PaymentQrScreen(order: order)),
      );
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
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
        preferredSize: const Size.fromHeight(kToolbarHeight),
        child: ClipRRect(
          child: BackdropFilter(
            filter: ImageFilter.blur(sigmaX: 16, sigmaY: 16),
            child: AppBar(
              backgroundColor: RamaiKanTheme.card(isDark).withAlpha(isDark ? 160 : 190),
              elevation: 0,
              iconTheme: IconThemeData(color: textPrimary),
              title: Text(
                'Ringkasan Pesanan Kasir',
                style: TextStyle(
                  color: textPrimary,
                  fontWeight: FontWeight.w900,
                  fontSize: 17,
                ),
              ),
            ),
          ),
        ),
      ),
      body: RamaiKanBackground(
        isDark: isDark,
        child: SafeArea(
          child: Column(
            children: [
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.all(18),
                  children: [
                    // Item List Glass Card
                    GlassCard(
                      borderRadius: 24,
                      padding: const EdgeInsets.symmetric(vertical: 8),
                      child: Column(
                        children: widget.cartItems.map((item) {
                          return Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                            child: Row(
                              children: [
                                Container(
                                  width: 36,
                                  height: 36,
                                  decoration: BoxDecoration(
                                    color: coral.withAlpha(isDark ? 36 : 24),
                                    borderRadius: BorderRadius.circular(10),
                                    border: Border.all(color: coral.withAlpha(100)),
                                  ),
                                  child: Center(
                                    child: Text(
                                      '${item.quantity}×',
                                      style: const TextStyle(
                                        color: coral,
                                        fontWeight: FontWeight.w900,
                                        fontSize: 13,
                                      ),
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 14),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        item.product.name,
                                        style: TextStyle(
                                          color: textPrimary,
                                          fontWeight: FontWeight.w700,
                                          fontSize: 14,
                                        ),
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        currency.format(item.product.price),
                                        style: TextStyle(
                                          color: textMuted,
                                          fontSize: 12,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                Text(
                                  currency.format(item.subtotal),
                                  style: TextStyle(
                                    color: textPrimary,
                                    fontWeight: FontWeight.w800,
                                    fontSize: 14,
                                  ),
                                ),
                              ],
                            ),
                          );
                        }).toList(),
                      ),
                    ),

                    const SizedBox(height: 16),

                    // Total Glass Card
                    GlassCard(
                      borderRadius: 22,
                      padding: const EdgeInsets.all(20),
                      customBorderColor: coral.withAlpha(140),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            'Total Pesanan:',
                            style: TextStyle(
                              color: textSecondary,
                              fontSize: 14,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          Text(
                            currency.format(_total),
                            style: const TextStyle(
                              color: coral,
                              fontWeight: FontWeight.w900,
                              fontSize: 22,
                              letterSpacing: -0.3,
                            ),
                          ),
                        ],
                      ),
                    ),

                    const SizedBox(height: 14),

                    // Note Information Pill
                    GlassContainer(
                      borderRadius: 16,
                      padding: const EdgeInsets.all(14),
                      color: const Color(0xFFF59E0B).withAlpha(isDark ? 28 : 20),
                      borderColor: const Color(0xFFF59E0B).withAlpha(90),
                      child: const Row(
                        children: [
                          Icon(Icons.info_outline_rounded, color: Color(0xFFF59E0B), size: 18),
                          SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              'Total pesanan akan dikonversi ke Dynamic QR Code untuk dipindai oleh pengunjung.',
                              style: TextStyle(color: Color(0xFFF59E0B), fontSize: 12, height: 1.4),
                            ),
                          ),
                        ],
                      ),
                    ),

                    if (_error != null) ...[
                      const SizedBox(height: 14),
                      GlassCard(
                        borderRadius: 16,
                        padding: const EdgeInsets.all(14),
                        customBgColor: const Color(0xFFEF4444).withAlpha(30),
                        customBorderColor: const Color(0xFFEF4444).withAlpha(120),
                        child: Text(_error!, style: const TextStyle(color: Color(0xFFEF4444), fontSize: 13, fontWeight: FontWeight.w600)),
                      ),
                    ],
                  ],
                ),
              ),

              // Bottom Checkout Action Bar
              Padding(
                padding: const EdgeInsets.all(18),
                child: RamaiKanGradientButton(
                  height: 56,
                  borderRadius: 18,
                  icon: Icons.qr_code_rounded,
                  isLoading: _loading,
                  text: 'Buat Pesanan & Tampilkan Dynamic QR',
                  onPressed: _loading ? null : _placeOrder,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
