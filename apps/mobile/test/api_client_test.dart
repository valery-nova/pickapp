import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:pickapp_mobile/core/api_client.dart';
import 'package:pickapp_mobile/core/repository.dart';

http.Response _json(Object body,
        {int status = 200, Map<String, String> headers = const {}}) =>
    http.Response(
      jsonEncode(body),
      status,
      headers: {'content-type': 'application/json', ...headers},
    );

void main() {
  test('keeps the demo cookie from Set-Cookie and sends it on the next call',
      () async {
    final seen = <http.Request>[];
    final client = MockClient((request) async {
      seen.add(request);
      if (request.url.path == '/api/auth/demo') {
        return _json({
          'user': {}
        }, headers: {
          'set-cookie':
              'pickapp_demo_session=abc123; Max-Age=604800; Path=/; HttpOnly; SameSite=Lax'
        });
      }
      return _json({'ok': true});
    });
    Map<String, String>? persisted;
    final api = ApiClient(
        baseUrl: 'http://x/',
        client: client,
        onCookiesChanged: (c) => persisted = c);

    await api.post('/auth/demo', {'email': 'a@b.c'});
    await api.get('/auth/me');

    expect(persisted, {'pickapp_demo_session': 'abc123'});
    expect(seen.last.headers['cookie'], 'pickapp_demo_session=abc123');
    expect(seen.last.url.toString(), 'http://x/api/auth/me');
  });

  test('drops the cookie when the server expires it', () async {
    final client = MockClient((_) async => _json({'ok': true},
        headers: {'set-cookie': 'pickapp_demo_session=; Max-Age=0; Path=/'}));
    final api = ApiClient(
        baseUrl: 'http://x',
        client: client,
        cookies: {'pickapp_demo_session': 'abc123'});

    await api.delete('/auth/demo');

    expect(api.cookies, isEmpty);
  });

  test('sends a Bearer token when a token provider is set', () async {
    String? auth;
    final client = MockClient((request) async {
      auth = request.headers['authorization'];
      return _json({});
    });
    final api = ApiClient(
        baseUrl: 'http://x',
        client: client,
        tokenProvider: () async => 'jwt-token');

    await api.get('/products');

    expect(auth, 'Bearer jwt-token');
  });

  test('turns an error body into an ApiException with a friendly message',
      () async {
    final client = MockClient(
        (_) async => _json({'error': 'INSUFFICIENT_STOCK'}, status: 409));
    final api = ApiClient(baseUrl: 'http://x', client: client);

    await expectLater(
      api.post('/orders', {}),
      throwsA(isA<ApiException>()
          .having((e) => e.status, 'status', 409)
          .having((e) => e.message, 'message', 'No hay stock suficiente.')),
    );
  });

  test('reports validation fields', () {
    expect(ApiException(400, 'VALIDATION_ERROR:name,price').message,
        'Revisa los datos: name,price');
  });

  test('maps connection failures to NETWORK', () async {
    final client = MockClient((_) async => throw http.ClientException('boom'));
    final api = ApiClient(baseUrl: 'http://x', client: client);

    await expectLater(api.get('/health'),
        throwsA(isA<ApiException>().having((e) => e.code, 'code', 'NETWORK')));
  });

  test('createOrder sends items and an idempotency key', () async {
    Map<String, dynamic>? body;
    final client = MockClient((request) async {
      body = jsonDecode(request.body) as Map<String, dynamic>;
      return _json({
        'order': {
          'id': 'o1',
          'status': 'pending',
          'total': 100,
          'currency': 'BOB',
          'items': []
        },
      }, status: 201);
    });
    final repo =
        PickappRepository(ApiClient(baseUrl: 'http://x', client: client));

    final order = await repo.createOrder(
      businessSlug: 'casa-nova',
      customerName: 'Ana',
      items: [(productId: 'p1', quantity: 2)],
    );

    expect(order.total, 100);
    expect(body!['business_slug'], 'casa-nova');
    expect(body!['items'], [
      {'product_id': 'p1', 'quantity': 2},
    ]);
    expect(
        (body!['idempotency_key'] as String).length, greaterThanOrEqualTo(8));
    expect((body!['customer'] as Map).containsKey('email'), isFalse);
  });
}
