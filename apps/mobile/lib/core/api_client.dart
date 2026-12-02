import 'dart:convert';

import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';

/// Supplies a session token (for example a Clerk JWT). When it returns a value
/// the client sends `Authorization: Bearer <token>`.
typedef TokenProvider = Future<String?> Function();

class ApiException implements Exception {
  ApiException(this.status, this.code);

  final int status;
  final String code;

  bool get isUnauthenticated => code == 'UNAUTHENTICATED';

  String get message => switch (code) {
        'UNAUTHENTICATED' => 'Tu sesión expiró. Entra de nuevo.',
        'BUSINESS_NOT_FOUND' => 'No se encontró el negocio.',
        'PRODUCT_NOT_FOUND' => 'El producto ya no existe.',
        'PRODUCT_NOT_AVAILABLE' => 'El producto no está disponible.',
        'INSUFFICIENT_STOCK' => 'No hay stock suficiente.',
        'INVALID_ORDER_TRANSITION' => 'Ese cambio de estado no es válido.',
        'LLM_API_KEY_MISSING' => 'La IA no está configurada en el servidor.',
        'AI_INVALID_JSON' =>
          'La IA devolvió una respuesta inválida. Intenta de nuevo.',
        'FILE_TOO_LARGE' => 'La imagen supera 5 MB.',
        'NETWORK' => 'Sin conexión con el servidor.',
        _ when code.startsWith('VALIDATION_ERROR') =>
          'Revisa los datos: ${code.split(':').last}',
        _ => 'Error ($code)',
      };

  @override
  String toString() => 'ApiException($status, $code)';
}

/// Thin JSON client for apps/backend. Keeps cookies in memory (demo sessions)
/// and reports changes so they can be persisted.
class ApiClient {
  ApiClient({
    required String baseUrl,
    http.Client? client,
    this.tokenProvider,
    Map<String, String>? cookies,
    this.onCookiesChanged,
    this.timeout = const Duration(seconds: 30),
  })  : _base = baseUrl.endsWith('/')
            ? baseUrl.substring(0, baseUrl.length - 1)
            : baseUrl,
        _client = client ?? http.Client(),
        cookies = cookies ?? {};

  final String _base;
  final http.Client _client;
  final TokenProvider? tokenProvider;
  final Map<String, String> cookies;
  final void Function(Map<String, String> cookies)? onCookiesChanged;
  final Duration timeout;

  Uri _uri(String path, [Map<String, String>? query]) {
    final uri = Uri.parse('$_base/api$path');
    return (query == null || query.isEmpty)
        ? uri
        : uri.replace(queryParameters: query);
  }

  Future<Map<String, String>> _headers({bool json = false}) async {
    final headers = <String, String>{'accept': 'application/json'};
    if (json) headers['content-type'] = 'application/json';
    final token = await tokenProvider?.call();
    if (token != null && token.isNotEmpty) {
      headers['authorization'] = 'Bearer $token';
    }
    if (cookies.isNotEmpty) {
      headers['cookie'] =
          cookies.entries.map((e) => '${e.key}=${e.value}').join('; ');
    }
    return headers;
  }

  Future<Map<String, dynamic>> _handle(
      Future<http.Response> Function() send) async {
    final http.Response response;
    try {
      response = await send().timeout(timeout);
    } on Exception {
      throw ApiException(0, 'NETWORK');
    }
    _storeCookies(response);
    Map<String, dynamic>? body;
    try {
      final decoded = jsonDecode(utf8.decode(response.bodyBytes));
      if (decoded is Map<String, dynamic>) body = decoded;
    } on FormatException {
      body = null;
    }
    if (response.statusCode >= 200 && response.statusCode < 300) {
      return body ?? {};
    }
    throw ApiException(response.statusCode,
        (body?['error'] as String?) ?? 'HTTP_${response.statusCode}');
  }

  void _storeCookies(http.Response response) {
    final raw = response.headers['set-cookie'];
    if (raw == null || raw.isEmpty) return;
    var changed = false;
    // http joins several Set-Cookie headers with ", "; split only where a new name=value starts.
    for (final cookie in raw.split(RegExp(r',\s*(?=[A-Za-z0-9_.\-]+=)'))) {
      final pair = cookie.split(';').first;
      final index = pair.indexOf('=');
      if (index <= 0) continue;
      final name = pair.substring(0, index).trim();
      final value = pair.substring(index + 1).trim();
      final expired =
          RegExp(r'max-age=0', caseSensitive: false).hasMatch(cookie) ||
              value.isEmpty;
      if (expired) {
        changed = cookies.remove(name) != null || changed;
      } else if (cookies[name] != value) {
        cookies[name] = value;
        changed = true;
      }
    }
    if (changed) onCookiesChanged?.call(Map.unmodifiable(cookies));
  }

  void clearCookies() {
    if (cookies.isEmpty) return;
    cookies.clear();
    onCookiesChanged?.call(const {});
  }

  /// Opens a server-sent events stream. The caller owns the returned response stream.
  Future<http.StreamedResponse> openEventStream(String path) async {
    final request = http.Request('GET', _uri(path))
      ..headers.addAll(await _headers())
      ..headers['accept'] = 'text/event-stream';
    final http.StreamedResponse response;
    try {
      response = await _client.send(request);
    } on Exception {
      throw ApiException(0, 'NETWORK');
    }
    if (response.statusCode != 200) {
      await response.stream.drain<void>();
      throw ApiException(response.statusCode, 'HTTP_${response.statusCode}');
    }
    return response;
  }

  Future<Map<String, dynamic>> get(String path, {Map<String, String>? query}) =>
      _handle(() async =>
          _client.get(_uri(path, query), headers: await _headers()));

  Future<Map<String, dynamic>> post(String path, [Object? body]) => _handle(
        () async => _client.post(_uri(path),
            headers: await _headers(json: true), body: jsonEncode(body ?? {})),
      );

  Future<Map<String, dynamic>> patch(String path, Object body) => _handle(
        () async => _client.patch(_uri(path),
            headers: await _headers(json: true), body: jsonEncode(body)),
      );

  Future<Map<String, dynamic>> delete(String path) => _handle(
      () async => _client.delete(_uri(path), headers: await _headers()));

  Future<Map<String, dynamic>> postFile(
    String path, {
    required List<int> bytes,
    required String filename,
    required String mime,
    Map<String, String> fields = const {},
  }) =>
      _handle(() async {
        final request = http.MultipartRequest('POST', _uri(path))
          ..headers.addAll(await _headers())
          ..fields.addAll(fields)
          ..files.add(http.MultipartFile.fromBytes('file', bytes,
              filename: filename, contentType: MediaType.parse(mime)));
        return http.Response.fromStream(await _client.send(request));
      });
}
