package service

import (
	"errors"
	"testing"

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
}

func NewMockVendorRepository() *MockVendorRepository {
	return &MockVendorRepository{
		vendors:     make(map[string]*model.Vendor),
		booths:      make(map[string]*model.Booth),
		boothTxs:    make(map[string]*model.BoothTransaction),
		boothTxList: make([]model.BoothTransaction, 0),
	}
}

func (m *MockVendorRepository) CreateVendor(vendor *model.Vendor) error {
	m.vendors[vendor.ID] = vendor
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

func TestVendorService_CreateVendor_OwnerNotFound(t *testing.T) {
	_, _, userRepo, orgRepo, svc := setupVendorTestContext()

	tenantID := "tenant-1"
	orgUser := &model.User{ID: "org-1", Email: "org@test.com", Name: "Org", Role: model.RoleOrganizer, TenantID: &tenantID}
	userRepo.Create(orgUser)
	orgRepo.contexts["org-1"] = &model.Organizer{ID: "org-record-1", UserID: "org-1", TenantID: tenantID}

	_, err := svc.CreateVendor("org-1", "My Food Stall", "nonexistent@test.com")
	if !errors.Is(err, ErrUserNotFound) {
		t.Errorf("Expected ErrUserNotFound, got %v", err)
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
