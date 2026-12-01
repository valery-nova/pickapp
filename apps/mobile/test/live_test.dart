import 'dart:async';
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:pickapp_mobile/core/api_client.dart';
import 'package:pickapp_mobile/core/live_events.dart';
import 'package:pickapp_mobile/core/models.dart';
import 'package:pickapp_mobile/core/sse.dart';
import 'package:pickapp_mobile/features/live/live_room_controller.dart';

Stream<List<int>> _bytes(List<String> chunks) =>
    Stream.fromIterable(chunks.map(utf8.encode));

String _commentSse(String id, String message, {String name = 'Lucía'}) =>
    'event: comment\ndata: ${jsonEncode({
          'type': 'comment',
          'comment': {
            'id': id,
            'customer_name': name,
            'message': message,
            'product_id': null,
            'product_name': null,
          },
        })}\n\n';

LiveComment _comment(String id, String message, {String name = 'Lucía'}) =>
    LiveComment(id: id, customerName: name, message: message);

void main() {
  group('parseSse', () {
    test('joins chunks, ignores comments and pings', () async {
      final messages = await parseSse(_bytes([
        ': hello\n\nevent: rea',
        'dy\ndata: {"status":"live"}\n\nevent: ping\ndata: {}\n\n',
      ])).toList();

      expect(messages.map((m) => m.event), ['ready', 'ping']);
      expect(messages.first.data, '{"status":"live"}');
    });

    test('supports multi-line data and the default event name', () async {
      final messages =
          await parseSse(_bytes(['data: a\ndata: b\n\n'])).toList();

      expect(messages.single.event, 'message');
      expect(messages.single.data, 'a\nb');
    });
  });

  group('decodeLiveEvent', () {
    test('maps every server event', () {
      expect(
        decodeLiveEvent(const SseMessage(
            event: 'ready', data: '{"status":"live","host":true}')),
        isA<LiveResyncEvent>().having((e) => e.status, 'status', 'live'),
      );
      expect(
        decodeLiveEvent(const SseMessage(
            event: 'status', data: '{"type":"status","status":"ended"}')),
        isA<LiveStatusEvent>().having((e) => e.status, 'status', 'ended'),
      );
      expect(
        decodeLiveEvent(const SseMessage(
          event: 'intent',
          data:
              '{"type":"intent","intent":{"type":"order_intent","customer_name":"Ana","message":"quiero","product_name":"Vestido","quantity":2}}',
        )),
        isA<LiveIntentEvent>().having((e) => e.intent.quantity, 'quantity', 2),
      );
      expect(
          decodeLiveEvent(const SseMessage(event: 'ping', data: '{}')), isNull);
      expect(
          decodeLiveEvent(const SseMessage(event: 'comment', data: 'not json')),
          isNull);
    });
  });

  group('liveEventStream', () {
    test('reconnects after the connection drops and signals a resync',
        () async {
      var calls = 0;
      final client = MockClient.streaming((request, _) async {
        calls++;
        expect(request.url.path, '/api/live/sessions/s1/events');
        expect(request.headers['accept'], 'text/event-stream');
        final body = calls == 1
            ? 'event: ready\ndata: {"status":"live"}\n\n${_commentSse('c1', 'hola')}'
            : 'event: ready\ndata: {"status":"ended"}\n\n';
        return http.StreamedResponse(Stream.value(utf8.encode(body)), 200);
      });
      final api = ApiClient(baseUrl: 'http://x', client: client);

      final events = <LiveEvent>[];
      final done = Completer<void>();
      final sub =
          liveEventStream(api, 's1', retryDelay: Duration.zero).listen((event) {
        events.add(event);
        if (events.length == 3) done.complete();
      });
      await done.future.timeout(const Duration(seconds: 2));
      await sub.cancel();

      expect(events[0], isA<LiveResyncEvent>());
      expect(events[1], isA<LiveCommentEvent>());
      expect(events[2],
          isA<LiveResyncEvent>().having((e) => e.status, 'status', 'ended'));
      expect(calls, greaterThanOrEqualTo(2));
    });

    test('reports a missing session instead of retrying forever', () async {
      final client = MockClient.streaming((request, _) async =>
          http.StreamedResponse(const Stream.empty(), 404));
      final api = ApiClient(baseUrl: 'http://x', client: client);

      await expectLater(
        liveEventStream(api, 'nope', retryDelay: Duration.zero).toList(),
        throwsA(isA<ApiException>().having((e) => e.status, 'status', 404)),
      );
    });
  });

  group('LiveRoomController', () {
    late StreamController<LiveEvent> events;
    late List<LiveComment> history;
    late List<String> posted;

    LiveRoomController build() => LiveRoomController(
          loadComments: () async => history,
          postComment: (message, name) async {
            posted.add('$name: $message');
            return _comment('posted-${posted.length}', message, name: name);
          },
          events: () => events.stream,
          viewerName: 'Ana',
        );

    setUp(() {
      events = StreamController<LiveEvent>();
      history = [];
      posted = [];
    });

    tearDown(() {
      // Not awaited: close() on a controller nobody listened to never completes.
      events.close();
    });

    test('keeps one entry per comment id across history, stream and own post',
        () async {
      history = [_comment('c1', 'hola')];
      final controller = build()..start();

      events.add(const LiveResyncEvent('live'));
      await pumpEventQueue();
      events.add(LiveCommentEvent(_comment('c1', 'hola')));
      events.add(LiveCommentEvent(_comment('c2', 'precio?')));
      await pumpEventQueue();
      await controller.send('talla M?');

      expect(controller.comments.map((c) => c.id), ['c1', 'c2', 'posted-1']);
      expect(posted, ['Ana: talla M?']);
      controller.dispose();
    });

    test('tracks intents and stops sending once the live ended', () async {
      final controller = build()..start();

      events.add(const LiveIntentEvent(LiveIntent(
          type: 'order_intent',
          customerName: 'Lucía',
          message: 'quiero',
          quantity: 2)));
      events.add(const LiveStatusEvent('ended'));
      await pumpEventQueue();
      await controller.send('hola?');

      expect(controller.intents.single.customerName, 'Lucía');
      expect(controller.ended, isTrue);
      expect(posted, isEmpty);
      controller.dispose();
    });

    test('ignores blank messages', () async {
      final controller = build();
      await controller.send('   ');
      expect(posted, isEmpty);
      controller.dispose();
    });

    test('recognizes copilot comments', () {
      expect(
          _comment('1', 'x', name: assistantCommentName).isAssistant, isTrue);
      expect(_comment('2', 'x').isAssistant, isFalse);
    });
  });

  test('LiveSummary parses the backend report', () {
    final summary = LiveSummary.fromJson({
      'title': 'Colección verano',
      'duration_minutes': 42,
      'customer_comments': 5,
      'assistant_replies': 3,
      'top_products': [
        {'product_id': 'p1', 'name': 'Vestido', 'mentions': 4},
      ],
      'intents': [
        {
          'type': 'order_intent',
          'customer_name': 'Lucía',
          'message': 'quiero',
          'quantity': 2
        },
      ],
      'pending_followups': [],
      'orders_count': 1,
      'orders_total': 120,
      'currency': 'BOB',
      'recommendations': ['Vuelve a promocionar "Vestido"'],
    });

    expect(summary.durationMinutes, 42);
    expect(summary.topProducts.single.name, 'Vestido');
    expect(summary.intents.single.quantity, 2);
    expect(summary.ordersTotal, 120.0);
  });
}
