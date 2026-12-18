// ignore_for_file: deprecated_member_use, use_null_aware_elements
import '../core/api_client.dart';
import '../models/product_model.dart';
import '../models/cart_item.dart';
import '../models/pos_order.dart';

class PosService {
  /// Fetch products assigned to the cashier's current booth.
  Future<List<ProductModel>> getBoothProducts() async {
    final response = await ApiClient.get('/cashier/booth/products');
    final data = response['data'] as List<dynamic>? ?? [];
    return data
        .map((e) => ProductModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// Create a POS order from the current cart.
  /// Backend recalculates the total server-side and creates Midtrans Snap when paymentMethod == 'MIDTRANS'.
  Future<PosOrder> createOrder(
    List<CartItem> items, {
    String? idempotencyKey,
    String? paymentMethod,
  }) async {
    final body = {
      'items': items
          .map((i) => {
                'productId': i.product.id,
                'quantity': i.quantity,
              })
          .toList(),
      if (paymentMethod != null) 'paymentMethod': paymentMethod,
      if (idempotencyKey != null) 'idempotencyKey': idempotencyKey,
    };

    final response = await ApiClient.post(
      '/cashier/pos/orders',
      body: body,
      idempotencyKey: idempotencyKey,
    );
    final data = response['data'] as Map<String, dynamic>;
    return PosOrder.fromJson(data);
  }

  /// Poll a single order's status.
  Future<PosOrder> getOrder(String orderId) async {
    final response = await ApiClient.get('/cashier/pos/orders/$orderId');
    final data = response['data'] as Map<String, dynamic>;
    return PosOrder.fromJson(data);
  }

  /// Sync POS order payment status directly with Midtrans API.
  Future<PosOrder> syncPayment(String orderId) async {
    final response = await ApiClient.post('/cashier/pos/orders/$orderId/sync');
    final data = response['data'] as Map<String, dynamic>;
    return PosOrder.fromJson(data);
  }

  /// Fetch all transactions for the current cashier.
  Future<List<PosOrder>> getTransactions({String? filter}) async {
    final response = await ApiClient.get(
      '/cashier/transactions',
      queryParams: filter != null ? {'filter': filter} : null,
    );
    final data = response['data'] as List<dynamic>? ?? [];
    return data
        .map((e) => PosOrder.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// Fetch today's stats for the cashier dashboard.
  Future<Map<String, dynamic>> getCashierStats() async {
    final response = await ApiClient.get('/cashier/stats');
    return response['data'] as Map<String, dynamic>? ?? {};
  }

  /// Manual/cashier confirmation for non-Midtrans or demo fallback.
  Future<PosOrder> confirmPayment(String orderId) async {
    final response = await ApiClient.post('/pos/pay/$orderId/confirm');
    final data = response['data'] as Map<String, dynamic>;
    return PosOrder.fromJson(data);
  }
}
