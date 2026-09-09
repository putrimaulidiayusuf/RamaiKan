import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../models/validation_result.dart';

class ValidationResultScreen extends StatelessWidget {
  final ValidationResult result;

  const ValidationResultScreen({super.key, required this.result});

  @override
  Widget build(BuildContext context) {
    final status = result.statusCategory;

    Color themeColor;
    IconData iconData;
    String headerTitle;
    String headerSubtitle;

    if (status == 'ACCESS_GRANTED') {
      themeColor = Colors.green;
      iconData = Icons.check_circle_rounded;
      headerTitle = 'ACCESS GRANTED';
      headerSubtitle = 'Tiket Valid! Silakan Persilakan Pengunjung Masuk.';
    } else if (status == 'ALREADY_USED') {
      themeColor = Colors.amber;
      iconData = Icons.warning_amber_rounded;
      headerTitle = 'ALREADY USED';
      headerSubtitle = 'Tiket Sudah Dipakai Sebelumnya!';
    } else {
      themeColor = Colors.red;
      iconData = Icons.cancel_rounded;
      headerTitle = 'ACCESS DENIED';
      headerSubtitle = 'Tiket Tidak Valid / Akses Ditolak!';
    }

    return Scaffold(
      backgroundColor: const Color(0xFF140A0C),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24.0),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Spacer(),

              // Result Badge Container
              Container(
                padding: const EdgeInsets.all(32),
                decoration: BoxDecoration(
                  color: themeColor.withAlpha(31),
                  borderRadius: BorderRadius.circular(32),
                  border: Border.all(color: themeColor, width: 2),
                ),
                child: Column(
                  children: [
                    Icon(iconData, size: 88, color: themeColor),
                    const SizedBox(height: 20),
                    Text(
                      headerTitle,
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 28,
                        fontWeight: FontWeight.w900,
                        color: themeColor,
                        letterSpacing: 1.2,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      headerSubtitle,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        fontSize: 14,
                        color: Colors.white,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    if (result.isOfflineResult) ...[
                      const SizedBox(height: 12),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                        decoration: BoxDecoration(
                          color: Colors.amber.withAlpha(51),
                          borderRadius: BorderRadius.circular(12),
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

              const SizedBox(height: 28),

              // Detail Details Card
              Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: const Color(0xFF1F1013),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: Colors.white10),
                ),
                child: Column(
                  children: [
                    _buildRow('Kode Tiket', result.ticketCode),
                    const Divider(color: Colors.white10, height: 20),
                    _buildRow('Waktu Validasi', DateFormat('dd MMM yyyy, HH:mm:ss').format(result.validationTime)),
                    const Divider(color: Colors.white10, height: 20),
                    _buildRow('Gate Pintu', result.gateName),
                    if (result.errorReason != null && result.errorReason!.isNotEmpty) ...[
                      const Divider(color: Colors.white10, height: 20),
                      _buildRow('Alasan Penolakan', result.errorReason!, valueColor: Colors.redAccent),
                    ],
                  ],
                ),
              ),

              const Spacer(),

              // Next Scan Button
              ElevatedButton.icon(
                onPressed: () => Navigator.pop(context),
                icon: const Icon(Icons.qr_code_scanner, color: Colors.white),
                label: const Text(
                  'SCAN TIKET BERIKUTNYA',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: Colors.white),
                ),
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFFEC5B13),
                  padding: const EdgeInsets.symmetric(vertical: 18),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildRow(String label, String value, {Color valueColor = Colors.white}) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(label, style: const TextStyle(color: Color(0xFFCBB59D), fontSize: 12)),
        const SizedBox(width: 12),
        Expanded(
          child: Text(
            value,
            textAlign: TextAlign.end,
            style: TextStyle(color: valueColor, fontSize: 13, fontWeight: FontWeight.bold),
          ),
        ),
      ],
    );
  }
}
