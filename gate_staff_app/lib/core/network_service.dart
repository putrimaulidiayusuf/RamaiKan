import 'dart:async';
import 'package:http/http.dart' as http;
import 'constants.dart';

class NetworkService {
  static final NetworkService _instance = NetworkService._internal();
  factory NetworkService() => _instance;
  NetworkService._internal();

  final StreamController<bool> _controller = StreamController<bool>.broadcast();
  Timer? _pollTimer;

  Stream<bool> get onConnectivityChanged => _controller.stream;
  bool _isOnline = true;
  bool get isOnline => _isOnline;

  Uri get _healthUri => Uri.parse(AppConstants.baseUrl).resolve('/health');

  void initialize() {
    _pollTimer?.cancel();
    checkCurrentStatus();
    _pollTimer = Timer.periodic(
      const Duration(seconds: 15),
      (_) => checkCurrentStatus(),
    );
  }

  Future<bool> checkCurrentStatus() async {
    bool online = false;
    try {
      final response = await http
          .get(_healthUri)
          .timeout(const Duration(seconds: 3));
      online = response.statusCode >= 200 && response.statusCode < 500;
    } catch (_) {
      online = false;
    }

    if (online != _isOnline) {
      _isOnline = online;
      if (!_controller.isClosed) {
        _controller.add(_isOnline);
      }
    }
    return _isOnline;
  }

  void dispose() {
    _pollTimer?.cancel();
    _pollTimer = null;
  }
}
