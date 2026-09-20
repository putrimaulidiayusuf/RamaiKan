import apiClient from './client';

export interface ChatMessage {
  role: 'user' | 'model' | 'assistant';
  content: string;
}

export interface ChatResponse {
  reply: string;
  suggestedQuestions?: string[];
  whatsAppNumber?: string;
  isAiPowered: boolean;
}

export interface ChatbotConfig {
  whatsAppNumber: string;
  hasApiKey: boolean;
  defaultGreeting: string;
  suggestedQuestions: string[];
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export const chatbotService = {
  // Ask Chatbot (Backend handles Gemini API or local intelligent fallback)
  askChatbot: async (message: string, history: ChatMessage[] = []): Promise<ChatResponse> => {
    try {
      const response = await apiClient.post<ApiResponse<ChatResponse>>('/chatbot/ask', {
        message,
        history,
      });
      return response.data.data;
    } catch {
      // Local domain knowledge fallback
      const q = message.toLowerCase().trim();
      let reply = 'Terima kasih atas pertanyaan Anda seputar platform RamaiKan!\n\n' +
        '• 🎟️ Pembelian & Barcode E-Ticket Resmi Midtrans\n' +
        '• 🎪 5 Kategori Industri Event Resmi (Konser, Kuliner, Workshop, Pameran, Olahraga)\n' +
        '• 💳 Pembayaran Resmi via Midtrans (QRIS, VA Bank, E-Wallet)\n' +
        '• 📱 Scanner Gate Staff & Aplikasi Kasir POS Tenant\n\n' +
        'Untuk bantuan langsung dengan tim support kami, silakan gunakan tombol **"CS WA"** di pojok atas chat.';

      if (q.includes('tiket') || q.includes('beli') || q.includes('order') || q.includes('pesan')) {
        reply = 'Berikut panduan cara membeli tiket di RamaiKan:\n\n' +
          '1. **Pilih Event**: Temukan acara yang ingin dihadiri di Beranda atau Jelajah Event.\n' +
          '2. **Pilih Kategori Tiket**: Tentukan zona atau kategori tiket dan jumlah tiket.\n' +
          '3. **Isi Data Pemesan**: Masukkan nama lengkap, email aktif, dan nomor telepon.\n' +
          '4. **Pembayaran Midtrans**: Bayar via QRIS, Virtual Account BCA/Mandiri/BRI/BNI, GoPay, ShopeePay, dsb.\n' +
          '5. **E-Ticket Terbit**: E-Ticket ber-barcode otomatis tampil di menu **"Tiket Saya"** dan dikirimkan ke email Anda!';
      } else if (q.includes('kategori') || q.includes('jenis')) {
        reply = 'RamaiKan memiliki **5 Kategori Event Resmi**:\n\n' +
          '1. 🎵 **Konser & Musik (CONCERT)**\n' +
          '2. 🍜 **Kuliner & F&B (CULINARY)**\n' +
          '3. 🎓 **Workshop & Seminar (WORKSHOP)**\n' +
          '4. 🎨 **Pameran & Seni (EXHIBITION)**\n' +
          '5. 🏆 **Olahraga & Turnamen (SPORTS)**\n\n' +
          '*Kategori telah dibakukan sesuai regulasi perizinan event.*';
      } else if (q.includes('bayar') || q.includes('midtrans') || q.includes('saldo') || q.includes('payout')) {
        reply = 'Informasi Transaksi di RamaiKan:\n\n' +
          '✅ **Pembayaran Resmi**: HANYA melalui Midtrans Snap & QRIS resmi (BCA, Mandiri, BRI, BNI, QRIS, GoPay, ShopeePay).\n' +
          '🔒 **Saldo Internal & Payout**: Modul saldo dompet & penarikan dana manual saat ini dikunci / dalam pengembangan (*Coming Soon*).';
      } else if (q.includes('cs') || q.includes('whatsapp') || q.includes('wa') || q.includes('kontak') || q.includes('bantuan')) {
        reply = 'Anda dapat menghubungi Customer Service resmi RamaiKan via WhatsApp secara langsung melalui tombol hijau **"CS WA"** di bagian atas chat ini!';
      }

      return {
        reply,
        isAiPowered: false,
        whatsAppNumber: import.meta.env.VITE_WHATSAPP_CS_NUMBER || '',
        suggestedQuestions: [
          'Bagaimana cara membeli tiket event?',
          'Apa saja 5 kategori event di RamaiKan?',
          'Metode pembayaran apa saja yang didukung?',
        ],
      };
    }
  },

  // Get Chatbot & WhatsApp CS Configuration
  getConfig: async (): Promise<ChatbotConfig> => {
    try {
      const response = await apiClient.get<ApiResponse<ChatbotConfig>>('/chatbot/config');
      return response.data.data;
    } catch {
      return {
        whatsAppNumber: import.meta.env.VITE_WHATSAPP_CS_NUMBER || '',
        hasApiKey: false,
        defaultGreeting: 'Halo! Saya Asisten Pintar RamaiKan. Ada yang bisa saya bantu seputar event, tiket, scanner gerbang, atau kasir tenant?',
        suggestedQuestions: [
          'Bagaimana cara membeli tiket event?',
          'Apa saja 5 kategori event di RamaiKan?',
          'Metode pembayaran apa saja yang didukung?',
          'Bagaimana cara kerja scanner gerbang tiket?',
        ],
      };
    }
  },
};

export default chatbotService;
