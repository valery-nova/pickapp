import 'package:flutter/material.dart';

import '../../core/models.dart';
import '../../core/widgets.dart';
import 'live_room_controller.dart';

/// Presentational: comment list, optional buying-intent alerts and the input box.
class CommentsPanel extends StatefulWidget {
  const CommentsPanel(
      {super.key, required this.controller, this.showIntents = false});

  final LiveRoomController controller;
  final bool showIntents;

  @override
  State<CommentsPanel> createState() => _CommentsPanelState();
}

class _CommentsPanelState extends State<CommentsPanel> {
  final _input = TextEditingController();
  final _scroll = ScrollController();
  bool _sending = false;

  @override
  void initState() {
    super.initState();
    widget.controller.addListener(_scrollToEnd);
  }

  @override
  void dispose() {
    widget.controller.removeListener(_scrollToEnd);
    _input.dispose();
    _scroll.dispose();
    super.dispose();
  }

  void _scrollToEnd() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scroll.hasClients) _scroll.jumpTo(_scroll.position.maxScrollExtent);
    });
  }

  Future<void> _send() async {
    final text = _input.text;
    if (text.trim().isEmpty || _sending) return;
    setState(() => _sending = true);
    try {
      await widget.controller.send(text);
      _input.clear();
    } on Object catch (error) {
      if (mounted) showSnack(context, errorMessage(error));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
        listenable: widget.controller,
        builder: (context, _) {
          final controller = widget.controller;
          return Column(
            children: [
              if (widget.showIntents && controller.intents.isNotEmpty)
                _IntentBanner(
                    intent: controller.intents.last,
                    total: controller.intents.length),
              Expanded(
                child: controller.comments.isEmpty
                    ? const Center(child: Text('Aún no hay comentarios.'))
                    : ListView.builder(
                        controller: _scroll,
                        padding: const EdgeInsets.symmetric(horizontal: 12),
                        itemCount: controller.comments.length,
                        itemBuilder: (context, index) =>
                            _CommentTile(comment: controller.comments[index]),
                      ),
              ),
              if (controller.ended)
                const Padding(
                    padding: EdgeInsets.all(12),
                    child: Text('La transmisión terminó.'))
              else
                SafeArea(
                  top: false,
                  child: Padding(
                    padding: const EdgeInsets.all(8),
                    child: Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: _input,
                            textInputAction: TextInputAction.send,
                            onSubmitted: (_) => _send(),
                            decoration: const InputDecoration(
                                hintText: 'Escribe un comentario o pregunta',
                                border: OutlineInputBorder(),
                                isDense: true),
                          ),
                        ),
                        IconButton.filled(
                            onPressed: _sending ? null : _send,
                            icon: const Icon(Icons.send)),
                      ],
                    ),
                  ),
                ),
            ],
          );
        },
      );
}

class _CommentTile extends StatelessWidget {
  const _CommentTile({required this.comment});

  final LiveComment comment;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Container(
        padding: const EdgeInsets.all(8),
        decoration: BoxDecoration(
          color: comment.isAssistant ? scheme.secondaryContainer : null,
          borderRadius: BorderRadius.circular(8),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              comment.isAssistant
                  ? '✨ ${comment.customerName}'
                  : comment.customerName,
              style: Theme.of(context)
                  .textTheme
                  .labelMedium
                  ?.copyWith(fontWeight: FontWeight.bold),
            ),
            Text(comment.message),
            if (comment.productName != null)
              Text('Sobre: ${comment.productName}',
                  style: Theme.of(context).textTheme.bodySmall),
          ],
        ),
      ),
    );
  }
}

class _IntentBanner extends StatelessWidget {
  const _IntentBanner({required this.intent, required this.total});

  final LiveIntent intent;
  final int total;

  @override
  Widget build(BuildContext context) {
    final what =
        intent.type == 'handoff' ? 'quiere hablar contigo' : 'quiere comprar';
    final product = intent.productName == null
        ? ''
        : ' ${intent.quantity ?? 1} × ${intent.productName}';
    return Material(
      color: Theme.of(context).colorScheme.tertiaryContainer,
      child: ListTile(
        dense: true,
        leading: const Icon(Icons.notifications_active_outlined),
        title: Text('${intent.customerName} $what$product'),
        subtitle: total > 1 ? Text('$total oportunidades en este LIVE') : null,
      ),
    );
  }
}
