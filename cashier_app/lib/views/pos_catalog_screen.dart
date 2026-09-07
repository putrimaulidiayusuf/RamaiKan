// ignore_for_file: deprecated_member_use, use_null_aware_elements

import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../core/constants.dart';
import '../models/product_model.dart';
import '../models/cart_item.dart';
import '../services/pos_service.dart';
import 'cart_checkout_screen.dart';

class PosCatalogScreen extends StatefulWidget {
  const PosCatalogScreen({super.key});

  @override
  State<PosCatalogScreen> createState() => _PosCatalogScreenState();
}

class _PosCatalogScreenState extends State<PosCatalogScreen> {
  final _posService = PosService();
  List<ProductModel> _products = [];
  final Map<String, CartItem> _cart = {};
  bool _loading = true;
  String? _error;
  String _search = '';

  @override
  void initState() {
    super.initState();
    _loadProducts();
  }

  Future<void> _loadProducts() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final products = await _posService.getBoothProducts();
      if (mounted) setState(() => _products = products);
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  List<ProductModel> get _filtered {
    if (_search.isEmpty) return _products;
    return _products
        .where((p) => p.name.toLowerCase().contains(_search.toLowerCase()))
        .toList();
  }

  int get _cartCount =>
      _cart.values.fold(0, (sum, i) => sum + i.quantity);

  double get _cartTotal =>
      _cart.values.fold(0.0, (sum, i) => sum + i.subtotal);

  void _addToCart(ProductModel product) {
    setState(() {
      if (_cart.containsKey(product.id)) {
        final existing = _cart[product.id]!;
        if (existing.quantity < product.stock) {
          _cart[product.id] = existing.copyWith(quantity: existing.quantity + 1);
        }
      } else {
        _cart[product.id] = CartItem(product: product);
      }
    });
  }

  void _removeFromCart(String productId) {
    setState(() {
      final item = _cart[productId];
      if (item == null) return;
      if (item.quantity > 1) {
        _cart[productId] = item.copyWith(quantity: item.quantity - 1);
      } else {
        _cart.remove(productId);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final currency =
        NumberFormat.currency(locale: 'id_ID', symbol: 'Rp ', decimalDigits: 0);

    return Scaffold(
      backgroundColor: AppConstants.surface,
      appBar: AppBar(
        backgroundColor: AppConstants.surfaceCard,
        title: const Text('Katalog Produk',
            style: TextStyle(
                color: AppConstants.textPrimary, fontWeight: FontWeight.w700)),
        iconTheme: const IconThemeData(color: AppConstants.textPrimary),
        elevation: 0,
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(56),
          child: Padding(
            padding:
                const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            child: TextField(
              style: const TextStyle(color: AppConstants.textPrimary),
              decoration: InputDecoration(
                filled: true,
                fillColor: AppConstants.surface,
                hintText: 'Cari produk…',
                hintStyle:
                    const TextStyle(color: AppConstants.textMuted),
                prefixIcon: const Icon(Icons.search,
                    color: AppConstants.textMuted),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide.none,
                ),
                contentPadding: const EdgeInsets.symmetric(vertical: 12),
              ),
              onChanged: (v) => setState(() => _search = v),
            ),
          ),
        ),
      ),
      body: _loading
          ? const Center(
              child: CircularProgressIndicator(color: AppConstants.primary))
          : _error != null
              ? Center(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Icon(Icons.error_outline,
                          color: AppConstants.error, size: 48),
                      const SizedBox(height: 12),
                      Text(_error!,
                          style: const TextStyle(
                              color: AppConstants.textSecondary)),
                      const SizedBox(height: 16),
                      ElevatedButton(
                        style: ElevatedButton.styleFrom(
                            backgroundColor: AppConstants.primary),
                        onPressed: _loadProducts,
                        child: const Text('Coba Lagi',
                            style: TextStyle(color: Colors.white)),
                      ),
                    ],
                  ),
                )
              : _filtered.isEmpty
                  ? const Center(
                      child: Text('Tidak ada produk tersedia',
                          style: TextStyle(color: AppConstants.textSecondary)))
                  : GridView.builder(
                      padding: const EdgeInsets.fromLTRB(16, 16, 16, 140),
                      gridDelegate:
                          const SliverGridDelegateWithFixedCrossAxisCount(
                        crossAxisCount: 2,
                        crossAxisSpacing: 12,
                        mainAxisSpacing: 12,
                        childAspectRatio: 0.75,
                      ),
                      itemCount: _filtered.length,
                      itemBuilder: (_, i) {
                        final product = _filtered[i];
                        final cartItem = _cart[product.id];
                        final qty = cartItem?.quantity ?? 0;
                        return _ProductCard(
                          product: product,
                          quantity: qty,
                          onAdd: product.isAvailable
                              ? () => _addToCart(product)
                              : null,
                          onRemove:
                              qty > 0 ? () => _removeFromCart(product.id) : null,
                        );
                      },
                    ),
      bottomNavigationBar: _cartCount > 0
          ? Container(
              color: AppConstants.surfaceCard,
              padding: const EdgeInsets.all(16),
              child: SafeArea(
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppConstants.primary,
                    minimumSize: const Size(double.infinity, 54),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                    ),
                  ),
                  onPressed: () {
                    Navigator.of(context).push(
                      MaterialPageRoute(
                        builder: (_) => CartCheckoutScreen(
                          cartItems: _cart.values.toList(),
                        ),
                      ),
                    );
                  },
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Row(
                        children: [
                          const Icon(Icons.shopping_cart_rounded,
                              color: Colors.white),
                          const SizedBox(width: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 8, vertical: 2),
                            decoration: BoxDecoration(
                              color: Colors.white.withOpacity(0.25),
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: Text(
                              '$_cartCount item',
                              style: const TextStyle(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w700),
                            ),
                          ),
                        ],
                      ),
                      Text(
                        currency.format(_cartTotal),
                        style: const TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.w800,
                            fontSize: 16),
                      ),
                    ],
                  ),
                ),
              ),
            )
          : null,
    );
  }
}

class _ProductCard extends StatelessWidget {
  final ProductModel product;
  final int quantity;
  final VoidCallback? onAdd;
  final VoidCallback? onRemove;

  const _ProductCard({
    required this.product,
    required this.quantity,
    this.onAdd,
    this.onRemove,
  });

  @override
  Widget build(BuildContext context) {
    final currency =
        NumberFormat.currency(locale: 'id_ID', symbol: 'Rp ', decimalDigits: 0);
    final outOfStock = !product.isAvailable || product.stock == 0;

    return Container(
      decoration: BoxDecoration(
        color: AppConstants.surfaceCard,
        borderRadius: BorderRadius.circular(16),
        border: quantity > 0
            ? Border.all(color: AppConstants.primary, width: 2)
            : Border.all(color: Colors.transparent),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Container(
              decoration: BoxDecoration(
                color: AppConstants.surface,
                borderRadius:
                    const BorderRadius.vertical(top: Radius.circular(14)),
              ),
              child: Stack(
                children: [
                  Center(
                    child: product.imageUrl != null
                        ? Image.network(
                            product.imageUrl!,
                            fit: BoxFit.cover,
                            errorBuilder: (_, __, ___) => const Icon(
                              Icons.fastfood_rounded,
                              color: AppConstants.textMuted,
                              size: 48,
                            ),
                          )
                        : const Icon(Icons.fastfood_rounded,
                            color: AppConstants.textMuted, size: 48),
                  ),
                  if (outOfStock)
                    Container(
                      decoration: BoxDecoration(
                        color: Colors.black.withOpacity(0.6),
                        borderRadius: const BorderRadius.vertical(
                            top: Radius.circular(14)),
                      ),
                      child: const Center(
                        child: Text('Habis',
                            style: TextStyle(
                                color: Colors.white,
                                fontWeight: FontWeight.w700)),
                      ),
                    ),
                ],
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(10),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  product.name,
                  style: const TextStyle(
                    color: AppConstants.textPrimary,
                    fontWeight: FontWeight.w700,
                    fontSize: 13,
                  ),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 2),
                Text(
                  currency.format(product.price),
                  style: const TextStyle(
                      color: AppConstants.primary,
                      fontWeight: FontWeight.w800,
                      fontSize: 13),
                ),
                const SizedBox(height: 6),
                Row(
                  children: [
                    _QtyButton(
                      icon: Icons.remove,
                      onTap: onRemove,
                    ),
                    const SizedBox(width: 8),
                    Text(
                      '$quantity',
                      style: const TextStyle(
                          color: AppConstants.textPrimary,
                          fontWeight: FontWeight.w800,
                          fontSize: 14),
                    ),
                    const SizedBox(width: 8),
                    _QtyButton(
                      icon: Icons.add,
                      onTap: outOfStock ? null : onAdd,
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _QtyButton extends StatelessWidget {
  final IconData icon;
  final VoidCallback? onTap;

  const _QtyButton({required this.icon, this.onTap});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 150),
        width: 28,
        height: 28,
        decoration: BoxDecoration(
          color: onTap != null
              ? AppConstants.primary.withOpacity(0.15)
              : AppConstants.surface,
          borderRadius: BorderRadius.circular(8),
          border: Border.all(
            color: onTap != null
                ? AppConstants.primary.withOpacity(0.5)
                : AppConstants.textMuted.withOpacity(0.3),
          ),
        ),
        child: Icon(
          icon,
          size: 16,
          color: onTap != null ? AppConstants.primary : AppConstants.textMuted,
        ),
      ),
    );
  }
}
