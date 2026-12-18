// Basic smoke test for CashierApp
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:cashier_app/main.dart';

void main() {
  testWidgets('CashierApp builds', (WidgetTester tester) async {
    SharedPreferences.setMockInitialValues({});
    await tester.pumpWidget(const CashierApp());
    // Allow splash delay (700ms) and route transition to complete.
    await tester.pump(const Duration(milliseconds: 800));
    await tester.pumpAndSettle();
    // Verify that a Scaffold is present, indicating the app built.
    expect(find.byType(Scaffold), findsOneWidget);
  });
}
