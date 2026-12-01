import 'package:flutter_test/flutter_test.dart';
import 'package:pickapp_mobile/core/format.dart';
import 'package:pickapp_mobile/core/models.dart';

void main() {
  test('Product accepts integer prices and falls back to image_url', () {
    final product = Product.fromJson({
      'id': 'p1',
      'name': 'Vestido',
      'price': 120,
      'images': [],
      'image_url': 'http://img/1.png',
      'available_quantity': 0,
      'tags': ['verano'],
    });

    expect(product.price, 120.0);
    expect(product.imageUrl, 'http://img/1.png');
    expect(product.inStock, isFalse);
    expect(product.currency, 'BOB');
  });

  test(
      'Product prefers the first gallery image and unknown stock counts as available',
      () {
    final product = Product.fromJson({
      'id': 'p1',
      'price': 10.5,
      'images': [
        {'url': 'http://img/a.png'},
      ],
      'image_url': 'http://img/b.png',
      'available_quantity': null,
    });

    expect(product.imageUrl, 'http://img/a.png');
    expect(product.inStock, isTrue);
  });

  test('DashboardMetrics parses totals and top products', () {
    final metrics = DashboardMetrics.fromJson({
      'currency': 'BOB',
      'confirmed_revenue': 300,
      'pending_revenue': 50.5,
      'orders_total': 4,
      'orders_pending': 1,
      'products_published': 3,
      'low_stock_count': 2,
      'out_of_stock_count': 1,
      'top_products': [
        {'name': 'Vestido', 'quantity': 5},
      ],
    });

    expect(metrics.confirmedRevenue, 300);
    expect(metrics.pendingRevenue, 50.5);
    expect(metrics.topProducts.single.name, 'Vestido');
  });

  test('SessionUser maps the role', () {
    expect(SessionUser.fromJson({'role': 'entrepreneur'}).role,
        UserRole.entrepreneur);
    expect(SessionUser.fromJson({'role': 'other'}).role, UserRole.customer);
  });

  test('order transitions match the backend table', () {
    expect(orderTransitions['pending'], contains('confirmed'));
    expect(orderTransitions['delivered'], isEmpty);
    expect(orderStatusLabels['shipped'], 'Enviado');
  });

  test('formatMoney drops decimals only for whole numbers', () {
    expect(formatMoney(120), 'BOB 120');
    expect(formatMoney(12.5), 'BOB 12.50');
  });
}
