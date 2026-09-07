// Basic smoke test for CashierApp
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:cashier_app/main.dart';

void main() {
  testWidgets('CashierApp builds', (WidgetTester tester) async {
    await tester.pumpWidget(const CashierApp());
    // Allow any pending timers (e.g., splash delay) to complete.
    await tester.pumpAndSettle();
    // Verify that a Scaffold is present, indicating the app built.
    expect(find.byType(Scaffold), findsOneWidget);
  });
}
