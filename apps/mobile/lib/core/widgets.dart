import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

import 'api_client.dart';
import 'config.dart';

/// The backend returns media paths like `/mock/products/x.svg`; make them absolute against the API host.
String resolveMediaUrl(String url) {
  if (!url.startsWith('/')) return url;
  final base = AppConfig.apiBase;
  return '${base.endsWith('/') ? base.substring(0, base.length - 1) : base}$url';
}

String errorMessage(Object error) =>
    error is ApiException ? error.message : 'Algo salió mal. Intenta de nuevo.';

void showSnack(BuildContext context, String message) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(message)));
}

/// Presentational: message plus retry button.
class ErrorView extends StatelessWidget {
  const ErrorView({super.key, required this.error, required this.onRetry});

  final Object error;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.cloud_off, size: 40),
              const SizedBox(height: 12),
              Text(errorMessage(error), textAlign: TextAlign.center),
              const SizedBox(height: 12),
              FilledButton.tonal(
                  onPressed: onRetry, child: const Text('Reintentar')),
            ],
          ),
        ),
      );
}

/// Container: runs [loader], shows loading and error states, and hands the data
/// plus a `reload` callback to the presentational [builder].
class LoadView<T> extends StatefulWidget {
  const LoadView({super.key, required this.loader, required this.builder});

  final Future<T> Function() loader;
  final Widget Function(
      BuildContext context, T data, Future<void> Function() reload) builder;

  @override
  State<LoadView<T>> createState() => _LoadViewState<T>();
}

class _LoadViewState<T> extends State<LoadView<T>> {
  late Future<T> _future = widget.loader();

  Future<void> _reload() async {
    final next = widget.loader();
    setState(() => _future = next);
    try {
      await next;
    } on Object {
      // the FutureBuilder renders the error state
    }
  }

  @override
  Widget build(BuildContext context) => FutureBuilder<T>(
        future: _future,
        builder: (context, snapshot) {
          if (snapshot.connectionState != ConnectionState.done) {
            return const Center(child: CircularProgressIndicator());
          }
          if (snapshot.hasError) {
            return ErrorView(error: snapshot.error!, onRetry: _reload);
          }
          return widget.builder(context, snapshot.data as T, _reload);
        },
      );
}

class ProductThumb extends StatelessWidget {
  const ProductThumb({super.key, required this.url, this.size = 56});

  final String? url;
  final double size;

  @override
  Widget build(BuildContext context) {
    final placeholder = Container(
      width: size,
      height: size,
      color: Theme.of(context).colorScheme.surfaceContainerHighest,
      child: const Icon(Icons.image_outlined),
    );
    final value = url;
    if (value == null) {
      return ClipRRect(
          borderRadius: BorderRadius.circular(8), child: placeholder);
    }
    final resolved = resolveMediaUrl(value);
    final Widget image;
    if (value.startsWith('data:')) {
      image = Image.memory(UriData.parse(value).contentAsBytes(),
          width: size, height: size, fit: BoxFit.cover);
    } else if (Uri.parse(resolved).path.toLowerCase().endsWith('.svg')) {
      // Demo logos and product illustrations are SVG files served by the backend.
      image = SvgPicture.network(resolved,
          width: size,
          height: size,
          fit: BoxFit.cover,
          placeholderBuilder: (_) => placeholder);
    } else {
      image = Image.network(resolved,
          width: size,
          height: size,
          fit: BoxFit.cover,
          errorBuilder: (_, __, ___) => placeholder);
    }
    return ClipRRect(borderRadius: BorderRadius.circular(8), child: image);
  }
}
