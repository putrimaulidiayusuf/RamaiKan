class PosOrderItem {
  final String productId;
  final String productName;
  final double unitPrice;
  final int quantity;
  final double subtotal;

  PosOrderItem({
    required this.productId,
    required this.productName,
    required this.unitPrice,
    required this.quantity,
    required this.subtotal,
  });

  factory PosOrderItem.fromJson(Map<String, dynamic> json) {
    return PosOrderItem(
      productId: json['productId']?.toString() ?? json['product_id']?.toString() ?? '',
      productName: json['productName']?.toString() ?? json['name']?.toString() ?? json['product']?['name']?.toString() ?? 'Item',
      unitPrice: (json['unitPrice'] as num?)?.toDouble() ?? (json['price'] as num?)?.toDouble() ?? 0.0,
      quantity: (json['quantity'] as num?)?.toInt() ?? 1,
      subtotal: (json['subtotal'] as num?)?.toDouble() ?? 0.0,
    );
  }
}

class PosOrder {
  final String id;
  final String orderNumber;
  final String cashierId;
  final String boothId;
  final String status;
  final double totalAmount;
  final String paymentReference;
  final String paymentQrPayload;
  final String? paymentMethod;
  final String? snapToken;
  final String? paymentUrl;
  final List<PosOrderItem> items;
  final DateTime createdAt;
  final DateTime? expiresAt;

  PosOrder({
    required this.id,
    required this.orderNumber,
    required this.cashierId,
    required this.boothId,
    required this.status,
    required this.totalAmount,
    required this.paymentReference,
    required this.paymentQrPayload,
    this.paymentMethod,
    this.snapToken,
    this.paymentUrl,
    required this.items,
    required this.createdAt,
    this.expiresAt,
  });

  factory PosOrder.fromJson(Map<String, dynamic> rawJson) {
    final nestedOrder = rawJson['order'] is Map
        ? Map<String, dynamic>.from(rawJson['order'] as Map)
        : null;
    final json = nestedOrder ?? rawJson;

    List<PosOrderItem> parsedItems = [];
    if (json['items'] is List) {
      parsedItems = (json['items'] as List)
          .map((e) => PosOrderItem.fromJson(Map<String, dynamic>.from(e as Map)))
          .toList();
    }

    DateTime parsedCreated = DateTime.now();
    if (json['createdAt'] != null || json['created_at'] != null) {
      final val = (json['createdAt'] ?? json['created_at']).toString();
      parsedCreated = DateTime.tryParse(val) ?? DateTime.now();
    }

    DateTime? parsedExpires;
    if (json['expiresAt'] != null || json['expires_at'] != null) {
      final val = (json['expiresAt'] ?? json['expires_at']).toString();
      parsedExpires = DateTime.tryParse(val);
    }

    final paymentUrl = (rawJson['paymentUrl'] ??
            rawJson['payment_url'] ??
            json['paymentUrl'] ??
            json['payment_url'])
        ?.toString();
    final snapToken = (rawJson['snapToken'] ??
            rawJson['snap_token'] ??
            json['snapToken'] ??
            json['snap_token'])
        ?.toString();
    final qrPayload = (rawJson['qrPayload'] ??
            rawJson['qr_payload'] ??
            json['paymentQrPayload'] ??
            json['payment_qr_payload'] ??
            paymentUrl ??
            json['paymentReference'] ??
            json['payment_reference'] ??
            '')
        .toString();

    return PosOrder(
      id: json['id']?.toString() ?? '',
      orderNumber: json['orderNumber']?.toString() ?? json['order_number']?.toString() ?? 'TXN-${DateTime.now().millisecondsSinceEpoch}',
      cashierId: json['cashierId']?.toString() ?? json['cashier_id']?.toString() ?? '',
      boothId: json['boothId']?.toString() ?? json['booth_id']?.toString() ?? '',
      status: json['status']?.toString() ?? 'COMPLETED',
      totalAmount: (json['totalAmount'] as num?)?.toDouble() ?? (json['total_amount'] as num?)?.toDouble() ?? 0.0,
      paymentReference: (rawJson['paymentReference'] ?? json['paymentReference'] ?? json['payment_reference'] ?? '').toString(),
      paymentQrPayload: qrPayload,
      paymentMethod: (json['paymentMethod'] ?? json['payment_method'])?.toString(),
      snapToken: snapToken,
      paymentUrl: paymentUrl,
      items: parsedItems,
      createdAt: parsedCreated,
      expiresAt: parsedExpires,
    );
  }

  String get displayPaymentMethod {
    switch ((paymentMethod ?? '').toUpperCase()) {
      case 'CASH':
        return 'Tunai (Cash)';
      case 'EDC':
        return 'Mesin EDC / Kartu';
      case 'TRANSFER':
        return 'Transfer Bank';
      case 'QRIS':
        return 'QRIS (Midtrans)';
      case 'VIRTUAL_ACCOUNT':
        return 'Virtual Account (Midtrans)';
      case 'CREDIT_CARD':
        return 'Kartu Kredit (Midtrans)';
      case 'MIDTRANS':
        return 'Midtrans Snap';
      default:
        return (paymentUrl != null && paymentUrl!.isNotEmpty)
            ? 'Midtrans Snap'
            : 'POS Booth';
    }
  }

  bool get hasMidtrans => paymentUrl != null && paymentUrl!.isNotEmpty;
  bool get isPending => status == 'PENDING_CONFIRMATION';
  bool get isCompleted => status == 'COMPLETED';
  bool get isCancelled => status == 'CANCELLED' || status == 'EXPIRED';
}
