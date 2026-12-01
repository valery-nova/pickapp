import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/format.dart';
import '../../core/models.dart';
import '../../core/repository.dart';
import '../../core/widgets.dart';

class OrdersScreen extends StatelessWidget {
  const OrdersScreen({super.key});

  @override
  Widget build(BuildContext context) => LoadView<List<Order>>(
        loader: context.read<PickappRepository>().orders,
        builder: (context, orders, reload) => RefreshIndicator(
          onRefresh: reload,
          child: orders.isEmpty
              ? ListView(children: const [
                  Padding(
                      padding: EdgeInsets.all(32),
                      child: Center(child: Text('Todavía no hay pedidos.')))
                ])
              : ListView.builder(
                  padding: const EdgeInsets.all(8),
                  itemCount: orders.length,
                  itemBuilder: (context, index) =>
                      OrderCard(order: orders[index], onChanged: reload),
                ),
        ),
      );
}

class OrderCard extends StatelessWidget {
  const OrderCard({super.key, required this.order, required this.onChanged});

  final Order order;
  final Future<void> Function() onChanged;

  Future<void> _changeStatus(BuildContext context) async {
    final options = orderTransitions[order.status] ?? const [];
    if (options.isEmpty) {
      showSnack(context, 'Este pedido ya no admite cambios.');
      return;
    }
    final repo = context.read<PickappRepository>();
    final next = await showModalBottomSheet<String>(
      context: context,
      builder: (_) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const ListTile(title: Text('Cambiar estado a')),
            for (final status in options)
              ListTile(
                  title: Text(orderStatusLabels[status] ?? status),
                  onTap: () => Navigator.of(context).pop(status)),
          ],
        ),
      ),
    );
    if (next == null) return;
    try {
      await repo.updateOrderStatus(order.id, next);
      await onChanged();
    } on Object catch (error) {
      if (context.mounted) showSnack(context, errorMessage(error));
    }
  }

  @override
  Widget build(BuildContext context) => Card(
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(order.customerName ?? 'Cliente',
                        style: Theme.of(context).textTheme.titleMedium),
                  ),
                  Text(formatMoney(order.total, order.currency),
                      style: Theme.of(context).textTheme.titleMedium),
                ],
              ),
              Text(formatDate(order.createdAt),
                  style: Theme.of(context).textTheme.bodySmall),
              const SizedBox(height: 8),
              for (final item in order.items)
                Text('${item.quantity} × ${item.productName}'),
              if (order.notes != null) Text('Nota: ${order.notes}'),
              const SizedBox(height: 8),
              Align(
                alignment: Alignment.centerRight,
                child: ActionChip(
                  label: Text(orderStatusLabels[order.status] ?? order.status),
                  avatar: const Icon(Icons.edit_outlined, size: 16),
                  onPressed: () => _changeStatus(context),
                ),
              ),
            ],
          ),
        ),
      );
}
