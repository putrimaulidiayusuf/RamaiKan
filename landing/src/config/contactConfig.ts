export interface OrderRequestPayload {
  name: string;
  email: string;
  whatsapp: string;
  organization: string;
  planId: string;
  planName: string;
  durationMonths: number;
  durationLabel: string;
  totalPriceFormatted: string;
  message?: string;
}

// Configurable Admin Email & WhatsApp Number
export const CONTACT_CONFIG = {
  ADMIN_EMAIL: 'ADMIN_EMAIL_HERE',
  WHATSAPP_NUMBER: '6281234567890', // Configurable WhatsApp Number Placeholder (format international tanpa tanda +)
  APP_URL: 'http://localhost:5173', // URL ke RamaiKan Web Application yang sedang aktif
};

/**
 * Generates an official WhatsApp click-to-chat URL with pre-filled order details.
 */
export function generateWhatsAppOrderUrl(order: OrderRequestPayload): string {
  const text = `Halo RamaiKan,

Saya ingin mengonfirmasi pesanan akun Penyelenggara Acara:

📋 *RINCIAN PAKET:*
• Paket: *${order.planName}*
• Durasi Langganan: *${order.durationLabel}*
• Estimasi Investasi: *${order.totalPriceFormatted}*

👤 *DATA PENYELENGGARA:*
• Nama Lengkap: ${order.name}
• Organisasi / Perusahaan: ${order.organization}
• Alamat Email: ${order.email}
• No. WhatsApp: ${order.whatsapp}
${order.message ? `• Catatan Kebutuhan: ${order.message}\n` : ''}
Mohon arahan dan instruksi untuk proses aktivasi akun dan verifikasi selengkapnya. Terima kasih!`;

  return `https://wa.me/${CONTACT_CONFIG.WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

/**
 * Generates a direct WhatsApp click-to-chat URL with an optional custom message.
 */
export function getWhatsAppContactUrl(message?: string): string {
  const defaultText = 'Halo Admin RamaiKan, saya ingin konsultasi seputar layanan platform ticketing.';
  const text = message || defaultText;
  return `https://wa.me/${CONTACT_CONFIG.WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

