import 'package:flutter/material.dart';
import 'package:livekit_client/livekit_client.dart';

import '../../core/live_video.dart';
import '../../core/models.dart';

/// LiveKit implementation of [LiveVideoSession].
class LiveKitVideoSession extends LiveVideoSession {
  Room? _room;
  bool _isHost = false;

  @override
  bool get connected => _room != null;

  @override
  Future<void> connect(LiveToken token) async {
    final room = Room();
    room.addListener(notifyListeners);
    await room.connect(token.url, token.token);
    _room = room;
    _isHost = token.isHost;
    if (token.isHost) {
      await room.localParticipant?.setCameraEnabled(true);
      await room.localParticipant?.setMicrophoneEnabled(true);
    }
    notifyListeners();
  }

  VideoTrack? _activeTrack(Room room) {
    if (_isHost) {
      for (final publication in room.localParticipant?.videoTrackPublications ??
          <LocalTrackPublication<LocalVideoTrack>>[]) {
        final track = publication.track;
        if (track != null) return track;
      }
      return null;
    }
    for (final participant in room.remoteParticipants.values) {
      for (final publication in participant.videoTrackPublications) {
        final track = publication.track;
        if (publication.subscribed && track != null) return track;
      }
    }
    return null;
  }

  @override
  Widget buildView(BuildContext context) {
    final room = _room;
    final track = room == null ? null : _activeTrack(room);
    if (track == null) {
      return ColoredBox(
        color: Colors.black,
        child: Center(
          child: Text(
            _isHost ? 'Activando cámara...' : 'Esperando la transmisión...',
            style: const TextStyle(color: Colors.white70),
          ),
        ),
      );
    }
    return ColoredBox(color: Colors.black, child: VideoTrackRenderer(track));
  }

  @override
  Future<void> disconnect() async {
    final room = _room;
    _room = null;
    if (room == null) return;
    room.removeListener(notifyListeners);
    await room.disconnect();
    await room.dispose();
    notifyListeners();
  }

  @override
  void dispose() {
    disconnect();
    super.dispose();
  }
}
