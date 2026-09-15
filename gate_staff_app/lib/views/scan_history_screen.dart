// ignore_for_file: deprecated_member_use
import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../core/ramainkan_theme.dart';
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
                      child: GlassCard(
                        borderRadius: 24,
                        padding: const EdgeInsets.all(32),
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
                              'Tiket yang dipindai akan otomatis tersimpan di sini.',
                              style: TextStyle(color: RamaiKanTheme.textSecondary(isDark), fontSize: 12),
                              textAlign: TextAlign.center,
                            ),
                          ],
                        ),
                      ),
                    )
                  : ListView.separated(
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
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
                        if (syncStatus == 'SYNCED') badgeColor = const Color(0xFF10B981);
                        if (syncStatus == 'PENDING') badgeColor = const Color(0xFFF59E0B);
                        if (syncStatus == 'FAILED') badgeColor = const Color(0xFFEF4444);

                        return GlassCard(
                          borderRadius: 20,
                          padding: const EdgeInsets.all(16),
                          child: Row(
                            children: [
                              Container(
                                width: 44,
                                height: 44,
                                decoration: BoxDecoration(
                                  color: (isSuccess ? const Color(0xFF10B981) : const Color(0xFFEF4444)).withAlpha(isDark ? 36 : 24),
                                  borderRadius: BorderRadius.circular(14),
                                ),
                                child: Icon(
                                  isSuccess ? Icons.check_circle_rounded : Icons.cancel_rounded,
                                  color: isSuccess ? const Color(0xFF10B981) : const Color(0xFFEF4444),
                                  size: 26,
                                ),
                              ),
                              const SizedBox(width: 14),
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
                                    Text(
                                      DateFormat('dd MMM yyyy, HH:mm:ss').format(scannedAt),
                                      style: TextStyle(
                                        color: RamaiKanTheme.textSecondary(isDark),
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
                                  color: badgeColor.withAlpha(35),
                                  border: Border.all(color: badgeColor.withAlpha(150)),
                                  borderRadius: BorderRadius.circular(12),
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
