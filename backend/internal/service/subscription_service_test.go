package service

import (
	"math"
	"testing"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
)

func setupTestDB(t *testing.T) *gorm.DB {
	db, err := gorm.Open(sqlite.Open("file::memory:?cache=shared"), &gorm.Config{})
	if err != nil {
		t.Fatalf("Failed to open test db: %v", err)
	}

	_ = db.Exec(`CREATE TABLE IF NOT EXISTS plans (
		id VARCHAR(36) PRIMARY KEY,
		account_type VARCHAR(20),
		code VARCHAR(50) UNIQUE,
		name VARCHAR(100),
		tagline VARCHAR(255),
		price_monthly DECIMAL(15,2),
		duration_months INT,
		discount_percent DECIMAL(5,2),
		max_events INT,
		max_pax_per_event INT,
		max_staff INT,
		max_venues INT,
		max_gates INT,
		max_vendors INT,
		max_booths INT,
		max_products INT,
		storage_gb INT,
		features TEXT,
		allowed_barcode_type VARCHAR(20),
		allow_custom_categories BOOLEAN,
		allowed_categories TEXT,
		badge VARCHAR(50),
		is_popular BOOLEAN,
		display_order INT,
		status VARCHAR(20),
		created_at DATETIME,
		updated_at DATETIME,
		deleted_at DATETIME
	);`)

	_ = db.Exec(`CREATE TABLE IF NOT EXISTS subscriptions (
		id VARCHAR(36) PRIMARY KEY,
		tenant_id VARCHAR(36),
		user_id VARCHAR(36),
		account_type VARCHAR(20),
		start_date DATE,
		end_date DATE,
		contract_duration VARCHAR(50),
		contract_file TEXT,
		plan VARCHAR(100),
		barcode_type VARCHAR(20),
		allow_custom_categories BOOLEAN,
		allowed_categories TEXT,
		custom_config TEXT,
		status VARCHAR(20),
		next_billing_date DATE,
		created_at DATETIME,
		updated_at DATETIME
	);`)

	_ = db.Exec(`CREATE TABLE IF NOT EXISTS payments (
		id VARCHAR(36) PRIMARY KEY,
		order_id VARCHAR(36) UNIQUE,
		payment_method VARCHAR(50),
		transaction_id VARCHAR(100),
		amount DECIMAL(15,2),
		status VARCHAR(20),
		paid_at DATETIME,
		created_at DATETIME,
		updated_at DATETIME
	);`)

	_ = model.SeedDefaultPlans(db)
	return db
}

func TestSubscriptionService_CreateCheckout(t *testing.T) {
	db := setupTestDB(t)
	cfg := &config.Config{
		AppEnv:            "development",
		MidtransServerKey: "test-server-key",
		MidtransClientKey: "test-client-key",
	}

	userRepo := NewMockUserRepository()
	planRepo := &mockPlanRepository{}
	svc := NewSubscriptionService(db, cfg, NewMidtransProvider(cfg), userRepo, planRepo)

	// Test 1: Jelata 1 Bulan (Rp99.999)
	resp1, err := svc.CreateCheckout(&SubscriptionCheckoutRequest{
		PackageID:      "ORGANIZER_JELATA",
		DurationMonths: 1,
		Email:          "jelata@example.com",
		Name:           "Jelata User",
	})
	if err != nil {
		t.Fatalf("Failed to create checkout for Jelata 1m: %v", err)
	}
	if resp1.GrossAmount != 99999 {
		t.Fatalf("Expected gross amount 99999, got %f", resp1.GrossAmount)
	}

	// Test 2: Basic 6 Bulan (Rp299.999 * 6 with 15% discount)
	resp2, err := svc.CreateCheckout(&SubscriptionCheckoutRequest{
		PackageID:      "ORGANIZER_BASIC",
		DurationMonths: 6,
		Email:          "basic@example.com",
		Name:           "Basic User",
	})
	if err != nil {
		t.Fatalf("Failed to create checkout for Basic 6m: %v", err)
	}
	normalTotal2 := 299999.0 * 6.0
	expectedTotal2 := normalTotal2 - math.Round(normalTotal2*0.15)
	if resp2.GrossAmount != expectedTotal2 {
		t.Fatalf("Expected gross amount %f, got %f", expectedTotal2, resp2.GrossAmount)
	}

	// Test 3: Organizer Pro 12 Bulan (Rp799.000 * 12 with 30% discount)
	resp3, err := svc.CreateCheckout(&SubscriptionCheckoutRequest{
		PackageID:      "ORGANIZER_PRO",
		DurationMonths: 12,
		Email:          "pro@example.com",
		Name:           "Pro User",
	})
	if err != nil {
		t.Fatalf("Failed to create checkout for Pro 12m: %v", err)
	}
	expectedTotal3 := 799000.0*12.0 - (799000.0 * 12.0 * 0.30)
	if resp3.GrossAmount != expectedTotal3 {
		t.Fatalf("Expected gross amount %f, got %f", expectedTotal3, resp3.GrossAmount)
	}

	// Test 4: Settle subscription
	err = svc.SettleSubscription(resp1.OrderID, "midtrans-trx-123", resp1.GrossAmount)
	if err != nil {
		t.Fatalf("Failed to settle subscription: %v", err)
	}

	payment, sub, err := svc.GetSubscriptionStatus(resp1.OrderID)
	if err != nil {
		t.Fatalf("Failed to get subscription status: %v", err)
	}
	if payment.Status != model.PaymentStatusSettled {
		t.Fatalf("Expected payment status SETTLED, got %s", payment.Status)
	}
	if sub != nil && sub.Status != model.SubscriptionStatusActive {
		t.Fatalf("Expected subscription status ACTIVE, got %s", sub.Status)
	}
}

func TestSubscriptionService_CustomPackage(t *testing.T) {
	db := setupTestDB(t)
	cfg := &config.Config{
		AppEnv:            "development",
		MidtransServerKey: "test-server-key",
		MidtransClientKey: "test-client-key",
	}

	userRepo := NewMockUserRepository()
	planRepo := &mockPlanRepository{}
	svc := NewSubscriptionService(db, cfg, NewMidtransProvider(cfg), userRepo, planRepo)

	// Test CalculateCustomPackagePrice
	customCfg := &CustomPackageConfig{
		EventLimit:          7,
		TicketLimitPerEvent: 1500,
		GateStaffLimit:      8,
		GateLimit:           4,
		VendorLimit:         10,
		VenueLimit:          3,
		Features:            []string{"dynamic_barcode", "seat_map", "cashless"},
	}

	// 1 Month Custom Calculation
	breakdown1m, err := svc.CalculateCustomPackagePrice(customCfg, 1)
	if err != nil {
		t.Fatalf("Failed to calculate custom price: %v", err)
	}

	// Expected:
	// Base: 50.000
	// Events: 7 * 25.000 = 175.000
	// Tickets: 15 * 15.000 = 225.000
	// Staff: 8 * 10.000 = 80.000
	// Gates: 4 * 15.000 = 60.000
	// Vendors: 10 * 10.000 = 100.000
	// Venues: 3 * 15.000 = 45.000
	// Features: seat_map(50.000) + cashless(50.000) = 100.000
	// Total Monthly = 835.000
	expectedMonthly := 50000.0 + 175000.0 + 225000.0 + 80000.0 + 60000.0 + 100000.0 + 45000.0 + 100000.0
	if breakdown1m.MonthlyPrice != expectedMonthly {
		t.Fatalf("Expected monthly price %f, got %f", expectedMonthly, breakdown1m.MonthlyPrice)
	}
	if breakdown1m.GrossAmount != expectedMonthly {
		t.Fatalf("Expected 1m gross amount %f, got %f", expectedMonthly, breakdown1m.GrossAmount)
	}

	// 6 Months Custom Calculation (15% discount)
	breakdown6m, err := svc.CalculateCustomPackagePrice(customCfg, 6)
	if err != nil {
		t.Fatalf("Failed to calculate custom price 6m: %v", err)
	}
	expected6mGross := (expectedMonthly * 6.0) - math.Round(expectedMonthly*6.0*0.15)
	if breakdown6m.GrossAmount != expected6mGross {
		t.Fatalf("Expected 6m gross amount %f, got %f", expected6mGross, breakdown6m.GrossAmount)
	}

	// Custom Checkout Test
	respCustom, err := svc.CreateCheckout(&SubscriptionCheckoutRequest{
		Type:           "custom",
		CustomConfig:   customCfg,
		DurationMonths: 6,
		Email:          "custom_organizer@example.com",
		Name:           "Custom Organizer",
		Organization:   "Festival Pro ID",
	})
	if err != nil {
		t.Fatalf("Failed to create custom checkout: %v", err)
	}
	if respCustom.GrossAmount != expected6mGross {
		t.Fatalf("Expected checkout gross amount %f, got %f", expected6mGross, respCustom.GrossAmount)
	}
	if respCustom.PlanCode != "ORGANIZER_CUSTOM" {
		t.Fatalf("Expected PlanCode ORGANIZER_CUSTOM, got %s", respCustom.PlanCode)
	}
}

type mockPlanRepository struct{}

func (m *mockPlanRepository) ListPlans(accountType string, onlyActive bool) ([]model.Plan, error) {
	return nil, nil
}
func (m *mockPlanRepository) GetPlanByID(id string) (*model.Plan, error) {
	return nil, nil
}
func (m *mockPlanRepository) GetPlanByCode(code string) (*model.Plan, error) {
	return nil, nil
}
func (m *mockPlanRepository) CreatePlan(plan *model.Plan) error {
	return nil
}
func (m *mockPlanRepository) UpdatePlan(id string, updates map[string]interface{}) error {
	return nil
}
func (m *mockPlanRepository) DeletePlan(id string) error {
	return nil
}
func (m *mockPlanRepository) SyncPlanBarcodeType(planCode string, barcodeType string) error {
	return nil
}
func (m *mockPlanRepository) SyncPlanAllowedCategories(planCode string, allowedCategories string) error {
	return nil
}
