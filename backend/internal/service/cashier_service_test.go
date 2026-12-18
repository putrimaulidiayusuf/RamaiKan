package service

import (
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/repository"
)

type mockCashierRepo struct {
	cashiers    map[string]*model.Cashier
	assignments map[string]*model.CashierAssignment
	products    map[string]*model.Product
	orders      map[string]*model.PosOrder
}

func newMockCashierRepo() *mockCashierRepo {
	return &mockCashierRepo{
		cashiers:    make(map[string]*model.Cashier),
		assignments: make(map[string]*model.CashierAssignment),
		products:    make(map[string]*model.Product),
		orders:      make(map[string]*model.PosOrder),
	}
}

func (m *mockCashierRepo) CreateCashier(cashier *model.Cashier) error {
	m.cashiers[cashier.ID] = cashier
	return nil
}

func (m *mockCashierRepo) FindCashierByID(id string) (*model.Cashier, error) {
	return m.cashiers[id], nil
}

func (m *mockCashierRepo) FindCashierByUserID(userID string) (*model.Cashier, error) {
	for _, c := range m.cashiers {
		if c.UserID == userID {
			return c, nil
		}
	}
	return nil, nil
}

func (m *mockCashierRepo) FindCashierByCode(code string) (*model.Cashier, error) {
	for _, c := range m.cashiers {
		if c.CashierCode == code {
			return c, nil
		}
	}
	return nil, nil
}

func (m *mockCashierRepo) ListCashiersByVendorID(vendorID string) ([]model.Cashier, error) {
	var res []model.Cashier
	for _, c := range m.cashiers {
		if c.VendorID == vendorID {
			res = append(res, *c)
		}
	}
	return res, nil
}

func (m *mockCashierRepo) ListAllActiveCashiers() ([]model.Cashier, error) {
	var res []model.Cashier
	for _, c := range m.cashiers {
		if c.Status == model.CashierStatusActive {
			res = append(res, *c)
		}
	}
	return res, nil
}

func (m *mockCashierRepo) UpdateCashier(cashier *model.Cashier) error {
	m.cashiers[cashier.ID] = cashier
	return nil
}

func (m *mockCashierRepo) DeleteCashier(id string) error {
	now := time.Now()
	if c, ok := m.cashiers[id]; ok {
		c.DeletedAt = &now
	}
	return nil
}

func (m *mockCashierRepo) FindActiveAssignmentByCashierID(cashierID string) (*model.CashierAssignment, error) {
	for _, a := range m.assignments {
		if a.CashierID == cashierID && a.Status == model.AssignmentStatusActive {
			return a, nil
		}
	}
	return nil, nil
}

func (m *mockCashierRepo) FindActiveAssignmentByBoothID(boothID string) (*model.CashierAssignment, error) {
	for _, a := range m.assignments {
		if a.BoothID == boothID && a.Status == model.AssignmentStatusActive {
			return a, nil
		}
	}
	return nil, nil
}

func (m *mockCashierRepo) CreateAssignment(assignment *model.CashierAssignment) error {
	m.assignments[assignment.ID] = assignment
	return nil
}

func (m *mockCashierRepo) CreateAuditLog(auditLog *model.AuditLog) error {
	return nil
}

func (m *mockCashierRepo) EndAssignment(assignmentID string, endAt time.Time) error {
	if a, ok := m.assignments[assignmentID]; ok {
		a.Status = model.AssignmentStatusEnded
		a.EndAt = &endAt
	}
	return nil
}

func (m *mockCashierRepo) FindBoothProducts(boothID string) ([]model.Product, error) {
	var res []model.Product
	for _, p := range m.products {
		if p.BoothID != nil && *p.BoothID == boothID && p.Status == model.ProductStatusActive {
			res = append(res, *p)
		}
	}
	return res, nil
}

func (m *mockCashierRepo) FindProductByID(id string) (*model.Product, error) {
	return m.products[id], nil
}

func (m *mockCashierRepo) CreatePosOrder(order *model.PosOrder) error {
	m.orders[order.ID] = order
	return nil
}

func (m *mockCashierRepo) FindPosOrderByID(id string) (*model.PosOrder, error) {
	return m.orders[id], nil
}

func (m *mockCashierRepo) FindPosOrderByPaymentReference(ref string) (*model.PosOrder, error) {
	for _, o := range m.orders {
		if o.PaymentReference == ref {
			return o, nil
		}
	}
	return nil, nil
}

func (m *mockCashierRepo) FindPosOrderByIdempotencyKey(key string) (*model.PosOrder, error) {
	for _, o := range m.orders {
		if o.IdempotencyKey != nil && *o.IdempotencyKey == key {
			return o, nil
		}
	}
	return nil, nil
}

func (m *mockCashierRepo) UpdatePosOrder(order *model.PosOrder) error {
	m.orders[order.ID] = order
	return nil
}

func (m *mockCashierRepo) UpdatePosOrderStatus(orderID string, status string, confirmedAt *time.Time) error {
	if o, ok := m.orders[orderID]; ok {
		o.Status = status
		o.ConfirmedAt = confirmedAt
	}
	return nil
}

func (m *mockCashierRepo) ListPosOrdersByCashier(cashierID string, filterDate string) ([]model.PosOrder, error) {
	var res []model.PosOrder
	for _, o := range m.orders {
		if o.CashierID != nil && *o.CashierID == cashierID {
			res = append(res, *o)
		}
	}
	return res, nil
}

func (m *mockCashierRepo) ListPosOrdersByVendor(vendorID string) ([]model.PosOrder, error) {
	var res []model.PosOrder
	for _, o := range m.orders {
		if o.VendorID == vendorID {
			res = append(res, *o)
		}
	}
	return res, nil
}

func (m *mockCashierRepo) GetCashierTodayStats(cashierID string) (float64, int64, error) {
	var total float64
	var count int64
	for _, o := range m.orders {
		if o.CashierID != nil && *o.CashierID == cashierID && o.Status == model.PosOrderStatusCompleted {
			total += o.TotalAmount
			count++
		}
	}
	return total, count, nil
}

func (m *mockCashierRepo) GetVendorSalesOverview(vendorID string) (float64, int64, int64, int64, int64, error) {
	var rev float64
	var total, succ, fail, canc int64
	for _, o := range m.orders {
		if o.VendorID == vendorID {
			total++
			switch o.Status {
			case model.PosOrderStatusCompleted:
				rev += o.TotalAmount
				succ++
			case model.PosOrderStatusCancelled:
				canc++
			case model.PosOrderStatusExpired:
				fail++
			}
		}
	}
	return rev, total, succ, fail, canc, nil
}

func (m *mockCashierRepo) GetVendorBoothSalesBreakdown(vendorID string) ([]repository.BoothSalesSummary, error) {
	return []repository.BoothSalesSummary{}, nil
}

func (m *mockCashierRepo) GetVendorCashierSalesBreakdown(vendorID string) ([]repository.CashierSalesSummary, error) {
	return []repository.CashierSalesSummary{}, nil
}

func TestCashierService_POSFlowAndAssignment(t *testing.T) {
	cfg := &config.Config{JWTSecret: "test-jwt-secret"}
	cashierRepo := newMockCashierRepo()
	userRepo := NewMockUserRepository()
	vendorRepo := &MockVendorRepository{
		vendors: make(map[string]*model.Vendor),
		booths:  make(map[string]*model.Booth),
	}
	authSvc := NewAuthService(userRepo, cfg)
	svc := NewCashierService(cashierRepo, userRepo, vendorRepo, authSvc, cfg)

	vendorOwnerID := "user-vendor-1"
	vendorID := "vendor-1"
	vendorRepo.vendors[vendorID] = &model.Vendor{
		ID:       vendorID,
		OwnerID:  &vendorOwnerID,
		Name:     "Vendor Makanan Lezat",
		TenantID: "tenant-1",
	}

	boothA := "booth-a"
	vendorRepo.booths[boothA] = &model.Booth{
		ID:        boothA,
		VendorID:  vendorID,
		BoothName: "Booth Makanan A",
		Status:    "ACTIVE",
	}

	boothB := "booth-b"
	vendorRepo.booths[boothB] = &model.Booth{
		ID:        boothB,
		VendorID:  vendorID,
		BoothName: "Booth Minuman B",
		Status:    "ACTIVE",
	}

	// 1. Create Cashier
	cResp, err := svc.CreateCashier(vendorOwnerID, &CreateCashierRequest{
		Name: "Andi Kasir",
	})
	if err != nil {
		t.Fatalf("CreateCashier failed: %v", err)
	}
	if cResp.LoginCode == "" {
		t.Errorf("Expected login code to be generated")
	}

	cashierID := cResp.ID
	cashierUser, _ := cashierRepo.FindCashierByID(cashierID)

	// 2. Assign to Booth A
	assign, err := svc.AssignCashierToBooth(vendorOwnerID, cashierID, boothA)
	if err != nil {
		t.Fatalf("AssignCashierToBooth failed: %v", err)
	}
	if assign.BoothID != boothA || assign.Status != "ACTIVE" {
		t.Errorf("Expected active assignment to booth A")
	}

	// 3. Test Business Rule: Assign to Booth B terminates assignment to Booth A
	assign2, err := svc.AssignCashierToBooth(vendorOwnerID, cashierID, boothB)
	if err != nil {
		t.Fatalf("Assign to Booth B failed: %v", err)
	}
	if assign2.BoothID != boothB {
		t.Errorf("Expected active assignment to booth B")
	}
	oldAssign, _ := cashierRepo.FindActiveAssignmentByBoothID(boothA)
	if oldAssign != nil {
		t.Errorf("Expected booth A to have NO active assignment after reassign")
	}

	// Re-assign back to Booth A for POS test
	_, _ = svc.AssignCashierToBooth(vendorOwnerID, cashierID, boothA)

	// 4. Populate Booth A Product
	prodID := uuid.New().String()
	cashierRepo.products[prodID] = &model.Product{
		ID:       prodID,
		BoothID:  &boothA,
		VendorID: vendorID,
		Name:     "Burger Special",
		Price:    35000,
		Status:   model.ProductStatusActive,
	}

	// 5. Test Backend Recalculates Total (Cashier selects 2 burgers = 70.000)
	orderResp, err := svc.CreatePosOrder(cashierUser.UserID, &CreatePosOrderRequest{
		Items: []CreatePosOrderItemRequest{
			{ProductID: prodID, Quantity: 2},
		},
	})
	if err != nil {
		t.Fatalf("CreatePosOrder failed: %v", err)
	}
	if orderResp.Order.TotalAmount != 70000 {
		t.Errorf("Expected total amount to be 70000, got %f", orderResp.Order.TotalAmount)
	}
	if orderResp.Order.Status != model.PosOrderStatusPendingConfirmation {
		t.Errorf("Expected status PENDING_CONFIRMATION, got %s", orderResp.Order.Status)
	}

	// 6. Test Visitor Payment Confirmation Placeholder
	confirmedOrder, err := svc.ConfirmVisitorPayment(orderResp.Order.ID)
	if err != nil {
		t.Fatalf("ConfirmVisitorPayment failed: %v", err)
	}
	if confirmedOrder.Status != model.PosOrderStatusCompleted {
		t.Errorf("Expected status COMPLETED, got %s", confirmedOrder.Status)
	}

	// 7. Verify Cashier Today Stats
	stats, err := svc.GetCashierStats(cashierUser.UserID)
	if err != nil {
		t.Fatalf("GetCashierStats failed: %v", err)
	}
	if stats.TodaySalesAmount != 70000 || stats.TodayTxCount != 1 {
		t.Errorf("Expected today sales 70000 and 1 tx, got %f and %d", stats.TodaySalesAmount, stats.TodayTxCount)
	}
}

type mockPosMidtransProvider struct {
	snapResp   *MidtransSnapResponse
	statusResp *MidtransNotificationPayload
}

func (m *mockPosMidtransProvider) CreateSnapTransaction(req *MidtransSnapRequest) (*MidtransSnapResponse, error) {
	if m.snapResp != nil {
		return m.snapResp, nil
	}
	return &MidtransSnapResponse{
		Token:       "snap-tok-" + req.TransactionDetails.OrderID,
		RedirectURL: "https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-tok-" + req.TransactionDetails.OrderID,
	}, nil
}

func (m *mockPosMidtransProvider) GetTransactionStatus(orderID string) (*MidtransNotificationPayload, error) {
	if m.statusResp != nil {
		return m.statusResp, nil
	}
	return &MidtransNotificationPayload{
		OrderID:           orderID,
		TransactionStatus: "settlement",
		PaymentType:       "qris",
		StatusCode:        "200",
	}, nil
}

func (m *mockPosMidtransProvider) VerifySignature(orderID, statusCode, grossAmount, signatureKey string) bool {
	return true
}

func (m *mockPosMidtransProvider) MapStatus(transactionStatus, fraudStatus string) string {
	return NewMidtransProvider(&config.Config{}).MapStatus(transactionStatus, fraudStatus)
}

func (m *mockPosMidtransProvider) MapPaymentMethod(paymentType string) string {
	return NewMidtransProvider(&config.Config{}).MapPaymentMethod(paymentType)
}

func TestCashierService_MidtransSnapAndSync(t *testing.T) {
	cfg := &config.Config{JWTSecret: "test-jwt-secret"}
	cashierRepo := newMockCashierRepo()
	userRepo := NewMockUserRepository()
	vendorRepo := &MockVendorRepository{
		vendors: make(map[string]*model.Vendor),
		booths:  make(map[string]*model.Booth),
	}
	authSvc := NewAuthService(userRepo, cfg)
	svc := NewCashierService(cashierRepo, userRepo, vendorRepo, authSvc, cfg)
	mockMt := &mockPosMidtransProvider{}
	svc.SetMidtransProvider(mockMt)

	vendorOwnerID := "user-vendor-mt"
	vendorID := "vendor-mt"
	vendorRepo.vendors[vendorID] = &model.Vendor{
		ID:       vendorID,
		OwnerID:  &vendorOwnerID,
		Name:     "Kopi Midtrans",
		TenantID: "tenant-mt",
	}
	boothID := "booth-mt"
	vendorRepo.booths[boothID] = &model.Booth{
		ID:        boothID,
		VendorID:  vendorID,
		BoothName: "Booth Kopi",
		Status:    "ACTIVE",
	}

	cResp, err := svc.CreateCashier(vendorOwnerID, &CreateCashierRequest{Name: "Budi Kasir"})
	if err != nil {
		t.Fatalf("CreateCashier failed: %v", err)
	}
	if _, err := svc.AssignCashierToBooth(vendorOwnerID, cResp.ID, boothID); err != nil {
		t.Fatalf("AssignCashierToBooth failed: %v", err)
	}
	cashierObj, _ := cashierRepo.FindCashierByID(cResp.ID)

	prodID := uuid.New().String()
	cashierRepo.products[prodID] = &model.Product{
		ID:       prodID,
		BoothID:  &boothID,
		VendorID: vendorID,
		Name:     "Es Kopi Susu",
		Price:    25000,
		Status:   model.ProductStatusActive,
	}

	method := "MIDTRANS"
	orderResp, err := svc.CreatePosOrder(cashierObj.UserID, &CreatePosOrderRequest{
		Items:         []CreatePosOrderItemRequest{{ProductID: prodID, Quantity: 2}},
		PaymentMethod: &method,
	})
	if err != nil {
		t.Fatalf("CreatePosOrder Midtrans failed: %v", err)
	}
	if orderResp.SnapToken == "" || orderResp.PaymentURL == "" {
		t.Fatalf("Expected SnapToken and PaymentURL to be populated, got token=%q url=%q", orderResp.SnapToken, orderResp.PaymentURL)
	}
	if orderResp.QRPayload != orderResp.PaymentURL {
		t.Errorf("Expected QRPayload to match Midtrans PaymentURL")
	}

	// Verify sync settles PENDING_CONFIRMATION -> COMPLETED
	synced, err := svc.SyncPosPaymentStatus(orderResp.Order.ID)
	if err != nil {
		t.Fatalf("SyncPosPaymentStatus failed: %v", err)
	}
	if synced.Status != model.PosOrderStatusCompleted {
		t.Errorf("Expected synced status COMPLETED, got %s", synced.Status)
	}
	if synced.PaymentMethod == nil || *synced.PaymentMethod != model.PaymentMethodQris {
		t.Errorf("Expected paymentMethod QRIS after settlement, got %v", synced.PaymentMethod)
	}
}
