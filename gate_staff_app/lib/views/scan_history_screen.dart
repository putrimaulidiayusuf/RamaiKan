import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../services/sync_service.dart';

class ScanHistoryScreen extends StatefulWidget {
  const ScanHistoryScreen({super.key});

  @override
  State<ScanHistoryScreen> createState() => _ScanHistoryScreenState();
}

class _ScanHistoryScreenState extends State<ScanHistoryScreen> {
  final SyncService _syncService = SyncService();
  List<Map<String, dynamic>> _historyLogs = [];
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _loadHistory();
  }

  Future<void> _loadHistory() async {
    setState(() {
      _isLoading = true;
    });

    final logs = await _syncService.getLocalScanHistory();

    if (mounted) {
      setState(() {
        _historyLogs = logs;
        _isLoading = false;
      });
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
        title: const Text('Riwayat Pemindaian Gate', style: TextStyle(color: Colors.white, fontSize: 18)),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh, color: Color(0xFFEC5B13)),
            onPressed: _loadHistory,
          ),
        ],
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: Color(0xFFEC5B13)))
          : _historyLogs.isEmpty
              ? const Center(
                  child: Text(
                    'Belum ada riwayat pemindaian tiket.',
                    style: TextStyle(color: Color(0xFFCBB59D)),
                  ),
                )
              : ListView.separated(
                  padding: const EdgeInsets.all(16),
                  itemCount: _historyLogs.length,
                  separatorBuilder: (ctx, index) => const SizedBox(height: 10),
                  itemBuilder: (ctx, index) {
                    final item = _historyLogs[index];
                    final ticketCode = item['ticket_code'] ?? '';
                    final result = item['result'] ?? '';
                    final syncStatus = item['sync_status'] ?? 'PENDING';
                    final scannedAtStr = item['scanned_at'] ?? '';
                    final scannedAt = DateTime.tryParse(scannedAtStr) ?? DateTime.now();

                    final isSuccess = result == 'SUCCESS' || result == 'SCAN_IN';

                    Color badgeColor = Colors.grey;
                    if (syncStatus == 'SYNCED') badgeColor = Colors.green;
                    if (syncStatus == 'PENDING') badgeColor = Colors.amber;
                    if (syncStatus == 'FAILED') badgeColor = Colors.redAccent;

                    return Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: const Color(0xFF1F1013),
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: Colors.white10),
                      ),
                      child: Row(
                        children: [
                          Icon(
                            isSuccess ? Icons.check_circle : Icons.cancel,
                            color: isSuccess ? Colors.green : Colors.redAccent,
                            size: 32,
                          ),
                          const SizedBox(width: 14),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  ticketCode,
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 15,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  DateFormat('dd MMM yyyy, HH:mm:ss').format(scannedAt),
                                  style: const TextStyle(
                                    color: Color(0xFFCBB59D),
                                    fontSize: 11,
                                  ),
                                ),
                              ],
                            ),
                          ),

                          // Sync Status Badge
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                            decoration: BoxDecoration(
                              color: badgeColor.withAlpha(38),
                              border: Border.all(color: badgeColor),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Text(
                              syncStatus,
                              style: TextStyle(
                                color: badgeColor,
                                fontSize: 10,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                          ),
                        ],
                      ),
                    );
                  },
                ),
    );
  }
}
