// Hand-written mirrors of packages/contracts/src/contracts.ts (only what the app uses).

double _d(Object? v) => (v as num?)?.toDouble() ?? 0;
int _i(Object? v) => (v as num?)?.toInt() ?? 0;
String _s(Object? v, [String fallback = '']) => v is String ? v : fallback;
String? _sn(Object? v) => v is String && v.isNotEmpty ? v : null;
List<T> _list<T>(Object? v, T Function(Map<String, dynamic>) f) =>
    (v as List? ?? const []).whereType<Map<String, dynamic>>().map(f).toList();
List<String> _strings(Object? v) =>
    (v as List? ?? const []).whereType<String>().toList();

enum UserRole { entrepreneur, customer }

class SessionUser {
  const SessionUser(
      {required this.id,
      required this.email,
      required this.fullName,
      required this.role});

  final String id;
  final String email;
  final String fullName;
  final UserRole role;

  factory SessionUser.fromJson(Map<String, dynamic> j) => SessionUser(
        id: _s(j['id']),
        email: _s(j['email']),
        fullName: _s(j['full_name']),
        role: j['role'] == 'entrepreneur'
            ? UserRole.entrepreneur
            : UserRole.customer,
      );
}

class Business {
  const Business({
    required this.id,
    required this.name,
    required this.slug,
    required this.description,
    required this.category,
    this.coverUrl,
    this.logoUrl,
  });

  final String id;
  final String name;
  final String slug;
  final String description;
  final String category;
  final String? coverUrl;
  final String? logoUrl;

  factory Business.fromJson(Map<String, dynamic> j) => Business(
        id: _s(j['id']),
        name: _s(j['name']),
        slug: _s(j['slug']),
        description: _s(j['description']),
        category: _s(j['category']),
        coverUrl: _sn(j['cover_url']),
        logoUrl: _sn(j['logo_url']),
      );
}

class ProductVariant {
  const ProductVariant(
      {required this.id, required this.name, this.priceOverride});

  final String id;
  final String name;
  final double? priceOverride;

  factory ProductVariant.fromJson(Map<String, dynamic> j) => ProductVariant(
        id: _s(j['id']),
        name: _s(j['name']),
        priceOverride:
            j['price_override'] == null ? null : _d(j['price_override']),
      );
}

class Product {
  const Product({
    required this.id,
    required this.name,
    required this.description,
    required this.category,
    required this.tags,
    required this.price,
    required this.currency,
    required this.status,
    required this.aiGenerated,
    required this.variants,
    this.imageUrl,
    this.availableQuantity,
  });

  final String id;
  final String name;
  final String description;
  final String category;
  final List<String> tags;
  final double price;
  final String currency;
  final String status;
  final bool aiGenerated;
  final List<ProductVariant> variants;
  final String? imageUrl;
  final int? availableQuantity;

  bool get inStock => availableQuantity == null || availableQuantity! > 0;

  factory Product.fromJson(Map<String, dynamic> j) {
    final images = _list(j['images'], (m) => _sn(m['url']));
    return Product(
      id: _s(j['id']),
      name: _s(j['name']),
      description: _s(j['description']),
      category: _s(j['category']),
      tags: _strings(j['tags']),
      price: _d(j['price']),
      currency: _s(j['currency'], 'BOB'),
      status: _s(j['status'], 'draft'),
      aiGenerated: j['ai_generated'] == true,
      variants: _list(j['variants'], ProductVariant.fromJson),
      imageUrl: images.whereType<String>().firstOrNull ?? _sn(j['image_url']),
      availableQuantity:
          j['available_quantity'] == null ? null : _i(j['available_quantity']),
    );
  }
}

class InventoryItem {
  const InventoryItem({
    required this.productId,
    required this.productName,
    required this.quantity,
    required this.reserved,
    required this.available,
    required this.lowStock,
  });

  final String productId;
  final String productName;
  final int quantity;
  final int reserved;
  final int available;
  final bool lowStock;

  factory InventoryItem.fromJson(Map<String, dynamic> j) => InventoryItem(
        productId: _s(j['product_id']),
        productName: _s(j['product_name']),
        quantity: _i(j['quantity']),
        reserved: _i(j['reserved_quantity']),
        available: _i(j['available_quantity']),
        lowStock: j['low_stock'] == true,
      );
}

class OrderItem {
  const OrderItem(
      {required this.productName,
      required this.unitPrice,
      required this.quantity});

  final String productName;
  final double unitPrice;
  final int quantity;

  factory OrderItem.fromJson(Map<String, dynamic> j) => OrderItem(
        productName: _s(j['product_name']),
        unitPrice: _d(j['unit_price']),
        quantity: _i(j['quantity']),
      );
}

class Order {
  const Order({
    required this.id,
    required this.status,
    required this.total,
    required this.currency,
    required this.items,
    required this.createdAt,
    this.customerName,
    this.notes,
  });

  final String id;
  final String status;
  final double total;
  final String currency;
  final List<OrderItem> items;
  final DateTime? createdAt;
  final String? customerName;
  final String? notes;

  factory Order.fromJson(Map<String, dynamic> j) => Order(
        id: _s(j['id']),
        status: _s(j['status'], 'pending'),
        total: _d(j['total']),
        currency: _s(j['currency'], 'BOB'),
        items: _list(j['items'], OrderItem.fromJson),
        createdAt: DateTime.tryParse(_s(j['created_at'])),
        customerName: _sn(j['customer_name']),
        notes: _sn(j['notes']),
      );
}

class TopProduct {
  const TopProduct({required this.name, required this.quantity});

  final String name;
  final int quantity;
}

class DashboardMetrics {
  const DashboardMetrics({
    required this.currency,
    required this.confirmedRevenue,
    required this.pendingRevenue,
    required this.ordersTotal,
    required this.ordersPending,
    required this.productsPublished,
    required this.lowStock,
    required this.outOfStock,
    required this.topProducts,
  });

  final String currency;
  final double confirmedRevenue;
  final double pendingRevenue;
  final int ordersTotal;
  final int ordersPending;
  final int productsPublished;
  final int lowStock;
  final int outOfStock;
  final List<TopProduct> topProducts;

  factory DashboardMetrics.fromJson(Map<String, dynamic> j) => DashboardMetrics(
        currency: _s(j['currency'], 'BOB'),
        confirmedRevenue: _d(j['confirmed_revenue']),
        pendingRevenue: _d(j['pending_revenue']),
        ordersTotal: _i(j['orders_total']),
        ordersPending: _i(j['orders_pending']),
        productsPublished: _i(j['products_published']),
        lowStock: _i(j['low_stock_count']),
        outOfStock: _i(j['out_of_stock_count']),
        topProducts: _list(
          j['top_products'],
          (m) => TopProduct(name: _s(m['name']), quantity: _i(m['quantity'])),
        ),
      );
}

class ProductDraft {
  const ProductDraft({
    required this.name,
    required this.description,
    required this.category,
    required this.tags,
    required this.warnings,
    required this.confidence,
    this.suggestedPrice,
  });

  final String name;
  final String description;
  final String category;
  final List<String> tags;
  final List<String> warnings;
  final String confidence;
  final double? suggestedPrice;

  factory ProductDraft.fromJson(Map<String, dynamic> j) => ProductDraft(
        name: _s(j['name']),
        description: _s(j['description']),
        category: _s(j['category']),
        tags: _strings(j['tags']),
        warnings: _strings(j['warnings']),
        confidence: _s(j['confidence'], 'low'),
        suggestedPrice:
            j['suggested_price'] == null ? null : _d(j['suggested_price']),
      );
}

class AssistantReply {
  const AssistantReply({required this.conversationId, required this.reply});

  final String conversationId;
  final String reply;

  factory AssistantReply.fromJson(Map<String, dynamic> j) => AssistantReply(
      conversationId: _s(j['conversation_id']), reply: _s(j['reply']));
}

class StoreCatalog {
  const StoreCatalog(
      {required this.business,
      required this.products,
      this.liveSessions = const []});

  final Business business;
  final List<Product> products;
  final List<LiveSession> liveSessions;
}

// --- LIVE -----------------------------------------------------------------

/// Name the backend gives to copilot comments (apps/backend/src/lib/live/service.ts).
const assistantCommentName = 'Asistente PICKAPP';

class LiveSession {
  const LiveSession({
    required this.id,
    required this.title,
    required this.status,
    required this.featuredProducts,
    this.description,
    this.startedAt,
  });

  final String id;
  final String title;
  final String status; // scheduled | live | ended
  final List<Product> featuredProducts;
  final String? description;
  final DateTime? startedAt;

  bool get isLive => status == 'live';
  bool get isEnded => status == 'ended';

  factory LiveSession.fromJson(Map<String, dynamic> j) => LiveSession(
        id: _s(j['id']),
        title: _s(j['title']),
        status: _s(j['status'], 'scheduled'),
        featuredProducts: _list(j['featured_products'], Product.fromJson),
        description: _sn(j['description']),
        startedAt: DateTime.tryParse(_s(j['started_at'])),
      );
}

class LiveComment {
  const LiveComment({
    required this.id,
    required this.customerName,
    required this.message,
    this.productId,
    this.productName,
  });

  final String id;
  final String customerName;
  final String message;
  final String? productId;
  final String? productName;

  bool get isAssistant => customerName == assistantCommentName;

  factory LiveComment.fromJson(Map<String, dynamic> j) => LiveComment(
        id: _s(j['id']),
        customerName: _s(j['customer_name'], 'Cliente'),
        message: _s(j['message']),
        productId: _sn(j['product_id']),
        productName: _sn(j['product_name']),
      );
}

class LiveIntent {
  const LiveIntent({
    required this.type,
    required this.customerName,
    required this.message,
    this.productName,
    this.quantity,
  });

  final String type; // order_intent | handoff
  final String customerName;
  final String message;
  final String? productName;
  final int? quantity;

  factory LiveIntent.fromJson(Map<String, dynamic> j) => LiveIntent(
        type: _s(j['type'], 'order_intent'),
        customerName: _s(j['customer_name'], 'Cliente'),
        message: _s(j['message']),
        productName: _sn(j['product_name']),
        quantity: j['quantity'] == null ? null : _i(j['quantity']),
      );
}

class LiveSummary {
  const LiveSummary({
    required this.title,
    required this.durationMinutes,
    required this.customerComments,
    required this.assistantReplies,
    required this.topProducts,
    required this.intents,
    required this.pendingFollowups,
    required this.ordersCount,
    required this.ordersTotal,
    required this.currency,
    required this.recommendations,
  });

  final String title;
  final int? durationMinutes;
  final int customerComments;
  final int assistantReplies;
  final List<({String name, int mentions})> topProducts;
  final List<LiveIntent> intents;
  final List<LiveIntent> pendingFollowups;
  final int ordersCount;
  final double ordersTotal;
  final String currency;
  final List<String> recommendations;

  factory LiveSummary.fromJson(Map<String, dynamic> j) => LiveSummary(
        title: _s(j['title']),
        durationMinutes:
            j['duration_minutes'] == null ? null : _i(j['duration_minutes']),
        customerComments: _i(j['customer_comments']),
        assistantReplies: _i(j['assistant_replies']),
        topProducts: _list(j['top_products'],
            (m) => (name: _s(m['name']), mentions: _i(m['mentions']))),
        intents: _list(j['intents'], LiveIntent.fromJson),
        pendingFollowups: _list(j['pending_followups'], LiveIntent.fromJson),
        ordersCount: _i(j['orders_count']),
        ordersTotal: _d(j['orders_total']),
        currency: _s(j['currency'], 'BOB'),
        recommendations: _strings(j['recommendations']),
      );
}

class LiveToken {
  const LiveToken(
      {required this.url,
      required this.token,
      required this.room,
      required this.isHost});

  final String url;
  final String token;
  final String room;
  final bool isHost;

  factory LiveToken.fromJson(Map<String, dynamic> j) => LiveToken(
        url: _s(j['url']),
        token: _s(j['token']),
        room: _s(j['room']),
        isHost: j['role'] == 'host',
      );
}
