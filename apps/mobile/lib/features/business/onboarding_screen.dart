import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/widgets.dart';
import '../auth/auth_controller.dart';

class OnboardingScreen extends StatefulWidget {
  const OnboardingScreen({super.key});

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  final _form = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _category = TextEditingController();
  final _phone = TextEditingController();
  final _description = TextEditingController();
  bool _busy = false;

  @override
  void dispose() {
    _name.dispose();
    _category.dispose();
    _phone.dispose();
    _description.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    setState(() => _busy = true);
    final auth = context.read<AuthController>();
    try {
      await auth.createBusiness(
        name: _name.text.trim(),
        category: _category.text.trim(),
        phone: _phone.text.trim(),
        description: _description.text.trim(),
      );
    } on Object catch (error) {
      if (mounted) showSnack(context, errorMessage(error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(
          title: const Text('Configura tu negocio'),
          actions: [
            IconButton(
                onPressed: context.read<AuthController>().logout,
                icon: const Icon(Icons.logout))
          ],
        ),
        body: Form(
          key: _form,
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              const Text(
                  'Esta información aparecerá en tu tienda pública y en el asistente IA.'),
              const SizedBox(height: 16),
              TextFormField(
                controller: _name,
                decoration: const InputDecoration(
                    labelText: 'Nombre del negocio',
                    border: OutlineInputBorder()),
                validator: (v) => (v == null || v.trim().length < 2)
                    ? 'Mínimo 2 letras'
                    : null,
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _category,
                decoration: const InputDecoration(
                    labelText: 'Rubro (moda, belleza, hogar...)',
                    border: OutlineInputBorder()),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _phone,
                keyboardType: TextInputType.phone,
                decoration: const InputDecoration(
                    labelText: 'Teléfono de contacto',
                    border: OutlineInputBorder()),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _description,
                maxLines: 3,
                decoration: const InputDecoration(
                    labelText: 'Descripción', border: OutlineInputBorder()),
              ),
              const SizedBox(height: 16),
              FilledButton(
                  onPressed: _busy ? null : _submit,
                  child: Text(_busy ? 'Guardando...' : 'Crear negocio')),
            ],
          ),
        ),
      );
}
