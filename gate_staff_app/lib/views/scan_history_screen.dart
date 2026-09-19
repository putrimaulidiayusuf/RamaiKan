// ignore_for_file: deprecated_member_use
import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../core/ramainkan_theme.dart';
import '../services/gate_service.dart';
import '../services/sync_service.dart';

class ScanHistoryScreen extends StatefulWidget {
  const ScanHistoryScreen({super.key});

  @override
  State<ScanHistoryScreen> createState() => _ScanHistoryScreenState();
}

class _ScanHistoryScreenState extends State<ScanHistoryScreen> {
  final SyncService _syncService = SyncService();
  final GateService _gateService = GateService();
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

    try {
      // Fast parallel fetch with timeout fallback so history always opens in < 5s
      final results = await Future.wait([
        _syncService.getLocalScanHistory(),
        _gateService.getMyGateLogs(),
      ]).timeout(const Duration(seconds: 5), onTimeout: () async {
        final local = await _syncService.getLocalScanHistory();
        return [local, <Map<String, dynamic>>[]];
      });

      final localLogs = results[0];
      final onlineLogs = results[1];

      final Map<String, Map<String, dynamic>> mergedMap = {};

      // 1. Process online logs
      for (var item in onlineLogs) {
        final tCode = item['ticketCode'] ?? item['ticket_code'] ?? item['ticket']?['ticketCode'] ?? 'TCK-UNKNOWN';
        final scannedAtStr = item['scannedAt'] ?? item['scanned_at'] ?? item['createdAt'] ?? '';
        final key = '${tCode}_$scannedAtStr';

        mergedMap[key] = {
          'ticket_code': tCode,
          'result': item['result'] ?? 'SUCCESS',
          'sync_status': 'SYNCED',
          'scanned_at': scannedAtStr,
          'gate_name': item['gate']?['name'] ?? item['gateName'] ?? 'Gate Utama',
        };
      }

      // 2. Process local logs (overwrites/complements)
      for (var item in localLogs) {
        final tCode = item['ticket_code'] ?? 'TCK-UNKNOWN';
        final scannedAtStr = item['scanned_at'] ?? '';
        final key = '${tCode}_$scannedAtStr';

        if (!mergedMap.containsKey(key)) {
          mergedMap[key] = {
            'ticket_code': tCode,
            'result': item['result'] ?? 'SUCCESS',
            'sync_status': item['sync_status'] ?? 'SYNCED',
            'scanned_at': scannedAtStr,
            'gate_name': 'Gate Scanner',
          };
        }
      }

      final combined = mergedMap.values.toList();
      combined.sort((a, b) {
        final dtA = DateTime.tryParse(a['scanned_at'] ?? '') ?? DateTime(1970);
        final dtB = DateTime.tryParse(b['scanned_at'] ?? '') ?? DateTime(1970);
        return dtB.compareTo(dtA);
      });

      if (mounted) {
        setState(() {
          _historyLogs = combined;
          _isLoading = false;
        });
      }
    } catch (_) {
      try {
        final fallback = await _syncService.getLocalScanHistory();
        if (mounted) {
          setState(() {
            _historyLogs = fallback;
            _isLoading = false;
          });
        }
      } catch (_) {
        if (mounted) {
          setState(() {
            _isLoading = false;
          });
        }
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Scaffold(
      backgroundColor: Colors.transparent,
      extendBodyBehindAppBar: true,
      appBar: PreferredSize(
        preferredSize: const Size.fromHeight(kToolbarHeight),
        child: ClipRRect(
          child: BackdropFilter(
            filter: ImageFilter.blur(sigmaX: 16, sigmaY: 16),
            child: AppBar(
              backgroundColor: RamaiKanTheme.card(isDark).withAlpha(isDark ? 160 : 190),
              elevation: 0,
              iconTheme: IconThemeData(color: RamaiKanTheme.textPrimary(isDark)),
              title: Text(
                'Riwayat Pemindaian Gate HD',
                style: TextStyle(
                  color: RamaiKanTheme.textPrimary(isDark),
                  fontSize: 17,
                  fontWeight: FontWeight.w900,
                ),
              ),
              actions: [
                IconButton(
                  icon: const Icon(Icons.refresh_rounded, color: RamaiKanTheme.coral),
                  onPressed: _loadHistory,
                  tooltip: 'Segarkan Riwayat',
                ),
              ],
            ),
          ),
        ),
      ),
      body: RamaiKanBackground(
        isDark: isDark,
        child: SafeArea(
          child: _isLoading
              ? const Center(child: CircularProgressIndicator(color: RamaiKanTheme.coral))
              : _historyLogs.isEmpty
                  ? Center(
                      child: Container(
                        padding: const EdgeInsets.all(32),
                        margin: const EdgeInsets.all(24),
                        decoration: BoxDecoration(
                          color: RamaiKanTheme.card(isDark).withAlpha(220),
                          borderRadius: BorderRadius.circular(24),
                          border: Border.all(color: RamaiKanTheme.border(isDark)),
                        ),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(Icons.history_toggle_off_rounded, size: 56, color: RamaiKanTheme.textMuted(isDark)),
                            const SizedBox(height: 14),
                            Text(
                              'Belum Ada Riwayat Pemindaian',
                              style: TextStyle(
                                color: RamaiKanTheme.textPrimary(isDark),
                                fontSize: 16,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              'Tiket yang dipindai akan otomatis tersimpan dan tersinkronkan di sini.',
                              style: TextStyle(color: RamaiKanTheme.textSecondary(isDark), fontSize: 12),
                              textAlign: TextAlign.center,
                            ),
                          ],
                        ),
                      ),
                    )
                  : ListView.builder(
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
                      itemCount: _historyLogs.length,
                      itemBuilder: (ctx, index) {
                        final item = _historyLogs[index];
                        final ticketCode = item['ticket_code'] ?? '';
                        final result = item['result'] ?? '';
                        final syncStatus = item['sync_status'] ?? 'SYNCED';
                        final scannedAtStr = item['scanned_at'] ?? '';
                        final scannedAt = DateTime.tryParse(scannedAtStr) ?? DateTime.now();
                        final gateName = item['gate_name'] ?? 'Gate Utama';

                        final isSuccess = result == 'SUCCESS' || result == 'SCAN_IN';

                        Color badgeColor = Colors.grey;
                        if (syncStatus == 'SYNCED') badgeColor = const Color(0xFF10B981);
                        if (syncStatus == 'PENDING') badgeColor = const Color(0xFFF59E0B);
                        if (syncStatus == 'FAILED') badgeColor = const Color(0xFFEF4444);

                        return Container(
                          margin: const EdgeInsets.only(bottom: 10),
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(
                            color: RamaiKanTheme.card(isDark).withAlpha(210),
                            borderRadius: BorderRadius.circular(18),
                            border: Border.all(
                              color: isSuccess
                                  ? const Color(0xFF10B981).withAlpha(60)
                                  : const Color(0xFFEF4444).withAlpha(60),
                              width: 1,
                            ),
                          ),
                          child: Row(
                            children: [
                              Container(
                                width: 42,
                                height: 42,
                                decoration: BoxDecoration(
                                  color: (isSuccess ? const Color(0xFF10B981) : const Color(0xFFEF4444)).withAlpha(30),
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                child: Icon(
                                  isSuccess ? Icons.check_circle_rounded : Icons.cancel_rounded,
                                  color: isSuccess ? const Color(0xFF10B981) : const Color(0xFFEF4444),
                                  size: 24,
                                ),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      ticketCode,
                                      style: TextStyle(
                                        color: RamaiKanTheme.textPrimary(isDark),
                                        fontSize: 14,
                                        fontFamily: 'monospace',
                                        fontWeight: FontWeight.w900,
                                        letterSpacing: 0.5,
                                      ),
                                    ),
                                    const SizedBox(height: 3),
                                    Row(
                                      children: [
                                        Icon(Icons.door_sliding_rounded, size: 12, color: RamaiKanTheme.textMuted(isDark)),
                                        const SizedBox(width: 4),
                                        Text(
                                          gateName,
                                          style: TextStyle(
                                            color: RamaiKanTheme.textSecondary(isDark),
                                            fontSize: 11,
                                            fontWeight: FontWeight.w600,
                                          ),
                                        ),
                                        const SizedBox(width: 8),
                                        Text(
                                          '•  ${DateFormat('HH:mm:ss, dd MMM').format(scannedAt)}',
                                          style: TextStyle(
                                            color: RamaiKanTheme.textMuted(isDark),
                                            fontSize: 11,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                decoration: BoxDecoration(
                                  color: badgeColor.withAlpha(30),
                                  border: Border.all(color: badgeColor.withAlpha(140)),
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: Text(
                                  syncStatus,
                                  style: TextStyle(
                                    color: badgeColor,
                                    fontSize: 10,
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        );
                      },
                    ),
        ),
      ),
    );
  }
}
