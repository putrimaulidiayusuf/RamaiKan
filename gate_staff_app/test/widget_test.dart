import 'package:flutter_test/flutter_test.dart';
import 'package:gate_staff_app/main.dart';

void main() {
  testWidgets('GateStaffApp smoke test', (WidgetTester tester) async {
    await tester.pumpWidget(const GateStaffApp());
    expect(find.byType(GateStaffApp), findsOneWidget);
  });
}
