import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/format.dart';
import '../../core/models.dart';
import '../../core/repository.dart';
import '../../core/widgets.dart';
import '../auth/auth_controller.dart';

class ProductDetailScreen extends StatelessWidget {
  const ProductDetailScreen(
      {super.key,
      required this.slug,
      required this.productId,
      required this.storeName});

  final String slug;
  final String productId;
  final String storeName;

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(storeName)),
        body: LoadView<Product>(
          loader: () =>
              context.read<PickappRepository>().storeProduct(slug, productId),
          builder: (context, product, reload) =>
              _ProductBody(slug: slug, product: product, onOrdered: reload),
        ),
      );
}

class _ProductBody extends StatelessWidget {
  const _ProductBody(
      {required this.slug, required this.product, required this.onOrdered});

  final String slug;
  final Product product;
  final Future<void> Function() onOrdered;

  Future<void> _buy(BuildContext context) async {
    final ordered = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      builder: (_) => OrderSheet(slug: slug, product: product),
    );
    if (ordered == true) await onOrdered();
  }

  @override
  Widget build(BuildContext context) => ListView(
        children: [
          SizedBox(
            height: 260,
            child: product.imageUrl == null
                ? const Center(child: Icon(Icons.image_outlined, size: 64))
                : ProductThumb(url: product.imageUrl, size: 260),
          ),
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(product.name,
                    style: Theme.of(context).textTheme.headlineSmall),
                const SizedBox(height: 4),
                Text(formatMoney(product.price, product.currency),
                    style: Theme.of(context).textTheme.titleLarge),
                Text(
                  product.availableQuantity == null
                      ? 'Disponible'
                      : (product.availableQuantity! > 0
                          ? '${product.availableQuantity} disponibles'
                          : 'Agotado'),
                ),
                const SizedBox(height: 12),
                Text(product.description),
                if (product.tags.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  Wrap(spacing: 6, children: [
                    for (final tag in product.tags) Chip(label: Text(tag))
                  ]),
                ],
                if (product.variants.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  Text('Variantes',
                      style: Theme.of(context).textTheme.titleSmall),
                  for (final variant in product.variants)
                    Text(
                      '• ${variant.name}'
                      '${variant.priceOverride != null ? ' · ${formatMoney(variant.priceOverride!, product.currency)}' : ''}',
                    ),
                ],
                const SizedBox(height: 20),
                FilledButton(
                    onPressed: product.inStock ? () => _buy(context) : null,
                    child: const Text('Comprar')),
              ],
            ),
          ),
        ],
      );
}

class OrderSheet extends StatefulWidget {
  const OrderSheet({super.key, required this.slug, required this.product});

  final String slug;
  final Product product;

  @override
  State<OrderSheet> createState() => _OrderSheetState();
}

class _OrderSheetState extends State<OrderSheet> {
  final _form = GlobalKey<FormState>();
  late final TextEditingController _name;
  late final TextEditingController _email;
  final _phone = TextEditingController();
  final _notes = TextEditingController();
  int _quantity = 1;
  bool _busy = false;
  // One key per sheet: a retry after a network failure cannot create a second order.
  final String _idempotencyKey = newIdempotencyKey();

  @override
  void initState() {
    super.initState();
    final user = context.read<AuthController>().user;
    _name = TextEditingController(text: user?.fullName ?? '');
    _email = TextEditingController(text: user?.email ?? '');
  }

  @override
  void dispose() {
    for (final c in [_name, _email, _phone, _notes]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    setState(() => _busy = true);
    final repo = context.read<PickappRepository>();
    try {
      final order = await repo.createOrder(
        businessSlug: widget.slug,
        customerName: _name.text.trim(),
        email: _email.text.trim(),
        phone: _phone.text.trim(),
        items: [(productId: widget.product.id, quantity: _quantity)],
        notes: _notes.text.trim(),
        idempotencyKey: _idempotencyKey,
      );
      if (!mounted) return;
      Navigator.of(context).pop(true);
      showSnack(context,
          'Pedido enviado por ${formatMoney(order.total, order.currency)}. La tienda se pondrá en contacto.');
    } on Object catch (error) {
      if (mounted) showSnack(context, errorMessage(error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final max = widget.product.availableQuantity;
    return Padding(
      padding:
          EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Form(
          key: _form,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('Pedir ${widget.product.name}',
                  style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: 12),
              Row(
                children: [
                  const Text('Cantidad'),
                  const Spacer(),
                  IconButton(
                      onPressed: _quantity > 1
                          ? () => setState(() => _quantity--)
                          : null,
                      icon: const Icon(Icons.remove)),
                  Text('$_quantity'),
                  IconButton(
                    onPressed: (max == null || _quantity < max)
                        ? () => setState(() => _quantity++)
                        : null,
                    icon: const Icon(Icons.add),
                  ),
                ],
              ),
              TextFormField(
                controller: _name,
                decoration: const InputDecoration(
                    labelText: 'Tu nombre', border: OutlineInputBorder()),
                validator: (v) =>
                    (v == null || v.trim().isEmpty) ? 'Requerido' : null,
              ),
              const SizedBox(height: 8),
              TextFormField(
                controller: _phone,
                keyboardType: TextInputType.phone,
                decoration: const InputDecoration(
                    labelText: 'Teléfono / WhatsApp',
                    border: OutlineInputBorder()),
              ),
              const SizedBox(height: 8),
              TextFormField(
                controller: _email,
                keyboardType: TextInputType.emailAddress,
                decoration: const InputDecoration(
                    labelText: 'Correo (opcional)',
                    border: OutlineInputBorder()),
                validator: (v) =>
                    (v == null || v.trim().isEmpty || v.contains('@'))
                        ? null
                        : 'Correo inválido',
              ),
              const SizedBox(height: 8),
              TextFormField(
                controller: _notes,
                decoration: const InputDecoration(
                    labelText: 'Notas (talla, color...)',
                    border: OutlineInputBorder()),
              ),
              const SizedBox(height: 12),
              Text(
                  'Total: ${formatMoney(widget.product.price * _quantity, widget.product.currency)}'),
              const SizedBox(height: 8),
              FilledButton(
                  onPressed: _busy ? null : _submit,
                  child: Text(_busy ? 'Enviando...' : 'Enviar pedido')),
            ],
          ),
        ),
      ),
    );
  }
}
