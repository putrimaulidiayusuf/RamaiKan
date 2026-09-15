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
	InitiateTopUp(userID string, amount float64, method string) (*model.WalletTransaction, string, string, error)
	SettleTopUp(txID string, amount float64, gatewayTxID string, status string) error
	ListTransactions(userID string, page, limit int) ([]model.WalletTransaction, int64, error)
	RequestRefund(userID string, amount float64, bankCode, account string) (*model.WalletTransaction, error)
	CreditBalance(userID string, amount float64, txType string, refType string, refID string, desc string) (*model.WalletTransaction, error)
	SyncTopUpStatus(userID string, txID string) (*model.WalletTransaction, error)
	SetMidtransProvider(p PaymentProvider)
	SetUserRepository(u repository.UserRepository)
}

type walletService struct {
	walletRepo repository.WalletRepository
	userRepo   repository.UserRepository
	midtrans   PaymentProvider
}

func NewWalletService(walletRepo repository.WalletRepository) WalletService {
	return &walletService{
		walletRepo: walletRepo,
	}
}

func (s *walletService) SetMidtransProvider(p PaymentProvider) {
	s.midtrans = p
}

func (s *walletService) SetUserRepository(u repository.UserRepository) {
	s.userRepo = u
}

func (s *walletService) GetWallet(userID string) (*model.Wallet, error) {
	return s.walletRepo.GetOrCreateWallet(userID)
}

func (s *walletService) InitiateTopUp(userID string, amount float64, method string) (*model.WalletTransaction, string, string, error) {
	if amount < 10000 {
		return nil, "", "", ErrInvalidTopUpAmount
	}

	wallet, err := s.walletRepo.GetOrCreateWallet(userID)
	if err != nil {
		return nil, "", "", err
	}

	if wallet.Status != model.WalletStatusActive {
		return nil, "", "", ErrWalletInactive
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
		return nil, "", "", err
	}

	var paymentURL string
	var snapToken string

	// Create Midtrans Snap Transaction if provider is available
	if s.midtrans != nil {
		var custDetails *MidtransCustomerDetails
		if s.userRepo != nil {
			if user, _ := s.userRepo.FindByID(userID); user != nil {
				custDetails = &MidtransCustomerDetails{
					FirstName: user.Name,
					Email:     user.Email,
				}
				if user.Phone != nil {
					custDetails.Phone = *user.Phone
				}
			}
		}

		snapReq := &MidtransSnapRequest{
			TransactionDetails: MidtransTransactionDetails{
				OrderID:     txID,
				GrossAmount: int64(amount),
			},
			CustomerDetails: custDetails,
			ItemDetails: []MidtransSnapItem{
				{
					ID:       "TOPUP-" + txID[:8],
					Price:    int64(amount),
					Quantity: 1,
					Name:     "Top-Up Saldo RamaiKan",
				},
			},
		}

		snapResp, snapErr := s.midtrans.CreateSnapTransaction(snapReq)
		if snapErr == nil && snapResp != nil {
			snapToken = snapResp.Token
			paymentURL = snapResp.RedirectURL
		}
	}

	// Fallback simulated payment URL if not generated
	if paymentURL == "" {
		paymentURL = fmt.Sprintf("https://checkout.ramaikan.com/pay/%s", txID)
	}

	return tx, paymentURL, snapToken, nil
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

func (s *walletService) SyncTopUpStatus(userID string, txID string) (*model.WalletTransaction, error) {
	tx, err := s.walletRepo.FindWalletTransactionByID(txID)
	if err != nil || tx == nil {
		return nil, errors.New("transaksi top-up tidak ditemukan")
	}

	wallet, err := s.walletRepo.FindWalletByID(tx.WalletID)
	if err != nil || wallet == nil || wallet.UserID != userID {
		return nil, errors.New("transaksi dompet bukan milik pengguna")
	}

	if tx.Status == model.TxStatusCompleted {
		return tx, nil
	}

	if s.midtrans != nil {
		payload, err := s.midtrans.GetTransactionStatus(txID)
		if err == nil && payload != nil {
			internalStatus := s.midtrans.MapStatus(payload.TransactionStatus, payload.FraudStatus)
			if internalStatus == model.PaymentStatusSettled {
				_ = s.SettleTopUp(txID, tx.Amount, payload.TransactionID, "SETTLED")
			} else if internalStatus == model.PaymentStatusFailed || internalStatus == model.PaymentStatusExpired {
				_ = s.SettleTopUp(txID, tx.Amount, payload.TransactionID, "FAILED")
			}
		}
	}

	updatedTx, err := s.walletRepo.FindWalletTransactionByID(txID)
	if err != nil || updatedTx == nil {
		return tx, nil
	}
	return updatedTx, nil
}


