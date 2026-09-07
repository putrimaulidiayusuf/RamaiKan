import 'package:sqflite/sqflite.dart';
import 'package:path/path.dart';

class DatabaseHelper {
  static final DatabaseHelper instance = DatabaseHelper._init();
  static Database? _database;

  DatabaseHelper._init();

  Future<Database> get database async {
    if (_database != null) return _database!;
    _database = await _initDB('gate_staff_offline.db');
    return _database!;
  }

  Future<Database> _initDB(String filePath) async {
    final dbPath = await getDatabasesPath();
    final path = join(dbPath, filePath);

    return await openDatabase(
      path,
      version: 1,
      onCreate: _createDB,
    );
  }

  Future<void> _createDB(Database db, int version) async {
    // 1. Table for offline scan logs
    await db.execute('''
      CREATE TABLE offline_scan_logs (
        scan_id TEXT PRIMARY KEY,
        ticket_id TEXT,
        ticket_code TEXT NOT NULL,
        event_id TEXT,
        gate_id TEXT NOT NULL,
        device_id TEXT NOT NULL,
        staff_id TEXT NOT NULL,
        result TEXT NOT NULL,
        scanned_at TEXT NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'PENDING',
        error_reason TEXT
      )
    ''');

    // 2. Table for downloaded ticket whitelist (for offline validation)
    await db.execute('''
      CREATE TABLE ticket_whitelist (
        ticket_code TEXT PRIMARY KEY,
        ticket_id TEXT,
        event_id TEXT,
        secure_hash TEXT,
        status TEXT NOT NULL DEFAULT 'UNUSED'
      )
    ''');
  }

  // --- Scan Logs CRUD ---

  Future<int> insertScanLog(Map<String, dynamic> row) async {
    final db = await instance.database;
    return await db.insert('offline_scan_logs', row,
        conflictAlgorithm: ConflictAlgorithm.replace);
  }

  Future<List<Map<String, dynamic>>> getPendingScanLogs() async {
    final db = await instance.database;
    return await db.query(
      'offline_scan_logs',
      where: 'sync_status = ?',
      whereArgs: ['PENDING'],
      orderBy: 'scanned_at ASC',
    );
  }

  Future<List<Map<String, dynamic>>> getAllScanLogs({int limit = 50}) async {
    final db = await instance.database;
    return await db.query(
      'offline_scan_logs',
      orderBy: 'scanned_at DESC',
      limit: limit,
    );
  }

  Future<int> updateSyncStatus(String scanId, String status, {String? errorReason}) async {
    final db = await instance.database;
    return await db.update(
      'offline_scan_logs',
      {
        'sync_status': status,
        // ignore: use_null_aware_elements
        if (errorReason != null) 'error_reason': errorReason,
      },
      where: 'scan_id = ?',
      whereArgs: [scanId],
    );
  }

  // --- Whitelist CRUD ---

  Future<void> saveWhitelist(List<Map<String, dynamic>> items) async {
    final db = await instance.database;
    final batch = db.batch();
    for (var item in items) {
      batch.insert('ticket_whitelist', item,
          conflictAlgorithm: ConflictAlgorithm.replace);
    }
    await batch.commit(noResult: true);
  }

  Future<Map<String, dynamic>?> findInWhitelist(String ticketCode) async {
    final db = await instance.database;
    final maps = await db.query(
      'ticket_whitelist',
      where: 'ticket_code = ?',
      whereArgs: [ticketCode],
    );
    return maps.isEmpty ? null : maps.first;
  }

  Future<int> markWhitelistUsed(String ticketCode) async {
    final db = await instance.database;
    return await db.update(
      'ticket_whitelist',
      {'status': 'USED'},
      where: 'ticket_code = ?',
      whereArgs: [ticketCode],
    );
  }

  Future<void> clearWhitelist() async {
    final db = await instance.database;
    await db.delete('ticket_whitelist');
  }
}
