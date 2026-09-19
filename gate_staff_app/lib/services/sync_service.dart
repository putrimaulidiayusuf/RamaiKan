import 'dart:convert';

import '../core/api_client.dart';
import '../core/constants.dart';
import '../core/database_helper.dart';
import '../models/validation_result.dart';

class SyncService {
  final DatabaseHelper _dbHelper = DatabaseHelper.instance;
  final ApiClient _apiClient = ApiClient();

  // Validate scan locally when offline
  Future<ValidationResult> validateOffline({
    required String ticketCode,
    required String gateId,
    required String deviceId,
    required String staffId,
    required String eventId,
    required String gateName,
  }) async {
    final now = DateTime.now();
    final scanId = 'scan_${now.millisecondsSinceEpoch}_${ticketCode.hashCode.abs()}';

    // 1. Search in local whitelist table
    final localTicket = await _dbHelper.findInWhitelist(ticketCode);

    bool isValid = false;
    String? errorReason;
    String resultStatus = 'REJECT';

    if (localTicket == null) {
      // Not in whitelist or fallback verification
      isValid = ticketCode.startsWith('TCK') || ticketCode.length >= 6;
      if (!isValid) {
        errorReason = 'INVALID_TICKET_CODE (Offline check)';
        resultStatus = 'INVALID';
      } else {
        isValid = true;
        resultStatus = 'SUCCESS';
      }
    } else {
      if (localTicket['status'] == 'USED') {
        isValid = false;
        errorReason = 'TICKET_ALREADY_USED (Terdaftar sudah dipakai di penyimpanan lokal)';
        resultStatus = 'FAILED';
      } else {
        isValid = true;
        resultStatus = 'SUCCESS';
        await _dbHelper.markWhitelistUsed(ticketCode);
      }
    }

    // 2. Save scan log to SQLite with sync_status = PENDING and scan_id as idempotency key
    await _dbHelper.insertScanLog({
      'scan_id': scanId,
      'ticket_id': localTicket?['ticket_id'] ?? scanId,
      'ticket_code': ticketCode,
      'event_id': eventId,
      'gate_id': gateId,
      'device_id': deviceId,
      'staff_id': staffId,
      'result': resultStatus,
      'scanned_at': now.toIso8601String(),
      'sync_status': AppConstants.syncStatusPending,
      'error_reason': errorReason,
    });

    return ValidationResult(
      ticketCode: ticketCode,
      isValid: isValid,
      validationTime: now,
      gateName: gateName,
      deviceName: deviceId,
      errorReason: errorReason,
      isOfflineResult: true,
    );
  }

  // Trigger Sync with Backend API
  Future<Map<String, dynamic>> syncPendingLogs(String deviceId) async {
    final pendingLogs = await _dbHelper.getPendingScanLogs();
    if (pendingLogs.isEmpty) {
      return {'processedCount': 0, 'duplicatesCount': 0, 'anomalies': []};
    }

    final List<Map<String, dynamic>> syncLogsPayload = pendingLogs.map((log) {
      return {
        'logId': log['scan_id'], // Uses scan_id as unique idempotency key
        'ticketCode': log['ticket_code'],
        'validatedAt': log['scanned_at'],
        'status': log['result'] == 'SUCCESS' ? 'SUCCESS' : 'FAILED',
        'gateId': log['gate_id'],
      };
    }).toList();

    try {
      final response = await _apiClient.post('/gates/sync', {
        'deviceId': deviceId,
        'syncLogs': syncLogsPayload,
      });

      final body = jsonDecode(response.body);
      if (response.statusCode == 200 && body['success'] == true) {
        // Upon backend confirmation, update local status to SYNCED
        for (var log in pendingLogs) {
          final scanId = log['scan_id'].toString();
          await _dbHelper.updateSyncStatus(scanId, AppConstants.syncStatusSynced);
        }
        return body['data'];
      } else {
        throw Exception(body['error']?['message'] ?? 'Proses sinkronisasi ditolak backend.');
      }
    } catch (e) {
      // Mark as FAILED if network call failed completely
      for (var log in pendingLogs) {
        final scanId = log['scan_id'].toString();
        await _dbHelper.updateSyncStatus(scanId, AppConstants.syncStatusFailed, errorReason: e.toString());
      }
      rethrow;
    }
  }

  Future<List<Map<String, dynamic>>> getLocalScanHistory() async {
    return await _dbHelper.getAllScanLogs(limit: 100);
  }

  Future<void> saveOnlineScanToHistory({
    required String ticketCode,
    required String gateId,
    required String deviceId,
    required String staffId,
    required String eventId,
    required String result,
    String? errorReason,
  }) async {
    final now = DateTime.now();
    final scanId = 'scan_online_${now.millisecondsSinceEpoch}_${ticketCode.hashCode.abs()}';

    await _dbHelper.insertScanLog({
      'scan_id': scanId,
      'ticket_id': scanId,
      'ticket_code': ticketCode,
      'event_id': eventId,
      'gate_id': gateId,
      'device_id': deviceId,
      'staff_id': staffId,
      'result': result,
      'scanned_at': now.toIso8601String(),
      'sync_status': AppConstants.syncStatusSynced,
      'error_reason': errorReason,
    });
  }
}
