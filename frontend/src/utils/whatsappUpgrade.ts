export interface UpgradeWhatsAppParams {
  accountType: 'organizer' | 'vendor';
  accountName?: string;
  email?: string;
  currentPlan?: string;
  targetPlan?: string;
  resourceExceeded?: string;
}

const WHATSAPP_ADMIN_NUMBER = import.meta.env.VITE_WHATSAPP_ADMIN_NUMBER || '6281234567890';

export function getWhatsAppUpgradeUrl(params: UpgradeWhatsAppParams): string {
  const accountTypeLabel = params.accountType === 'organizer' ? 'Penyelenggara Acara (Organizer)' : 'Tenant & Merchant (Vendor)';
  const currentPlanStr = String(params.currentPlan || 'STANDAR').toUpperCase();
  
  let text = `Halo Admin RamaiKan,\n\nSaya ingin mengajukan perpanjangan/upgrade paket akun ${accountTypeLabel}.\n\n`;
  text += `📋 *STATUS AKUN SAAT INI:*\n`;
  text += `• Paket Aktif: *${currentPlanStr}*\n`;
  if (params.accountName) text += `• Nama Bisnis: ${params.accountName}\n`;
  if (params.email) text += `• Email Akun: ${params.email}\n`;
  
  if (params.resourceExceeded) {
    text += `• Kuota Terbatas: *${String(params.resourceExceeded).toUpperCase()}*\n`;
  }

  if (params.targetPlan) {
    text += `\n🚀 *MINAT UPGRADE KE:*\n• Paket Rekomendasi: *${String(params.targetPlan).toUpperCase()}*\n`;
  }

  text += `\nMohon informasi pilihan durasi paket, invoice, dan panduan aktivasi limit baru. Terima kasih!`;

  return `https://wa.me/${WHATSAPP_ADMIN_NUMBER}?text=${encodeURIComponent(text)}`;
}
