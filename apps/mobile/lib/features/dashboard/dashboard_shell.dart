import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/format.dart';
import '../../core/models.dart';
import '../../core/repository.dart';
import '../../core/widgets.dart';
import '../auth/auth_controller.dart';
import '../live/live_sessions_screen.dart';
import '../orders/orders_screen.dart';
import '../products/products_screen.dart';

/// Entrepreneur home: bottom navigation over summary, products and orders.
class DashboardShell extends StatefulWidget {
  const DashboardShell({super.key});

  @override
  State<DashboardShell> createState() => _DashboardShellState();
}

class _DashboardShellState extends State<DashboardShell> {
  int _index = 0;

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthController>();
    const pages = [
      SummaryTab(),
      ProductsScreen(),
      OrdersScreen(),
      LiveSessionsScreen()
    ];
    return Scaffold(
      appBar: AppBar(
        title: Text(auth.business?.name ?? 'PICKAPP'),
        actions: [
          IconButton(
              tooltip: 'Salir',
              onPressed: auth.logout,
              icon: const Icon(Icons.logout)),
        ],
      ),
      body: IndexedStack(index: _index, children: pages),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (value) => setState(() => _index = value),
        destinations: const [
          NavigationDestination(
              icon: Icon(Icons.insights_outlined), label: 'Resumen'),
          NavigationDestination(
              icon: Icon(Icons.inventory_2_outlined), label: 'Productos'),
          NavigationDestination(
              icon: Icon(Icons.receipt_long_outlined), label: 'Pedidos'),
          NavigationDestination(icon: Icon(Icons.sensors), label: 'LIVE'),
        ],
      ),
    );
  }
}

class SummaryTab extends StatelessWidget {
  const SummaryTab({super.key});

  @override
  Widget build(BuildContext context) => LoadView<DashboardMetrics>(
        loader: context.read<PickappRepository>().dashboard,
        builder: (context, metrics, reload) => RefreshIndicator(
          onRefresh: reload,
          child: SummaryView(metrics: metrics),
        ),
      );
}

/// Presentational: renders already loaded metrics.
class SummaryView extends StatelessWidget {
  const SummaryView({super.key, required this.metrics});

  final DashboardMetrics metrics;

  @override
  Widget build(BuildContext context) {
    final stockAlerts = metrics.lowStock + metrics.outOfStock;
    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Ventas confirmadas'),
                Text(
                  formatMoney(metrics.confirmedRevenue, metrics.currency),
                  style: Theme.of(context).textTheme.headlineMedium,
                ),
                const SizedBox(height: 4),
                Text(
                    'Pendiente de pago: ${formatMoney(metrics.pendingRevenue, metrics.currency)}'),
              ],
            ),
          ),
        ),
        const SizedBox(height: 8),
        Row(
          children: [
            _Stat(label: 'Pedidos', value: '${metrics.ordersTotal}'),
            _Stat(label: 'Pendientes', value: '${metrics.ordersPending}'),
            _Stat(label: 'Publicados', value: '${metrics.productsPublished}'),
          ],
        ),
        if (stockAlerts > 0) ...[
          const SizedBox(height: 8),
          Card(
            color: Theme.of(context).colorScheme.tertiaryContainer,
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Text(
                'Tienes ${metrics.lowStock} productos con stock bajo y ${metrics.outOfStock} agotados. '
                'Revisa el inventario antes de promocionar.',
              ),
            ),
          ),
        ],
        const SizedBox(height: 16),
        Text('Más pedidos', style: Theme.of(context).textTheme.titleMedium),
        if (metrics.topProducts.isEmpty)
          const ListTile(title: Text('Aún no hay ventas registradas.')),
        for (final product in metrics.topProducts)
          ListTile(
            dense: true,
            title: Text(product.name),
            trailing: Text('${product.quantity} u.'),
          ),
      ],
    );
  }
}

class _Stat extends StatelessWidget {
  const _Stat({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) => Expanded(
        child: Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              children: [
                Text(value, style: Theme.of(context).textTheme.headlineSmall),
                Text(label, style: Theme.of(context).textTheme.bodySmall),
              ],
            ),
          ),
        ),
      );
}
