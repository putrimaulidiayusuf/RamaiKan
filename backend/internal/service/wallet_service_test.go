package service

import (
	"errors"
	"testing"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/repository"
)

// ===================================================
// Mock WalletRepository
// ===================================================

type MockWalletRepository struct {
	wallets      map[string]*model.Wallet
	transactions map[string]*model.WalletTransaction
	txList       []model.WalletTransaction
}

func NewMockWalletRepository() *MockWalletRepository {
	return &MockWalletRepository{
		wallets:      make(map[string]*model.Wallet),
		transactions: make(map[string]*model.WalletTransaction),
		txList:       make([]model.WalletTransaction, 0),
	}
}

func (m *MockWalletRepository) GetOrCreateWallet(userID string) (*model.Wallet, error) {
	for _, w := range m.wallets {
		if w.UserID == userID {
			return w, nil
		}
	}
	wallet := &model.Wallet{
		ID:      "wallet-" + userID,
		UserID:  userID,
		Balance: 0.00,
		Status:  model.WalletStatusActive,
	}
	m.wallets[wallet.ID] = wallet
	return wallet, nil
}

func (m *MockWalletRepository) FindWalletByID(id string) (*model.Wallet, error) {
	return m.wallets[id], nil
}

func (m *MockWalletRepository) FindWalletByUserID(userID string) (*model.Wallet, error) {
	for _, w := range m.wallets {
		if w.UserID == userID {
			return w, nil
		}
	}
	return nil, nil
}

func (m *MockWalletRepository) CreateWalletTransaction(tx *model.WalletTransaction) error {
	m.transactions[tx.ID] = tx
	m.txList = append(m.txList, *tx)
	return nil
}

func (m *MockWalletRepository) UpdateWalletTransaction(tx *model.WalletTransaction) error {
	m.transactions[tx.ID] = tx
	return nil
}

func (m *MockWalletRepository) FindWalletTransactionByID(id string) (*model.WalletTransaction, error) {
	return m.transactions[id], nil
}

func (m *MockWalletRepository) ListWalletTransactions(walletID string, page, limit int) ([]model.WalletTransaction, int64, error) {
	var result []model.WalletTransaction
	for _, tx := range m.txList {
		if tx.WalletID == walletID {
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

func (m *MockWalletRepository) UpdateWalletBalanceWithTx(walletID string, amount float64, txType string, refType string, refID string, desc string, status string) (*model.WalletTransaction, error) {
	wallet, ok := m.wallets[walletID]
	if !ok {
		return nil, repository.ErrWalletNotFound
	}
	if wallet.Status != model.WalletStatusActive {
		return nil, errors.New("wallet is inactive")
	}

	newBalance := wallet.Balance + amount
	if newBalance < 0 {
		return nil, repository.ErrInsufficientBalance
	}
	wallet.Balance = newBalance

	tx := &model.WalletTransaction{
		ID:            "wt-" + refID,
		WalletID:      walletID,
		Type:          txType,
		Amount:        amount,
		ReferenceType: refType,
		ReferenceID:   refID,
		Description:   &desc,
		Status:        status,
	}
	m.transactions[tx.ID] = tx
	m.txList = append(m.txList, *tx)
	return tx, nil
}

func (m *MockWalletRepository) CreditWalletBalance(walletID string, amount float64) error {
	wallet, ok := m.wallets[walletID]
	if !ok {
		return repository.ErrWalletNotFound
	}
	if wallet.Status != model.WalletStatusActive {
		return errors.New("wallet is inactive")
	}
	newBalance := wallet.Balance + amount
	if newBalance < 0 {
		return repository.ErrInsufficientBalance
	}
	wallet.Balance = newBalance
	return nil
}

// ===================================================
// WalletService Tests
// ===================================================

func TestWalletService_GetWallet(t *testing.T) {
	walletRepo := NewMockWalletRepository()
	svc := NewWalletService(walletRepo)

	wallet, err := svc.GetWallet("user1")
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}
	if wallet.UserID != "user1" {
		t.Errorf("Expected wallet for user1, got %s", wallet.UserID)
	}
	if wallet.Balance != 0 {
		t.Errorf("Expected 0 balance, got %f", wallet.Balance)
	}
	if wallet.Status != model.WalletStatusActive {
		t.Errorf("Expected ACTIVE, got %s", wallet.Status)
	}
}

func TestWalletService_GetWallet_Idempotent(t *testing.T) {
	walletRepo := NewMockWalletRepository()
	svc := NewWalletService(walletRepo)

	w1, _ := svc.GetWallet("user1")
	w2, _ := svc.GetWallet("user1")

	if w1.ID != w2.ID {
		t.Errorf("Expected same wallet on second call, got different IDs: %s vs %s", w1.ID, w2.ID)
	}
}

func TestWalletService_InitiateTopUp_Success(t *testing.T) {
	walletRepo := NewMockWalletRepository()
	svc := NewWalletService(walletRepo)

	tx, paymentURL, _, err := svc.InitiateTopUp("user1", 50000, "QRIS")
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}
	if tx.Type != model.TxTypeTopUp {
		t.Errorf("Expected TOP_UP type, got %s", tx.Type)
	}
	if tx.Amount != 50000 {
		t.Errorf("Expected amount 50000, got %f", tx.Amount)
	}
	if tx.Status != model.TxStatusPending {
		t.Errorf("Expected PENDING status, got %s", tx.Status)
	}
	if paymentURL == "" {
		t.Error("Expected non-empty payment URL")
	}
}

func TestWalletService_InitiateTopUp_WithMidtrans(t *testing.T) {
	walletRepo := NewMockWalletRepository()
	svc := NewWalletService(walletRepo)
	midtransProvider := NewMidtransProvider(&config.Config{MidtransServerKey: "test-server-key"})
	svc.SetMidtransProvider(midtransProvider)

	tx, paymentURL, snapToken, err := svc.InitiateTopUp("user1", 50000, "QRIS")
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}
	if tx.Amount != 50000 {
		t.Errorf("Expected amount 50000, got %f", tx.Amount)
	}
	if snapToken == "" {
		t.Error("Expected non-empty snapToken from Midtrans")
	}
	if paymentURL == "" {
		t.Error("Expected non-empty paymentURL from Midtrans")
	}
}

func TestWalletService_InitiateTopUp_BelowMinimum(t *testing.T) {
	walletRepo := NewMockWalletRepository()
	svc := NewWalletService(walletRepo)

	_, _, _, err := svc.InitiateTopUp("user1", 5000, "QRIS")
	if !errors.Is(err, ErrInvalidTopUpAmount) {
		t.Errorf("Expected ErrInvalidTopUpAmount, got %v", err)
	}
}

func TestWalletService_InitiateTopUp_InactiveWallet(t *testing.T) {
	walletRepo := NewMockWalletRepository()
	svc := NewWalletService(walletRepo)

	// Create and deactivate wallet
	wallet, _ := walletRepo.GetOrCreateWallet("user1")
	wallet.Status = model.WalletStatusInactive

	_, _, _, err := svc.InitiateTopUp("user1", 50000, "QRIS")
	if !errors.Is(err, ErrWalletInactive) {
		t.Errorf("Expected ErrWalletInactive, got %v", err)
	}
}

func TestWalletService_SettleTopUp_Success(t *testing.T) {
	walletRepo := NewMockWalletRepository()
	svc := NewWalletService(walletRepo)

	// 1. Initiate top-up
	tx, _, _, _ := svc.InitiateTopUp("user1", 100000, "CREDIT_CARD")

	// 2. Settle
	err := svc.SettleTopUp(tx.ID, 100000, "gw-tx-123", "SETTLED")
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}

	// 3. Verify wallet balance
	wallet, _ := svc.GetWallet("user1")
	if wallet.Balance != 100000 {
		t.Errorf("Expected balance 100000, got %f", wallet.Balance)
	}

	// 4. Verify transaction status updated to COMPLETED
	settledTx, _ := walletRepo.FindWalletTransactionByID(tx.ID)
	if settledTx.Status != model.TxStatusCompleted {
		t.Errorf("Expected COMPLETED, got %s", settledTx.Status)
	}
}

func TestWalletService_SettleTopUp_Failed(t *testing.T) {
	walletRepo := NewMockWalletRepository()
	svc := NewWalletService(walletRepo)

	tx, _, _, _ := svc.InitiateTopUp("user1", 100000, "CREDIT_CARD")

	err := svc.SettleTopUp(tx.ID, 100000, "gw-tx-456", "FAILED")
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}

	failedTx, _ := walletRepo.FindWalletTransactionByID(tx.ID)
	if failedTx.Status != model.TxStatusFailed {
		t.Errorf("Expected FAILED, got %s", failedTx.Status)
	}

	wallet, _ := svc.GetWallet("user1")
	if wallet.Balance != 0 {
		t.Errorf("Expected balance 0 after failed settlement, got %f", wallet.Balance)
	}
}

func TestWalletService_SettleTopUp_AlreadySettled(t *testing.T) {
	walletRepo := NewMockWalletRepository()
	svc := NewWalletService(walletRepo)

	tx, _, _, _ := svc.InitiateTopUp("user1", 50000, "QRIS")
	_ = svc.SettleTopUp(tx.ID, 50000, "gw-1", "SETTLED")

	// Second settle should be rejected
	err := svc.SettleTopUp(tx.ID, 50000, "gw-2", "SETTLED")
	if !errors.Is(err, ErrTopUpAlreadySettled) {
		t.Errorf("Expected ErrTopUpAlreadySettled, got %v", err)
	}
}

func TestWalletService_ListTransactions(t *testing.T) {
	walletRepo := NewMockWalletRepository()
	svc := NewWalletService(walletRepo)

	// Create two top-ups
	svc.InitiateTopUp("user1", 50000, "QRIS")
	svc.InitiateTopUp("user1", 100000, "CREDIT_CARD")

	txs, total, err := svc.ListTransactions("user1", 1, 10)
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}
	if total != 2 {
		t.Errorf("Expected 2 transactions, got %d", total)
	}
	if len(txs) != 2 {
		t.Errorf("Expected 2 transactions in page, got %d", len(txs))
	}
}

func TestWalletService_RequestRefund_Success(t *testing.T) {
	walletRepo := NewMockWalletRepository()
	svc := NewWalletService(walletRepo)

	// Fund wallet
	tx, _, _, _ := svc.InitiateTopUp("user1", 100000, "QRIS")
	svc.SettleTopUp(tx.ID, 100000, "gw-1", "SETTLED")

	// Request refund
	refundTx, err := svc.RequestRefund("user1", 50000, "BCA", "1234567890")
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}
	if refundTx.Type != model.TxTypeRefund {
		t.Errorf("Expected REFUND type, got %s", refundTx.Type)
	}

	wallet, _ := svc.GetWallet("user1")
	if wallet.Balance != 50000 {
		t.Errorf("Expected balance 50000 after refund, got %f", wallet.Balance)
	}
}

func TestWalletService_RequestRefund_InsufficientBalance(t *testing.T) {
	walletRepo := NewMockWalletRepository()
	svc := NewWalletService(walletRepo)

	// Fund wallet with 50k
	tx, _, _, _ := svc.InitiateTopUp("user1", 50000, "QRIS")
	svc.SettleTopUp(tx.ID, 50000, "gw-1", "SETTLED")

	// Try to refund 100k
	_, err := svc.RequestRefund("user1", 100000, "BCA", "1234567890")
	if !errors.Is(err, repository.ErrInsufficientBalance) {
		t.Errorf("Expected ErrInsufficientBalance, got %v", err)
	}
}

func TestWalletService_RequestRefund_BelowMinimum(t *testing.T) {
	walletRepo := NewMockWalletRepository()
	svc := NewWalletService(walletRepo)

	_, err := svc.RequestRefund("user1", 5000, "BCA", "1234567890")
	if err == nil {
		t.Error("Expected error for below minimum refund amount")
	}
}
