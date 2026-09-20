import 'package:shared_preferences/shared_preferences.dart';
import '../core/api_client.dart';
import '../core/constants.dart';
import '../models/cashier_assignment.dart';

class CashierAuthService {
  /// Authenticate with a login code (e.g. CSH-XXXXXX).
  /// Stores JWT and basic profile info in SharedPreferences.
  Future<CashierAssignment?> login(String loginCode) async {
    final response = await ApiClient.post(
      '/auth/cashier/login',
      body: {'loginCode': loginCode.trim()},
      auth: false,
    );

    final data = response['data'] as Map<String, dynamic>? ?? {};
    final token = (data['accessToken'] ?? data['token']) as String?;
    if (token == null || token.isEmpty) {
      throw ApiException('Token tidak ditemukan dalam respons.', 401);
    }

    await ApiClient.saveToken(token);

    // Persist profile info for quick access without re-fetching
    final prefs = await SharedPreferences.getInstance();
    final cashier = data['cashier'] as Map<String, dynamic>? ?? {};
    final user = (data['user'] ?? cashier['user']) as Map<String, dynamic>? ?? {};
    final vendor = (cashier['vendor'] ?? data['vendor']) as Map<String, dynamic>? ?? {};

    await prefs.setString(AppConstants.cashierIdKey, cashier['id']?.toString() ?? '');
    await prefs.setString(AppConstants.cashierNameKey, user['name']?.toString() ?? cashier['name']?.toString() ?? 'Kasir');
    await prefs.setString(AppConstants.vendorNameKey, vendor['name']?.toString() ?? vendor['businessName']?.toString() ?? 'Vendor Booth');

    // Return active assignment if present
    final assignmentData = data['activeAssignment'] as Map<String, dynamic>?;
    if (assignmentData != null) {
      return CashierAssignment.fromJson(assignmentData);
    }
    return null;
  }

  /// Fetch current assignment from backend.
  Future<CashierAssignment?> getAssignment() async {
    final response = await ApiClient.get('/cashier/assignment');
    final data = response['data'] as Map<String, dynamic>?;
    if (data == null) return null;
    return CashierAssignment.fromJson(data);
  }

  Future<void> logout() => ApiClient.clearToken();

  Future<bool> isLoggedIn() async {
    final token = await ApiClient.getToken();
    return token != null && token.isNotEmpty;
  }

  Future<String> getCashierName() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(AppConstants.cashierNameKey) ?? '';
  }

  Future<String> getVendorName() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(AppConstants.vendorNameKey) ?? '';
  }
}
