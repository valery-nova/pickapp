import 'package:flutter/foundation.dart';

/// Backend base URL, injected with `--dart-define=API_BASE_URL=https://...`.
/// Debug builds fall back to the Android emulator host loopback; release builds
/// have no fallback so a missing value is reported instead of hitting a stale URL.
class AppConfig {
  static const String _fromEnv = String.fromEnvironment('API_BASE_URL');

  static String get apiBase {
    if (_fromEnv.isNotEmpty) return _fromEnv;
    return kDebugMode ? 'http://10.0.2.2:4000' : '';
  }

  static bool get isConfigured => apiBase.isNotEmpty;
}
