import 'package:flutter/material.dart';

import 'app.dart';
import 'core/api_client.dart';
import 'core/config.dart';
import 'core/repository.dart';
import 'features/auth/auth_controller.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  if (!AppConfig.isConfigured) {
    runApp(const ConfigErrorApp());
    return;
  }
  final cookies = await loadSavedCookies();
  final api = ApiClient(
      baseUrl: AppConfig.apiBase,
      cookies: cookies,
      onCookiesChanged: saveCookies);
  runApp(PickApp(repository: PickappRepository(api)));
}
