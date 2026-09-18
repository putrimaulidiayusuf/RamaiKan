// ignore_for_file: deprecated_member_use, use_null_aware_elements
import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../core/ramainkan_theme.dart';
import '../models/product_model.dart';
import '../models/cart_item.dart';
import '../services/pos_service.dart';
import 'cart_checkout_screen.dart';
import 'help_support_screen.dart';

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
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final textPrimary = RamaiKanTheme.textPrimary(isDark);
    final textSecondary = RamaiKanTheme.textSecondary(isDark);
    final textMuted = RamaiKanTheme.textMuted(isDark);
    const coral = RamaiKanTheme.coral;

    final currency =
        NumberFormat.currency(locale: 'id_ID', symbol: 'Rp ', decimalDigits: 0);

    return Scaffold(
      backgroundColor: Colors.transparent,
      extendBodyBehindAppBar: true,
      appBar: PreferredSize(
        preferredSize: const Size.fromHeight(116),
        child: ClipRRect(
          child: BackdropFilter(
            filter: ImageFilter.blur(sigmaX: 18, sigmaY: 18),
            child: Container(
              color: RamaiKanTheme.card(isDark).withAlpha(isDark ? 165 : 195),
              child: SafeArea(
                bottom: false,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    AppBar(
                      backgroundColor: Colors.transparent,
                      elevation: 0,
                      centerTitle: false,
                      iconTheme: IconThemeData(color: textPrimary),
                      title: Text(
                        'Katalog Produk POS',
                        style: TextStyle(
                          color: textPrimary,
                          fontWeight: FontWeight.w900,
                          fontSize: 18,
                        ),
                      ),
                      actions: [
                        IconButton(
                          icon: const Icon(Icons.support_agent_rounded, color: coral),
                          onPressed: () {
                            Navigator.push(
                              context,
                              MaterialPageRoute(builder: (_) => const HelpSupportScreen()),
                            );
                          },
                          tooltip: 'Bantuan AI & CS WhatsApp',
                        ),
                        IconButton(
                          icon: const Icon(Icons.refresh_rounded, color: coral),
                          onPressed: _loadProducts,
                          tooltip: 'Segarkan Produk',
                        ),
                      ],
                    ),
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
                      child: Container(
                        height: 42,
                        decoration: BoxDecoration(
                          color: RamaiKanTheme.cardInner(isDark).withAlpha(190),
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: RamaiKanTheme.border(isDark).withAlpha(160)),
                        ),
                        child: TextField(
                          style: TextStyle(color: textPrimary, fontSize: 13),
                          decoration: InputDecoration(
                            hintText: 'Cari nama produk...',
                            hintStyle: TextStyle(color: textMuted, fontSize: 13),
                            prefixIcon: Icon(Icons.search_rounded, color: textMuted, size: 20),
                            border: InputBorder.none,
                            contentPadding: const EdgeInsets.symmetric(vertical: 10),
                          ),
                          onChanged: (v) => setState(() => _search = v),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
      body: RamaiKanBackground(
        isDark: isDark,
        child: SafeArea(
          child: _loading
              ? const Center(child: CircularProgressIndicator(color: coral))
              : _error != null
                  ? Center(
                      child: GlassCard(
                        borderRadius: 24,
                        padding: const EdgeInsets.all(28),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(Icons.error_outline_rounded, color: Color(0xFFEF4444), size: 48),
                            const SizedBox(height: 12),
                            Text(
                              _error!,
                              style: TextStyle(color: textSecondary, fontSize: 13),
                              textAlign: TextAlign.center,
                            ),
                            const SizedBox(height: 16),
                            ElevatedButton(
                              style: ElevatedButton.styleFrom(
                                backgroundColor: coral,
                                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                              ),
                              onPressed: _loadProducts,
                              child: const Text('Coba Lagi', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
                            ),
                          ],
                        ),
                      ),
                    )
                  : _filtered.isEmpty
                      ? Center(
                          child: GlassCard(
                            borderRadius: 22,
                            padding: const EdgeInsets.all(28),
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Icon(Icons.fastfood_rounded, color: textMuted, size: 48),
                                const SizedBox(height: 12),
                                Text(
                                  'Tidak Ada Produk Ditemukan',
                                  style: TextStyle(color: textPrimary, fontWeight: FontWeight.bold, fontSize: 15),
                                ),
                              ],
                            ),
                          ),
                        )
                      : GridView.builder(
                          padding: const EdgeInsets.fromLTRB(16, 60, 16, 120),
                          gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                            crossAxisCount: 2,
                            crossAxisSpacing: 12,
                            mainAxisSpacing: 12,
                            childAspectRatio: 0.72,
                          ),
                          itemCount: _filtered.length,
                          itemBuilder: (_, i) {
                            final product = _filtered[i];
                            final cartItem = _cart[product.id];
                            final qty = cartItem?.quantity ?? 0;
                            return _ProductCard(
                              product: product,
                              quantity: qty,
                              onAdd: product.isAvailable ? () => _addToCart(product) : null,
                              onRemove: qty > 0 ? () => _removeFromCart(product.id) : null,
                            );
                          },
                        ),
        ),
      ),
      bottomNavigationBar: _cartCount > 0
          ? Container(
              margin: const EdgeInsets.all(16),
              child: GlassCard(
                borderRadius: 22,
                padding: const EdgeInsets.all(8),
                customBgColor: const Color(0xFF1C0D11).withAlpha(isDark ? 230 : 210),
                customBorderColor: coral.withAlpha(180),
                borderWidth: 1.5,
                child: SafeArea(
                  child: InkWell(
                    borderRadius: BorderRadius.circular(16),
                    onTap: () {
                      Navigator.of(context).push(
                        MaterialPageRoute(
                          builder: (_) => CartCheckoutScreen(
                            cartItems: _cart.values.toList(),
                          ),
                        ),
                      );
                    },
                    child: Container(
                      height: 54,
                      padding: const EdgeInsets.symmetric(horizontal: 18),
                      decoration: BoxDecoration(
                        gradient: RamaiKanTheme.primaryGradient,
                        borderRadius: BorderRadius.circular(16),
                        boxShadow: [
                          BoxShadow(
                            color: coral.withAlpha(90),
                            blurRadius: 14,
                            offset: const Offset(0, 4),
                          ),
                        ],
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Row(
                            children: [
                              const Icon(Icons.shopping_bag_rounded, color: Colors.white, size: 22),
                              const SizedBox(width: 10),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                decoration: BoxDecoration(
                                  color: Colors.white.withAlpha(50),
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: Text(
                                  '$_cartCount item',
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontWeight: FontWeight.w800,
                                    fontSize: 12,
                                  ),
                                ),
                              ),
                            ],
                          ),
                          Row(
                            children: [
                              Text(
                                currency.format(_cartTotal),
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w900,
                                  fontSize: 16,
                                ),
                              ),
                              const SizedBox(width: 8),
                              const Icon(Icons.arrow_forward_rounded, color: Colors.white, size: 20),
                            ],
                          ),
                        ],
                      ),
                    ),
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
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final currency =
        NumberFormat.currency(locale: 'id_ID', symbol: 'Rp ', decimalDigits: 0);
    final outOfStock = !product.isAvailable || product.stock == 0;
    const coral = RamaiKanTheme.coral;

    return GlassCard(
      borderRadius: 20,
      padding: EdgeInsets.zero,
      customBorderColor: quantity > 0 ? coral.withAlpha(200) : null,
      borderWidth: quantity > 0 ? 1.8 : 1.0,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Stack(
              fit: StackFit.expand,
              children: [
                ClipRRect(
                  borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
                  child: product.imageUrl != null
                      ? Image.network(
                          product.imageUrl!,
                          fit: BoxFit.cover,
                          errorBuilder: (_, __, ___) => Container(
                            color: RamaiKanTheme.cardInner(isDark),
                            child: const Icon(Icons.fastfood_rounded, color: RamaiKanTheme.coral, size: 40),
                          ),
                        )
                      : Container(
                          color: RamaiKanTheme.cardInner(isDark),
                          child: const Icon(Icons.fastfood_rounded, color: RamaiKanTheme.coral, size: 40),
                        ),
                ),
                if (outOfStock)
                  ClipRRect(
                    borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
                    child: Container(
                      color: Colors.black.withAlpha(160),
                      child: const Center(
                        child: Text('Stok Habis', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
                      ),
                    ),
                  ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(10),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  product.name,
                  style: TextStyle(
                    color: RamaiKanTheme.textPrimary(isDark),
                    fontWeight: FontWeight.w800,
                    fontSize: 13,
                  ),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 2),
                Text(
                  currency.format(product.price),
                  style: const TextStyle(
                    color: coral,
                    fontWeight: FontWeight.w900,
                    fontSize: 13,
                  ),
                ),
                const SizedBox(height: 6),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    _QtyButton(
                      icon: Icons.remove,
                      onTap: onRemove,
                      isDark: isDark,
                    ),
                    Text(
                      '$quantity',
                      style: TextStyle(
                        color: RamaiKanTheme.textPrimary(isDark),
                        fontWeight: FontWeight.w900,
                        fontSize: 14,
                      ),
                    ),
                    _QtyButton(
                      icon: Icons.add,
                      onTap: outOfStock ? null : onAdd,
                      isDark: isDark,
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
  final bool isDark;

  const _QtyButton({required this.icon, this.onTap, required this.isDark});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 150),
        width: 30,
        height: 30,
        decoration: BoxDecoration(
          color: onTap != null
              ? RamaiKanTheme.coral.withAlpha(isDark ? 40 : 25)
              : RamaiKanTheme.cardInner(isDark).withAlpha(100),
          borderRadius: BorderRadius.circular(9),
          border: Border.all(
            color: onTap != null
                ? RamaiKanTheme.coral.withAlpha(140)
                : RamaiKanTheme.border(isDark).withAlpha(100),
          ),
        ),
        child: Icon(
          icon,
          size: 16,
          color: onTap != null ? RamaiKanTheme.coral : RamaiKanTheme.textMuted(isDark),
        ),
      ),
    );
  }
}
