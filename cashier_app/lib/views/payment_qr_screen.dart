import 'dart:async';
// ignore_for_file: deprecated_member_use, use_null_aware_elements

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:intl/intl.dart';
import 'package:qr_flutter/qr_flutter.dart';
import '../core/constants.dart';
import '../models/pos_order.dart';
import '../services/pos_service.dart';
import 'transaction_success_screen.dart';

class PaymentQrScreen extends StatefulWidget {
  final PosOrder order;

  const PaymentQrScreen({super.key, required this.order});

  @override
  State<PaymentQrScreen> createState() => _PaymentQrScreenState();
}

class _PaymentQrScreenState extends State<PaymentQrScreen>
    with SingleTickerProviderStateMixin {
  final _posService = PosService();
  late PosOrder _order;
  Timer? _pollTimer;
  int _pollCount = 0;
  bool _cancelled = false;
  late AnimationController _pulseController;
  late Animation<double> _pulseAnim;

  @override
  void initState() {
    super.initState();
    _order = widget.order;
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 1),
    )..repeat(reverse: true);
    _pulseAnim = Tween(begin: 0.95, end: 1.05).animate(
      CurvedAnimation(parent: _pulseController, curve: Curves.easeInOut),
    );
    _startPolling();
  }

  void _startPolling() {
    _pollTimer = Timer.periodic(AppConstants.paymentPollingInterval, (_) async {
      if (_cancelled) return;
      _pollCount++;
      try {
        final updated = await _posService.getOrder(_order.id);
        if (!mounted) return;
        if (updated.isCompleted) {
          _pollTimer?.cancel();
          Navigator.of(context).pushReplacement(
            MaterialPageRoute(
              builder: (_) => TransactionSuccessScreen(order: updated),
            ),
          );
        } else if (updated.isCancelled ||
            _pollCount >= AppConstants.paymentPollingMaxAttempts) {
          _pollTimer?.cancel();
          if (mounted) setState(() => _order = updated);
        } else {
          if (mounted) setState(() => _order = updated);
        }
      } catch (_) {
        // Silently ignore polling errors and retry next cycle
      }
    });
  }

  Future<void> _cancelOrder() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        backgroundColor: AppConstants.surfaceCard,
        title: const Text('Batalkan Pesanan?',
            style: TextStyle(color: AppConstants.textPrimary)),
        content: const Text('Pesanan akan dibatalkan dan QR tidak berlaku lagi.',
            style: TextStyle(color: AppConstants.textSecondary)),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Tidak'),
          ),
          ElevatedButton(
            style:
                ElevatedButton.styleFrom(backgroundColor: AppConstants.error),
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Ya, Batalkan',
                style: TextStyle(color: Colors.white)),
          ),
        ],
      ),
    );
    if (confirmed == true) {
      _pollTimer?.cancel();
      _cancelled = true;
      if (mounted) Navigator.of(context).pop();
    }
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    _pulseController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final currency =
        NumberFormat.currency(locale: 'id_ID', symbol: 'Rp ', decimalDigits: 0);
    final isExpiredOrCancelled = _order.isCancelled;
    final remaining = _order.expiresAt != null
        ? _order.expiresAt!.difference(DateTime.now())
        : null;

    return Scaffold(
      backgroundColor: AppConstants.surface,
      appBar: AppBar(
        backgroundColor: AppConstants.surfaceCard,
        title: const Text('Konfirmasi Pembayaran',
            style: TextStyle(
                color: AppConstants.textPrimary, fontWeight: FontWeight.w700)),
        automaticallyImplyLeading: false,
        elevation: 0,
        actions: [
          IconButton(
            onPressed: _cancelOrder,
            icon: const Icon(Icons.close_rounded, color: AppConstants.error),
          ),
        ],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Column(
          children: [
            // Order number
            Container(
              padding:
                  const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              decoration: BoxDecoration(
                color: AppConstants.surfaceCard,
                borderRadius: BorderRadius.circular(30),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(Icons.receipt_long_rounded,
                      color: AppConstants.textSecondary, size: 16),
                  const SizedBox(width: 6),
                  Text(
                    'Pesanan #${_order.orderNumber}',
                    style: const TextStyle(
                        color: AppConstants.textSecondary, fontSize: 13),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 20),

            // QR Code
            if (!isExpiredOrCancelled) ...[
              AnimatedBuilder(
                animation: _pulseAnim,
                builder: (_, child) => Transform.scale(
                  scale: _pulseAnim.value,
                  child: child,
                ),
                child: Container(
                  padding: const EdgeInsets.all(20),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(24),
                    boxShadow: [
                      BoxShadow(
                        color: AppConstants.primary.withOpacity(0.3),
                        blurRadius: 30,
                        offset: const Offset(0, 8),
                      ),
                    ],
                  ),
                  child: QrImageView(
                    data: _order.paymentQrPayload,
                    version: QrVersions.auto,
                    size: 220,
                    backgroundColor: Colors.white,
                  ),
                ),
              ),
              const SizedBox(height: 16),
              Text(
                'Tunjukkan QR ini kepada pengunjung',
                style: const TextStyle(
                    color: AppConstants.textSecondary, fontSize: 13),
                textAlign: TextAlign.center,
              ),
            ] else ...[
              Container(
                padding: const EdgeInsets.all(32),
                decoration: BoxDecoration(
                  color: AppConstants.error.withOpacity(0.1),
                  borderRadius: BorderRadius.circular(24),
                ),
                child: Column(
                  children: [
                    const Icon(Icons.qr_code_2_rounded,
                        color: AppConstants.error, size: 80),
                    const SizedBox(height: 12),
                    Text(
                      _order.status == 'EXPIRED'
                          ? 'QR Kedaluwarsa'
                          : 'Pesanan Dibatalkan',
                      style: const TextStyle(
                          color: AppConstants.error,
                          fontWeight: FontWeight.w700,
                          fontSize: 16),
                    ),
                  ],
                ),
              ),
            ],

            const SizedBox(height: 20),

            // Payment reference
            GestureDetector(
              onTap: () {
                Clipboard.setData(
                    ClipboardData(text: _order.paymentReference));
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text('Payment Reference disalin!'),
                    backgroundColor: AppConstants.success,
                  ),
                );
              },
              child: Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: AppConstants.surfaceCard,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                      color: AppConstants.surfaceElevated),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.tag_rounded,
                        color: AppConstants.textMuted, size: 18),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('Payment Reference',
                              style: TextStyle(
                                  color: AppConstants.textMuted,
                                  fontSize: 11)),
                          Text(
                            _order.paymentReference,
                            style: const TextStyle(
                              color: AppConstants.textPrimary,
                              fontWeight: FontWeight.w600,
                              fontSize: 13,
                              letterSpacing: 0.5,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const Icon(Icons.copy_rounded,
                        color: AppConstants.textMuted, size: 18),
                  ],
                ),
              ),
            ),

            const SizedBox(height: 12),

            // Total
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: AppConstants.surfaceCard,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text('Total',
                      style: TextStyle(color: AppConstants.textSecondary)),
                  Text(
                    currency.format(_order.totalAmount),
                    style: const TextStyle(
                      color: AppConstants.primary,
                      fontWeight: FontWeight.w800,
                      fontSize: 18,
                    ),
                  ),
                ],
              ),
            ),

            if (remaining != null && !isExpiredOrCancelled) ...[
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.symmetric(
                    horizontal: 16, vertical: 10),
                decoration: BoxDecoration(
                  color: AppConstants.warning.withOpacity(0.1),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    const Icon(Icons.timer_outlined,
                        color: AppConstants.warning, size: 18),
                    const SizedBox(width: 8),
                    Text(
                      'Berlaku ~${remaining.inMinutes} menit lagi',
                      style: const TextStyle(
                          color: AppConstants.warning, fontSize: 13),
                    ),
                  ],
                ),
              ),
            ],

            const SizedBox(height: 16),
            if (!isExpiredOrCancelled)
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const SizedBox(
                    width: 14,
                    height: 14,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      valueColor: AlwaysStoppedAnimation<Color>(
                          AppConstants.primary),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Text(
                    'Menunggu konfirmasi pembayaran…',
                    style: const TextStyle(
                        color: AppConstants.textMuted, fontSize: 12),
                  ),
                ],
              ),

            const SizedBox(height: 24),

            if (isExpiredOrCancelled)
              ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppConstants.primary,
                  minimumSize: const Size(double.infinity, 50),
                  shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14)),
                ),
                onPressed: () =>
                    Navigator.of(context).popUntil((r) => r.isFirst),
                child: const Text('Kembali ke Beranda',
                    style: TextStyle(color: Colors.white)),
              ),
          ],
        ),
      ),
    );
  }
}
