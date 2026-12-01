import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/format.dart';
import '../../core/models.dart';
import '../../core/repository.dart';
import '../../core/widgets.dart';
import '../assistant/assistant_screen.dart';
import '../live/viewer_screen.dart';
import 'product_detail_screen.dart';

class StoreScreen extends StatefulWidget {
  const StoreScreen({super.key, required this.slug, required this.name});

  final String slug;
  final String name;

  @override
  State<StoreScreen> createState() => _StoreScreenState();
}

class _StoreScreenState extends State<StoreScreen> {
  final _search = TextEditingController();
  String _query = '';

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final repo = context.read<PickappRepository>();
    return Scaffold(
      appBar: AppBar(title: Text(widget.name)),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(12),
            child: TextField(
              controller: _search,
              textInputAction: TextInputAction.search,
              onSubmitted: (value) => setState(() => _query = value),
              decoration: InputDecoration(
                hintText: 'Buscar productos',
                prefixIcon: const Icon(Icons.search),
                border: const OutlineInputBorder(),
                suffixIcon: _query.isEmpty
                    ? null
                    : IconButton(
                        icon: const Icon(Icons.clear),
                        onPressed: () {
                          _search.clear();
                          setState(() => _query = '');
                        },
                      ),
              ),
            ),
          ),
          Expanded(
            child: LoadView<StoreCatalog>(
              key: ValueKey(_query),
              loader: () => repo.catalog(widget.slug, query: _query),
              builder: (context, catalog, reload) {
                final live = catalog.liveSessions
                    .where((session) => session.isLive)
                    .toList();
                return RefreshIndicator(
                  onRefresh: reload,
                  child: catalog.products.isEmpty && live.isEmpty
                      ? ListView(children: const [
                          Padding(
                              padding: EdgeInsets.all(32),
                              child: Center(
                                  child:
                                      Text('No hay productos para mostrar.')))
                        ])
                      : ListView.separated(
                          padding: const EdgeInsets.only(bottom: 88),
                          itemCount: live.length + catalog.products.length,
                          separatorBuilder: (_, __) => const Divider(height: 1),
                          itemBuilder: (context, index) {
                            if (index < live.length) {
                              final session = live[index];
                              return ListTile(
                                tileColor: Theme.of(context)
                                    .colorScheme
                                    .errorContainer,
                                leading: const Icon(Icons.sensors),
                                title: Text('En vivo: ${session.title}'),
                                subtitle: const Text('Toca para entrar'),
                                onTap: () => Navigator.of(context).push(
                                  MaterialPageRoute(
                                      builder: (_) =>
                                          ViewerScreen(sessionId: session.id)),
                                ),
                              );
                            }
                            final product =
                                catalog.products[index - live.length];
                            return ListTile(
                              leading: ProductThumb(url: product.imageUrl),
                              title: Text(product.name,
                                  maxLines: 1, overflow: TextOverflow.ellipsis),
                              subtitle: Text(
                                  product.inStock ? 'Disponible' : 'Agotado'),
                              trailing: Text(
                                  formatMoney(product.price, product.currency)),
                              onTap: () => Navigator.of(context).push(
                                MaterialPageRoute(
                                  builder: (_) => ProductDetailScreen(
                                      slug: widget.slug,
                                      productId: product.id,
                                      storeName: widget.name),
                                ),
                              ),
                            );
                          },
                        ),
                );
              },
            ),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => Navigator.of(context).push(
          MaterialPageRoute(
              builder: (_) =>
                  AssistantScreen(slug: widget.slug, storeName: widget.name)),
        ),
        icon: const Icon(Icons.chat_bubble_outline),
        label: const Text('Preguntar'),
      ),
    );
  }
}
