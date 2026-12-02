import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/repository.dart';
import '../../core/widgets.dart';
import '../auth/auth_controller.dart';

class _ChatMessage {
  const _ChatMessage({required this.text, required this.fromCustomer});

  final String text;
  final bool fromCustomer;
}

/// Chat with the store's AI copilot, grounded in the store's catalog and inventory.
class AssistantScreen extends StatefulWidget {
  const AssistantScreen(
      {super.key, required this.slug, required this.storeName});

  final String slug;
  final String storeName;

  @override
  State<AssistantScreen> createState() => _AssistantScreenState();
}

class _AssistantScreenState extends State<AssistantScreen> {
  final _input = TextEditingController();
  final _scroll = ScrollController();
  final _messages = <_ChatMessage>[];
  String? _conversationId;
  bool _sending = false;

  @override
  void dispose() {
    _input.dispose();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final text = _input.text.trim();
    if (text.isEmpty || _sending) return;
    final repo = context.read<PickappRepository>();
    final user = context.read<AuthController>().user;
    setState(() {
      _messages.add(_ChatMessage(text: text, fromCustomer: true));
      _sending = true;
      _input.clear();
    });
    try {
      final reply = await repo.askAssistant(
        businessSlug: widget.slug,
        message: text,
        conversationId: _conversationId,
        customerName: user?.fullName,
      );
      if (!mounted) return;
      setState(() {
        _conversationId = reply.conversationId.isEmpty
            ? _conversationId
            : reply.conversationId;
        _messages.add(_ChatMessage(text: reply.reply, fromCustomer: false));
      });
    } on Object catch (error) {
      if (mounted) showSnack(context, errorMessage(error));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
    if (_scroll.hasClients) {
      await _scroll.animateTo(_scroll.position.maxScrollExtent + 120,
          duration: const Duration(milliseconds: 250), curve: Curves.easeOut);
    }
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(title: Text('Asistente de ${widget.storeName}')),
      body: Column(
        children: [
          Expanded(
            child: _messages.isEmpty
                ? const Center(
                    child: Padding(
                      padding: EdgeInsets.all(24),
                      child: Text(
                          'Pregunta por productos, tallas o disponibilidad. Respondo con los datos reales de la tienda.',
                          textAlign: TextAlign.center),
                    ),
                  )
                : ListView.builder(
                    controller: _scroll,
                    padding: const EdgeInsets.all(12),
                    itemCount: _messages.length,
                    itemBuilder: (context, index) {
                      final message = _messages[index];
                      return Align(
                        alignment: message.fromCustomer
                            ? Alignment.centerRight
                            : Alignment.centerLeft,
                        child: Container(
                          margin: const EdgeInsets.symmetric(vertical: 4),
                          padding: const EdgeInsets.all(12),
                          constraints: BoxConstraints(
                              maxWidth:
                                  MediaQuery.of(context).size.width * 0.8),
                          decoration: BoxDecoration(
                            color: message.fromCustomer
                                ? scheme.primaryContainer
                                : scheme.surfaceContainerHighest,
                            borderRadius: BorderRadius.circular(16),
                          ),
                          child: Text(message.text),
                        ),
                      );
                    },
                  ),
          ),
          if (_sending) const LinearProgressIndicator(),
          SafeArea(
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
                          hintText: 'Escribe tu pregunta',
                          border: OutlineInputBorder()),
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
      ),
    );
  }
}
