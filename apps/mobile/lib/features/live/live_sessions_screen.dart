import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/models.dart';
import '../../core/repository.dart';
import '../../core/widgets.dart';
import 'host_screen.dart';
import 'summary_screen.dart';

/// Entrepreneur tab: schedule LIVE sessions, enter the host console or read the summary.
class LiveSessionsScreen extends StatefulWidget {
  const LiveSessionsScreen({super.key});

  @override
  State<LiveSessionsScreen> createState() => _LiveSessionsScreenState();
}

class _LiveSessionsScreenState extends State<LiveSessionsScreen> {
  int _version = 0;

  void _refresh() => setState(() => _version++);

  Future<void> _create() async {
    final repo = context.read<PickappRepository>();
    final created = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      builder: (_) => _CreateLiveSheet(repo: repo),
    );
    if (created == true) _refresh();
  }

  Future<void> _open(LiveSession session) async {
    final page = session.isEnded
        ? SummaryScreen(sessionId: session.id)
        : HostScreen(session: session);
    await Navigator.of(context).push(MaterialPageRoute(builder: (_) => page));
    if (mounted) _refresh();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        body: LoadView<List<LiveSession>>(
          key: ValueKey(_version),
          loader: context.read<PickappRepository>().liveSessions,
          builder: (context, sessions, reload) => RefreshIndicator(
            onRefresh: reload,
            child: sessions.isEmpty
                ? ListView(children: const [
                    Padding(
                        padding: EdgeInsets.all(32),
                        child: Center(
                            child: Text(
                                'Aún no tienes LIVEs. Crea el primero con el botón +.')))
                  ])
                : ListView.separated(
                    padding: const EdgeInsets.only(bottom: 88),
                    itemCount: sessions.length,
                    separatorBuilder: (_, __) => const Divider(height: 1),
                    itemBuilder: (context, index) {
                      final session = sessions[index];
                      return ListTile(
                        leading: Icon(session.isLive
                            ? Icons.sensors
                            : (session.isEnded
                                ? Icons.history
                                : Icons.schedule)),
                        title: Text(session.title),
                        subtitle: Text(switch (session.status) {
                          'live' => 'En vivo ahora',
                          'ended' => 'Terminado · ver resumen',
                          _ =>
                            'Programado · ${session.featuredProducts.length} productos',
                        }),
                        trailing: const Icon(Icons.chevron_right),
                        onTap: () => _open(session),
                      );
                    },
                  ),
          ),
        ),
        floatingActionButton: FloatingActionButton.extended(
          onPressed: _create,
          icon: const Icon(Icons.add),
          label: const Text('LIVE'),
        ),
      );
}

class _CreateLiveSheet extends StatefulWidget {
  const _CreateLiveSheet({required this.repo});

  final PickappRepository repo;

  @override
  State<_CreateLiveSheet> createState() => _CreateLiveSheetState();
}

class _CreateLiveSheetState extends State<_CreateLiveSheet> {
  final _title = TextEditingController();
  final _selected = <String>{};
  late final Future<List<Product>> _products = widget.repo.products();
  bool _busy = false;

  @override
  void dispose() {
    _title.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_title.text.trim().length < 3) {
      showSnack(context, 'El título necesita al menos 3 letras.');
      return;
    }
    setState(() => _busy = true);
    try {
      await widget.repo.createLiveSession(
          title: _title.text.trim(), featuredProductIds: _selected.toList());
      if (mounted) Navigator.of(context).pop(true);
    } on Object catch (error) {
      if (mounted) {
        setState(() => _busy = false);
        showSnack(context, errorMessage(error));
      }
    }
  }

  @override
  Widget build(BuildContext context) => Padding(
        padding:
            EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('Nuevo LIVE', style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: 12),
              TextField(
                  controller: _title,
                  decoration: const InputDecoration(
                      labelText: 'Título', border: OutlineInputBorder())),
              const SizedBox(height: 12),
              const Text('Productos que presentarás (publicados)'),
              FutureBuilder<List<Product>>(
                future: _products,
                builder: (context, snapshot) {
                  if (!snapshot.hasData) {
                    return const Padding(
                        padding: EdgeInsets.all(16),
                        child: Center(child: CircularProgressIndicator()));
                  }
                  final published = snapshot.data!
                      .where((p) => p.status == 'published')
                      .toList();
                  if (published.isEmpty) {
                    return const ListTile(
                        title: Text('Publica productos primero.'));
                  }
                  return Column(
                    children: [
                      for (final product in published)
                        CheckboxListTile(
                          dense: true,
                          value: _selected.contains(product.id),
                          title: Text(product.name),
                          onChanged: (value) => setState(() => value == true
                              ? _selected.add(product.id)
                              : _selected.remove(product.id)),
                        ),
                    ],
                  );
                },
              ),
              const SizedBox(height: 8),
              FilledButton(
                  onPressed: _busy ? null : _submit,
                  child: Text(_busy ? 'Creando...' : 'Crear LIVE')),
            ],
          ),
        ),
      );
}
