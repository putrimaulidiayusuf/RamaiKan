// ignore_for_file: deprecated_member_use
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:url_launcher/url_launcher.dart';
import '../core/constants.dart';

class ChatMessageItem {
  final String role; // 'user' or 'model'
  final String content;
  final String time;
  final bool isAiPowered;

  ChatMessageItem({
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
  final List<ChatMessageItem> _messages = [];
  final TextEditingController _textController = TextEditingController();
  final ScrollController _scrollController = TextEditingController() as dynamic ?? ScrollController();
  bool _isLoading = false;
  String _whatsAppNumber = AppConstants.whatsAppCSNumber;

  final List<String> _quickQuestions = [
    'Bagaimana cara bayar QRIS Midtrans?',
    'Bagaimana jika pelanggan batal pesan?',
    'Bagaimana status pesanan tercatat?',
    'Hubungi CS WhatsApp',
  ];

  @override
  void initState() {
    super.initState();
    _messages.add(
      ChatMessageItem(
        role: 'model',
        content:
            'Halo! Saya Asisten Pintar RamaiKan untuk Kasir POS Tenant. Ada kendala operasional kasir atau pertanyaan seputar sistem yang bisa saya bantu?',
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
      _messages.add(ChatMessageItem(role: 'user', content: text, time: userTime));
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
          _messages.add(ChatMessageItem(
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

    if (q.contains('qris') || q.contains('bayar') || q.contains('midtrans')) {
      botText =
          'Cara Pembayaran Kasir via Midtrans QRIS:\n'
          '1. Pilih menu makanan yang dipesan pelanggan di aplikasi POS.\n'
          '2. Klik "Proses Pembayaran QRIS".\n'
          '3. Tunjukkan kode QR dinamis di layar HP kepada pembeli untuk di-scan via GoPay/BCA/OVO/ShopeePay/Dana/BCA/dll.\n'
          '4. Saat pelanggan selesai bayar, sistem otomatis memverifikasi dan status berubah menjadi COMPLETED (Lunas)!';
    } else if (q.contains('batal') || q.contains('cancel') || q.contains('refund')) {
      botText =
          'Jika pesanan belum dibayar, kasir dapat menekan tombol "Batalkan Pesanan" di layar POS. Untuk pesanan yang sudah berstatus Lunas, silakan lapor kepada pengelola Organizer/Admin tenant.';
    } else {
      botText =
          'RamaiKan POS Terminal membantu tenant F&B mencatat pesanan & memproses transaksi aman via Midtrans.\n\n'
          'Untuk pertanyaan lebih lanjut atau bantuan darurat, silakan gunakan tombol "CS WhatsApp" di kanan atas.';
    }

    setState(() {
      _messages.add(ChatMessageItem(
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
            backgroundColor: AppConstants.error,
          ),
        );
      }
      return;
    }

    final message = Uri.encodeComponent(
      'Halo Customer Service RamaiKan! Saya staf kasir tenant RamaiKan butuh bantuan operasional aplikasi kasir.',
    );
    final url = Uri.parse('https://wa.me/$number?text=$message');

    if (await canLaunchUrl(url)) {
      await launchUrl(url, mode: LaunchMode.externalApplication);
    } else {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Gagal membuka aplikasi WhatsApp.'),
            backgroundColor: AppConstants.error,
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppConstants.surface,
      appBar: AppBar(
        backgroundColor: AppConstants.surfaceCard,
        elevation: 1,
        title: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(6),
              decoration: BoxDecoration(
                color: AppConstants.primary.withOpacity(0.2),
                borderRadius: BorderRadius.circular(10),
              ),
              child: const Icon(Icons.smart_toy_rounded, color: AppConstants.primary, size: 20),
            ),
            const SizedBox(width: 10),
            const Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'RamaiKan AI Assistant',
                  style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.bold,
                    color: AppConstants.textPrimary,
                  ),
                ),
                Text(
                  'Bantuan Kasir & Customer Service',
                  style: TextStyle(fontSize: 10, color: AppConstants.textSecondary),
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
                color: AppConstants.success,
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
            color: AppConstants.primary.withOpacity(0.1),
            child: Row(
              children: [
                const Icon(Icons.support_agent_rounded, size: 18, color: AppConstants.primary),
                const SizedBox(width: 8),
                const Expanded(
                  child: Text(
                    'Pusat bantuan & tanya jawab seputar POS Kasir',
                    style: TextStyle(fontSize: 11, color: AppConstants.textSecondary),
                  ),
                ),
                GestureDetector(
                  onTap: _openWhatsApp,
                  child: const Text(
                    'Chat CS',
                    style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: AppConstants.success),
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
                        CircleAvatar(
                          radius: 14,
                          backgroundColor: AppConstants.primary,
                          child: const Icon(Icons.smart_toy_rounded, size: 16, color: Colors.white),
                        ),
                        const SizedBox(width: 8),
                      ],
                      Flexible(
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                          decoration: BoxDecoration(
                            color: isUser ? AppConstants.primary : AppConstants.surfaceCard,
                            borderRadius: BorderRadius.only(
                              topLeft: const Radius.circular(16),
                              topRight: const Radius.circular(16),
                              bottomLeft: Radius.circular(isUser ? 16 : 4),
                              bottomRight: Radius.circular(isUser ? 4 : 16),
                            ),
                            border: isUser ? null : Border.all(color: AppConstants.surfaceElevated),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                msg.content,
                                style: TextStyle(
                                  fontSize: 13,
                                  height: 1.4,
                                  color: isUser ? Colors.white : AppConstants.textPrimary,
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
                                      color: isUser ? Colors.white70 : AppConstants.textMuted,
                                    ),
                                  ),
                                  if (!isUser && msg.isAiPowered) ...[
                                    const SizedBox(width: 6),
                                    const Icon(Icons.auto_awesome, size: 10, color: AppConstants.accent),
                                    const SizedBox(width: 2),
                                    const Text('Gemini AI', style: TextStyle(fontSize: 9, color: AppConstants.accent, fontWeight: FontWeight.bold)),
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

          // Loading typing indicator
          if (_isLoading)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
              child: Row(
                children: [
                  const SizedBox(
                    height: 14,
                    width: 14,
                    child: CircularProgressIndicator(strokeWidth: 2, color: AppConstants.primary),
                  ),
                  const SizedBox(width: 8),
                  Text(
                    'Asisten sedang mengetik...',
                    style: TextStyle(fontSize: 11, color: AppConstants.textMuted),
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
                      color: isCS ? AppConstants.success : AppConstants.textSecondary,
                    ),
                  ),
                  backgroundColor: isCS ? AppConstants.success.withOpacity(0.15) : AppConstants.surfaceCard,
                  side: BorderSide(
                    color: isCS ? AppConstants.success.withOpacity(0.4) : AppConstants.surfaceElevated,
                  ),
                  onPressed: () => _sendMessage(q),
                );
              },
            ),
          ),

          // Input field
          Container(
            padding: const EdgeInsets.all(10),
            color: AppConstants.surfaceCard,
            child: SafeArea(
              child: Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _textController,
                      style: const TextStyle(color: AppConstants.textPrimary, fontSize: 13),
                      decoration: InputDecoration(
                        hintText: 'Tulis pertanyaan seputar kasir POS...',
                        hintStyle: TextStyle(color: AppConstants.textMuted, fontSize: 13),
                        filled: true,
                        fillColor: AppConstants.surfaceElevated,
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
                      backgroundColor: AppConstants.primary,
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
