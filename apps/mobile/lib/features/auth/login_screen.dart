import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/models.dart';
import '../../core/widgets.dart';
import 'auth_controller.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _form = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _email = TextEditingController();
  UserRole _role = UserRole.entrepreneur;
  bool _busy = false;

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    setState(() => _busy = true);
    final auth = context.read<AuthController>();
    try {
      await auth.demoLogin(
          email: _email.text.trim(), fullName: _name.text.trim(), role: _role);
    } on Object catch (error) {
      if (mounted) showSnack(context, errorMessage(error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthController>();
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Form(
                key: _form,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text('PICKAPP',
                        textAlign: TextAlign.center,
                        style: Theme.of(context).textTheme.headlineLarge),
                    const SizedBox(height: 4),
                    const Text('Conectamos talento con oportunidades',
                        textAlign: TextAlign.center),
                    const SizedBox(height: 24),
                    if (auth.startupError != null)
                      Card(
                        color: Theme.of(context).colorScheme.errorContainer,
                        child: Padding(
                          padding: const EdgeInsets.all(12),
                          child: Row(
                            children: [
                              Expanded(
                                  child:
                                      Text(errorMessage(auth.startupError!))),
                              TextButton(
                                  onPressed: auth.restore,
                                  child: const Text('Reintentar')),
                            ],
                          ),
                        ),
                      ),
                    if (auth.clerkOnly)
                      const Card(
                        child: Padding(
                          padding: EdgeInsets.all(12),
                          child: Text(
                              'Este servidor usa Clerk. El inicio de sesión con Clerk llegará a la app más adelante.'),
                        ),
                      )
                    else ...[
                      SegmentedButton<UserRole>(
                        segments: const [
                          ButtonSegment(
                              value: UserRole.entrepreneur,
                              label: Text('Vendo'),
                              icon: Icon(Icons.storefront)),
                          ButtonSegment(
                              value: UserRole.customer,
                              label: Text('Compro'),
                              icon: Icon(Icons.shopping_bag_outlined)),
                        ],
                        selected: {_role},
                        onSelectionChanged: (value) =>
                            setState(() => _role = value.first),
                      ),
                      const SizedBox(height: 16),
                      TextFormField(
                        controller: _name,
                        decoration: const InputDecoration(
                            labelText: 'Nombre', border: OutlineInputBorder()),
                        validator: (v) => (v == null || v.trim().length < 2)
                            ? 'Mínimo 2 letras'
                            : null,
                      ),
                      const SizedBox(height: 12),
                      TextFormField(
                        controller: _email,
                        keyboardType: TextInputType.emailAddress,
                        decoration: const InputDecoration(
                            labelText: 'Correo', border: OutlineInputBorder()),
                        validator: (v) => (v == null || !v.contains('@'))
                            ? 'Correo inválido'
                            : null,
                      ),
                      const SizedBox(height: 16),
                      FilledButton(
                        onPressed: _busy ? null : _submit,
                        child:
                            Text(_busy ? 'Entrando...' : 'Entrar'),
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
