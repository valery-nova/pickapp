import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/models.dart';
import '../../core/repository.dart';
import '../../core/widgets.dart';
import '../auth/auth_controller.dart';
import 'store_screen.dart';

/// Customer home: public stores.
class StoresScreen extends StatelessWidget {
  const StoresScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(
          title: const Text('Tiendas'),
          actions: [
            IconButton(
                tooltip: 'Salir',
                onPressed: context.read<AuthController>().logout,
                icon: const Icon(Icons.logout)),
          ],
        ),
        body: LoadView<List<Business>>(
          loader: context.read<PickappRepository>().stores,
          builder: (context, stores, reload) => RefreshIndicator(
            onRefresh: reload,
            child: stores.isEmpty
                ? ListView(children: const [
                    Padding(
                        padding: EdgeInsets.all(32),
                        child: Center(
                            child: Text('No hay tiendas publicadas todavía.')))
                  ])
                : ListView.builder(
                    padding: const EdgeInsets.all(8),
                    itemCount: stores.length,
                    itemBuilder: (context, index) {
                      final store = stores[index];
                      return Card(
                        child: ListTile(
                          leading: ProductThumb(
                              url: store.logoUrl ?? store.coverUrl),
                          title: Text(store.name),
                          subtitle: Text(store.description,
                              maxLines: 2, overflow: TextOverflow.ellipsis),
                          onTap: () => Navigator.of(context).push(
                            MaterialPageRoute(
                                builder: (_) => StoreScreen(
                                    slug: store.slug, name: store.name)),
                          ),
                        ),
                      );
                    },
                  ),
          ),
        ),
      );
}
