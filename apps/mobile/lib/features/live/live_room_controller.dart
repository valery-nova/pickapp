import 'dart:async';

import 'package:flutter/foundation.dart';

import '../../core/api_client.dart';
import '../../core/live_events.dart';
import '../../core/models.dart';

/// State of one LIVE room: comments, buying intents (hosts only) and status.
/// Data access is injected, so it works the same with the real backend or fakes.
class LiveRoomController extends ChangeNotifier {
  LiveRoomController({
    required this.loadComments,
    required this.postComment,
    required this.events,
    required this.viewerName,
    String status = 'live',
  }) : _status = status;

  final Future<List<LiveComment>> Function() loadComments;
  final Future<LiveComment> Function(String message, String customerName)
      postComment;
  final Stream<LiveEvent> Function() events;
  final String viewerName;

  final List<LiveComment> _comments = [];
  final List<LiveIntent> _intents = [];
  String _status;
  StreamSubscription<LiveEvent>? _subscription;
  Object? error;
  bool _disposed = false;

  List<LiveComment> get comments => List.unmodifiable(_comments);
  List<LiveIntent> get intents => List.unmodifiable(_intents);
  String get status => _status;
  bool get ended => _status == 'ended';

  void start() {
    _subscription ??= events().listen(
      _onEvent,
      onError: (Object e) {
        error = e;
        _notify();
      },
    );
  }

  Future<void> _reload() async {
    try {
      final history = await loadComments();
      for (final comment in history) {
        _addComment(comment);
      }
      _notify();
    } on ApiException catch (e) {
      error = e;
      _notify();
    }
  }

  void _onEvent(LiveEvent event) {
    switch (event) {
      case LiveResyncEvent(:final status):
        _status = status;
        unawaited(_reload());
      case LiveCommentEvent(:final comment):
        _addComment(comment);
      case LiveStatusEvent(:final status):
        _status = status;
      case LiveIntentEvent(:final intent):
        _intents.add(intent);
    }
    _notify();
  }

  /// Keeps one entry per comment id: the same comment can arrive from history, the stream and our own POST.
  void _addComment(LiveComment comment) {
    if (_comments.any((item) => item.id == comment.id)) return;
    _comments.add(comment);
  }

  Future<void> send(String message) async {
    final text = message.trim();
    if (text.isEmpty || ended) return;
    final saved = await postComment(text, viewerName);
    _addComment(saved);
    _notify();
  }

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    unawaited(_subscription?.cancel());
    super.dispose();
  }
}
