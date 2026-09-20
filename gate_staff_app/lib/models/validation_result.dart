class ValidationResult {
  final String ticketCode;
  final bool isValid;
  final DateTime validationTime;
  final String gateName;
  final String deviceName;
  final String? errorReason;
  final bool isOfflineResult;

  ValidationResult({
    required this.ticketCode,
    required this.isValid,
    required this.validationTime,
    required this.gateName,
    required this.deviceName,
    this.errorReason,
    this.isOfflineResult = false,
  });

  String get statusCategory {
    if (isValid) return 'ACCESS_GRANTED';
    if (errorReason?.contains('ALREADY_USED') == true ||
        errorReason?.contains('TICKET_ALREADY_USED') == true) {
      return 'ALREADY_USED';
    }
    if (errorReason?.contains('WRONG_EVENT') == true ||
        errorReason?.contains('TICKET_WRONG_EVENT') == true) {
      return 'WRONG_EVENT';
    }
    return 'ACCESS_DENIED';
  }

  factory ValidationResult.fromJson(Map<String, dynamic> json, {bool isOffline = false}) {
    return ValidationResult(
      ticketCode: json['ticketCode'] ?? '',
      isValid: json['isValid'] ?? false,
      validationTime: DateTime.tryParse(json['validationTime'] ?? '') ?? DateTime.now(),
      gateName: json['gateName'] ?? 'Gate',
      deviceName: json['deviceName'] ?? 'Device',
      errorReason: json['errorReason'],
      isOfflineResult: isOffline,
    );
  }
}
