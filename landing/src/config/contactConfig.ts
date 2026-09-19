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

/**
 * Normalizes a WhatsApp phone number into international format (digits only, e.g. 0821... -> 62821...)
 */
export function formatWhatsAppNumber(raw?: string): string {
  const number = (raw || process.env.NEXT_PUBLIC_WHATSAPP_CS_NUMBER || '082119950272').replace(/[^0-9]/g, '');
  if (number.startsWith('0')) {
    return '62' + number.slice(1);
  }
  return number || '6282119950272';
}

// Configurable Admin Email & WhatsApp Number
export const CONTACT_CONFIG = {
  ADMIN_EMAIL: 'ADMIN_EMAIL_HERE',
  get WHATSAPP_NUMBER(): string {
    return formatWhatsAppNumber(process.env.NEXT_PUBLIC_WHATSAPP_CS_NUMBER);
  },
  APP_URL: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:5173',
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

