import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'constants.dart';

/// Central HTTP client that automatically injects the JWT token
/// and standardises error responses for the cashier app.
class ApiClient {
  static const _tokenKey = AppConstants.tokenKey;

  /// Returns stored JWT or null.
  static Future<String?> getToken() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(_tokenKey);
  }

  static Future<void> saveToken(String token) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_tokenKey, token);
  }

  static Future<void> clearToken() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_tokenKey);
    await prefs.remove(AppConstants.cashierIdKey);
    await prefs.remove(AppConstants.cashierNameKey);
    await prefs.remove(AppConstants.vendorNameKey);
  }

  static Future<Map<String, String>> _headers({bool auth = true}) async {
    final headers = <String, String>{
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
    if (auth) {
      final token = await getToken();
      if (token != null) {
        headers['Authorization'] = 'Bearer $token';
      }
    }
    return headers;
  }

  /// GET request. Returns decoded JSON body.
  static Future<Map<String, dynamic>> get(
    String path, {
    Map<String, String>? queryParams,
    bool auth = true,
  }) async {
    final uri = Uri.parse('${AppConstants.baseUrl}$path').replace(
      queryParameters: queryParams,
    );
    final response = await http
        .get(uri, headers: await _headers(auth: auth))
        .timeout(AppConstants.requestTimeout);
    return _handleResponse(response);
  }

  /// POST request. Returns decoded JSON body.
  static Future<Map<String, dynamic>> post(
    String path, {
    Map<String, dynamic>? body,
    bool auth = true,
    String? idempotencyKey,
  }) async {
    final uri = Uri.parse('${AppConstants.baseUrl}$path');
    final headers = await _headers(auth: auth);
    if (idempotencyKey != null) {
      headers['Idempotency-Key'] = idempotencyKey;
    }
    final response = await http
        .post(uri, headers: headers, body: body != null ? jsonEncode(body) : null)
        .timeout(AppConstants.requestTimeout);
    return _handleResponse(response);
  }

  /// PATCH request.
  static Future<Map<String, dynamic>> patch(
    String path, {
    Map<String, dynamic>? body,
    bool auth = true,
  }) async {
    final uri = Uri.parse('${AppConstants.baseUrl}$path');
    final response = await http
        .patch(uri, headers: await _headers(auth: auth), body: body != null ? jsonEncode(body) : null)
        .timeout(AppConstants.requestTimeout);
    return _handleResponse(response);
  }

  static Map<String, dynamic> _handleResponse(http.Response response) {
    final decoded = jsonDecode(utf8.decode(response.bodyBytes)) as Map<String, dynamic>;
    if (response.statusCode >= 200 && response.statusCode < 300) {
      return decoded;
    }
    final err = decoded['error'];
    final message = err is Map ? (err['message'] ?? 'Terjadi kesalahan') : 'Terjadi kesalahan';
    throw ApiException(message.toString(), response.statusCode);
  }
}

class ApiException implements Exception {
  final String message;
  final int statusCode;
  ApiException(this.message, this.statusCode);

  @override
  String toString() => message;
}
