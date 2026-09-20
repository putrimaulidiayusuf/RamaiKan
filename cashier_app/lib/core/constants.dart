import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'dart:io' show Platform;

/// Application-wide constants for the Cashier POS app.
class AppConstants {
  AppConstants._();

  // ── API ──────────────────────────────────────────────────────────────────
  static String get baseUrl {
    if (kIsWeb) {
      return 'http://127.0.0.1:8080/api/v1';
    }
    try {
      if (Platform.isAndroid) {
        return 'http://10.0.2.2:8080/api/v1';
      }
    } catch (_) {}
    return 'http://127.0.0.1:8080/api/v1';
  }

  static const Duration requestTimeout = Duration(seconds: 30);

  // ── Chatbot & Customer Service WhatsApp ──────────────────────────────────
  static const String whatsAppCSNumber = ''; // Masukkan nomor WA CS (contoh: '6281234567890')
  static const String geminiApiKey = '';     // Masukkan API Key Gemini jika ingin panggil langsung dari mobile

  // ── Chatbot & Customer Service WhatsApp ──────────────────────────────────
  static const String whatsAppCSNumber = ''; // Masukkan nomor WA CS (contoh: '6281234567890')
  static const String geminiApiKey = '';     // Masukkan API Key Gemini jika ingin panggil langsung dari mobile

  // ── SharedPreferences Keys ───────────────────────────────────────────────
  static const String tokenKey = 'cashier_jwt_token';
  static const String cashierIdKey = 'cashier_id';
  static const String cashierNameKey = 'cashier_name';
  static const String vendorNameKey = 'vendor_name';
  static const String boothIdKey = 'booth_id';
  static const String boothNameKey = 'booth_name';

  // ── App Colours (RamaiKan Brand Palette) ─────────────────────────────
  static const Color primary = Color(0xFFEC5B13);       // RamaiKan Coral
  static const Color primaryDark = Color(0xFFDC2626);   // Crimson
  static const Color accent = Color(0xFFF59E0B);        // Amber
  static const Color surface = Color(0xFF140A0C);       // Obsidian Cherry dark bg
  static const Color surfaceCard = Color(0xFF1C0D11);   // Dark Glass Card
  static const Color surfaceElevated = Color(0xFF261217); // Elevated Card
  static const Color success = Color(0xFF10B981);       // Emerald
  static const Color warning = Color(0xFFF59E0B);       // Amber
  static const Color error = Color(0xFFEF4444);         // Red
  static const Color textPrimary = Color(0xFFFFF8EB);   // Warm Ivory
  static const Color textSecondary = Color(0xFFDECBAA); // Warm Sand
  static const Color textMuted = Color(0xFF9E8474);     // Muted Sand

  // ── Order Statuses ───────────────────────────────────────────────────────
  static const String orderPending = 'PENDING_CONFIRMATION';
  static const String orderCompleted = 'COMPLETED';
  static const String orderCancelled = 'CANCELLED';
  static const String orderExpired = 'EXPIRED';

  // ── Polling ──────────────────────────────────────────────────────────────
  static const Duration paymentPollingInterval = Duration(seconds: 3);
  static const int paymentPollingMaxAttempts = 60; // 3 min total
}
