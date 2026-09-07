import 'package:flutter/material.dart';
import '../core/database_helper.dart';
import '../models/gate_assignment.dart';
import '../services/sync_service.dart';

class SyncStatusScreen extends StatefulWidget {
  final GateAssignment? assignment;
  const SyncStatusScreen({super.key, this.assignment});

  @override
  State<SyncStatusScreen> createState() => _SyncStatusScreenState();
}

class _SyncStatusScreenState extends State<SyncStatusScreen> {
  final DatabaseHelper _dbHelper = DatabaseHelper.instance;
  final SyncService _syncService = SyncService();

  int _pendingCount = 0;
  bool _isSyncing = false;
  String? _syncResultMsg;

  @override
  void initState() {
    super.initState();
    _loadPendingCount();
  }

  Future<void> _loadPendingCount() async {
    final pendingLogs = await _dbHelper.getPendingScanLogs();
    if (mounted) {
      setState(() {
        _pendingCount = pendingLogs.length;
      });
    }
  }

  Future<void> _handleSyncNow() async {
    setState(() {
      _isSyncing = true;
      _syncResultMsg = null;
    });

    final deviceId = widget.assignment?.defaultDevice?.id ?? 'device-default';

    try {
      final res = await _syncService.syncPendingLogs(deviceId);
      final processed = res['processedCount'] ?? 0;
      final duplicates = res['duplicatesCount'] ?? 0;

      await _loadPendingCount();

      setState(() {
        _syncResultMsg = 'Sinkronisasi berhasil! $processed log diproses ($duplicates duplikat).';
      });
    } catch (e) {
      setState(() {
        _syncResultMsg = 'Gagal sinkronisasi: ${e.toString().replaceAll('Exception: ', '')}';
      });
    } finally {
      if (mounted) {
        setState(() {
          _isSyncing = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF140A0C),
      appBar: AppBar(
        backgroundColor: const Color(0xFF1A0A0D),
        elevation: 0,
        iconTheme: const IconThemeData(color: Colors.white),
        title: const Text('Status Sinkronisasi Luring', style: TextStyle(color: Colors.white, fontSize: 18)),
      ),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Pending Queue Status Banner
              Container(
                padding: const EdgeInsets.all(24),
                decoration: BoxDecoration(
                  color: const Color(0xFF1F1013),
                  borderRadius: BorderRadius.circular(24),
                  border: Border.all(color: const Color(0xFFEC5B13).withAlpha(77)),
                ),
                child: Column(
                  children: [
                    const Icon(Icons.cloud_upload_outlined, size: 56, color: Color(0xFFEC5B13)),
                    const SizedBox(height: 16),
                    Text(
                      '$_pendingCount Log Scan Menunggu Sync',
                      style: const TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.bold,
                        color: Colors.white,
                      ),
                    ),
                    const SizedBox(height: 8),
                    const Text(
                      'Log scan di atas tersimpan aman di SQLite lokal dan belum dikirimkan ke server backend.',
                      textAlign: TextAlign.center,
                      style: TextStyle(color: Color(0xFFCBB59D), fontSize: 12),
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 20),

              if (_syncResultMsg != null) ...[
                Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: _syncResultMsg!.startsWith('Sinkronisasi berhasil')
                        ? Colors.green.withAlpha(38)
                        : Colors.red.withAlpha(38),
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Text(
                    _syncResultMsg!,
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      color: _syncResultMsg!.startsWith('Sinkronisasi berhasil')
                          ? Colors.green
                          : Colors.redAccent,
                      fontSize: 13,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
                const SizedBox(height: 20),
              ],

              const Spacer(),

              // Manual Sync Button
              ElevatedButton.icon(
                onPressed: (_isSyncing || _pendingCount == 0) ? null : _handleSyncNow,
                icon: _isSyncing
                    ? const SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                      )
                    : const Icon(Icons.sync, color: Colors.white),
                label: Text(
                  _isSyncing ? 'MENYINKRONKAN...' : 'SINKRONKAN SEKARANG (SYNC NOW)',
                  style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold, color: Colors.white),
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
}
