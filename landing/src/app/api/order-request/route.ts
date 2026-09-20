import { NextResponse } from 'next/server';
import { CONTACT_CONFIG } from '@/config/contactConfig';

export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Validate essential fields
    if (!body.name || !body.email || !body.whatsapp || !body.organization || !body.planName) {
      return NextResponse.json(
        { error: 'Semua kolom wajib diisi lengkap.' },
        { status: 400 }
      );
    }

    // Configurable email notification integration point
    // In production, the owner can easily plug in Resend, SendGrid, or nodemailer here
    console.log(`[ORDER_REQUEST] Sending notification to ${CONTACT_CONFIG.ADMIN_EMAIL}:`, {
      name: body.name,
      email: body.email,
      whatsapp: body.whatsapp,
      organization: body.organization,
      plan: body.planName,
      duration: body.durationLabel,
      totalPrice: body.totalPriceFormatted,
      message: body.message || '-',
      timestamp: new Date().toISOString(),
    });

    return NextResponse.json({
      success: true,
      message: 'Permintaan pemesanan akun berhasil diterima.',
      orderData: body,
    });
  } catch (error) {
    console.error('[ORDER_REQUEST_ERROR]', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan internal server saat memproses permintaan.' },
      { status: 500 }
    );
  }
}
