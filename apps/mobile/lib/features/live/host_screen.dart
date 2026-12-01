import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/api_client.dart';
import '../../core/live_video.dart';
import '../../core/models.dart';
import '../../core/repository.dart';
import '../../core/widgets.dart';
import '../auth/auth_controller.dart';
import 'comments_panel.dart';
import 'live_room_controller.dart';
import 'livekit_video.dart';
import 'summary_screen.dart';

/// Host console: camera preview, live comments, copilot replies and buying-intent alerts.
class HostScreen extends StatefulWidget {
  const HostScreen({super.key, required this.session, this.videoFactory});

  final LiveSession session;
  final LiveVideoSession Function()? videoFactory;

  @override
  State<HostScreen> createState() => _HostScreenState();
}

class _HostScreenState extends State<HostScreen> {
  late final LiveRoomController _room;
  late final LiveVideoSession _video;
  late final PickappRepository _repo;
  bool _started = false;
  bool _busy = false;
  String? _videoNotice;

  @override
  void initState() {
    super.initState();
    _repo = context.read<PickappRepository>();
    final id = widget.session.id;
    _video = (widget.videoFactory ?? LiveKitVideoSession.new)();
    _room = LiveRoomController(
      loadComments: () => _repo.liveComments(id),
      postComment: (message, name) => _repo.postLiveComment(id, name, message),
      events: () => _repo.liveEvents(id),
      viewerName: context.read<AuthController>().business?.name ?? 'Anfitriona',
      status: widget.session.status,
    );
    if (widget.session.isLive) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _start());
    }
  }

  @override
  void dispose() {
    _room.dispose();
    _video.dispose();
    super.dispose();
  }

  Future<void> _start() async {
    setState(() => _busy = true);
    try {
      if (!widget.session.isLive) {
        await _repo.setLiveStatus(widget.session.id, 'live');
      }
      _room.start();
      try {
        await _video.connect(await _repo.liveToken(widget.session.id));
      } on ApiException catch (error) {
        // The LIVE still works as text plus copilot when the video provider is not configured.
        _videoNotice = error.code == 'LIVE_VIDEO_NOT_CONFIGURED'
            ? 'El video no está configurado en el servidor (LIVEKIT_*). Los comentarios y el copiloto funcionan igual.'
            : errorMessage(error);
      } on Object catch (error) {
        _videoNotice = 'No se pudo iniciar la cámara: $error';
      }
      if (mounted) setState(() => _started = true);
    } on Object catch (error) {
      if (mounted) showSnack(context, errorMessage(error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _end() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('¿Terminar el LIVE?'),
        content: const Text('Se cerrará la transmisión y verás el resumen.'),
        actions: [
          TextButton(
              onPressed: () => Navigator.of(context).pop(false),
              child: const Text('Seguir')),
          FilledButton(
              onPressed: () => Navigator.of(context).pop(true),
              child: const Text('Terminar')),
        ],
      ),
    );
    if (confirmed != true) return;
    setState(() => _busy = true);
    try {
      await _repo.setLiveStatus(widget.session.id, 'ended');
      await _video.disconnect();
      if (!mounted) return;
      await Navigator.of(context).pushReplacement(
        MaterialPageRoute(
            builder: (_) => SummaryScreen(sessionId: widget.session.id)),
      );
    } on Object catch (error) {
      if (mounted) {
        setState(() => _busy = false);
        showSnack(context, errorMessage(error));
      }
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(
          title: Text(widget.session.title),
          actions: [
            if (_started)
              TextButton(
                  onPressed: _busy ? null : _end,
                  child: const Text('Terminar')),
          ],
        ),
        body: !_started
            ? Center(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Text(
                          'Cuando inicies, tus clientas verán el LIVE y el copiloto responderá sus preguntas con tu catálogo real.',
                          textAlign: TextAlign.center),
                      const SizedBox(height: 16),
                      FilledButton.icon(
                        onPressed: _busy ? null : _start,
                        icon: const Icon(Icons.videocam),
                        label: Text(_busy ? 'Iniciando...' : 'Iniciar LIVE'),
                      ),
                    ],
                  ),
                ),
              )
            : Column(
                children: [
                  AspectRatio(
                    aspectRatio: 16 / 9,
                    child: ListenableBuilder(
                        listenable: _video,
                        builder: (context, _) => _video.buildView(context)),
                  ),
                  if (_videoNotice != null)
                    Container(
                      width: double.infinity,
                      color:
                          Theme.of(context).colorScheme.surfaceContainerHighest,
                      padding: const EdgeInsets.all(8),
                      child: Text(_videoNotice!,
                          style: Theme.of(context).textTheme.bodySmall),
                    ),
                  Expanded(
                      child:
                          CommentsPanel(controller: _room, showIntents: true)),
                ],
              ),
      );
}
