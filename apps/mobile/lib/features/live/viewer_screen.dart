import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/format.dart';
import '../../core/live_video.dart';
import '../../core/models.dart';
import '../../core/repository.dart';
import '../../core/widgets.dart';
import '../auth/auth_controller.dart';
import '../storefront/product_detail_screen.dart';
import 'comments_panel.dart';
import 'live_room_controller.dart';
import 'livekit_video.dart';

/// Viewer: watch the LIVE, ask questions in the chat (the copilot answers) and buy featured products.
class ViewerScreen extends StatelessWidget {
  const ViewerScreen({super.key, required this.sessionId, this.videoFactory});

  final String sessionId;
  final LiveVideoSession Function()? videoFactory;

  @override
  Widget build(BuildContext context) =>
      LoadView<({LiveSession session, Business business})>(
        loader: () => context.read<PickappRepository>().liveSession(sessionId),
        builder: (context, data, reload) => _ViewerBody(
          session: data.session,
          business: data.business,
          videoFactory: videoFactory,
        ),
      );
}

class _ViewerBody extends StatefulWidget {
  const _ViewerBody(
      {required this.session, required this.business, this.videoFactory});

  final LiveSession session;
  final Business business;
  final LiveVideoSession Function()? videoFactory;

  @override
  State<_ViewerBody> createState() => _ViewerBodyState();
}

class _ViewerBodyState extends State<_ViewerBody> {
  late final LiveRoomController _room;
  late final LiveVideoSession _video;
  String? _videoNotice;

  @override
  void initState() {
    super.initState();
    final repo = context.read<PickappRepository>();
    final id = widget.session.id;
    final name = context.read<AuthController>().user?.fullName ?? 'Cliente';
    _video = (widget.videoFactory ?? LiveKitVideoSession.new)();
    _room = LiveRoomController(
      loadComments: () => repo.liveComments(id),
      postComment: (message, viewer) =>
          repo.postLiveComment(id, viewer, message),
      events: () => repo.liveEvents(id),
      viewerName: name,
      status: widget.session.status,
    )..start();
    _connectVideo(repo, id, name);
  }

  Future<void> _connectVideo(
      PickappRepository repo, String id, String name) async {
    try {
      await _video.connect(await repo.liveToken(id, customerName: name));
    } on Object catch (error) {
      if (mounted) {
        setState(() => _videoNotice = widget.session.isLive
            ? 'Video no disponible (${errorMessage(error)}). Puedes seguir el chat.'
            : 'Esta transmisión no está en vivo ahora.');
      }
    }
  }

  @override
  void dispose() {
    _room.dispose();
    _video.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final products = widget.session.featuredProducts;
    return Scaffold(
      appBar: AppBar(title: Text(widget.session.title)),
      body: Column(
        children: [
          AspectRatio(
            aspectRatio: 16 / 9,
            child: _videoNotice != null
                ? ColoredBox(
                    color: Colors.black,
                    child: Center(
                        child: Padding(
                            padding: const EdgeInsets.all(16),
                            child: Text(_videoNotice!,
                                style: const TextStyle(color: Colors.white70),
                                textAlign: TextAlign.center))))
                : ListenableBuilder(
                    listenable: _video,
                    builder: (context, _) => _video.buildView(context)),
          ),
          if (products.isNotEmpty)
            SizedBox(
              height: 72,
              child: ListView(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.all(8),
                children: [
                  for (final product in products)
                    Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: ActionChip(
                        avatar: ProductThumb(url: product.imageUrl, size: 28),
                        label: Text(
                            '${product.name} · ${formatMoney(product.price, product.currency)}'),
                        onPressed: () => Navigator.of(context).push(
                          MaterialPageRoute(
                            builder: (_) => ProductDetailScreen(
                                slug: widget.business.slug,
                                productId: product.id,
                                storeName: widget.business.name),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          Expanded(child: CommentsPanel(controller: _room)),
        ],
      ),
    );
  }
}
