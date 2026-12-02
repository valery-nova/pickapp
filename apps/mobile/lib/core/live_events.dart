import 'dart:async';
import 'dart:convert';

import 'api_client.dart';
import 'models.dart';
import 'sse.dart';

sealed class LiveEvent {
  const LiveEvent();
}

class LiveCommentEvent extends LiveEvent {
  const LiveCommentEvent(this.comment);
  final LiveComment comment;
}

class LiveStatusEvent extends LiveEvent {
  const LiveStatusEvent(this.status);
  final String status;
}

/// Only delivered to the owner of the session.
class LiveIntentEvent extends LiveEvent {
  const LiveIntentEvent(this.intent);
  final LiveIntent intent;
}

/// Emitted each time the stream (re)connects so the UI reloads history it may have missed.
class LiveResyncEvent extends LiveEvent {
  const LiveResyncEvent(this.status);
  final String status;
}

LiveEvent? decodeLiveEvent(SseMessage message) {
  try {
    final json = jsonDecode(message.data);
    if (json is! Map<String, dynamic>) return null;
    switch (message.event) {
      case 'ready':
        return LiveResyncEvent((json['status'] as String?) ?? 'live');
      case 'comment':
        return LiveCommentEvent(
            LiveComment.fromJson(json['comment'] as Map<String, dynamic>));
      case 'status':
        return LiveStatusEvent((json['status'] as String?) ?? 'live');
      case 'intent':
        return LiveIntentEvent(
            LiveIntent.fromJson(json['intent'] as Map<String, dynamic>));
    }
  } on Object {
    return null;
  }
  return null;
}

/// Live events of one session with automatic reconnection. Cancelling the
/// subscription closes the connection.
Stream<LiveEvent> liveEventStream(
  ApiClient api,
  String sessionId, {
  Duration retryDelay = const Duration(seconds: 3),
}) {
  late final StreamController<LiveEvent> controller;
  StreamSubscription<SseMessage>? subscription;
  Completer<void>? connection;
  var cancelled = false;

  Future<void> run() async {
    while (!cancelled) {
      try {
        final response =
            await api.openEventStream('/live/sessions/$sessionId/events');
        if (cancelled) {
          await response.stream.drain<void>();
          break;
        }
        final done = connection = Completer<void>();
        subscription = parseSse(response.stream).listen(
          (message) {
            final event = decodeLiveEvent(message);
            if (event != null && !controller.isClosed) controller.add(event);
          },
          onError: (_) {
            if (!done.isCompleted) done.complete();
          },
          onDone: () {
            if (!done.isCompleted) done.complete();
          },
          cancelOnError: true,
        );
        await done.future;
      } on ApiException catch (error) {
        if (error.status == 404) {
          if (!controller.isClosed) controller.addError(error);
          break;
        }
      } on Object {
        // transient network failure: retry below
      }
      if (!cancelled) await Future<void>.delayed(retryDelay);
    }
    if (!controller.isClosed) await controller.close();
  }

  controller = StreamController<LiveEvent>(
    onListen: run,
    onCancel: () async {
      cancelled = true;
      await subscription?.cancel();
      final pending = connection;
      if (pending != null && !pending.isCompleted) pending.complete();
    },
  );
  return controller.stream;
}
