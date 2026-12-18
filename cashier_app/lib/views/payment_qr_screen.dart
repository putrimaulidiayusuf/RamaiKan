// ignore_for_file: deprecated_member_use, use_null_aware_elements
import 'dart:async';
import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:intl/intl.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/ramainkan_theme.dart';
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
  bool _isSimulating = false;
  bool _isSyncing = false;
  late AnimationController _pulseController;
  late Animation<double> _pulseAnim;

  String get _qrPayload {
    if (_order.paymentUrl != null && _order.paymentUrl!.isNotEmpty) {
      return _order.paymentUrl!;
    }
    if (_order.paymentQrPayload.isNotEmpty) {
      return _order.paymentQrPayload;
    }
    return _order.paymentReference;
  }

  void _goToSuccess(PosOrder completedOrder) {
    _pollTimer?.cancel();
    if (!mounted) return;
    Navigator.of(context).pushReplacement(
      MaterialPageRoute(
        builder: (_) => TransactionSuccessScreen(
          order: completedOrder,
          paymentMethod: completedOrder.displayPaymentMethod,
        ),
      ),
    );
  }

  Future<void> _openMidtransPage() async {
    final url = _order.paymentUrl;
    if (url == null || url.isEmpty) return;
    final uri = Uri.tryParse(url);
    if (uri == null) return;
    final launched = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!launched && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Tidak dapat membuka browser pembayaran Midtrans.'),
          backgroundColor: Color(0xFFEF4444),
        ),
      );
    }
  }

  Future<void> _syncMidtransStatus({bool manual = true}) async {
    if (_isSyncing) return;
    if (manual) setState(() => _isSyncing = true);
    try {
      final updated = _order.hasMidtrans
          ? await _posService.syncPayment(_order.id)
          : await _posService.getOrder(_order.id);
      if (!mounted) return;
      if (updated.isCompleted) {
        _goToSuccess(updated);
        return;
      }
      setState(() => _order = updated);
      if (updated.isCancelled) {
        _pollTimer?.cancel();
      } else if (manual) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Pembayaran Midtrans masih menunggu (PENDING).'),
          ),
        );
      }
    } catch (e) {
      if (manual && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Gagal mengecek status Midtrans: $e'),
            backgroundColor: const Color(0xFFEF4444),
          ),
        );
      }
    } finally {
      if (manual && mounted) setState(() => _isSyncing = false);
    }
  }

  Future<void> _simulatePayment() async {
    if (_isSimulating) return;
    setState(() => _isSimulating = true);
    try {
      final updated = await _posService.confirmPayment(_order.id);
      _goToSuccess(updated);
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Simulasi bayar gagal: $e'),
          backgroundColor: const Color(0xFFEF4444),
        ),
      );
    } finally {
      if (mounted) setState(() => _isSimulating = false);
    }
  }

  @override
  void initState() {
    super.initState();
    _order = widget.order;
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 1),
    )..repeat(reverse: true);
    _pulseAnim = Tween(begin: 0.96, end: 1.03).animate(
      CurvedAnimation(parent: _pulseController, curve: Curves.easeInOut),
    );
    _startPolling();
  }

  void _startPolling() {
    _pollTimer = Timer.periodic(const Duration(seconds: 3), (_) async {
      if (_cancelled) return;
      _pollCount++;
      try {
        final updated = _order.hasMidtrans
            ? await _posService.syncPayment(_order.id)
            : await _posService.getOrder(_order.id);
        if (!mounted) return;
        if (updated.isCompleted) {
          _goToSuccess(updated);
        } else if (updated.isCancelled || _pollCount >= 60) {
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
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        backgroundColor: RamaiKanTheme.card(isDark),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
        title: Text(
          'Batalkan Pesanan?',
          style: TextStyle(color: RamaiKanTheme.textPrimary(isDark), fontWeight: FontWeight.bold),
        ),
        content: Text(
          'Pesanan akan dibatalkan dan QR Code tidak lagi dapat diproses.',
          style: TextStyle(color: RamaiKanTheme.textSecondary(isDark)),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text('Tidak', style: TextStyle(color: RamaiKanTheme.textMuted(isDark))),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFFEF4444),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
            ),
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Ya, Batalkan', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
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
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final textPrimary = RamaiKanTheme.textPrimary(isDark);
    final textSecondary = RamaiKanTheme.textSecondary(isDark);
    final textMuted = RamaiKanTheme.textMuted(isDark);
    const coral = RamaiKanTheme.coral;

    final currency =
        NumberFormat.currency(locale: 'id_ID', symbol: 'Rp ', decimalDigits: 0);
    final isExpiredOrCancelled = _order.isCancelled;
    final remaining = _order.expiresAt != null
        ? _order.expiresAt!.difference(DateTime.now())
        : null;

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
              title: Text(
                _order.hasMidtrans ? 'Pembayaran Midtrans' : 'Konfirmasi Pembayaran QR',
                style: TextStyle(
                  color: textPrimary,
                  fontWeight: FontWeight.w900,
                  fontSize: 17,
                ),
              ),
              automaticallyImplyLeading: false,
              actions: [
                IconButton(
                  onPressed: _cancelOrder,
                  icon: const Icon(Icons.close_rounded, color: Color(0xFFEF4444)),
                  tooltip: 'Tutup / Batalkan',
                ),
              ],
            ),
          ),
        ),
      ),
      body: RamaiKanBackground(
        isDark: isDark,
        child: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(20),
            child: Column(
              children: [
                // Order Number Pill
                GlassContainer(
                  borderRadius: 20,
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.receipt_long_rounded, color: textSecondary, size: 16),
                      const SizedBox(width: 8),
                      Text(
                        'Pesanan #${_order.orderNumber}',
                        style: TextStyle(
                          color: textPrimary,
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 20),

                // QR Code Glass Container
                if (!isExpiredOrCancelled) ...[
                  AnimatedBuilder(
                    animation: _pulseAnim,
                    builder: (_, child) => Transform.scale(
                      scale: _pulseAnim.value,
                      child: child,
                    ),
                    child: GlassCard(
                      borderRadius: 28,
                      blurSigma: 18,
                      padding: const EdgeInsets.all(22),
                      customBorderColor: coral.withAlpha(160),
                      customShadows: [
                        BoxShadow(
                          color: coral.withAlpha(isDark ? 60 : 35),
                          blurRadius: 32,
                          offset: const Offset(0, 10),
                        ),
                      ],
                      child: Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: QrImageView(
                          data: _qrPayload,
                          version: QrVersions.auto,
                          size: 210,
                          backgroundColor: Colors.white,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 18),
                  Text(
                    _order.hasMidtrans
                        ? 'Scan QR dengan HP pembeli atau buka halaman Midtrans Snap di bawah'
                        : 'Tunjukkan Dynamic QR Code ini ke layar pengunjung',
                    style: TextStyle(color: textSecondary, fontSize: 13, fontWeight: FontWeight.w600),
                    textAlign: TextAlign.center,
                  ),
                ] else ...[
                  GlassCard(
                    borderRadius: 28,
                    padding: const EdgeInsets.all(32),
                    customBgColor: const Color(0xFFEF4444).withAlpha(30),
                    customBorderColor: const Color(0xFFEF4444).withAlpha(140),
                    child: Column(
                      children: [
                        const Icon(Icons.qr_code_2_rounded, color: Color(0xFFEF4444), size: 76),
                        const SizedBox(height: 14),
                        Text(
                          _order.status == 'EXPIRED' ? 'QR Kedaluwarsa' : 'Pesanan Dibatalkan',
                          style: const TextStyle(
                            color: Color(0xFFEF4444),
                            fontWeight: FontWeight.w900,
                            fontSize: 18,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],

                const SizedBox(height: 20),

                // Payment Reference Glass Card with Tap to Copy
                GlassCard(
                  borderRadius: 18,
                  padding: const EdgeInsets.all(14),
                  onTap: () {
                    Clipboard.setData(ClipboardData(text: _order.paymentReference));
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(
                        content: Text('Payment Reference disalin ke clipboard!'),
                        backgroundColor: Color(0xFF10B981),
                      ),
                    );
                  },
                  child: Row(
                    children: [
                      const Icon(Icons.tag_rounded, color: coral, size: 20),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('Payment Reference', style: TextStyle(color: textMuted, fontSize: 11)),
                            Text(
                              _order.paymentReference,
                              style: TextStyle(
                                color: textPrimary,
                                fontWeight: FontWeight.w800,
                                fontSize: 13,
                                letterSpacing: 0.5,
                              ),
                            ),
                          ],
                        ),
                      ),
                      Icon(Icons.copy_rounded, color: textMuted, size: 18),
                    ],
                  ),
                ),

                const SizedBox(height: 14),

                // Total Amount Glass Card
                GlassCard(
                  borderRadius: 18,
                  padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 16),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text('Total Pembayaran', style: TextStyle(color: textSecondary, fontSize: 14, fontWeight: FontWeight.w600)),
                      Text(
                        currency.format(_order.totalAmount),
                        style: const TextStyle(
                          color: coral,
                          fontWeight: FontWeight.w900,
                          fontSize: 20,
                          letterSpacing: -0.3,
                        ),
                      ),
                    ],
                  ),
                ),

                if (remaining != null && !isExpiredOrCancelled) ...[
                  const SizedBox(height: 14),
                  GlassContainer(
                    borderRadius: 14,
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                    color: const Color(0xFFF59E0B).withAlpha(isDark ? 30 : 20),
                    borderColor: const Color(0xFFF59E0B).withAlpha(100),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const Icon(Icons.timer_outlined, color: Color(0xFFF59E0B), size: 18),
                        const SizedBox(width: 8),
                        Text(
                          'Berlaku ~${remaining.inMinutes} menit lagi',
                          style: const TextStyle(color: Color(0xFFF59E0B), fontSize: 13, fontWeight: FontWeight.bold),
                        ),
                      ],
                    ),
                  ),
                ],

                const SizedBox(height: 20),
                if (!isExpiredOrCancelled) ...[
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const SizedBox(
                        width: 14,
                        height: 14,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          valueColor: AlwaysStoppedAnimation<Color>(coral),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Flexible(
                        child: Text(
                          _order.hasMidtrans
                              ? 'Menunggu pembayaran Midtrans selesai…'
                              : 'Menunggu konfirmasi pembayaran pembeli…',
                          style: TextStyle(color: textMuted, fontSize: 12, fontWeight: FontWeight.w600),
                        ),
                      ),
                    ],
                  ),
                  if (_order.hasMidtrans) ...[
                    const SizedBox(height: 16),
                    RamaiKanGradientButton(
                      text: 'Buka Halaman Bayar Midtrans',
                      icon: Icons.open_in_new_rounded,
                      onPressed: _openMidtransPage,
                    ),
                    const SizedBox(height: 10),
                    SizedBox(
                      width: double.infinity,
                      height: 48,
                      child: OutlinedButton.icon(
                        style: OutlinedButton.styleFrom(
                          foregroundColor: coral,
                          side: BorderSide(color: coral.withAlpha(140)),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                        ),
                        onPressed: _isSyncing ? null : () => _syncMidtransStatus(manual: true),
                        icon: _isSyncing
                            ? const SizedBox(
                                width: 16,
                                height: 16,
                                child: CircularProgressIndicator(strokeWidth: 2),
                              )
                            : const Icon(Icons.sync_rounded, size: 18),
                        label: Text(
                          _isSyncing ? 'Mengecek Status…' : 'Cek Status Midtrans Sekarang',
                          style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13),
                        ),
                      ),
                    ),
                  ],
                  const SizedBox(height: 10),
                  SizedBox(
                    width: double.infinity,
                    height: 46,
                    child: TextButton.icon(
                      onPressed: _isSimulating ? null : _simulatePayment,
                      icon: const Icon(Icons.bolt_rounded, size: 18, color: Color(0xFFF59E0B)),
                      label: Text(
                        _isSimulating ? 'Memproses Simulasi…' : '⚡ Simulasi Bayar Lunas (Demo)',
                        style: TextStyle(
                          color: textSecondary,
                          fontWeight: FontWeight.w700,
                          fontSize: 12,
                        ),
                      ),
                    ),
                  ),
                ],

                const SizedBox(height: 24),

                if (isExpiredOrCancelled)
                  RamaiKanGradientButton(
                    text: 'Kembali ke Beranda Kasir',
                    icon: Icons.home_rounded,
                    onPressed: () => Navigator.of(context).popUntil((r) => r.isFirst),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
