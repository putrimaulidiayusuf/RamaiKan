class CashierAssignment {
  final String id;
  final String cashierId;
  final String boothId;
  final String boothName;
  final String? boothLocation;
  final String vendorName;
  final String cashierName;
  final String cashierCode;
  final String status;
  final DateTime startAt;
  final DateTime? endAt;

  CashierAssignment({
    required this.id,
    required this.cashierId,
    required this.boothId,
    required this.boothName,
    this.boothLocation,
    required this.vendorName,
    required this.cashierName,
    required this.cashierCode,
    required this.status,
    required this.startAt,
    this.endAt,
  });

  factory CashierAssignment.fromJson(Map<String, dynamic> json) {
    final booth = json['booth'] as Map<String, dynamic>? ?? {};
    final cashier = json['cashier'] as Map<String, dynamic>? ?? {};
    final vendor = cashier['vendor'] as Map<String, dynamic>? ?? {};
    final user = cashier['user'] as Map<String, dynamic>? ?? {};

    return CashierAssignment(
      id: json['id'] ?? '',
      cashierId: json['cashierId'] ?? cashier['id'] ?? '',
      boothId: json['boothId'] ?? booth['id'] ?? '',
      boothName: booth['name'] ?? json['boothName'] ?? '',
      boothLocation: booth['location'] ?? json['boothLocation'],
      vendorName: vendor['businessName'] ?? json['vendorName'] ?? '',
      cashierName: user['name'] ?? json['cashierName'] ?? '',
      cashierCode: cashier['cashierCode'] ?? json['cashierCode'] ?? '',
      status: json['status'] ?? 'ACTIVE',
      startAt: DateTime.tryParse(json['startAt'] ?? '') ?? DateTime.now(),
      endAt: json['endAt'] != null ? DateTime.tryParse(json['endAt']) : null,
    );
  }
}
