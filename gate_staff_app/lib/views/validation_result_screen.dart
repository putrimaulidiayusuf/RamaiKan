// ignore_for_file: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../core/ramainkan_theme.dart';
import '../models/validation_result.dart';

class ValidationResultScreen extends StatelessWidget {
  final ValidationResult result;

  const ValidationResultScreen({super.key, required this.result});

  @override
  Widget build(BuildContext context) {
    final status = result.statusCategory;
    final isDark = Theme.of(context).brightness == Brightness.dark;

    Color themeColor;
    IconData iconData;
    String headerTitle;
    String headerSubtitle;

    if (status == 'ACCESS_GRANTED') {
      themeColor = const Color(0xFF10B981); // Emerald
      iconData = Icons.check_circle_rounded;
      headerTitle = 'ACCESS GRANTED';
      headerSubtitle = 'Tiket Valid! Silakan Persilakan Pengunjung Masuk.';
    } else if (status == 'ALREADY_USED') {
      themeColor = const Color(0xFFF59E0B); // Amber
      iconData = Icons.warning_amber_rounded;
      headerTitle = 'ALREADY USED';
      headerSubtitle = 'Tiket Sudah Dipakai Sebelumnya!';
    } else if (status == 'WRONG_EVENT') {
      themeColor = const Color(0xFF8B5CF6); // Violet / Purple
      iconData = Icons.wrong_location_rounded;
      headerTitle = 'WRONG EVENT';
      headerSubtitle = 'Tiket Terdaftar di Acara Lain!';
    } else {
      themeColor = const Color(0xFFEF4444); // Red
      iconData = Icons.cancel_rounded;
      headerTitle = 'ACCESS DENIED';
      headerSubtitle = 'Tiket Tidak Valid / Akses Ditolak!';
    }

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: RamaiKanBackground(
        isDark: isDark,
        child: SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(24.0),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Spacer(),

                // Result Badge Glass Card with Glowing Shadow
                GlassCard(
                  borderRadius: 32,
                  blurSigma: 20,
                  customBgColor: themeColor.withAlpha(isDark ? 35 : 25),
                  customBorderColor: themeColor.withAlpha(160),
                  borderWidth: 1.8,
                  customShadows: [
                    BoxShadow(
                      color: themeColor.withAlpha(isDark ? 60 : 35),
                      blurRadius: 28,
                      offset: const Offset(0, 8),
                    ),
                  ],
                  padding: const EdgeInsets.all(28),
                  child: Column(
                    children: [
                      Container(
                        width: 96,
                        height: 96,
                        decoration: BoxDecoration(
                          color: themeColor.withAlpha(isDark ? 40 : 30),
                          shape: BoxShape.circle,
                          boxShadow: [
                            BoxShadow(
                              color: themeColor.withAlpha(60),
                              blurRadius: 20,
                              spreadRadius: 2,
                            ),
                          ],
                        ),
                        child: Icon(iconData, size: 68, color: themeColor),
                      ),
                      const SizedBox(height: 18),
                      Text(
                        headerTitle,
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 26,
                          fontWeight: FontWeight.w900,
                          color: themeColor,
                          letterSpacing: 1.2,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        headerSubtitle,
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 14,
                          color: RamaiKanTheme.textPrimary(isDark),
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      if (result.isOfflineResult) ...[
                        const SizedBox(height: 12),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 5),
                          decoration: BoxDecoration(
                            color: Colors.amber.withAlpha(isDark ? 45 : 35),
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(color: Colors.amber.withAlpha(120)),
                          ),
                          child: const Text(
                            '⚡ Tervalidasi Secara Luring (Mode SQLite Offline)',
                            style: TextStyle(color: Colors.amber, fontSize: 11, fontWeight: FontWeight.bold),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),

                const SizedBox(height: 24),

                // Details Glass Card
                GlassCard(
                  borderRadius: 24,
                  padding: const EdgeInsets.all(20),
                  child: Column(
                    children: [
                      _buildRow(
                        context,
                        'Kode Tiket',
                        result.ticketCode,
                        isMonospace: true,
                        valueColor: RamaiKanTheme.coral,
                      ),
                      Divider(color: RamaiKanTheme.border(isDark).withAlpha(100), height: 20),
                      _buildRow(
                        context,
                        'Waktu Validasi',
                        '${DateFormat('dd MMMM yyyy, HH:mm:ss').format(result.validationTime)} WIB',
                      ),
                      Divider(color: RamaiKanTheme.border(isDark).withAlpha(100), height: 20),
                      _buildRow(
                        context,
                        'Gate Pintu',
                        result.gateName,
                      ),
                      if (result.errorReason != null && result.errorReason!.isNotEmpty) ...[
                        Divider(color: RamaiKanTheme.border(isDark).withAlpha(100), height: 20),
                        _buildRow(
                          context,
                          'Alasan Penolakan',
                          result.errorReason!,
                          valueColor: Colors.redAccent,
                        ),
                      ],
                    ],
                  ),
                ),

                const Spacer(),

                // Next Scan Button
                RamaiKanGradientButton(
                  height: 56,
                  borderRadius: 18,
                  icon: Icons.qr_code_scanner_rounded,
                  text: 'SCAN TIKET BERIKUTNYA',
                  onPressed: () => Navigator.pop(context),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildRow(
    BuildContext context,
    String label,
    String value, {
    Color? valueColor,
    bool isMonospace = false,
  }) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final defValColor = RamaiKanTheme.textPrimary(isDark);

    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(
          label,
          style: TextStyle(
            color: RamaiKanTheme.textSecondary(isDark),
            fontSize: 12,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Text(
            value,
            textAlign: TextAlign.end,
            style: TextStyle(
              color: valueColor ?? defValColor,
              fontSize: 13,
              fontFamily: isMonospace ? 'monospace' : null,
              fontWeight: FontWeight.bold,
              letterSpacing: isMonospace ? 1.0 : 0.0,
            ),
          ),
        ),
      ],
    );
  }
}
