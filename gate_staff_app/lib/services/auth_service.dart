import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';
import '../core/api_client.dart';
import '../core/constants.dart';
import '../models/user_model.dart';

class AuthService {
  final ApiClient _apiClient = ApiClient();

  Future<UserModel> login({
    required String email,
    required String password,
    required String staffCode,
  }) async {
    final response = await _apiClient.post('/auth/login', {
      'email': email.trim(),
      'password': password.trim(),
      'staffCode': staffCode.trim().toUpperCase(),
    });

    final body = jsonDecode(response.body);

    if (response.statusCode == 200 && body['success'] == true) {
      final data = body['data'];
      final user = UserModel.fromJson(data['user']);

      // Validate role GATE_STAFF
      if (user.role != 'GATE_STAFF' && user.role != 'SUPER_ADMIN') {
        throw Exception('Akses Ditolak: Akun Anda bukan ber-role GATE_STAFF (Role saat ini: ${user.role}).');
      }

      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(AppConstants.keyAccessToken, data['accessToken'] ?? '');
      await prefs.setString(AppConstants.keyRefreshToken, data['refreshToken'] ?? '');
      await prefs.setString(AppConstants.keyUserId, user.id);
      await prefs.setString(AppConstants.keyUserName, user.name);
      await prefs.setString(AppConstants.keyUserEmail, user.email);
      await prefs.setString(AppConstants.keyUserRole, user.role);

      return user;
    } else {
      final errorMsg = body['error']?['message'] ?? 'Login gagal, periksa email dan password.';
      throw Exception(errorMsg);
    }
  }

  Future<UserModel> loginWithStaffCode(String staffCode) async {
    final response = await _apiClient.post('/auth/staff/login', {
      'staffCode': staffCode.trim().toUpperCase(),
    });

    final body = jsonDecode(response.body);

    if (response.statusCode == 200 && body['success'] == true) {
      final data = body['data'];
      final user = UserModel.fromJson(data['user']);

      // Validate role GATE_STAFF
      if (user.role != 'GATE_STAFF' && user.role != 'SUPER_ADMIN') {
        throw Exception('Akses Ditolak: Akun Anda bukan ber-role GATE_STAFF (Role saat ini: ${user.role}).');
      }

      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(AppConstants.keyAccessToken, data['accessToken'] ?? '');
      await prefs.setString(AppConstants.keyRefreshToken, data['refreshToken'] ?? '');
      await prefs.setString(AppConstants.keyUserId, user.id);
      await prefs.setString(AppConstants.keyUserName, user.name);
      await prefs.setString(AppConstants.keyUserEmail, user.email);
      await prefs.setString(AppConstants.keyUserRole, user.role);

      return user;
    } else {
      final errorMsg = body['error']?['message'] ?? 'Login gagal, periksa kode petugas gate.';
      throw Exception(errorMsg);
    }
  }

  Future<UserModel?> getCurrentUser() async {
    final prefs = await SharedPreferences.getInstance();
    final userId = prefs.getString(AppConstants.keyUserId);
    final name = prefs.getString(AppConstants.keyUserName);
    final email = prefs.getString(AppConstants.keyUserEmail);
    final role = prefs.getString(AppConstants.keyUserRole);

    if (userId != null && name != null && role != null) {
      return UserModel(
        id: userId,
        name: name,
        email: email ?? '',
        role: role,
      );
    }
    return null;
  }

  Future<void> logout() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.clear();
  }
}
