import 'dart:math';

import 'api_client.dart';
import 'live_events.dart';
import 'models.dart';

class MeResult {
  const MeResult(
      {required this.user, required this.dataMode, required this.authMode});

  final SessionUser? user;
  final String? dataMode;
  final String? authMode;
}

/// Every call the app makes to apps/backend. Screens depend on this class, never on HTTP.
class PickappRepository {
  PickappRepository(this.api);

  final ApiClient api;

  // --- session ---------------------------------------------------------

  Future<MeResult> me() async {
    final json = await api.get('/auth/me');
    final user = json['user'];
    return MeResult(
      user: user is Map<String, dynamic> ? SessionUser.fromJson(user) : null,
      dataMode: json['data_mode'] as String?,
      authMode: json['auth_mode'] as String?,
    );
  }

  Future<SessionUser> demoLogin(
      {required String email,
      required String fullName,
      required UserRole role}) async {
    final json = await api.post('/auth/demo', {
      'email': email,
      'full_name': fullName,
      'role': role == UserRole.entrepreneur ? 'entrepreneur' : 'customer',
    });
    return SessionUser.fromJson(json['user'] as Map<String, dynamic>);
  }

  Future<void> logout() async {
    try {
      await api.delete('/auth/demo');
    } on ApiException {
      // best effort: the local session is cleared anyway
    }
    api.clearCookies();
  }

  // --- business --------------------------------------------------------

  Future<Business?> myBusiness() async {
    final json = await api.get('/businesses/me');
    final business = json['business'];
    return business is Map<String, dynamic>
        ? Business.fromJson(business)
        : null;
  }

  Future<Business> createBusiness(
      {required String name,
      String? description,
      String? category,
      String? phone}) async {
    final json = await api.post('/businesses', {
      'name': name,
      if (description != null && description.isNotEmpty)
        'description': description,
      if (category != null && category.isNotEmpty) 'category': category,
      if (phone != null && phone.isNotEmpty) 'contact_phone': phone,
    });
    return Business.fromJson(json['business'] as Map<String, dynamic>);
  }

  Future<DashboardMetrics> dashboard() async => DashboardMetrics.fromJson(
      (await api.get('/dashboard'))['metrics'] as Map<String, dynamic>);

  // --- products and inventory -----------------------------------------

  Future<List<Product>> products() async =>
      _models((await api.get('/products'))['products'], Product.fromJson);

  Future<Product> createProduct(Map<String, Object?> input) async =>
      Product.fromJson((await api.post('/products', input))['product']
          as Map<String, dynamic>);

  Future<void> updateProduct(String id, Map<String, Object?> input) async {
    await api.patch('/products/$id', input);
  }

  Future<List<InventoryItem>> inventory() async => _models(
      (await api.get('/inventory'))['inventory'], InventoryItem.fromJson);

  Future<void> adjustInventory(
      String productId, int delta, String reason) async {
    await api.post('/inventory/adjust',
        {'product_id': productId, 'delta': delta, 'reason': reason});
  }

  Future<String> uploadImage(
      List<int> bytes, String filename, String mime) async {
    final json = await api.postFile('/upload',
        bytes: bytes, filename: filename, mime: mime);
    return json['url'] as String;
  }

  Future<ProductDraft> draftProduct(
      List<int> bytes, String filename, String mime,
      {String description = ''}) async {
    final json = await api.postFile(
      '/products/draft',
      bytes: bytes,
      filename: filename,
      mime: mime,
      fields: {'description': description},
    );
    return ProductDraft.fromJson(json['draft'] as Map<String, dynamic>);
  }

  // --- orders ----------------------------------------------------------

  Future<List<Order>> orders() async =>
      _models((await api.get('/orders'))['orders'], Order.fromJson);

  Future<void> updateOrderStatus(String id, String status) async {
    await api.patch('/orders/$id', {'status': status});
  }

  Future<Order> createOrder({
    required String businessSlug,
    required String customerName,
    String? email,
    String? phone,
    required List<({String productId, int quantity})> items,
    String? notes,
    String? idempotencyKey,
  }) async {
    final json = await api.post('/orders', {
      'business_slug': businessSlug,
      'customer': {
        'name': customerName,
        if (email != null && email.isNotEmpty) 'email': email,
        if (phone != null && phone.isNotEmpty) 'phone': phone,
      },
      'items': [
        for (final item in items)
          {'product_id': item.productId, 'quantity': item.quantity}
      ],
      'idempotency_key': idempotencyKey ?? newIdempotencyKey(),
      if (notes != null && notes.isNotEmpty) 'notes': notes,
    });
    return Order.fromJson(json['order'] as Map<String, dynamic>);
  }

  // --- storefront ------------------------------------------------------

  Future<List<Business>> stores() async =>
      _models((await api.get('/businesses'))['businesses'], Business.fromJson);

  Future<StoreCatalog> catalog(String slug, {String? query}) async {
    final json = await api.get(
      '/stores/${Uri.encodeComponent(slug)}/catalog',
      query: {if (query != null && query.trim().isNotEmpty) 'q': query.trim()},
    );
    return StoreCatalog(
      business: Business.fromJson(json['business'] as Map<String, dynamic>),
      products: _models(json['products'], Product.fromJson),
      liveSessions: _models(json['live_sessions'], LiveSession.fromJson),
    );
  }

  Future<Product> storeProduct(String slug, String id) async {
    final json = await api.get(
        '/stores/${Uri.encodeComponent(slug)}/products/${Uri.encodeComponent(id)}');
    return Product.fromJson(json['product'] as Map<String, dynamic>);
  }

  Future<AssistantReply> askAssistant({
    required String businessSlug,
    required String message,
    String? conversationId,
    String? customerName,
  }) async {
    final json = await api.post('/assistant', {
      'business_slug': businessSlug,
      'message': message,
      if (conversationId != null && conversationId.isNotEmpty)
        'conversation_id': conversationId,
      if (customerName != null && customerName.isNotEmpty)
        'customer_name': customerName,
    });
    return AssistantReply.fromJson(json);
  }

  // --- LIVE ------------------------------------------------------------

  Future<List<LiveSession>> liveSessions() async => _models(
      (await api.get('/live/sessions'))['sessions'], LiveSession.fromJson);

  Future<LiveSession> createLiveSession({
    required String title,
    String? description,
    List<String> featuredProductIds = const [],
  }) async {
    final json = await api.post('/live/sessions', {
      'title': title,
      if (description != null && description.isNotEmpty)
        'description': description,
      'featured_product_ids': featuredProductIds,
    });
    return LiveSession.fromJson(json['session'] as Map<String, dynamic>);
  }

  Future<LiveSession> setLiveStatus(String id, String status) async {
    final json = await api.patch('/live/sessions/$id', {'status': status});
    return LiveSession.fromJson(json['session'] as Map<String, dynamic>);
  }

  /// Public: the session plus the business that owns it (for the store slug).
  Future<({LiveSession session, Business business})> liveSession(
      String id) async {
    final json = await api.get('/live/sessions/${Uri.encodeComponent(id)}');
    return (
      session: LiveSession.fromJson(json['session'] as Map<String, dynamic>),
      business: Business.fromJson(json['business'] as Map<String, dynamic>),
    );
  }

  Future<List<LiveComment>> liveComments(String id) async => _models(
      (await api.get(
          '/live/sessions/${Uri.encodeComponent(id)}/comments'))['comments'],
      LiveComment.fromJson);

  Future<LiveComment> postLiveComment(
      String id, String customerName, String message) async {
    final json =
        await api.post('/live/sessions/${Uri.encodeComponent(id)}/comments', {
      'customer_name': customerName,
      'message': message,
    });
    return LiveComment.fromJson(json['comment'] as Map<String, dynamic>);
  }

  Future<LiveToken> liveToken(String id, {String? customerName}) async =>
      LiveToken.fromJson(
        await api.post('/live/sessions/${Uri.encodeComponent(id)}/token', {
          if (customerName != null && customerName.isNotEmpty)
            'customer_name': customerName,
        }),
      );

  Future<LiveSummary> liveSummary(String id) async => LiveSummary.fromJson(
        (await api.get(
                '/live/sessions/${Uri.encodeComponent(id)}/summary'))['summary']
            as Map<String, dynamic>,
      );

  Stream<LiveEvent> liveEvents(String id) =>
      liveEventStream(api, Uri.encodeComponent(id));

  static List<T> _models<T>(Object? raw, T Function(Map<String, dynamic>) f) =>
      (raw as List? ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(f)
          .toList();
}

String newIdempotencyKey() {
  final random = Random.secure();
  final bytes = List<int>.generate(12, (_) => random.nextInt(256));
  return 'mob-${bytes.map((b) => b.toRadixString(16).padLeft(2, '0')).join()}';
}
