class GateInfo {
  final String id;
  final String name;
  final String? location;
  final String? accessCode;
  final String? scanStartTime;
  final String? scanEndTime;
  final String status;

  GateInfo({
    required this.id,
    required this.name,
    this.location,
    this.accessCode,
    this.scanStartTime,
    this.scanEndTime,
    required this.status,
  });

  factory GateInfo.fromJson(Map<String, dynamic> json) {
    return GateInfo(
      id: json['id'] ?? '',
      name: json['name'] ?? 'Gate Unnamed',
      location: json['location'],
      accessCode: json['accessCode'],
      scanStartTime: json['scanStartTime'],
      scanEndTime: json['scanEndTime'],
      status: json['status'] ?? 'ACTIVE',
    );
  }
}

class EventInfo {
  final String id;
  final String title;
  final String? startAt;
  final String? endAt;

  EventInfo({
    required this.id,
    required this.title,
    this.startAt,
    this.endAt,
  });

  factory EventInfo.fromJson(Map<String, dynamic> json) {
    return EventInfo(
      id: json['id'] ?? '',
      title: json['title'] ?? 'Event Unnamed',
      startAt: json['startAt'],
      endAt: json['endAt'],
    );
  }
}

class DeviceInfo {
  final String id;
  final String deviceName;
  final String deviceType;

  DeviceInfo({
    required this.id,
    required this.deviceName,
    required this.deviceType,
  });

  factory DeviceInfo.fromJson(Map<String, dynamic> json) {
    return DeviceInfo(
      id: json['id'] ?? 'DEVICE-01',
      deviceName: json['deviceName'] ?? 'Scanner Unit 01',
      deviceType: json['deviceType'] ?? 'QR_SCANNER',
    );
  }
}

class GateAssignment {
  final DateTime serverTime;
  final String gateStatus; // "OPEN" or "CLOSED"
  final GateInfo? gate;
  final EventInfo? event;
  final DeviceInfo? defaultDevice;
  final String? staffCode;
  final String? position;
  final String? staffName;
  final String? organizerName;

  GateAssignment({
    required this.serverTime,
    required this.gateStatus,
    this.gate,
    this.event,
    this.defaultDevice,
    this.staffCode,
    this.position,
    this.staffName,
    this.organizerName,
  });

  factory GateAssignment.fromJson(Map<String, dynamic> json) {
    return GateAssignment(
      serverTime: DateTime.tryParse(json['serverTime'] ?? '') ?? DateTime.now(),
      gateStatus: json['gateStatus'] ?? 'CLOSED',
      gate: json['gate'] != null ? GateInfo.fromJson(json['gate']) : null,
      event: json['event'] != null ? EventInfo.fromJson(json['event']) : null,
      defaultDevice: json['defaultDevice'] != null
          ? DeviceInfo.fromJson(json['defaultDevice'])
          : null,
      staffCode: json['staffCode'],
      position: json['position'],
      staffName: json['staffName'],
      organizerName: json['organizerName'],
    );
  }
}
