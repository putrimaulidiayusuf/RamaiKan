import 'dart:convert';
import '../core/api_client.dart';
import '../models/gate_assignment.dart';
import '../models/validation_result.dart';

class GateService {
  final ApiClient _apiClient = ApiClient();

  Future<GateAssignment> getAssignment() async {
    final response = await _apiClient.get('/gates/assignment');
    final body = jsonDecode(response.body);

    if (response.statusCode == 200 && body['success'] == true) {
      return GateAssignment.fromJson(body['data']);
    } else {
      final errorMsg = body['error']?['message'] ?? 'Gagal memuat penugasan gate.';
      throw Exception(errorMsg);
    }
  }

  Future<ValidationResult> validateOnline({
    required String dynamicQrToken,
    required String gateId,
    required String deviceId,
  }) async {
    final response = await _apiClient.post('/gates/validate', {
      'dynamicQrToken': dynamicQrToken.trim(),
      'gateId': gateId,
      'deviceId': deviceId,
    });

    final body = jsonDecode(response.body);

    if (response.statusCode == 200 && body['success'] == true) {
      return ValidationResult.fromJson(body['data']);
    } else {
      final errorObj = body['error'];
      final code = errorObj?['code'] ?? '';
      final message = errorObj?['message'] ?? 'Validasi tiket gagal.';
      
      return ValidationResult(
        ticketCode: dynamicQrToken,
        isValid: false,
        validationTime: DateTime.now(),
        gateName: 'Gate',
        deviceName: 'Device',
        errorReason: '$code: $message',
      );
    }
  }

  Future<Map<String, dynamic>> downloadWhitelist({
    required String deviceId,
    required String eventId,
  }) async {
    final response = await _apiClient.get('/gates/devices/$deviceId?eventId=$eventId');
    final body = jsonDecode(response.body);

    if (response.statusCode == 200 && body['success'] == true) {
      return body['data'];
    } else {
      final errorMsg = body['error']?['message'] ?? 'Gagal mengunduh whitelist luring.';
      throw Exception(errorMsg);
    }
  }

  Future<List<Map<String, dynamic>>> getMyGateLogs() async {
    try {
      final response = await _apiClient.get('/gates/logs');
      final body = jsonDecode(response.body);
      if (response.statusCode == 200 && body['success'] == true) {
        final List<dynamic> list = body['data'] ?? [];
        return list.map((e) => Map<String, dynamic>.from(e as Map)).toList();
      }
    } catch (_) {}
    return [];
  }
}
