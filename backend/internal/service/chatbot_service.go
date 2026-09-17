package service

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
)

type ChatMessage struct {
	Role    string `json:"role"`    // "user" or "model" / "assistant"
	Content string `json:"content"` // message text
}

type ChatResponse struct {
	Reply              string   `json:"reply"`
	SuggestedQuestions []string `json:"suggestedQuestions,omitempty"`
	WhatsAppNumber     string   `json:"whatsAppNumber,omitempty"`
	IsAIPowered        bool     `json:"isAiPowered"`
}

type ChatbotConfig struct {
	WhatsAppNumber     string   `json:"whatsAppNumber"`
	HasAPIKey          bool     `json:"hasApiKey"`
	DefaultGreeting    string   `json:"defaultGreeting"`
	SuggestedQuestions []string `json:"suggestedQuestions"`
}

type ChatbotService interface {
	Ask(ctx context.Context, message string, history []ChatMessage) (*ChatResponse, error)
	GetConfig() *ChatbotConfig
}

type chatbotService struct {
	cfg        *config.Config
	httpClient *http.Client
}

func NewChatbotService(cfg *config.Config) ChatbotService {
	return &chatbotService{
		cfg: cfg,
		httpClient: &http.Client{
			Timeout: 20 * time.Second,
		},
	}
}

func (s *chatbotService) GetConfig() *ChatbotConfig {
	return &ChatbotConfig{
		WhatsAppNumber:  s.cfg.WhatsAppCSNumber,
		HasAPIKey:       s.cfg.GeminiAPIKey != "",
		DefaultGreeting: "Halo! Saya Asisten Pintar RamaiKan. Ada yang bisa saya bantu seputar pemesanan tiket, event, kasir tenant, scanner gerbang, atau informasi platform kami?",
		SuggestedQuestions: []string{
			"Bagaimana cara membeli tiket event?",
			"Apa saja 5 kategori event di RamaiKan?",
			"Metode pembayaran apa saja yang didukung?",
			"Bagaimana cara kerja scanner gerbang tiket?",
			"Bagaimana tenant vendor menggunakan aplikasi kasir?",
			"Bagaimana cara menghubungi Customer Service?",
		},
	}
}

// System prompt defining RamaiKan knowledge base for Gemini AI
const ramaikanSystemPrompt = `Anda adalah "RamaiKan Assistant", asisten AI resmi platform RamaiKan yang ramah, profesional, cerdas, dan responsif.
Tugas Anda adalah membantu pengunjung (Visitor), penyelenggara acara (Organizer), pedagang makanan (Vendor Tenant), staf gerbang (Gate Staff), dan Super Admin dalam menggunakan platform RamaiKan.

Berikut pengetahuan resmi tentang platform RamaiKan:
1. INFORMASI UMUM RAMAIKAN:
   - RamaiKan adalah ekosistem platform all-in-one untuk manajemen event terpadu di Indonesia: Tiket Online, Denah Kursi/Layout Venue, Scanner Pintu Masuk (Gate Staff App), dan Aplikasi Kasir Tenant Makanan/Minuman (Cashier POS App).
2. METODE PEMBAYARAN RESMI (MIDTRANS):
   - Seluruh pembayaran di RamaiKan HANYA menggunakan gateway resmi Midtrans (Snap Pop-up & Core API).
   - Ada 2 jenis transaksi yang aktif saat ini:
     a. Beli Tiket Event di Website RamaiKan (via Midtrans Snap: QRIS, GoPay, ShopeePay, Virtual Account BCA/Mandiri/BRI/BNI, Kartu Kredit, Alfamart/Indomaret).
     b. Beli Makanan / Minuman di Tenant Festival melalui Aplikasi Kasir Flutter POS (via Midtrans QRIS/Payment).
   - CATATAN PENTING: Fitur Saldo Internal / Dompet Digital & Penarikan Dana (Payout Manual) saat ini sedang DIKUNCI / DALAM PENGEMBANGAN (Segera Hadir) dan belum dirilis untuk peran apapun.
3. 5 KATEGORI INDUSTRI EVENT BAKU (STANDAR REGULASI):
   - RamaiKan memiliki 5 kategori event terstandarisasi yang tidak dapat ditambah sembarangan oleh pengguna:
     1. Konser & Musik (CONCERT)
     2. Festival Kuliner & F&B (CULINARY)
     3. Edukasi & Seminar/Workshop (WORKSHOP)
     4. Pameran & Seni/Ekspo (EXHIBITION)
     5. Olahraga & Turnamen (SPORTS)
4. TIKET & KEAMANAN BARCODE:
   - E-Ticket resmi dilengkapi Barcode Dinamis (anti-screenshot dengan rotasi countdown 30 detik) atau Barcode Statis tergantung paket event.
   - E-Ticket juga dikirimkan langsung ke email pembeli setelah pembayaran Midtrans berstatus Settlement / Lunas.
5. APLIKASI FLUTTER:
   - Gate Staff App: Aplikasi mobile petugas gerbang untuk scan barcode tiket pengunjung secara real-time dengan status 'VALID' dan pencegahan tiket ganda.
   - Cashier POS App: Aplikasi mobile kasir tenant F&B untuk mencatat pesanan menu, cetak struk, dan menerima pembayaran via Midtrans.
6. LAYANAN CUSTOMER SERVICE:
   - Pengguna dapat menghubungi Customer Service resmi RamaiKan via WhatsApp secara langsung jika membutuhkan bantuan khusus.

PETUNJUK GAYA KOMUNIKASI:
- Jawab dalam Bahasa Indonesia yang santun, jelas, dan informatif.
- Gunakan format bullet points atau penomoran untuk langkah-langkah agar mudah dibaca.
- Jika pengguna bertanya hal di luar ekosistem RamaiKan, jawab dengan sopan dan arahkan kembali ke topik event dan platform RamaiKan.
`

type geminiPart struct {
	Text string `json:"text"`
}

type geminiContent struct {
	Role  string       `json:"role"`
	Parts []geminiPart `json:"parts"`
}

type geminiRequest struct {
	SystemInstruction *geminiContent  `json:"systemInstruction,omitempty"`
	Contents          []geminiContent `json:"contents"`
}

type geminiResponse struct {
	Candidates []struct {
		Content struct {
			Parts []struct {
				Text string `json:"text"`
			} `json:"parts"`
		} `json:"content"`
	} `json:"candidates"`
	Error *struct {
		Message string `json:"message"`
		Code    int    `json:"code"`
	} `json:"error,omitempty"`
}

func (s *chatbotService) Ask(ctx context.Context, message string, history []ChatMessage) (*ChatResponse, error) {
	apiKey := strings.TrimSpace(s.cfg.GeminiAPIKey)

	// If API key is provided, attempt to call Google Gemini API
	if apiKey != "" {
		reply, err := s.callGeminiAPI(ctx, apiKey, message, history)
		if err == nil && reply != "" {
			return &ChatResponse{
				Reply:              reply,
				SuggestedQuestions: s.getSuggestedQuestions(message),
				WhatsAppNumber:     s.cfg.WhatsAppCSNumber,
				IsAIPowered:        true,
			}, nil
		}
		// If Gemini API call fails or rate limits, smoothly fall back to local engine below
	}

	// Local Intelligent Rule-Based Engine
	reply := s.generateLocalReply(message)
	return &ChatResponse{
		Reply:              reply,
		SuggestedQuestions: s.getSuggestedQuestions(message),
		WhatsAppNumber:     s.cfg.WhatsAppCSNumber,
		IsAIPowered:        false,
	}, nil
}

func (s *chatbotService) callGeminiAPI(ctx context.Context, apiKey string, message string, history []ChatMessage) (string, error) {
	// Prepare contents
	contents := make([]geminiContent, 0, len(history)+1)

	// Map past messages (limit to last 6 for prompt efficiency)
	startIdx := 0
	if len(history) > 6 {
		startIdx = len(history) - 6
	}

	for _, msg := range history[startIdx:] {
		role := "user"
		if msg.Role == "model" || msg.Role == "assistant" || msg.Role == "bot" {
			role = "model"
		}
		contents = append(contents, geminiContent{
			Role: role,
			Parts: []geminiPart{
				{Text: msg.Content},
			},
		})
	}

	// Add current user message
	contents = append(contents, geminiContent{
		Role: "user",
		Parts: []geminiPart{
			{Text: message},
		},
	})

	reqBody := geminiRequest{
		SystemInstruction: &geminiContent{
			Role: "system",
			Parts: []geminiPart{
				{Text: ramaikanSystemPrompt},
			},
		},
		Contents: contents,
	}

	bodyBytes, err := json.Marshal(reqBody)
	if err != nil {
		return "", err
	}

	modelsToTry := []string{
		"gemini-3.5-flash",
		"gemini-3.6-flash",
		"gemini-3.1-flash-lite",
		"gemini-flash-latest",
	}

	var lastErr error
	for _, modelName := range modelsToTry {
		url := fmt.Sprintf("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent?key=%s", modelName, apiKey)
		req, err := http.NewRequestWithContext(ctx, "POST", url, bytes.NewBuffer(bodyBytes))
		if err != nil {
			lastErr = err
			continue
		}
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("x-goog-api-key", apiKey)

		resp, err := s.httpClient.Do(req)
		if err != nil {
			lastErr = err
			continue
		}

		respBytes, err := io.ReadAll(resp.Body)
		resp.Body.Close()
		if err != nil {
			lastErr = err
			continue
		}

		var geminiResp geminiResponse
		if err := json.Unmarshal(respBytes, &geminiResp); err != nil {
			lastErr = err
			continue
		}

		if geminiResp.Error != nil {
			lastErr = fmt.Errorf("gemini api error (%s): %s", modelName, geminiResp.Error.Message)
			continue
		}

		if len(geminiResp.Candidates) > 0 && len(geminiResp.Candidates[0].Content.Parts) > 0 {
			text := strings.TrimSpace(geminiResp.Candidates[0].Content.Parts[0].Text)
			if text != "" {
				return text, nil
			}
		}
	}

	if lastErr != nil {
		return "", lastErr
	}
	return "", fmt.Errorf("no response candidates from gemini models")
}

func (s *chatbotService) generateLocalReply(msg string) string {
	q := strings.ToLower(strings.TrimSpace(msg))

	if q == "" {
		return "Halo! Ada yang bisa saya bantu terkait event, tiket, atau layanan RamaiKan?"
	}

	// 1. Greetings
	if strings.Contains(q, "halo") || strings.Contains(q, "hai") || strings.Contains(q, "hello") || strings.Contains(q, "hi") || strings.Contains(q, "selamat pagi") || strings.Contains(q, "selamat siang") || strings.Contains(q, "selamat malam") {
		return "Halo! Selamat datang di RamaiKan. Saya Asisten Virtual RamaiKan yang siap membantu Anda menjawab pertanyaan seputar:\n\n" +
			"• 🎟️ Pembelian & Barcode E-Ticket\n" +
			"• 🎪 5 Kategori Industri Event Resmi\n" +
			"• 💳 Pembayaran Resmi via Midtrans (QRIS, VA, E-Wallet)\n" +
			"• 📱 Aplikasi Scanner Gate Staff & Kasir Tenant F&B\n" +
			"• 💬 Layanan Kontak Customer Service WhatsApp\n\n" +
			"Ada hal khusus yang ingin Anda tanyakan?"
	}

	// 2. Buying Tickets / Cara Beli Tiket
	if strings.Contains(q, "beli tiket") || strings.Contains(q, "pesan tiket") || strings.Contains(q, "cara beli") || strings.Contains(q, "order tiket") || strings.Contains(q, "checkout") {
		return "Berikut panduan mudah membeli tiket di RamaiKan:\n\n" +
			"1. **Pilih Event**: Jelajahi daftar acara di halaman 'Jelajah Event' atau 'Beranda'.\n" +
			"2. **Pilih Kategori Tiket**: Tentukan zona atau kategori tiket (Duduk/Berdiri) dan jumlah tiket yang ingin dibeli.\n" +
			"3. **Isi Data Pemesan**: Lengkapi nama lengkap, email aktif, dan nomor WhatsApp.\n" +
			"4. **Pembayaran Midtrans**: Klik 'Bayar Sekarang' untuk membuka jendela Midtrans Snap. Pilih metode pembayaran favorit Anda (QRIS, GoPay, ShopeePay, Virtual Account Bank BCA/Mandiri/BRI/BNI, dll).\n" +
			"5. **E-Ticket Terbit**: Setelah pembayaran lunas, E-Ticket ber-barcode akan langsung tersedia di menu **'Tiket Saya'** dan salinannya dikirim ke email Anda!"
	}

	// 3. Payment Methods / Midtrans / Saldo / Payout
	if strings.Contains(q, "bayar") || strings.Contains(q, "midtrans") || strings.Contains(q, "qris") || strings.Contains(q, "rekening") || strings.Contains(q, "saldo") || strings.Contains(q, "payout") || strings.Contains(q, "wallet") || strings.Contains(q, "dompet") {
		return "Informasi resmi metode transaksi di platform RamaiKan:\n\n" +
			"✅ **Metode Pembayaran Aktif (Resmi Midtrans)**:\n" +
			"• **Beli Tiket Web**: QRIS, GoPay, ShopeePay, VA Bank (BCA, Mandiri, BRI, BNI), Kartu Kredit/Debit, Alfamart/Indomaret via Midtrans Snap.\n" +
			"• **Beli Makanan di Venue**: Pembayaran di booth kasir festival melalui aplikasi Flutter Kasir POS.\n\n" +
			"🔒 **Fitur Saldo Internal & Payout (Coming Soon)**:\n" +
			"• Modul dompet digital saldo internal dan pencairan dana manual saat ini berstatus *Under Development* (sedang dalam penyempurnaan sistem keamanan) dan belum dibuka untuk peran apapun."
	}

	// 4. 5 Event Categories / Kategori Event
	if strings.Contains(q, "kategori") || strings.Contains(q, "jenis event") || strings.Contains(q, "kategori industri") {
		return "RamaiKan mendukung **5 Kategori Industri Event Resmi** yang terstandarisasi dengan regulasi perizinan:\n\n" +
			"1. 🎵 **Konser & Musik (CONCERT)**: Konser musisi, pertunjukan musik langsung, festival musik akbar.\n" +
			"2. 🍜 **Kuliner & F&B (CULINARY)**: Festival makanan nusantara, bazaar UMKM kuliner, pasar malam rasa.\n" +
			"3. 🎓 **Workshop & Seminar (WORKSHOP)**: Pelatihan keterampilan praktis, seminar bisnis, masterclass ahli.\n" +
			"4. 🎨 **Pameran & Ekspo (EXHIBITION)**: Galeri seni rupa, ekspo industri, pameran produk inovatif.\n" +
			"5. 🏆 **Olahraga & Turnamen (SPORTS)**: Kompetisi olahraga, turnamen esport, fun run & maraton.\n\n" +
			"*Catatan: Kategori event telah dibakukan sesuai regulasi perizinan dan tidak dapat ditambahkan sembarangan.*"
	}

	// 5. Gate Staff / Scanner / Validasi Tiket
	if strings.Contains(q, "gate") || strings.Contains(q, "scanner") || strings.Contains(q, "scan") || strings.Contains(q, "pintu") || strings.Contains(q, "petugas") {
		return "Aplikasi **Gate Staff Scanner** RamaiKan (Flutter Mobile App):\n\n" +
			"• **Fungsi Utama**: Memvalidasi keaslian barcode tiket pengunjung di pintu gerbang masuk arena.\n" +
			"• **Teknologi Barcode Dinamis**: Mendukung pemindaian barcode yang berputar otomatis setiap 30 detik guna mencegah penipuan tiket hasil tangkapan layar (screenshot).\n" +
			"• **Pencegahan Tiket Ganda**: Jika tiket sudah pernah di-scan, sistem otomatis menampilkan peringatan 'TIKET SUDAH DIGUNAKAN' beserta rincian waktu scan pertama.\n" +
			"• **Login Petugas**: Petugas gerbang masuk menggunakan email dan password akun staf gerbang yang dibuatkan oleh Organizer."
	}

	// 6. Vendor Tenant & Cashier POS
	if strings.Contains(q, "vendor") || strings.Contains(q, "tenant") || strings.Contains(q, "kasir") || strings.Contains(q, "pos") || strings.Contains(q, "booth") || strings.Contains(q, "makanan") {
		return "Sistem **Tenant Vendor & Aplikasi Kasir POS** RamaiKan:\n\n" +
			"• **Dashboard Vendor (Web)**: Mengelola katalog produk makanan/minuman, daftar stan booth, staf kasir, dan ringkasan penjualan.\n" +
			"• **Aplikasi Kasir Mobile (Flutter POS)**: Memungkinkan kasir di stan booth memilih menu makanan secara cepat, menghitung total belanja, dan menerima pembayaran via Midtrans QRIS.\n" +
			"• **Undangan Organizer**: Organizer event dapat mengundang tenant UMKM untuk berpartisipasi di festival melalui modul Vendor Management."
	}

	// 7. Organizer / Buat Event
	if strings.Contains(q, "organizer") || strings.Contains(q, "buat event") || strings.Contains(q, "bikin event") || strings.Contains(q, "denah") || strings.Contains(q, "studio") {
		return "Fitur untuk **Event Organizer** di RamaiKan:\n\n" +
			"• **Event Studio 7 Langkah**: Wizard interaktif untuk menentukan Skala Acara, Kategori Industri (5 Kategori), Denah Venue, Kategori Tiket & Kursi, Rundown Jadwal, Pintu Gerbang (Gates), dan Tenant Vendor.\n" +
			"• **Pilihan Barcode Tiket**: Dukungan Barcode Dinamis (30s) atau Barcode Statis sesuai paket langganan.\n" +
			"• **Pengaturan Denah**: Visualisasi peta venue, zona festival berdiri, dan baris-kolom kursi duduk.\n" +
			"• **Paket & Limit**: Kapasitas penonton dan fitur dapat disesuaikan melalui paket langganan yang dipilih."
	}

	// 8. Customer Service / Kontak / CS WhatsApp
	if strings.Contains(q, "cs") || strings.Contains(q, "customer service") || strings.Contains(q, "hubungi") || strings.Contains(q, "bantuan") || strings.Contains(q, "whatsapp") || strings.Contains(q, "wa") || strings.Contains(q, "kontak") || strings.Contains(q, "telepon") {
		csText := "Anda dapat langsung menghubungi tim Customer Service resmi RamaiKan melalui tombol hijau **'Hubungi CS WhatsApp'** di pojok atas chat ini."
		if s.cfg.WhatsAppCSNumber != "" {
			csText += fmt.Sprintf(" Atau WhatsApp ke nomor: +%s.", s.cfg.WhatsAppCSNumber)
		}
		return csText + "\n\nTim bantuan kami siap membantu kendala tiket, perizinan event, kemitraan vendor, dan pertanyaan operasional lainnya pada jam operasional."
	}

	// Default intelligent fallback
	return fmt.Sprintf("Terima kasih atas pertanyaannya! Seputar \"%s\", Anda dapat menjelajahi menu terkait di platform RamaiKan atau memilih salah satu topik bantuan cepat di bawah.\n\nJika Anda membutuhkan bantuan mendesak dari tim support kami, silakan gunakan tombol **'Hubungi CS WhatsApp'**.", msg)
}

func (s *chatbotService) getSuggestedQuestions(lastMsg string) []string {
	l := strings.ToLower(lastMsg)
	if strings.Contains(l, "tiket") || strings.Contains(l, "beli") {
		return []string{
			"Metode pembayaran apa saja yang didukung?",
			"Bagaimana cara melihat tiket yang sudah dibeli?",
			"Apakah barcode tiket aman dari pemalsuan?",
		}
	}
	if strings.Contains(l, "bayar") || strings.Contains(l, "midtrans") {
		return []string{
			"Bagaimana cara beli tiket event?",
			"Apakah pembayaran tiket langsung otomatis terverifikasi?",
			"Hubungi CS WhatsApp",
		}
	}
	if strings.Contains(l, "organizer") || strings.Contains(l, "event") {
		return []string{
			"Apa saja 5 kategori event di RamaiKan?",
			"Bagaimana cara mengundang tenant kuliner?",
			"Bagaimana cara mengatur pintu gerbang tiket?",
		}
	}
	return []string{
		"Bagaimana cara membeli tiket event?",
		"Apa saja 5 kategori event di RamaiKan?",
		"Metode pembayaran apa saja yang didukung?",
		"Bagaimana cara menghubungi Customer Service?",
	}
}
