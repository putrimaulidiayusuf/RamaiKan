import 'dart:ui';

/// Application-wide constants for the Cashier POS app.
class AppConstants {
  AppConstants._();

  // ── API ──────────────────────────────────────────────────────────────────
  static const String baseUrl = 'http://10.0.2.2:8080/api/v1'; // Android emulator
  // Use 'http://localhost:8080/api/v1' for iOS simulator / web debug

  static const Duration requestTimeout = Duration(seconds: 15);

  // ── SharedPreferences Keys ───────────────────────────────────────────────
  static const String tokenKey = 'cashier_jwt_token';
  static const String cashierIdKey = 'cashier_id';
  static const String cashierNameKey = 'cashier_name';
  static const String vendorNameKey = 'vendor_name';
  static const String boothIdKey = 'booth_id';
  static const String boothNameKey = 'booth_name';

  // ── App Colours ──────────────────────────────────────────────────────────
  static const Color primary = Color(0xFFFF6B35);       // Vibrant orange
  static const Color primaryDark = Color(0xFFE85520);
  static const Color accent = Color(0xFFFFC947);        // Warm yellow
  static const Color surface = Color(0xFF1A1A2E);       // Deep navy dark bg
  static const Color surfaceCard = Color(0xFF16213E);
  static const Color surfaceElevated = Color(0xFF0F3460);
  static const Color success = Color(0xFF4CAF50);
  static const Color warning = Color(0xFFFFC107);
  static const Color error = Color(0xFFF44336);
  static const Color textPrimary = Color(0xFFFFFFFF);
  static const Color textSecondary = Color(0xFFB0BEC5);
  static const Color textMuted = Color(0xFF607D8B);

  // ── Order Statuses ───────────────────────────────────────────────────────
  static const String orderPending = 'PENDING_CONFIRMATION';
  static const String orderCompleted = 'COMPLETED';
  static const String orderCancelled = 'CANCELLED';
  static const String orderExpired = 'EXPIRED';

  // ── Polling ──────────────────────────────────────────────────────────────
  static const Duration paymentPollingInterval = Duration(seconds: 3);
  static const int paymentPollingMaxAttempts = 60; // 3 min total
}
