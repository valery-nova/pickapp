import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import 'core/repository.dart';
import 'features/auth/auth_controller.dart';
import 'features/auth/login_screen.dart';
import 'features/business/onboarding_screen.dart';
import 'features/dashboard/dashboard_shell.dart';
import 'features/storefront/stores_screen.dart';

ThemeData _theme() => ThemeData(
      colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFFE11D48)),
      useMaterial3: true,
    );

class PickApp extends StatelessWidget {
  const PickApp({super.key, required this.repository});

  final PickappRepository repository;

  @override
  Widget build(BuildContext context) => MultiProvider(
        providers: [
          Provider<PickappRepository>.value(value: repository),
          ChangeNotifierProvider(
              create: (_) => AuthController(repository)..restore()),
        ],
        child: MaterialApp(
          title: 'PICKAPP',
          debugShowCheckedModeBanner: false,
          theme: _theme(),
          home: const AuthGate(),
        ),
      );
}

/// Chooses the home screen from the session state and role.
class AuthGate extends StatelessWidget {
  const AuthGate({super.key});

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthController>();
    switch (auth.status) {
      case AuthStatus.loading:
        return const Scaffold(body: Center(child: CircularProgressIndicator()));
      case AuthStatus.anonymous:
        return const LoginScreen();
      case AuthStatus.authenticated:
        if (!auth.isEntrepreneur) return const StoresScreen();
        return auth.business == null
            ? const OnboardingScreen()
            : const DashboardShell();
    }
  }
}

class ConfigErrorApp extends StatelessWidget {
  const ConfigErrorApp({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp(
        theme: _theme(),
        home: const Scaffold(
          body: Center(
            child: Padding(
              padding: EdgeInsets.all(24),
              child: Text(
                'Falta API_BASE_URL.\nCompila con --dart-define=API_BASE_URL=https://tu-backend',
                textAlign: TextAlign.center,
              ),
            ),
          ),
        ),
      );
}
