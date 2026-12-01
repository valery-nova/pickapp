import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../core/api_client.dart';
import '../../core/models.dart';
import '../../core/repository.dart';

enum AuthStatus { loading, anonymous, authenticated }

const _cookieKey = 'pickapp.cookies';

/// Loads the cookie jar saved by a previous run (demo sessions).
Future<Map<String, String>> loadSavedCookies() async {
  try {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getStringList(_cookieKey) ?? const [];
    return {
      for (final entry in raw)
        if (entry.contains('='))
          entry.substring(0, entry.indexOf('=')):
              entry.substring(entry.indexOf('=') + 1),
    };
  } on Object {
    return {};
  }
}

Future<void> saveCookies(Map<String, String> cookies) async {
  try {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setStringList(
        _cookieKey, [for (final e in cookies.entries) '${e.key}=${e.value}']);
  } on Object {
    // persistence is a convenience; the session still works in memory
  }
}

/// Holds who is signed in and which business they own.
class AuthController extends ChangeNotifier {
  AuthController(this.repository);

  final PickappRepository repository;

  AuthStatus status = AuthStatus.loading;
  SessionUser? user;
  Business? business;
  String? dataMode;
  String? authMode;
  Object? startupError;

  /// Clerk sign-in is not wired into the app yet; only the backend demo mode works.
  bool get clerkOnly => authMode == 'clerk';

  bool get isEntrepreneur => user?.role == UserRole.entrepreneur;

  Future<void> restore() async {
    status = AuthStatus.loading;
    startupError = null;
    notifyListeners();
    try {
      final me = await repository.me();
      dataMode = me.dataMode;
      authMode = me.authMode;
      user = me.user;
      business = isEntrepreneur ? await repository.myBusiness() : null;
    } on ApiException catch (error) {
      user = null;
      business = null;
      if (!error.isUnauthenticated) startupError = error;
    }
    status = user == null ? AuthStatus.anonymous : AuthStatus.authenticated;
    notifyListeners();
  }

  Future<void> demoLogin(
      {required String email,
      required String fullName,
      required UserRole role}) async {
    user = await repository.demoLogin(
        email: email, fullName: fullName, role: role);
    business = isEntrepreneur ? await repository.myBusiness() : null;
    startupError = null;
    status = AuthStatus.authenticated;
    notifyListeners();
  }

  Future<void> createBusiness(
      {required String name,
      String? description,
      String? category,
      String? phone}) async {
    business = await repository.createBusiness(
        name: name, description: description, category: category, phone: phone);
    notifyListeners();
  }

  Future<void> logout() async {
    await repository.logout();
    user = null;
    business = null;
    status = AuthStatus.anonymous;
    notifyListeners();
  }
}
