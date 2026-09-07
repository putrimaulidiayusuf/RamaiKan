// ignore_for_file: deprecated_member_use, use_null_aware_elements
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:uuid/uuid.dart';
import '../core/constants.dart';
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
    final currency =
        NumberFormat.currency(locale: 'id_ID', symbol: 'Rp ', decimalDigits: 0);

    return Scaffold(
      backgroundColor: AppConstants.surface,
      appBar: AppBar(
        backgroundColor: AppConstants.surfaceCard,
        title: const Text('Ringkasan Pesanan',
            style: TextStyle(
                color: AppConstants.textPrimary, fontWeight: FontWeight.w700)),
        iconTheme: const IconThemeData(color: AppConstants.textPrimary),
        elevation: 0,
      ),
      body: Column(
        children: [
          Expanded(
            child: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                // Item list
                Container(
                  decoration: BoxDecoration(
                    color: AppConstants.surfaceCard,
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: Column(
                    children: widget.cartItems.map((item) {
                      return Padding(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 16, vertical: 14),
                        child: Row(
                          children: [
                            Container(
                              width: 36,
                              height: 36,
                              decoration: BoxDecoration(
                                color: AppConstants.primary.withOpacity(0.15),
                                borderRadius: BorderRadius.circular(8),
                              ),
                              child: Center(
                                child: Text(
                                  '${item.quantity}×',
                                  style: const TextStyle(
                                    color: AppConstants.primary,
                                    fontWeight: FontWeight.w800,
                                    fontSize: 13,
                                  ),
                                ),
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    item.product.name,
                                    style: const TextStyle(
                                      color: AppConstants.textPrimary,
                                      fontWeight: FontWeight.w600,
                                      fontSize: 14,
                                    ),
                                  ),
                                  Text(
                                    currency.format(item.product.price),
                                    style: const TextStyle(
                                        color: AppConstants.textMuted,
                                        fontSize: 12),
                                  ),
                                ],
                              ),
                            ),
                            Text(
                              currency.format(item.subtotal),
                              style: const TextStyle(
                                color: AppConstants.textPrimary,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ],
                        ),
                      );
                    }).toList(),
                  ),
                ),

                const SizedBox(height: 16),

                // Total
                Container(
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(
                    color: AppConstants.surfaceCard,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                        color: AppConstants.primary.withOpacity(0.3)),
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text(
                        'Total (estimasi)',
                        style: TextStyle(
                            color: AppConstants.textSecondary, fontSize: 14),
                      ),
                      Text(
                        currency.format(_total),
                        style: const TextStyle(
                          color: AppConstants.primary,
                          fontWeight: FontWeight.w800,
                          fontSize: 20,
                        ),
                      ),
                    ],
                  ),
                ),

                const SizedBox(height: 12),

                Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: AppConstants.accent.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(
                        color: AppConstants.accent.withOpacity(0.3)),
                  ),
                  child: const Row(
                    children: [
                      Icon(Icons.info_outline_rounded,
                          color: AppConstants.accent, size: 18),
                      SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          'Total final dihitung oleh server setelah pembayaran dikonfirmasi.',
                          style: TextStyle(
                              color: AppConstants.accent, fontSize: 12),
                        ),
                      ),
                    ],
                  ),
                ),

                if (_error != null) ...[
                  const SizedBox(height: 12),
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: AppConstants.error.withOpacity(0.1),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(_error!,
                        style:
                            const TextStyle(color: AppConstants.error)),
                  ),
                ],
              ],
            ),
          ),

          // Place Order button
          Container(
            color: AppConstants.surfaceCard,
            padding: const EdgeInsets.all(16),
            child: SafeArea(
              child: ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppConstants.primary,
                  minimumSize: const Size(double.infinity, 54),
                  shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16)),
                ),
                onPressed: _loading ? null : _placeOrder,
                child: _loading
                    ? const SizedBox(
                        width: 22,
                        height: 22,
                        child: CircularProgressIndicator(
                          strokeWidth: 2.5,
                          valueColor:
                              AlwaysStoppedAnimation<Color>(Colors.white),
                        ),
                      )
                    : const Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(Icons.qr_code_rounded, color: Colors.white),
                          SizedBox(width: 10),
                          Text(
                            'Buat Pesanan & Tampilkan QR',
                            style: TextStyle(
                                color: Colors.white,
                                fontWeight: FontWeight.w700,
                                fontSize: 15),
                          ),
                        ],
                      ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
