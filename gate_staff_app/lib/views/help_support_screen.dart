// ignore_for_file: deprecated_member_use
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:url_launcher/url_launcher.dart';
import '../core/constants.dart';
import '../core/ramainkan_theme.dart';

class GateChatMessageItem {
  final String role;
  final String content;
  final String time;
  final bool isAiPowered;

  GateChatMessageItem({
    required this.role,
    required this.content,
    required this.time,
    this.isAiPowered = false,
  });
}

class HelpSupportScreen extends StatefulWidget {
  const HelpSupportScreen({super.key});

  @override
  State<HelpSupportScreen> createState() => _HelpSupportScreenState();
}

class _HelpSupportScreenState extends State<HelpSupportScreen> {
  final List<GateChatMessageItem> _messages = [];
  final TextEditingController _textController = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  bool _isLoading = false;
  String _whatsAppNumber = AppConstants.whatsAppCSNumber;

  final List<String> _quickQuestions = [
    'Bagaimana cara scan barcode dinamis?',
    'Apa arti status ALREADY USED?',
    'Bagaimana cara sinkronisasi offline?',
    'Hubungi CS WhatsApp',
  ];

  @override
  void initState() {
    super.initState();
    _messages.add(
      GateChatMessageItem(
        role: 'model',
        content:
            'Halo Petugas Pintu Gerbang! Saya Asisten AI RamaiKan untuk Gate Scanner. Ada kendala pemindaian barcode atau pertanyaan teknis yang bisa saya bantu?',
        time: _currentTime(),
      ),
    );
    _fetchConfig();
  }

  String _currentTime() {
    final now = DateTime.now();
    return '${now.hour.toString().padLeft(2, '0')}:${now.minute.toString().padLeft(2, '0')}';
  }

  Future<void> _fetchConfig() async {
    try {
      final res = await http.get(Uri.parse('${AppConstants.baseUrl}/chatbot/config')).timeout(const Duration(seconds: 5));
      if (res.statusCode == 200) {
        final data = jsonDecode(res.body);
        if (data['data'] != null && data['data']['whatsAppNumber'] != null) {
          final wa = data['data']['whatsAppNumber'].toString();
          if (wa.isNotEmpty) {
            setState(() {
              _whatsAppNumber = wa;
            });
          }
        }
      }
    } catch (_) {}
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollController.hasClients) {
        _scrollController.animateTo(
          _scrollController.position.maxScrollExtent,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeOut,
        );
      }
    });
  }

  Future<void> _sendMessage([String? predefinedText]) async {
    final text = (predefinedText ?? _textController.text).trim();
    if (text.isEmpty || _isLoading) return;

    if (text == 'Hubungi CS WhatsApp') {
      _openWhatsApp();
      return;
    }

    final userTime = _currentTime();
    setState(() {
      _messages.add(GateChatMessageItem(role: 'user', content: text, time: userTime));
      _isLoading = true;
    });
    _textController.clear();
    _scrollToBottom();

    try {
      final history = _messages
          .where((m) => m != _messages.first)
          .map((m) => {'role': m.role, 'content': m.content})
          .toList();

      final res = await http.post(
        Uri.parse('${AppConstants.baseUrl}/chatbot/ask'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'message': text,
          'history': history,
        }),
      ).timeout(const Duration(seconds: 10));

      if (res.statusCode == 200) {
        final data = jsonDecode(res.body);
        final reply = data['data']?['reply'] ?? 'Terima kasih atas pertanyaannya!';
        final isAi = data['data']?['isAiPowered'] ?? false;

        setState(() {
          _messages.add(GateChatMessageItem(
            role: 'model',
            content: reply,
            time: _currentTime(),
            isAiPowered: isAi,
          ));
        });
      } else {
        _addFallbackResponse(text);
      }
    } catch (_) {
      _addFallbackResponse(text);
    } finally {
      setState(() {
        _isLoading = false;
      });
      _scrollToBottom();
    }
  }

  void _addFallbackResponse(String userQuery) {
    final q = userQuery.toLowerCase();
    String botText = '';

    if (q.contains('dinamis') || q.contains('rotasi') || q.contains('30')) {
      botText =
          'Barcode Dinamis RamaiKan:\n'
          '• Berputar setiap 30 detik pada HP pengunjung untuk mencegah tangkapan layar (anti-fraud).\n'
          '• Kamera scanner gate secara otomatis membaca token payload unik tersebut.\n'
          '• Jika barcode kedaluwarsa saat di-scan, minta pengunjung menyegarkan halaman tiket di aplikasi mereka.';
    } else if (q.contains('already') || q.contains('ganda') || q.contains('sudah')) {
      botText =
          'Status ALREADY USED (Tiket Sudah Dipakai):\n'
          '• Artinya tiket dengan kode tersebut telah berhasil di-scan sebelumnya pada pintu gerbang.\n'
          '• Layar menampilkan waktu scan pertama secara presisi. Tolak akses masuk dan arahkan pengunjung ke meja Customer Service / Help Desk.';
    } else if (q.contains('offline') || q.contains('sinkron')) {
      botText =
          'Fitur Offline-First Gate Staff:\n'
          '• Jika sinyal internet terputus, aplikasi tetap dapat memvalidasi tiket menggunakan database lokal di perangkat.\n'
          '• Log scan akan disimpan dengan status PENDING dan otomatis disinkronkan (SYNCED) ke server saat koneksi internet kembali normal.';
    } else {
      botText =
          'Aplikasi Gate Staff Scanner mengawal verifikasi tiket resmi RamaiKan secara aman dan cepat.\n\n'
          'Untuk eskalasi kendala pintu masuk, silakan gunakan tombol "CS WhatsApp" di pojok kanan atas.';
    }

    setState(() {
      _messages.add(GateChatMessageItem(
        role: 'model',
        content: botText,
        time: _currentTime(),
        isAiPowered: false,
      ));
    });
  }

  Future<void> _openWhatsApp() async {
    var number = _whatsAppNumber.replaceAll(RegExp(r'[^0-9]'), '');
    if (number.startsWith('0')) {
      number = '62${number.substring(1)}';
    }
    if (number.isEmpty) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Nomor WhatsApp Customer Service belum dikonfigurasi.'),
            backgroundColor: Colors.red,
          ),
        );
      }
      return;
    }

    final message = Uri.encodeComponent(
      'Halo Customer Service RamaiKan! Saya petugas Gate Staff Scanner butuh bantuan penanganan pintu gerbang.',
    );
    final url = Uri.parse('https://wa.me/$number?text=$message');

    if (await canLaunchUrl(url)) {
      await launchUrl(url, mode: LaunchMode.externalApplication);
    } else {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Gagal membuka aplikasi WhatsApp.'),
            backgroundColor: Colors.red,
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Scaffold(
      backgroundColor: RamaiKanTheme.bg(isDark),
      appBar: AppBar(
        backgroundColor: RamaiKanTheme.card(isDark),
        elevation: 1,
        title: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(6),
              decoration: BoxDecoration(
                color: RamaiKanTheme.coral.withOpacity(0.2),
                borderRadius: BorderRadius.circular(10),
              ),
              child: const Icon(Icons.smart_toy_rounded, color: RamaiKanTheme.coral, size: 20),
            ),
            const SizedBox(width: 10),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'RamaiKan AI Assistant',
                  style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.bold,
                    color: RamaiKanTheme.textPrimary(isDark),
                  ),
                ),
                Text(
                  'Bantuan Scanner Gate Staff',
                  style: TextStyle(fontSize: 10, color: RamaiKanTheme.textSecondary(isDark)),
                ),
              ],
            ),
          ],
        ),
        actions: [
          IconButton(
            onPressed: _openWhatsApp,
            icon: Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(
                color: RamaiKanTheme.emerald,
                borderRadius: BorderRadius.circular(8),
              ),
              child: const Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.chat_rounded, color: Colors.white, size: 14),
                  SizedBox(width: 4),
                  Text('CS WA', style: TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.bold)),
                ],
              ),
            ),
            tooltip: 'Hubungi CS WhatsApp',
          ),
        ],
      ),
      body: Column(
        children: [
          // WhatsApp Help banner
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
            color: RamaiKanTheme.coral.withOpacity(0.1),
            child: Row(
              children: [
                const Icon(Icons.qr_code_scanner_rounded, size: 18, color: RamaiKanTheme.coral),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Pusat bantuan & tanya jawab Scanner Gerbang',
                    style: TextStyle(fontSize: 11, color: RamaiKanTheme.textSecondary(isDark)),
                  ),
                ),
                GestureDetector(
                  onTap: _openWhatsApp,
                  child: Text(
                    'Chat CS',
                    style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: RamaiKanTheme.emerald),
                  ),
                ),
              ],
            ),
          ),

          // Messages List
          Expanded(
            child: ListView.builder(
              controller: _scrollController,
              padding: const EdgeInsets.all(12),
              itemCount: _messages.length,
              itemBuilder: (context, index) {
                final msg = _messages[index];
                final isUser = msg.role == 'user';

                return Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Row(
                    mainAxisAlignment: isUser ? MainAxisAlignment.end : MainAxisAlignment.start,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      if (!isUser) ...[
                        const CircleAvatar(
                          radius: 14,
                          backgroundColor: RamaiKanTheme.coral,
                          child: Icon(Icons.smart_toy_rounded, size: 16, color: Colors.white),
                        ),
                        const SizedBox(width: 8),
                      ],
                      Flexible(
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                          decoration: BoxDecoration(
                            color: isUser ? RamaiKanTheme.coral : RamaiKanTheme.card(isDark),
                            borderRadius: BorderRadius.only(
                              topLeft: const Radius.circular(16),
                              topRight: const Radius.circular(16),
                              bottomLeft: Radius.circular(isUser ? 16 : 4),
                              bottomRight: Radius.circular(isUser ? 4 : 16),
                            ),
                            border: isUser ? null : Border.all(color: RamaiKanTheme.border(isDark)),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                msg.content,
                                style: TextStyle(
                                  fontSize: 13,
                                  height: 1.4,
                                  color: isUser ? Colors.white : RamaiKanTheme.textPrimary(isDark),
                                ),
                              ),
                              const SizedBox(height: 4),
                              Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Text(
                                    msg.time,
                                    style: TextStyle(
                                      fontSize: 9,
                                      color: isUser ? Colors.white70 : RamaiKanTheme.textMuted(isDark),
                                    ),
                                  ),
                                  if (!isUser && msg.isAiPowered) ...[
                                    const SizedBox(width: 6),
                                    const Icon(Icons.auto_awesome, size: 10, color: RamaiKanTheme.amber),
                                    const SizedBox(width: 2),
                                    const Text('Gemini AI', style: TextStyle(fontSize: 9, color: RamaiKanTheme.amber, fontWeight: FontWeight.bold)),
                                  ],
                                ],
                              ),
                            ],
                          ),
                        ),
                      ),
                      if (isUser) const SizedBox(width: 8),
                    ],
                  ),
                );
              },
            ),
          ),

          if (_isLoading)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
              child: Row(
                children: [
                  const SizedBox(
                    height: 14,
                    width: 14,
                    child: CircularProgressIndicator(strokeWidth: 2, color: RamaiKanTheme.coral),
                  ),
                  const SizedBox(width: 8),
                  Text(
                    'Asisten sedang mengetik...',
                    style: TextStyle(fontSize: 11, color: RamaiKanTheme.textMuted(isDark)),
                  ),
                ],
              ),
            ),

          // Quick Questions
          Container(
            height: 38,
            margin: const EdgeInsets.symmetric(vertical: 4),
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 12),
              itemCount: _quickQuestions.length,
              separatorBuilder: (_, _) => const SizedBox(width: 8),
              itemBuilder: (context, index) {
                final q = _quickQuestions[index];
                final isCS = q.contains('WhatsApp');
                return ActionChip(
                  label: Text(
                    q,
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      color: isCS ? RamaiKanTheme.emerald : RamaiKanTheme.textSecondary(isDark),
                    ),
                  ),
                  backgroundColor: isCS ? RamaiKanTheme.emerald.withOpacity(0.15) : RamaiKanTheme.card(isDark),
                  side: BorderSide(
                    color: isCS ? RamaiKanTheme.emerald.withOpacity(0.4) : RamaiKanTheme.border(isDark),
                  ),
                  onPressed: () => _sendMessage(q),
                );
              },
            ),
          ),

          // Input field
          Container(
            padding: const EdgeInsets.all(10),
            color: RamaiKanTheme.card(isDark),
            child: SafeArea(
              child: Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _textController,
                      style: TextStyle(color: RamaiKanTheme.textPrimary(isDark), fontSize: 13),
                      decoration: InputDecoration(
                        hintText: 'Tulis pertanyaan seputar scanner tiket...',
                        hintStyle: TextStyle(color: RamaiKanTheme.textMuted(isDark), fontSize: 13),
                        filled: true,
                        fillColor: RamaiKanTheme.cardInner(isDark),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(24),
                          borderSide: BorderSide.none,
                        ),
                      ),
                      onSubmitted: (_) => _sendMessage(),
                    ),
                  ),
                  const SizedBox(width: 8),
                  IconButton.filled(
                    onPressed: _sendMessage,
                    icon: const Icon(Icons.send_rounded, size: 18),
                    style: IconButton.styleFrom(
                      backgroundColor: RamaiKanTheme.coral,
                      foregroundColor: Colors.white,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
