import * as XLSX from 'xlsx';

export interface ScanHistoryRowInput {
  index?: number;
  id?: string;
  ticketCode?: string;
  orderId?: string;
  ticketId?: string;
  holderName?: string;
  userName?: string;
  holderEmail?: string;
  userEmail?: string;
  holderPhone?: string;
  userPhone?: string;
  holderNik?: string;
  holderNIK?: string;
  categoryName?: string;
  sessionName?: string;
  price?: number;
  purchasedAt?: string | Date;
  createdAt?: string | Date;
  validatedAt?: string | Date;
  gateName?: string;
  scannedBy?: string;
  staffName?: string;
  status?: string;
}

export interface CashierTransactionRowInput {
  index?: number;
  id?: string;
  orderNumber?: string;
  orderId?: string;
  paymentReference?: string;
  cashierName?: string;
  staffName?: string;
  boothName?: string;
  vendorName?: string;
  createdAt?: string | Date;
  paymentMethod?: string;
  type?: string;
  items?: Array<{
    name?: string;
    productName?: string;
    quantity?: number;
    qty?: number;
    price?: number;
    unitPrice?: number;
  }>;
  totalItemsCount?: number;
  totalQuantity?: number;
  amount?: number;
  totalAmount?: number;
  status?: string;
  notes?: string;
}

/**
 * Format date to standard Indonesian localized string: DD/MM/YYYY HH:mm:ss WIB
 */
function formatIndonesianDateTime(dateVal?: string | Date | null): string {
  if (!dateVal) return '-';
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleString('id-ID', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }) + ' WIB';
  } catch {
    return '-';
  }
}

/**
 * Format currency number to standard Indonesian Rupiah number
 */
function formatRupiahNumber(val?: number | null): number {
  if (val === null || val === undefined || isNaN(Number(val))) return 0;
  return Math.round(Number(val));
}

/**
 * Export Ticket Scan / Validation History to .xlsx
 */
export function exportTicketScanHistoryToExcel(
  attendees: ScanHistoryRowInput[],
  eventTitle: string = 'Event'
) {
  const cleanEventTitle = eventTitle.replace(/[/\\?%*:|"<>]/g, '-').trim() || 'Event';
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');

  const dataRows = attendees.map((att, idx) => {
    const holderName = att.holderName || att.userName || 'Pengunjung';
    const holderEmail = att.holderEmail || att.userEmail || '-';
    const holderPhone = att.holderPhone || att.userPhone || '-';
    const holderNik = att.holderNik || att.holderNIK || '-';
    const ticketCode = att.ticketCode || (att.id ? att.id.slice(0, 8) : '-');
    const staffName = att.scannedBy || att.staffName || (att.status === 'USED' ? 'Staff Gate Scanner' : '-');
    const gateName = att.gateName || (att.status === 'USED' ? 'Gate Masuk' : '-');
    const category = att.categoryName || 'Reguler';
    const price = formatRupiahNumber(att.price);

    const purchasedAt = formatIndonesianDateTime(att.purchasedAt || att.createdAt);
    const scannedAt = formatIndonesianDateTime(att.validatedAt || (att.status === 'USED' ? att.createdAt : null));
    const statusText = att.status === 'USED' ? 'SUDAH DIGUNAKAN (CHECKED-IN)' : 'BELUM DIGUNAKAN (VALID)';

    return {
      'No.': idx + 1,
      'Nama Staff Scanner': staffName,
      'Pintu / Gate': gateName,
      'Kode Tiket': ticketCode,
      'Kategori Tiket': category,
      'Nama Pembeli': holderName,
      'Email Pembeli': holderEmail,
      'Nomor HP / WhatsApp': holderPhone,
      'NIK KTP': holderNik,
      'Waktu Pembelian': purchasedAt,
      'Waktu Scan Tiket': scannedAt,
      'Status Tiket': statusText,
      'Total Bayar (Rp)': price,
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(dataRows);

  // Set column widths for optimal reading
  worksheet['!cols'] = [
    { wch: 6 },  // No.
    { wch: 22 }, // Nama Staff Scanner
    { wch: 18 }, // Pintu / Gate
    { wch: 20 }, // Kode Tiket
    { wch: 18 }, // Kategori Tiket
    { wch: 24 }, // Nama Pembeli
    { wch: 28 }, // Email Pembeli
    { wch: 18 }, // Nomor HP / WhatsApp
    { wch: 20 }, // NIK KTP
    { wch: 24 }, // Waktu Pembelian
    { wch: 24 }, // Waktu Scan Tiket
    { wch: 26 }, // Status Tiket
    { wch: 18 }, // Total Bayar (Rp)
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Riwayat Scan Tiket');

  // Generate file download
  const filename = `Riwayat_Scan_Tiket_${cleanEventTitle}_${dateStr}.xlsx`;
  XLSX.writeFile(workbook, filename);
}

/**
 * Export Cashier / Booth POS Sales History to .xlsx
 */
export function exportCashierHistoryToExcel(
  transactions: CashierTransactionRowInput[],
  options?: {
    boothName?: string;
    vendorName?: string;
  }
) {
  const boothTitle = (options?.boothName || options?.vendorName || 'Booth')
    .replace(/[/\\?%*:|"<>]/g, '-')
    .trim();
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');

  let totalGrandSales = 0;
  let totalGrandItems = 0;

  const dataRows = transactions.map((tx, idx) => {
    const invoiceNo = tx.orderNumber || tx.paymentReference || (tx.id ? tx.id.slice(0, 10) : `TXN-${idx + 1}`);
    const staffName = tx.cashierName || tx.staffName || 'Kasir Booth';
    const boothName = tx.boothName || options?.boothName || 'Booth Merchant';
    const txDate = formatIndonesianDateTime(tx.createdAt);
    const paymentMethod = tx.paymentMethod || (tx.type === 'PURCHASE' ? 'CASHLESS QR' : tx.type || 'CASHLESS');

    // Parse items details and calculate total items
    let itemsDetailText = '-';
    let itemsCount = 0;

    if (Array.isArray(tx.items) && tx.items.length > 0) {
      itemsDetailText = tx.items
        .map((it) => {
          const name = it.name || it.productName || 'Item';
          const qty = it.quantity || it.qty || 1;
          const price = formatRupiahNumber(it.price || it.unitPrice);
          itemsCount += qty;
          return `${name} (x${qty} @Rp${price.toLocaleString('id-ID')})`;
        })
        .join(', ');
    } else {
      itemsCount = tx.totalItemsCount || tx.totalQuantity || 1;
      itemsDetailText = `${itemsCount} item pesanan booth`;
    }

    const totalAmount = formatRupiahNumber(tx.totalAmount ?? tx.amount);
    totalGrandSales += totalAmount;
    totalGrandItems += itemsCount;

    let statusLabel = 'SUKSES';
    if (tx.status === 'COMPLETED' || tx.status === 'PAID' || tx.status === 'SUCCESS') {
      statusLabel = 'SUKSES (LUNAS)';
    } else if (tx.status === 'REFUNDED') {
      statusLabel = 'DIREFUND';
    } else if (tx.status === 'CANCELLED' || tx.status === 'EXPIRED') {
      statusLabel = 'DIBATALKAN';
    } else if (tx.status === 'PENDING_CONFIRMATION' || tx.status === 'PENDING') {
      statusLabel = 'MENUNGGU PEMBAYARAN';
    } else if (tx.status) {
      statusLabel = tx.status;
    }

    return {
      'No.': idx + 1,
      'Nomor Invoice / Order ID': invoiceNo,
      'Nama Staff / Kasir': staffName,
      'Nama Booth': boothName,
      'Waktu Transaksi': txDate,
      'Metode Pembayaran': paymentMethod,
      'Rincian Item Produk': itemsDetailText,
      'Total Berapa Item': itemsCount,
      'Total Bayar (Rp)': totalAmount,
      'Status Transaksi': statusLabel,
      'Catatan': tx.notes || '-',
    };
  });

  // Add Summary Total Row at the end
  if (dataRows.length > 0) {
    dataRows.push({
      'No.': '' as any,
      'Nomor Invoice / Order ID': 'TOTAL KESELURUHAN' as any,
      'Nama Staff / Kasir': '' as any,
      'Nama Booth': '' as any,
      'Waktu Transaksi': '' as any,
      'Metode Pembayaran': '' as any,
      'Rincian Item Produk': '' as any,
      'Total Berapa Item': totalGrandItems,
      'Total Bayar (Rp)': totalGrandSales,
      'Status Transaksi': '' as any,
      'Catatan': '' as any,
    });
  }

  const worksheet = XLSX.utils.json_to_sheet(dataRows);

  // Set column widths for optimal reading
  worksheet['!cols'] = [
    { wch: 6 },  // No.
    { wch: 25 }, // Nomor Invoice / Order ID
    { wch: 20 }, // Nama Staff / Kasir
    { wch: 22 }, // Nama Booth
    { wch: 24 }, // Waktu Transaksi
    { wch: 18 }, // Metode Pembayaran
    { wch: 40 }, // Rincian Item Produk
    { wch: 16 }, // Total Berapa Item
    { wch: 18 }, // Total Bayar (Rp)
    { wch: 22 }, // Status Transaksi
    { wch: 20 }, // Catatan
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Riwayat Kasir');

  // Generate file download
  const filename = `Riwayat_Kasir_${boothTitle}_${dateStr}.xlsx`;
  XLSX.writeFile(workbook, filename);
}
