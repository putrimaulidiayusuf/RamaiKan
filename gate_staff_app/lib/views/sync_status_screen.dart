// ignore_for_file: deprecated_member_use
import 'dart:ui';
import 'package:flutter/material.dart';
import '../core/database_helper.dart';
import '../core/ramainkan_theme.dart';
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
                'Status Sinkronisasi Luring HD',
                style: TextStyle(
                  color: RamaiKanTheme.textPrimary(isDark),
                  fontSize: 17,
                  fontWeight: FontWeight.w900,
                ),
              ),
            ),
          ),
        ),
      ),
      body: RamaiKanBackground(
        isDark: isDark,
        child: SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const SizedBox(height: 10),

                // Pending Queue Status Glass Card
                GlassCard(
                  borderRadius: 28,
                  padding: const EdgeInsets.all(28),
                  child: Column(
                    children: [
                      Container(
                        width: 80,
                        height: 80,
                        decoration: BoxDecoration(
                          color: RamaiKanTheme.coral.withAlpha(isDark ? 40 : 25),
                          shape: BoxShape.circle,
                          boxShadow: [
                            BoxShadow(
                              color: RamaiKanTheme.coral.withAlpha(50),
                              blurRadius: 18,
                              spreadRadius: 2,
                            ),
                          ],
                        ),
                        child: const Icon(Icons.cloud_upload_outlined, size: 48, color: RamaiKanTheme.coral),
                      ),
                      const SizedBox(height: 20),
                      Text(
                        '$_pendingCount Log Menunggu Sync',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 22,
                          fontWeight: FontWeight.w900,
                          color: RamaiKanTheme.textPrimary(isDark),
                          letterSpacing: -0.3,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        'Log scan tiket disimpan secara offline di database SQLite lokal perangkat ini dan akan dikirim saat terhubung ke server.',
                        textAlign: TextAlign.center,
                        style: TextStyle(color: RamaiKanTheme.textSecondary(isDark), fontSize: 12, height: 1.5),
                      ),
                    ],
                  ),
                ),

                const SizedBox(height: 20),

                if (_syncResultMsg != null) ...[
                  GlassCard(
                    borderRadius: 18,
                    padding: const EdgeInsets.all(16),
                    customBgColor: _syncResultMsg!.startsWith('Sinkronisasi berhasil')
                        ? const Color(0xFF10B981).withAlpha(isDark ? 40 : 25)
                        : const Color(0xFFEF4444).withAlpha(isDark ? 40 : 25),
                    customBorderColor: _syncResultMsg!.startsWith('Sinkronisasi berhasil')
                        ? const Color(0xFF10B981).withAlpha(160)
                        : const Color(0xFFEF4444).withAlpha(160),
                    child: Text(
                      _syncResultMsg!,
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: _syncResultMsg!.startsWith('Sinkronisasi berhasil')
                            ? const Color(0xFF10B981)
                            : const Color(0xFFEF4444),
                        fontSize: 13,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                  const SizedBox(height: 20),
                ],

                const Spacer(),

                // Manual Sync Gradient Button
                RamaiKanGradientButton(
                  height: 56,
                  borderRadius: 18,
                  icon: Icons.sync_rounded,
                  isLoading: _isSyncing,
                  text: _isSyncing ? 'MENYINKRONKAN...' : 'SINKRONKAN SEKARANG (SYNC NOW)',
                  onPressed: (_isSyncing || _pendingCount == 0) ? null : _handleSyncNow,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
