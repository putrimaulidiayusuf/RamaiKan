package service

import (
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/repository"
)

var (
	ErrWalletInactive       = errors.New("wallet is inactive")
	ErrInvalidTopUpAmount   = errors.New("minimum top-up amount is 10,000")
	ErrTopUpAlreadySettled  = errors.New("top-up transaction already settled or failed")
)

type WalletService interface {
	GetWallet(userID string) (*model.Wallet, error)
	InitiateTopUp(userID string, amount float64, method string) (*model.WalletTransaction, string, error)
	SettleTopUp(txID string, amount float64, gatewayTxID string, status string) error
	ListTransactions(userID string, page, limit int) ([]model.WalletTransaction, int64, error)
	RequestRefund(userID string, amount float64, bankCode, account string) (*model.WalletTransaction, error)
	CreditBalance(userID string, amount float64, txType string, refType string, refID string, desc string) (*model.WalletTransaction, error)
}

type walletService struct {
	walletRepo repository.WalletRepository
}

func NewWalletService(walletRepo repository.WalletRepository) WalletService {
	return &walletService{
		walletRepo: walletRepo,
	}
}

func (s *walletService) GetWallet(userID string) (*model.Wallet, error) {
	return s.walletRepo.GetOrCreateWallet(userID)
}

func (s *walletService) InitiateTopUp(userID string, amount float64, method string) (*model.WalletTransaction, string, error) {
	if amount < 10000 {
		return nil, "", ErrInvalidTopUpAmount
	}

	wallet, err := s.walletRepo.GetOrCreateWallet(userID)
	if err != nil {
		return nil, "", err
	}

	if wallet.Status != model.WalletStatusActive {
		return nil, "", ErrWalletInactive
	}

	txID := uuid.NewString()
	tx := &model.WalletTransaction{
		ID:            txID,
		WalletID:      wallet.ID,
		Type:          model.TxTypeTopUp,
		Amount:        amount,
		ReferenceType: model.RefTypeOrder, // Using ORDER to conform to payment schema
		ReferenceID:   txID,
		Status:        model.TxStatusPending,
	}

	if err := s.walletRepo.CreateWalletTransaction(tx); err != nil {
		return nil, "", err
	}

	// Generate simulated payment URL
	paymentURL := fmt.Sprintf("https://checkout.ramaikan.com/pay/%s", txID)

	return tx, paymentURL, nil
}

func (s *walletService) SettleTopUp(txID string, amount float64, gatewayTxID string, status string) error {
	tx, err := s.walletRepo.FindWalletTransactionByID(txID)
	if err != nil {
		return err
	}
	if tx == nil {
		return errors.New("top-up transaction not found")
	}

	if tx.Status != model.TxStatusPending {
		return ErrTopUpAlreadySettled
	}

	if status == "SETTLED" {
		// Credit the wallet balance atomically (FOR UPDATE lock)
		if err := s.walletRepo.CreditWalletBalance(tx.WalletID, amount); err != nil {
			return err
		}

		// Update the original pending transaction to COMPLETED
		tx.Status = model.TxStatusCompleted
		desc := fmt.Sprintf("Wallet top-up successful (gateway: %s)", gatewayTxID)
		tx.Description = &desc
		tx.UpdatedAt = time.Now()
		return s.walletRepo.UpdateWalletTransaction(tx)
	}

	// Failed or expired
	tx.Status = model.TxStatusFailed
	tx.UpdatedAt = time.Now()
	return s.walletRepo.UpdateWalletTransaction(tx)
}

func (s *walletService) ListTransactions(userID string, page, limit int) ([]model.WalletTransaction, int64, error) {
	wallet, err := s.walletRepo.GetOrCreateWallet(userID)
	if err != nil {
		return nil, 0, err
	}
	return s.walletRepo.ListWalletTransactions(wallet.ID, page, limit)
}

func (s *walletService) RequestRefund(userID string, amount float64, bankCode, account string) (*model.WalletTransaction, error) {
	if amount < 10000 {
		return nil, errors.New("minimum refund amount is 10,000")
	}

	wallet, err := s.walletRepo.GetOrCreateWallet(userID)
	if err != nil {
		return nil, err
	}

	desc := fmt.Sprintf("Refund payout to %s A/C %s", bankCode, account)
	// Deduct balance atomically (amount passed is negative)
	tx, err := s.walletRepo.UpdateWalletBalanceWithTx(wallet.ID, -amount, model.TxTypeRefund, model.RefTypeRefund, uuid.NewString(), desc, model.TxStatusCompleted)
	return tx, err
}

func (s *walletService) CreditBalance(userID string, amount float64, txType string, refType string, refID string, desc string) (*model.WalletTransaction, error) {
	if amount <= 0 {
		return nil, errors.New("amount to credit must be greater than zero")
	}

	wallet, err := s.walletRepo.GetOrCreateWallet(userID)
	if err != nil {
		return nil, err
	}

	return s.walletRepo.UpdateWalletBalanceWithTx(wallet.ID, amount, txType, refType, refID, desc, model.TxStatusCompleted)
}

