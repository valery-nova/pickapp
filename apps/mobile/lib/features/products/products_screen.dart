import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/format.dart';
import '../../core/models.dart';
import '../../core/repository.dart';
import '../../core/widgets.dart';
import 'product_form_screen.dart';

typedef _CatalogData = ({
  List<Product> products,
  Map<String, InventoryItem> inventory
});

Future<_CatalogData> _load(PickappRepository repo) async {
  final results = await Future.wait([repo.products(), repo.inventory()]);
  final inventory = {
    for (final item in results[1] as List<InventoryItem>) item.productId: item
  };
  return (products: results[0] as List<Product>, inventory: inventory);
}

class ProductsScreen extends StatefulWidget {
  const ProductsScreen({super.key});

  @override
  State<ProductsScreen> createState() => _ProductsScreenState();
}

class _ProductsScreenState extends State<ProductsScreen> {
  // Changing the key forces LoadView to fetch again after a create/update.
  int _version = 0;

  void _refresh() => setState(() => _version++);

  Future<void> _create() async {
    final created = await Navigator.of(context).push<bool>(
      MaterialPageRoute(builder: (_) => const ProductFormScreen()),
    );
    if (created == true) _refresh();
  }

  @override
  Widget build(BuildContext context) {
    final repo = context.read<PickappRepository>();
    return Scaffold(
      body: LoadView<_CatalogData>(
        key: ValueKey(_version),
        loader: () => _load(repo),
        builder: (context, data, reload) => RefreshIndicator(
          onRefresh: reload,
          child: data.products.isEmpty
              ? ListView(children: const [
                  Padding(
                      padding: EdgeInsets.all(32),
                      child: Center(
                          child: Text(
                              'Aún no tienes productos. Crea el primero con el botón +.')))
                ])
              : ListView.separated(
                  padding: const EdgeInsets.only(bottom: 88),
                  itemCount: data.products.length,
                  separatorBuilder: (_, __) => const Divider(height: 1),
                  itemBuilder: (context, index) {
                    final product = data.products[index];
                    return ProductTile(
                      product: product,
                      inventory: data.inventory[product.id],
                      onChanged: reload,
                    );
                  },
                ),
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _create,
        icon: const Icon(Icons.add),
        label: const Text('Producto'),
      ),
    );
  }
}

class ProductTile extends StatelessWidget {
  const ProductTile(
      {super.key,
      required this.product,
      required this.inventory,
      required this.onChanged});

  final Product product;
  final InventoryItem? inventory;
  final Future<void> Function() onChanged;

  Future<void> _adjust(BuildContext context) async {
    final repo = context.read<PickappRepository>();
    final result = await showDialog<({int delta, String reason})>(
      context: context,
      builder: (_) => _AdjustDialog(productName: product.name),
    );
    if (result == null) return;
    try {
      await repo.adjustInventory(product.id, result.delta, result.reason);
      await onChanged();
    } on Object catch (error) {
      if (context.mounted) showSnack(context, errorMessage(error));
    }
  }

  Future<void> _setStatus(BuildContext context, String status) async {
    final repo = context.read<PickappRepository>();
    try {
      await repo.updateProduct(product.id, {'status': status});
      await onChanged();
    } on Object catch (error) {
      if (context.mounted) showSnack(context, errorMessage(error));
    }
  }

  @override
  Widget build(BuildContext context) {
    final stock = inventory;
    final published = product.status == 'published';
    return ListTile(
      leading: ProductThumb(url: product.imageUrl),
      title: Text(product.name, maxLines: 1, overflow: TextOverflow.ellipsis),
      subtitle: Text(
        '${formatMoney(product.price, product.currency)} · '
        '${stock == null ? 'sin inventario' : '${stock.available} disp.'}'
        '${stock != null && stock.lowStock ? ' · stock bajo' : ''}',
      ),
      trailing: PopupMenuButton<String>(
        onSelected: (value) {
          switch (value) {
            case 'stock':
              _adjust(context);
            case 'toggle':
              _setStatus(context, published ? 'archived' : 'published');
          }
        },
        itemBuilder: (_) => [
          const PopupMenuItem(value: 'stock', child: Text('Ajustar stock')),
          PopupMenuItem(
              value: 'toggle',
              child: Text(published ? 'Archivar' : 'Publicar')),
        ],
        child: Chip(
          label: Text(switch (product.status) {
            'published' => 'Publicado',
            'archived' => 'Archivado',
            _ => 'Borrador',
          }),
        ),
      ),
    );
  }
}

class _AdjustDialog extends StatefulWidget {
  const _AdjustDialog({required this.productName});

  final String productName;

  @override
  State<_AdjustDialog> createState() => _AdjustDialogState();
}

class _AdjustDialogState extends State<_AdjustDialog> {
  final _delta = TextEditingController();
  final _reason = TextEditingController(text: 'ajuste manual');
  String? _error;

  @override
  void dispose() {
    _delta.dispose();
    _reason.dispose();
    super.dispose();
  }

  void _submit() {
    final delta = int.tryParse(_delta.text.trim());
    if (delta == null || delta == 0) {
      setState(() => _error = 'Escribe un entero distinto de 0 (ej. 5 o -2)');
      return;
    }
    Navigator.of(context).pop((
      delta: delta,
      reason:
          _reason.text.trim().isEmpty ? 'ajuste manual' : _reason.text.trim()
    ));
  }

  @override
  Widget build(BuildContext context) => AlertDialog(
        title: Text('Stock: ${widget.productName}'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: _delta,
              keyboardType: const TextInputType.numberWithOptions(signed: true),
              decoration: InputDecoration(
                  labelText: 'Cambio (+ entra, - sale)', errorText: _error),
            ),
            TextField(
                controller: _reason,
                decoration: const InputDecoration(labelText: 'Motivo')),
          ],
        ),
        actions: [
          TextButton(
              onPressed: () => Navigator.of(context).pop(),
              child: const Text('Cancelar')),
          FilledButton(onPressed: _submit, child: const Text('Guardar')),
        ],
      );
}
