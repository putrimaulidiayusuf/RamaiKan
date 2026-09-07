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
      productId: json['productId'] ?? '',
      productName: json['productName'] ?? '',
      unitPrice: (json['unitPrice'] as num?)?.toDouble() ?? 0.0,
      quantity: (json['quantity'] as num?)?.toInt() ?? 0,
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
    required this.items,
    required this.createdAt,
    this.expiresAt,
  });

  factory PosOrder.fromJson(Map<String, dynamic> json) {
    return PosOrder(
      id: json['id'] ?? '',
      orderNumber: json['orderNumber'] ?? '',
      cashierId: json['cashierId'] ?? '',
      boothId: json['boothId'] ?? '',
      status: json['status'] ?? '',
      totalAmount: (json['totalAmount'] as num?)?.toDouble() ?? 0.0,
      paymentReference: json['paymentReference'] ?? '',
      paymentQrPayload: json['paymentQrPayload'] ?? '',
      items: (json['items'] as List<dynamic>?)
              ?.map((e) => PosOrderItem.fromJson(e as Map<String, dynamic>))
              .toList() ??
          [],
      createdAt: DateTime.tryParse(json['createdAt'] ?? '') ?? DateTime.now(),
      expiresAt: json['expiresAt'] != null ? DateTime.tryParse(json['expiresAt']) : null,
    );
  }

  bool get isPending => status == 'PENDING_CONFIRMATION';
  bool get isCompleted => status == 'COMPLETED';
  bool get isCancelled => status == 'CANCELLED' || status == 'EXPIRED';
}
