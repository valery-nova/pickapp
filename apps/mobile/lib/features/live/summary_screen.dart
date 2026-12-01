import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/format.dart';
import '../../core/models.dart';
import '../../core/repository.dart';
import '../../core/widgets.dart';

/// Post-LIVE report: interest, buying intents, orders and what to do next.
class SummaryScreen extends StatelessWidget {
  const SummaryScreen({super.key, required this.sessionId});

  final String sessionId;

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Resumen del LIVE')),
        body: LoadView<LiveSummary>(
          loader: () =>
              context.read<PickappRepository>().liveSummary(sessionId),
          builder: (context, summary, reload) => SummaryView(summary: summary),
        ),
      );
}

class SummaryView extends StatelessWidget {
  const SummaryView({super.key, required this.summary});

  final LiveSummary summary;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(summary.title, style: text.headlineSmall),
        if (summary.durationMinutes != null)
          Text('Duración: ${summary.durationMinutes} min'),
        const SizedBox(height: 12),
        Row(
          children: [
            _Stat(label: 'Comentarios', value: '${summary.customerComments}'),
            _Stat(label: 'Respuestas IA', value: '${summary.assistantReplies}'),
            _Stat(label: 'Pedidos', value: '${summary.ordersCount}'),
          ],
        ),
        Card(
          child: ListTile(
            title: const Text('Ventas durante el LIVE'),
            trailing: Text(formatMoney(summary.ordersTotal, summary.currency),
                style: text.titleMedium),
          ),
        ),
        const SizedBox(height: 8),
        Text('Productos más consultados', style: text.titleMedium),
        if (summary.topProducts.isEmpty)
          const ListTile(
              dense: true, title: Text('Sin consultas por producto.')),
        for (final product in summary.topProducts)
          ListTile(
              dense: true,
              title: Text(product.name),
              trailing: Text('${product.mentions}')),
        const SizedBox(height: 8),
        Text('Oportunidades sin pedido', style: text.titleMedium),
        if (summary.pendingFollowups.isEmpty)
          const ListTile(dense: true, title: Text('Ninguna pendiente.')),
        for (final intent in summary.pendingFollowups)
          ListTile(
            dense: true,
            leading: const Icon(Icons.person_outline),
            title: Text(intent.customerName),
            subtitle: Text(
                '${intent.productName == null ? '' : '${intent.quantity ?? 1} × ${intent.productName} · '}"${intent.message}"'),
          ),
        const SizedBox(height: 8),
        Text('Qué hacer ahora', style: text.titleMedium),
        for (final item in summary.recommendations)
          ListTile(
              dense: true,
              leading: const Icon(Icons.lightbulb_outline),
              title: Text(item)),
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
                Text(label,
                    style: Theme.of(context).textTheme.bodySmall,
                    textAlign: TextAlign.center),
              ],
            ),
          ),
        ),
      );
}
