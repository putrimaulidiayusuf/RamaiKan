package service

import (
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/repository"
)

// ===================================================
// Mock VendorRepository
// ===================================================

type MockVendorRepository struct {
	vendors      map[string]*model.Vendor
	booths       map[string]*model.Booth
	boothTxs     map[string]*model.BoothTransaction
	boothTxList  []model.BoothTransaction
	eventVendors map[string]*model.EventVendor
	events       map[string]*model.Event
	gates        map[string]*model.Gate
	products     map[string]*model.Product
}

func NewMockVendorRepository() *MockVendorRepository {
	return &MockVendorRepository{
		vendors:      make(map[string]*model.Vendor),
		booths:       make(map[string]*model.Booth),
		boothTxs:     make(map[string]*model.BoothTransaction),
		boothTxList:  make([]model.BoothTransaction, 0),
		eventVendors: make(map[string]*model.EventVendor),
		events:       make(map[string]*model.Event),
		gates:        make(map[string]*model.Gate),
		products:     make(map[string]*model.Product),
	}
}

func (m *MockVendorRepository) CreateVendor(vendor *model.Vendor) error {
	m.vendors[vendor.ID] = vendor
	return nil
}

func (m *MockVendorRepository) UpdateVendor(vendor *model.Vendor) error {
	m.vendors[vendor.ID] = vendor
	return nil
}

func (m *MockVendorRepository) DeleteVendor(id string) error {
	delete(m.vendors, id)
	return nil
}

func (m *MockVendorRepository) FindVendorByID(id string) (*model.Vendor, error) {
	return m.vendors[id], nil
}

func (m *MockVendorRepository) FindVendorByOwnerID(ownerID string) (*model.Vendor, error) {
	for _, v := range m.vendors {
		if v.OwnerID != nil && *v.OwnerID == ownerID {
			return v, nil
		}
	}
	return nil, nil
}

func (m *MockVendorRepository) FindVendorsByTenantID(tenantID string) ([]model.Vendor, error) {
	var result []model.Vendor
	for _, v := range m.vendors {
		if v.TenantID == tenantID && v.Status == model.VendorStatusActive {
			result = append(result, *v)
		}
	}
	return result, nil
}

func (m *MockVendorRepository) FindVendorsByOrganizerID(organizerID string) ([]model.Vendor, error) {
	var result []model.Vendor
	for _, v := range m.vendors {
		if v.OrganizerID == organizerID {
			result = append(result, *v)
		}
	}
	return result, nil
}

func (m *MockVendorRepository) FindBoothByID(id string) (*model.Booth, error) {
	return m.booths[id], nil
}

func (m *MockVendorRepository) CreateBoothTransaction(tx *model.BoothTransaction) error {
	if m.boothTxs == nil {
		m.boothTxs = make(map[string]*model.BoothTransaction)
	}
	m.boothTxs[tx.ID] = tx
	m.boothTxList = append(m.boothTxList, *tx)
	return nil
}

func (m *MockVendorRepository) UpdateBoothTransaction(tx *model.BoothTransaction) error {
	m.boothTxs[tx.ID] = tx
	return nil
}

func (m *MockVendorRepository) FindBoothTransactionByID(id string) (*model.BoothTransaction, error) {
	return m.boothTxs[id], nil
}

func (m *MockVendorRepository) ListBoothTransactions(boothIDs []string, page, limit int) ([]model.BoothTransaction, int64, error) {
	boothIDSet := make(map[string]bool)
	for _, id := range boothIDs {
		boothIDSet[id] = true
	}

	var result []model.BoothTransaction
	for _, tx := range m.boothTxList {
		if boothIDSet[tx.BoothID] {
			result = append(result, tx)
		}
	}
	total := int64(len(result))
	start := (page - 1) * limit
	if start >= len(result) {
		return nil, total, nil
	}
	end := start + limit
	if end > len(result) {
		end = len(result)
	}
	return result[start:end], total, nil
}

func (m *MockVendorRepository) FindBoothsByVendorID(vendorID string) ([]model.Booth, error) {
	var result []model.Booth
	for _, b := range m.booths {
		if b.VendorID == vendorID {
			result = append(result, *b)
		}
	}
	return result, nil
}

func (m *MockVendorRepository) CreateEventVendor(ev *model.EventVendor) error {
	m.eventVendors[ev.ID] = ev
	return nil
}

func (m *MockVendorRepository) UpdateEventVendor(ev *model.EventVendor) error {
	m.eventVendors[ev.ID] = ev
	return nil
}

func (m *MockVendorRepository) FindEventVendorByID(id string) (*model.EventVendor, error) {
	return m.eventVendors[id], nil
}

func (m *MockVendorRepository) FindEventVendorByEventAndVendor(eventID, vendorID string) (*model.EventVendor, error) {
	for _, ev := range m.eventVendors {
		if ev.EventID == eventID && ev.VendorID == vendorID {
			return ev, nil
		}
	}
	return nil, nil
}

func (m *MockVendorRepository) ListEventVendorsByEventID(eventID string, status string) ([]model.EventVendor, error) {
	var result []model.EventVendor
	for _, ev := range m.eventVendors {
		if ev.EventID == eventID {
			if status == "" || ev.Status == status {
				result = append(result, *ev)
			}
		}
	}
	return result, nil
}

func (m *MockVendorRepository) ListEventVendorsByVendorID(vendorID string, evType string) ([]model.EventVendor, error) {
	var result []model.EventVendor
	for _, ev := range m.eventVendors {
		if ev.VendorID == vendorID {
			if evType == "" || ev.Type == evType {
				result = append(result, *ev)
			}
		}
	}
	return result, nil
}

func (m *MockVendorRepository) CreateBooth(booth *model.Booth) error {
	m.booths[booth.ID] = booth
	return nil
}

func (m *MockVendorRepository) UpdateBooth(booth *model.Booth) error {
	m.booths[booth.ID] = booth
	return nil
}

func (m *MockVendorRepository) DeleteBooth(id string) error {
	delete(m.booths, id)
	return nil
}

func (m *MockVendorRepository) FindBoothsByEventID(eventID string) ([]model.Booth, error) {
	var result []model.Booth
	for _, b := range m.booths {
		if b.EventID == eventID {
			result = append(result, *b)
		}
	}
	return result, nil
}

func (m *MockVendorRepository) FindBoothsWithEventByVendorID(vendorID string) ([]model.Booth, error) {
	var result []model.Booth
	for _, b := range m.booths {
		if b.VendorID == vendorID {
			result = append(result, *b)
		}
	}
	return result, nil
}

func (m *MockVendorRepository) GetVendorOverviewMetrics(boothIDs []string) (todaySales float64, totalTx int64, successTx int64, refundTx int64, err error) {
	idSet := make(map[string]bool)
	for _, id := range boothIDs {
		idSet[id] = true
	}
	for _, tx := range m.boothTxList {
		if idSet[tx.BoothID] {
			totalTx++
			switch tx.Status {
			case model.BoothTxStatusCompleted:
				todaySales += tx.Amount
				successTx++
			case model.BoothTxStatusCancelled:
				refundTx++
			}
		}
	}
	return todaySales, totalTx, successTx, refundTx, nil
}

func (m *MockVendorRepository) SearchVendorsInTenant(tenantID string, query string) ([]model.Vendor, error) {
	var result []model.Vendor
	for _, v := range m.vendors {
		if v.TenantID == tenantID {
			result = append(result, *v)
		}
	}
	return result, nil
}

func (m *MockVendorRepository) ListPublishedEventsInTenant(tenantID string) ([]model.Event, error) {
	var result []model.Event
	for _, e := range m.events {
		if e.TenantID == tenantID {
			result = append(result, *e)
		}
	}
	return result, nil
}

func (m *MockVendorRepository) CreateVendorGate(gate *model.Gate) error {
	m.gates[gate.ID] = gate
	return nil
}

func (m *MockVendorRepository) FindGatesByVendorID(vendorID string) ([]model.Gate, error) {
	var result []model.Gate
	for _, g := range m.gates {
		if g.VendorID != nil && *g.VendorID == vendorID {
			result = append(result, *g)
		}
	}
	return result, nil
}

func (m *MockVendorRepository) FindGatesByEventID(eventID string) ([]model.Gate, error) {
	var result []model.Gate
	for _, g := range m.gates {
		if g.EventID != nil && *g.EventID == eventID {
			result = append(result, *g)
		}
	}
	return result, nil
}

func (m *MockVendorRepository) FindGateByID(id string) (*model.Gate, error) {
	g, ok := m.gates[id]
	if !ok {
		return nil, nil
	}
	return g, nil
}

func (m *MockVendorRepository) FindEventByID(id string) (*model.Event, error) {
	e, ok := m.events[id]
	if !ok {
		return &model.Event{
			ID:          id,
			TenantID:    "tenant-1",
			OrganizerID: "org-1",
			Title:       "Test Event " + id,
			Status:      model.EventStatusPublished,
			StartAt:     time.Now().Add(24 * time.Hour),
		}, nil
	}
	return e, nil
}

func (m *MockVendorRepository) DeleteGate(id string) error {
	delete(m.gates, id)
	return nil
}

func (m *MockVendorRepository) CreateProduct(product *model.Product) error {
	m.products[product.ID] = product
	return nil
}

func (m *MockVendorRepository) FindProductByID(id string) (*model.Product, error) {
	p, ok := m.products[id]
	if !ok {
		return nil, nil
	}
	return p, nil
}

func (m *MockVendorRepository) FindProductsByVendorID(vendorID string, category, status string) ([]model.Product, error) {
	var result []model.Product
	for _, p := range m.products {
		if p.VendorID == vendorID {
			if category != "" && category != "ALL" && p.Category != category {
				continue
			}
			if status != "" && status != "ALL" && p.Status != status {
				continue
			}
			result = append(result, *p)
		}
	}
	return result, nil
}

func (m *MockVendorRepository) UpdateProduct(product *model.Product) error {
	m.products[product.ID] = product
	return nil
}

func (m *MockVendorRepository) DeleteProduct(id string) error {
	delete(m.products, id)
	return nil
}

func (m *MockVendorRepository) AdjustProductStock(productID string, adjustment int) error {
	p, ok := m.products[productID]
	if ok {
		p.Stock += adjustment
		if p.Stock < 0 {
			p.Stock = 0
		}
	}
	return nil
}

// ===================================================
// Helper: seed test data
// ===================================================

func setupVendorTestContext() (
	*MockVendorRepository,
	*MockWalletRepository,
	*MockUserRepository,
	*MockOrganizerRepository,
	VendorService,
) {
	vendorRepo := NewMockVendorRepository()
	walletRepo := NewMockWalletRepository()
	userRepo := NewMockUserRepository()
	orgRepo := NewMockOrganizerRepository()
	cfg := &config.Config{JWTSecret: "test-secret-key-for-totp"}

	svc := NewVendorService(vendorRepo, walletRepo, userRepo, orgRepo, cfg)

	return vendorRepo, walletRepo, userRepo, orgRepo, svc
}

func seedOrganizerAndVendor(
	vendorRepo *MockVendorRepository,
	walletRepo *MockWalletRepository,
	userRepo *MockUserRepository,
	orgRepo *MockOrganizerRepository,
) {
	tenantID := "tenant-1"

	// Organizer user
	orgUser := &model.User{
		ID:       "org-user-1",
		Email:    "org@example.com",
		Name:     "Organizer",
		Role:     model.RoleOrganizer,
		TenantID: &tenantID,
	}
	userRepo.Create(orgUser)

	// Organizer record
	if orgRepo != nil {
		org := &model.Organizer{
			ID:       "org-1",
			UserID:   "org-user-1",
			TenantID: tenantID,
		}
		orgRepo.contexts[org.UserID] = org
	}

	// Vendor owner user
	vendorOwner := &model.User{
		ID:       "vendor-user-1",
		Email:    "vendor@example.com",
		Name:     "Vendor Owner",
		Role:     model.RoleVendor,
		TenantID: &tenantID,
	}
	userRepo.Create(vendorOwner)

	// Vendor
	ownerID := "vendor-user-1"
	vendor := &model.Vendor{
		ID:          "vendor-1",
		TenantID:    tenantID,
		OrganizerID: "org-1",
		OwnerID:     &ownerID,
		Name:        "Food Stall",
		Type:        model.VendorTypeFood,
		Status:      model.VendorStatusActive,
	}
	vendorRepo.vendors[vendor.ID] = vendor

	// Events
	event1 := &model.Event{
		ID:          "event-1",
		TenantID:    tenantID,
		OrganizerID: "org-1",
		Title:       "Test Event 1",
		Status:      model.EventStatusPublished,
		StartAt:     time.Now().Add(24 * time.Hour),
	}
	event2 := &model.Event{
		ID:          "event-2",
		TenantID:    tenantID,
		OrganizerID: "org-1",
		Title:       "Test Event 2",
		Status:      model.EventStatusPublished,
		StartAt:     time.Now().Add(48 * time.Hour),
	}
	vendorRepo.events[event1.ID] = event1
	vendorRepo.events[event2.ID] = event2

	// Booth
	booth := &model.Booth{
		ID:        "booth-1",
		VendorID:  "vendor-1",
		EventID:   "event-1",
		BoothName: "Main Food Booth",
		Status:    model.BoothStatusActive,
	}
	vendorRepo.booths[booth.ID] = booth

	// Visitor user
	visitor := &model.User{
		ID:       "visitor-1",
		Email:    "visitor@example.com",
		Name:     "Visitor",
		Role:     model.RoleVisitor,
		TenantID: &tenantID,
	}
	userRepo.Create(visitor)

	// Visitor wallet with balance
	visitorWallet := &model.Wallet{
		ID:      "wallet-visitor-1",
		UserID:  "visitor-1",
		Balance: 500000,
		Status:  model.WalletStatusActive,
	}
	walletRepo.wallets[visitorWallet.ID] = visitorWallet
}

// ===================================================
// VendorService Tests
// ===================================================

func TestVendorService_CreateVendor_Success(t *testing.T) {
	_, _, userRepo, orgRepo, svc := setupVendorTestContext()

	tenantID := "tenant-1"

	// Organizer
	orgUser := &model.User{ID: "org-1", Email: "org@test.com", Name: "Org", Role: model.RoleOrganizer, TenantID: &tenantID}
	userRepo.Create(orgUser)
	orgRepo.contexts["org-1"] = &model.Organizer{ID: "org-record-1", UserID: "org-1", TenantID: tenantID}

	// Target vendor owner
	ownerUser := &model.User{ID: "owner-1", Email: "owner@test.com", Name: "Owner", Role: model.RoleVisitor}
	userRepo.Create(ownerUser)

	vendor, err := svc.CreateVendor("org-1", "My Food Stall", "owner@test.com")
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}
	if vendor.Name != "My Food Stall" {
		t.Errorf("Expected name 'My Food Stall', got %s", vendor.Name)
	}
	if vendor.TenantID != tenantID {
		t.Errorf("Expected tenant %s, got %s", tenantID, vendor.TenantID)
	}

	// Verify owner's role was updated
	updatedOwner, _ := userRepo.FindByEmail("owner@test.com")
	if updatedOwner.Role != model.RoleVendor {
		t.Errorf("Expected owner role VENDOR, got %s", updatedOwner.Role)
	}
}

func TestVendorService_CreateVendor_AutoProvision(t *testing.T) {
	_, _, userRepo, orgRepo, svc := setupVendorTestContext()

	tenantID := "tenant-1"
	orgUser := &model.User{ID: "org-1", Email: "org@test.com", Name: "Org", Role: model.RoleOrganizer, TenantID: &tenantID}
	userRepo.Create(orgUser)
	orgRepo.contexts["org-1"] = &model.Organizer{ID: "org-record-1", UserID: "org-1", TenantID: tenantID}

	vendor, err := svc.CreateVendor("org-1", "My Food Stall", "nonexistent@test.com")
	if err != nil {
		t.Fatalf("Expected successful auto-provision, got %v", err)
	}
	if vendor == nil || vendor.Name != "My Food Stall" {
		t.Errorf("Expected vendor name 'My Food Stall', got %v", vendor)
	}
	createdUser, _ := userRepo.FindByEmail("nonexistent@test.com")
	if createdUser == nil || createdUser.Role != model.RoleVendor {
		t.Errorf("Expected auto-provisioned user with role VENDOR, got %v", createdUser)
	}
}

func TestVendorService_ProcessBoothPayment_Success(t *testing.T) {
	vendorRepo, walletRepo, userRepo, _, svc := setupVendorTestContext()
	seedOrganizerAndVendor(vendorRepo, walletRepo, userRepo, nil)

	// Process payment using raw wallet ID (no TOTP)
	boothTx, err := svc.ProcessBoothPayment("vendor-user-1", "booth-1", "wallet-visitor-1", 25000)
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}

	if boothTx.Amount != 25000 {
		t.Errorf("Expected amount 25000, got %f", boothTx.Amount)
	}
	if boothTx.Type != model.BoothTxTypePurchase {
		t.Errorf("Expected PURCHASE, got %s", boothTx.Type)
	}
	if boothTx.Status != model.BoothTxStatusCompleted {
		t.Errorf("Expected COMPLETED, got %s", boothTx.Status)
	}

	// Verify balance deducted
	wallet := walletRepo.wallets["wallet-visitor-1"]
	if wallet.Balance != 475000 {
		t.Errorf("Expected 475000 balance after debit, got %f", wallet.Balance)
	}
}

func TestVendorService_ProcessBoothPayment_InsufficientBalance(t *testing.T) {
	vendorRepo, walletRepo, userRepo, _, svc := setupVendorTestContext()
	seedOrganizerAndVendor(vendorRepo, walletRepo, userRepo, nil)

	_, err := svc.ProcessBoothPayment("vendor-user-1", "booth-1", "wallet-visitor-1", 999999)
	if !errors.Is(err, repository.ErrInsufficientBalance) {
		t.Errorf("Expected ErrInsufficientBalance, got %v", err)
	}
}

func TestVendorService_ProcessBoothPayment_BoothNotFound(t *testing.T) {
	vendorRepo, walletRepo, userRepo, _, svc := setupVendorTestContext()
	seedOrganizerAndVendor(vendorRepo, walletRepo, userRepo, nil)

	_, err := svc.ProcessBoothPayment("vendor-user-1", "nonexistent-booth", "wallet-visitor-1", 5000)
	if !errors.Is(err, ErrBoothNotFound) {
		t.Errorf("Expected ErrBoothNotFound, got %v", err)
	}
}

func TestVendorService_ProcessBoothPayment_WalletNotFound(t *testing.T) {
	vendorRepo, walletRepo, userRepo, _, svc := setupVendorTestContext()
	seedOrganizerAndVendor(vendorRepo, walletRepo, userRepo, nil)

	_, err := svc.ProcessBoothPayment("vendor-user-1", "booth-1", "nonexistent-wallet", 5000)
	if !errors.Is(err, repository.ErrWalletNotFound) {
		t.Errorf("Expected ErrWalletNotFound, got %v", err)
	}
}

func TestVendorService_ProcessBoothPayment_TenantMismatch(t *testing.T) {
	vendorRepo, walletRepo, userRepo, _, svc := setupVendorTestContext()
	seedOrganizerAndVendor(vendorRepo, walletRepo, userRepo, nil)

	// Create a visitor from a different tenant
	otherTenant := "tenant-other"
	otherVisitor := &model.User{
		ID: "visitor-other", Email: "other@example.com",
		Name: "Other Visitor", Role: model.RoleVisitor,
		TenantID: &otherTenant,
	}
	userRepo.Create(otherVisitor)

	otherWallet := &model.Wallet{
		ID: "wallet-other", UserID: "visitor-other",
		Balance: 100000, Status: model.WalletStatusActive,
	}
	walletRepo.wallets[otherWallet.ID] = otherWallet

	_, err := svc.ProcessBoothPayment("vendor-user-1", "booth-1", "wallet-other", 5000)
	if !errors.Is(err, ErrTenantMismatch) {
		t.Errorf("Expected ErrTenantMismatch, got %v", err)
	}
}

func TestVendorService_RefundBoothTransaction_Success(t *testing.T) {
	vendorRepo, walletRepo, userRepo, _, svc := setupVendorTestContext()
	seedOrganizerAndVendor(vendorRepo, walletRepo, userRepo, nil)

	// Create a purchase first
	boothTx, _ := svc.ProcessBoothPayment("vendor-user-1", "booth-1", "wallet-visitor-1", 25000)

	balanceAfterPurchase := walletRepo.wallets["wallet-visitor-1"].Balance

	// Refund
	refundTx, err := svc.RefundBoothTransaction("vendor-user-1", boothTx.ID, "Customer complaint")
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}

	if refundTx.Type != model.BoothTxTypeRefund {
		t.Errorf("Expected REFUND type, got %s", refundTx.Type)
	}

	// Verify balance restored
	wallet := walletRepo.wallets["wallet-visitor-1"]
	expectedBalance := balanceAfterPurchase + 25000
	if wallet.Balance != expectedBalance {
		t.Errorf("Expected balance %f after refund, got %f", expectedBalance, wallet.Balance)
	}

	// Verify original tx is cancelled
	originalTx := vendorRepo.boothTxs[boothTx.ID]
	if originalTx.Status != model.BoothTxStatusCancelled {
		t.Errorf("Expected original tx CANCELLED, got %s", originalTx.Status)
	}
}

func TestVendorService_RefundBoothTransaction_AlreadyRefunded(t *testing.T) {
	vendorRepo, walletRepo, userRepo, _, svc := setupVendorTestContext()
	seedOrganizerAndVendor(vendorRepo, walletRepo, userRepo, nil)

	boothTx, _ := svc.ProcessBoothPayment("vendor-user-1", "booth-1", "wallet-visitor-1", 10000)
	svc.RefundBoothTransaction("vendor-user-1", boothTx.ID, "First refund")

	_, err := svc.RefundBoothTransaction("vendor-user-1", boothTx.ID, "Second refund attempt")
	if !errors.Is(err, ErrBoothTxAlreadyRefunded) {
		t.Errorf("Expected ErrBoothTxAlreadyRefunded, got %v", err)
	}
}

func TestVendorService_ListBoothSales_Vendor(t *testing.T) {
	vendorRepo, walletRepo, userRepo, _, svc := setupVendorTestContext()
	seedOrganizerAndVendor(vendorRepo, walletRepo, userRepo, nil)

	// Create two sales
	svc.ProcessBoothPayment("vendor-user-1", "booth-1", "wallet-visitor-1", 10000)
	svc.ProcessBoothPayment("vendor-user-1", "booth-1", "wallet-visitor-1", 20000)

	txs, total, err := svc.ListBoothSales("vendor-user-1", 1, 10)
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}
	if total != 2 {
		t.Errorf("Expected 2 transactions, got %d", total)
	}
	if len(txs) != 2 {
		t.Errorf("Expected 2 in page, got %d", len(txs))
	}
}

func TestVendorService_ListBoothSales_Organizer(t *testing.T) {
	vendorRepo, walletRepo, userRepo, orgRepo, svc := setupVendorTestContext()
	seedOrganizerAndVendor(vendorRepo, walletRepo, userRepo, orgRepo)

	// Create a sale
	svc.ProcessBoothPayment("vendor-user-1", "booth-1", "wallet-visitor-1", 15000)

	// Organizer lists sales
	txs, total, err := svc.ListBoothSales("org-user-1", 1, 10)
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}
	if total != 1 {
		t.Errorf("Expected 1 transaction, got %d", total)
	}
	if len(txs) != 1 {
		t.Errorf("Expected 1 in page, got %d", len(txs))
	}
}

func TestVendorService_ListBoothSales_Unauthorized(t *testing.T) {
	_, _, userRepo, _, svc := setupVendorTestContext()

	visitorUser := &model.User{ID: "visitor-random", Email: "v@test.com", Name: "V", Role: model.RoleVisitor}
	userRepo.Create(visitorUser)

	_, _, err := svc.ListBoothSales("visitor-random", 1, 10)
	if err == nil {
		t.Error("Expected error for unauthorized visitor role")
	}
}

func TestVendorService_ApplyToEvent(t *testing.T) {
	vendorRepo, walletRepo, userRepo, orgRepo, svc := setupVendorTestContext()
	seedOrganizerAndVendor(vendorRepo, walletRepo, userRepo, orgRepo)

	eventID := "event-1"

	// 1. Vendor applies to event
	ev, err := svc.ApplyToEvent("vendor-user-1", eventID, "Looking forward to serving delicious food")
	if err != nil {
		t.Fatalf("Expected no error applying to event, got %v", err)
	}
	if ev.Status != model.EventVendorStatusPending {
		t.Errorf("Expected status PENDING, got %s", ev.Status)
	}
	if ev.Type != model.EventVendorTypeApplication {
		t.Errorf("Expected type APPLICATION, got %s", ev.Type)
	}

	// 2. Applying again should be rejected
	_, err = svc.ApplyToEvent("vendor-user-1", eventID, "Duplicate attempt")
	if err == nil {
		t.Error("Expected duplicate application to be rejected with error")
	}
}

func TestVendorService_InviteVendorToEvent(t *testing.T) {
	vendorRepo, walletRepo, userRepo, orgRepo, svc := setupVendorTestContext()
	seedOrganizerAndVendor(vendorRepo, walletRepo, userRepo, orgRepo)

	eventID := "event-2"

	// 1. Organizer invites vendor
	ev, err := svc.InviteVendorToEvent("org-user-1", eventID, "vendor-1", "Exclusive VIP vendor invitation")
	if err != nil {
		t.Fatalf("Expected no error inviting vendor, got %v", err)
	}
	if ev.Status != model.EventVendorStatusPending {
		t.Errorf("Expected status PENDING, got %s", ev.Status)
	}
	if ev.Type != model.EventVendorTypeInvitation {
		t.Errorf("Expected type INVITATION, got %s", ev.Type)
	}

	// 2. Inviting again should be rejected
	_, err = svc.InviteVendorToEvent("org-user-1", eventID, "vendor-1", "Duplicate invite")
	if err == nil {
		t.Error("Expected duplicate invitation to be rejected with error")
	}
}

func TestVendorService_ReviewApplication_ApproveAndReject(t *testing.T) {
	vendorRepo, walletRepo, userRepo, orgRepo, svc := setupVendorTestContext()
	seedOrganizerAndVendor(vendorRepo, walletRepo, userRepo, orgRepo)

	eventID := "event-3"
	ev, err := svc.ApplyToEvent("vendor-user-1", eventID, "Need space for booth")
	if err != nil {
		t.Fatalf("Apply failed: %v", err)
	}

	// Organizer reviews and approves
	approved, err := svc.ReviewApplication("org-user-1", eventID, ev.ID, true)
	if err != nil {
		t.Fatalf("Expected no error on review approval, got %v", err)
	}
	if approved.Status != model.EventVendorStatusApproved {
		t.Errorf("Expected status APPROVED, got %s", approved.Status)
	}
	if approved.ReviewedAt == nil {
		t.Error("Expected reviewed_at timestamp to be set")
	}

	// Reviewing non-pending should fail
	_, err = svc.ReviewApplication("org-user-1", eventID, ev.ID, false)
	if err == nil {
		t.Error("Expected error reviewing already processed application")
	}
}

func TestVendorService_RespondToInvitation_AcceptAndDecline(t *testing.T) {
	vendorRepo, walletRepo, userRepo, orgRepo, svc := setupVendorTestContext()
	seedOrganizerAndVendor(vendorRepo, walletRepo, userRepo, orgRepo)

	eventID := "event-4"
	ev, err := svc.InviteVendorToEvent("org-user-1", eventID, "vendor-1", "Please join us")
	if err != nil {
		t.Fatalf("Invite failed: %v", err)
	}

	// Vendor accepts invitation
	accepted, err := svc.RespondToInvitation("vendor-user-1", ev.ID, true)
	if err != nil {
		t.Fatalf("Expected no error on accept, got %v", err)
	}
	if accepted.Status != model.EventVendorStatusApproved {
		t.Errorf("Expected status APPROVED, got %s", accepted.Status)
	}

	// Another invite to decline
	eventID2 := "event-5"
	ev2, err := svc.InviteVendorToEvent("org-user-1", eventID2, "vendor-1", "Join event 5")
	if err != nil {
		t.Fatalf("Invite 2 failed: %v", err)
	}

	declined, err := svc.RespondToInvitation("vendor-user-1", ev2.ID, false)
	if err != nil {
		t.Fatalf("Expected no error on decline, got %v", err)
	}
	if declined.Status != model.EventVendorStatusCancelled {
		t.Errorf("Expected status CANCELLED, got %s", declined.Status)
	}
}

func TestVendorService_AssignBooth(t *testing.T) {
	vendorRepo, walletRepo, userRepo, orgRepo, svc := setupVendorTestContext()
	seedOrganizerAndVendor(vendorRepo, walletRepo, userRepo, orgRepo)

	eventID := "event-6"

	// Cannot assign booth before approval
	_, err := svc.AssignBooth("org-user-1", eventID, "vendor-1", "Booth A01", "Hall A")
	if err == nil {
		t.Error("Expected error assigning booth to non-approved vendor")
	}

	// Apply and approve
	ev, err := svc.ApplyToEvent("vendor-user-1", eventID, "Apply for event 6")
	if err != nil {
		t.Fatalf("Apply failed: %v", err)
	}
	_, err = svc.ReviewApplication("org-user-1", eventID, ev.ID, true)
	if err != nil {
		t.Fatalf("Approve failed: %v", err)
	}

	// Now assign booth
	booth, err := svc.AssignBooth("org-user-1", eventID, "vendor-1", "Booth A01", "Hall A")
	if err != nil {
		t.Fatalf("Expected booth assignment to succeed, got %v", err)
	}
	if booth.BoothName != "Booth A01" {
		t.Errorf("Expected booth name 'Booth A01', got %s", booth.BoothName)
	}

	// Check that event_vendor has booth_id linked
	updatedEV, _ := vendorRepo.FindEventVendorByID(ev.ID)
	if updatedEV.BoothID == nil || *updatedEV.BoothID != booth.ID {
		t.Errorf("Expected event_vendor to link booth ID %s, got %v", booth.ID, updatedEV.BoothID)
	}
}

func TestVendorService_ProcessBoothPayment_VendorRoleCannotChargeOtherVendorBooth(t *testing.T) {
	vendorRepo, walletRepo, userRepo, orgRepo, svc := setupVendorTestContext()
	seedOrganizerAndVendor(vendorRepo, walletRepo, userRepo, orgRepo)

	tenantID := "tenant-1"
	vendorUser2 := &model.User{
		ID:       "vendor-user-2",
		TenantID: &tenantID,
		Role:     model.RoleVendor,
		Email:    "vendor2@test.com",
		Name:     "Vendor Two",
	}
	userRepo.Create(vendorUser2)

	vendor2 := &model.Vendor{
		ID:          "vendor-2",
		TenantID:    tenantID,
		OrganizerID: "org-1",
		OwnerID:     &vendorUser2.ID,
		Name:        "Second Vendor",
		Type:        model.VendorTypeFood,
		Status:      model.VendorStatusActive,
	}
	vendorRepo.CreateVendor(vendor2)

	booth2 := &model.Booth{
		ID:        "booth-2",
		VendorID:  vendor2.ID,
		EventID:   "event-1",
		BoothName: "Booth 2",
		Status:    model.BoothStatusActive,
	}
	vendorRepo.booths[booth2.ID] = booth2

	// vendor-user-1 attempts to process payment on booth-2 (which belongs to vendor-2)
	_, err := svc.ProcessBoothPayment("vendor-user-1", "booth-2", "wallet-visitor-1", 10000)
	if err == nil {
		t.Error("Expected error when vendor attempts to process payment through a booth they do not own")
	}
}

func TestVendorGateManagement(t *testing.T) {
	vendorRepo, walletRepo, userRepo, orgRepo, svc := setupVendorTestContext()
	seedOrganizerAndVendor(vendorRepo, walletRepo, userRepo, orgRepo)

	// 1. Create a vendor gate
	loc := "Booth B-04 - Depan Panggung"
	staff := "Budi Santoso"
	phone := "081234567890"
	req := &CreateVendorGateRequest{
		Name:             "Gate Antrean Booth Kopi",
		Location:         &loc,
		CurrentStaffName: &staff,
		StaffPhone:       &phone,
	}

	gate, err := svc.CreateVendorGate("vendor-user-1", req)
	if err != nil {
		t.Fatalf("Failed to create vendor gate: %v", err)
	}

	if gate.ID == "" {
		t.Errorf("Expected gate ID to be generated")
	}
	if gate.AccessCode == "" || !strings.HasPrefix(gate.AccessCode, "GATE-VND-") {
		t.Errorf("Expected access code with prefix GATE-VND-, got %s", gate.AccessCode)
	}
	if gate.BarcodeToken == nil || !strings.HasPrefix(*gate.BarcodeToken, "GATE_VND_AUTH_") {
		t.Errorf("Expected barcode token with prefix GATE_VND_AUTH_, got %v", gate.BarcodeToken)
	}
	if gate.StaffPhone == nil || *gate.StaffPhone != phone {
		t.Errorf("Expected staff phone %s, got %v", phone, gate.StaffPhone)
	}

	// 2. List gates for vendor
	gates, err := svc.ListVendorGates("vendor-user-1")
	if err != nil {
		t.Fatalf("Failed to list vendor gates: %v", err)
	}
	if len(gates) != 1 {
		t.Fatalf("Expected 1 gate, got %d", len(gates))
	}
	if gates[0].ID != gate.ID {
		t.Errorf("Expected gate ID %s, got %s", gate.ID, gates[0].ID)
	}

	// 3. Check connected event gates
	// Add an event gate to event-1
	eventGate := &model.Gate{
		ID:         "event-gate-1",
		EventID:    &[]string{"event-1"}[0],
		Name:       "Pintu Utama Event 1",
		AccessCode: "GATE-EVT-01",
		Status:     model.GateStatusActive,
	}
	vendorRepo.gates[eventGate.ID] = eventGate

	connectedGates, err := svc.ListConnectedEventGates("vendor-user-1")
	if err != nil {
		t.Fatalf("Failed to list connected event gates: %v", err)
	}
	if len(connectedGates) != 1 {
		t.Errorf("Expected 1 connected event gate, got %d", len(connectedGates))
	}

	// 4. Delete vendor gate
	err = svc.DeleteVendorGate("vendor-user-1", gate.ID)
	if err != nil {
		t.Fatalf("Failed to delete vendor gate: %v", err)
	}

	remainingGates, _ := svc.ListVendorGates("vendor-user-1")
	if len(remainingGates) != 0 {
		t.Errorf("Expected 0 gates after deletion, got %d", len(remainingGates))
	}
}

func TestVendorProductManagement(t *testing.T) {
	vendorRepo, walletRepo, userRepo, orgRepo, svc := setupVendorTestContext()
	seedOrganizerAndVendor(vendorRepo, walletRepo, userRepo, orgRepo)

	// 1. Create a Product with stock
	desc := "Kopi susu espresso blend dengan gula aren murni"
	costPrice := 12000.0
	minAlert := 10
	createReq := &CreateProductRequest{
		Name:          "Kopi Susu Gula Aren",
		Category:      model.ProductCategoryBeverage,
		Description:   &desc,
		Price:         25000.0,
		CostPrice:     &costPrice,
		Stock:         30,
		MinStockAlert: &minAlert,
	}

	prod, err := svc.CreateProduct("vendor-user-1", createReq)
	if err != nil {
		t.Fatalf("Failed to create product: %v", err)
	}

	if prod.ID == "" {
		t.Errorf("Expected product ID to be generated")
	}
	if prod.Stock != 30 {
		t.Errorf("Expected stock 30, got %d", prod.Stock)
	}
	if prod.Status != model.ProductStatusActive {
		t.Errorf("Expected status ACTIVE, got %s", prod.Status)
	}
	if prod.SKU == nil || !strings.HasPrefix(*prod.SKU, "PRD-") {
		t.Errorf("Expected auto generated SKU with PRD- prefix, got %v", prod.SKU)
	}

	// 2. List products
	prods, err := svc.ListProducts("vendor-user-1", "", "")
	if err != nil {
		t.Fatalf("Failed to list products: %v", err)
	}
	if len(prods) != 1 {
		t.Fatalf("Expected 1 product, got %d", len(prods))
	}

	// 3. Update product
	newPrice := 28000.0
	updateReq := &UpdateProductRequest{
		Price: &newPrice,
	}
	updated, err := svc.UpdateProduct("vendor-user-1", prod.ID, updateReq)
	if err != nil {
		t.Fatalf("Failed to update product: %v", err)
	}
	if updated.Price != newPrice {
		t.Errorf("Expected price %f, got %f", newPrice, updated.Price)
	}

	// 4. Adjust stock (-30 -> should become OUT_OF_STOCK)
	adjustReq := &AdjustStockRequest{
		Adjustment: -30,
		Reason:     "Sold out at peak hour",
	}
	adjusted, err := svc.AdjustStock("vendor-user-1", prod.ID, adjustReq)
	if err != nil {
		t.Fatalf("Failed to adjust stock: %v", err)
	}
	if adjusted.Stock != 0 {
		t.Errorf("Expected stock 0, got %d", adjusted.Stock)
	}
	if adjusted.Status != model.ProductStatusOutOfStock {
		t.Errorf("Expected status OUT_OF_STOCK, got %s", adjusted.Status)
	}

	// 5. Restock using newStock override (+50)
	newStockVal := 50
	restockReq := &AdjustStockRequest{
		NewStock: &newStockVal,
		Reason:   "Restocked from kitchen warehouse",
	}
	restocked, err := svc.AdjustStock("vendor-user-1", prod.ID, restockReq)
	if err != nil {
		t.Fatalf("Failed to restock: %v", err)
	}
	if restocked.Stock != 50 {
		t.Errorf("Expected stock 50, got %d", restocked.Stock)
	}
	if restocked.Status != model.ProductStatusActive {
		t.Errorf("Expected status to become ACTIVE, got %s", restocked.Status)
	}

	// 6. Delete product
	err = svc.DeleteProduct("vendor-user-1", prod.ID)
	if err != nil {
		t.Fatalf("Failed to delete product: %v", err)
	}

	remainingProds, _ := svc.ListProducts("vendor-user-1", "", "")
	if len(remainingProds) != 0 {
		t.Errorf("Expected 0 products after deletion, got %d", len(remainingProds))
	}
}

func TestVendorService_AssignProductToBooth(t *testing.T) {
	vendorRepo, walletRepo, userRepo, orgRepo, svc := setupVendorTestContext()
	seedOrganizerAndVendor(vendorRepo, walletRepo, userRepo, orgRepo)

	// 1. Create a Master Catalog product (no booth_id)
	desc := "Master katalog: Burger Sapi Premium"
	costPrice := 20000.0
	minAlert := 5
	createReq := &CreateProductRequest{
		Name:          "Burger Sapi Premium",
		Category:      model.ProductCategoryFood,
		Description:   &desc,
		Price:         40000.0,
		CostPrice:     &costPrice,
		Stock:         50,
		MinStockAlert: &minAlert,
	}

	masterProd, err := svc.CreateProduct("vendor-user-1", createReq)
	if err != nil {
		t.Fatalf("Failed to create master product: %v", err)
	}

	// 2. Assign master product to booth-1 with custom price and stock 15
	customPrice := 45000.0
	assignReq := &AssignProductToBoothRequest{
		BoothID:         "booth-1",
		MasterProductID: masterProd.ID,
		Stock:           15,
		Price:           &customPrice,
	}

	assignedProd, err := svc.AssignProductToBooth("vendor-user-1", assignReq)
	if err != nil {
		t.Fatalf("Failed to assign product to booth: %v", err)
	}

	if assignedProd.BoothID == nil || *assignedProd.BoothID != "booth-1" {
		t.Errorf("Expected booth ID booth-1, got %v", assignedProd.BoothID)
	}
	if assignedProd.MasterProductID == nil || *assignedProd.MasterProductID != masterProd.ID {
		t.Errorf("Expected MasterProductID %s, got %v", masterProd.ID, assignedProd.MasterProductID)
	}
	if assignedProd.Price != customPrice {
		t.Errorf("Expected custom price %f, got %f", customPrice, assignedProd.Price)
	}
	if assignedProd.Stock != 15 {
		t.Errorf("Expected stock 15, got %d", assignedProd.Stock)
	}
	if assignedProd.Status != model.ProductStatusActive {
		t.Errorf("Expected status ACTIVE, got %s", assignedProd.Status)
	}

	// 3. Re-assign more stock (add 10) to the same booth -> should accumulate stock to 25
	assignMoreReq := &AssignProductToBoothRequest{
		BoothID:         "booth-1",
		MasterProductID: masterProd.ID,
		Stock:           10,
	}
	reassignedProd, err := svc.AssignProductToBooth("vendor-user-1", assignMoreReq)
	if err != nil {
		t.Fatalf("Failed to re-assign product to booth: %v", err)
	}
	if reassignedProd.Stock != 25 {
		t.Errorf("Expected accumulated stock 25, got %d", reassignedProd.Stock)
	}

	// 4. Unauthorized / non-existent validations
	// Unknown vendor user
	_, err = svc.AssignProductToBooth("unknown-user", assignReq)
	if err == nil {
		t.Errorf("Expected error for unknown vendor user, got nil")
	}

	// Unknown master product
	invalidProductReq := &AssignProductToBoothRequest{
		BoothID:         "booth-1",
		MasterProductID: "non-existent-prod",
		Stock:           5,
	}
	_, err = svc.AssignProductToBooth("vendor-user-1", invalidProductReq)
	if err == nil {
		t.Errorf("Expected error for non-existent master product, got nil")
	}

	// Unknown booth
	invalidBoothReq := &AssignProductToBoothRequest{
		BoothID:         "non-existent-booth",
		MasterProductID: masterProd.ID,
		Stock:           5,
	}
	_, err = svc.AssignProductToBooth("vendor-user-1", invalidBoothReq)
	if err == nil {
		t.Errorf("Expected error for non-existent booth, got nil")
	}
}



