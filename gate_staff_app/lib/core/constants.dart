import 'package:flutter/foundation.dart';
import 'dart:io' show Platform;

class AppConstants {
  // Base API Configuration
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

  // Chatbot & Customer Service WhatsApp
  static const String whatsAppCSNumber = ''; // Masukkan nomor WA CS resmi (contoh: '6281234567890')
  static const String geminiApiKey = '';     // Masukkan API Key Gemini jika ingin panggil langsung dari mobile

  // Storage Keys
  static const String keyAccessToken = 'access_token';
  static const String keyRefreshToken = 'refresh_token';
  static const String keyUserId = 'user_id';
  static const String keyUserName = 'user_name';
  static const String keyUserEmail = 'user_email';
  static const String keyUserRole = 'user_role';
  static const String keyDeviceId = 'device_id';
  static const String keyAssignedGateId = 'assigned_gate_id';

  // Validation Statuses
  static const String statusAccessGranted = 'ACCESS_GRANTED';
  static const String statusAlreadyUsed = 'ALREADY_USED';
  static const String statusAccessDenied = 'ACCESS_DENIED';

  // Offline Sync Statuses
  static const String syncStatusPending = 'PENDING';
  static const String syncStatusSynced = 'SYNCED';
  static const String syncStatusFailed = 'FAILED';
}
