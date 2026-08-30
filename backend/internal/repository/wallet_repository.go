package repository

import (
	"errors"
	"math"

	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

var (
	ErrInsufficientBalance = errors.New("insufficient wallet balance")
	ErrWalletNotFound      = errors.New("wallet not found")
)

type WalletRepository interface {
	GetOrCreateWallet(userID string) (*model.Wallet, error)
	FindWalletByID(id string) (*model.Wallet, error)
	FindWalletByUserID(userID string) (*model.Wallet, error)
	CreateWalletTransaction(tx *model.WalletTransaction) error
	UpdateWalletTransaction(tx *model.WalletTransaction) error
	FindWalletTransactionByID(id string) (*model.WalletTransaction, error)
	ListWalletTransactions(walletID string, page, limit int) ([]model.WalletTransaction, int64, error)
	UpdateWalletBalanceWithTx(walletID string, amount float64, txType string, refType string, refID string, desc string, status string) (*model.WalletTransaction, error)
	CreditWalletBalance(walletID string, amount float64) error
}

type walletRepository struct {
	db *gorm.DB
}

func NewWalletRepository(db *gorm.DB) WalletRepository {
	return &walletRepository{db: db}
}

func (r *walletRepository) GetOrCreateWallet(userID string) (*model.Wallet, error) {
	var wallet model.Wallet
	err := r.db.Where("user_id = ?", userID).First(&wallet).Error
	if err == nil {
		return &wallet, nil
	}

	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, err
	}

	// Create new wallet
	newWallet := model.Wallet{
		ID:      uuid.NewString(),
		UserID:  userID,
		Balance: 0.00,
		Status:  model.WalletStatusActive,
	}

	if err := r.db.Create(&newWallet).Error; err != nil {
		return nil, err
	}

	return &newWallet, nil
}

func (r *walletRepository) FindWalletByID(id string) (*model.Wallet, error) {
	var wallet model.Wallet
	err := r.db.Where("id = ?", id).First(&wallet).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &wallet, nil
}

func (r *walletRepository) FindWalletByUserID(userID string) (*model.Wallet, error) {
	var wallet model.Wallet
	err := r.db.Where("user_id = ?", userID).First(&wallet).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &wallet, nil
}

func (r *walletRepository) CreateWalletTransaction(tx *model.WalletTransaction) error {
	return r.db.Create(tx).Error
}

func (r *walletRepository) UpdateWalletTransaction(tx *model.WalletTransaction) error {
	return r.db.Save(tx).Error
}

func (r *walletRepository) FindWalletTransactionByID(id string) (*model.WalletTransaction, error) {
	var tx model.WalletTransaction
	err := r.db.Where("id = ?", id).First(&tx).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &tx, nil
}

func (r *walletRepository) ListWalletTransactions(walletID string, page, limit int) ([]model.WalletTransaction, int64, error) {
	var txs []model.WalletTransaction
	var total int64

	db := r.db.Model(&model.WalletTransaction{}).Where("wallet_id = ?", walletID)
	if err := db.Count(&total).Error; err != nil {
		return nil, 0, err
	}

	offset := (page - 1) * limit
	err := db.Order("created_at desc").Offset(offset).Limit(limit).Find(&txs).Error
	return txs, total, err
}

// UpdateWalletBalanceWithTx locks the wallet, updates the balance atomically, and registers a transaction.
func (r *walletRepository) UpdateWalletBalanceWithTx(walletID string, amount float64, txType string, refType string, refID string, desc string, status string) (*model.WalletTransaction, error) {
	var walletTx *model.WalletTransaction

	err := r.db.Transaction(func(tx *gorm.DB) error {
		var wallet model.Wallet
		// Lock the wallet FOR UPDATE to prevent race conditions
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("id = ?", walletID).First(&wallet).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrWalletNotFound
			}
			return err
		}

		if wallet.Status != model.WalletStatusActive {
			return errors.New("wallet is inactive")
		}

		// Calculate new balance
		newBalance := wallet.Balance + amount
		if newBalance < 0 {
			return ErrInsufficientBalance
		}

		// Update balance
		wallet.Balance = newBalance
		if err := tx.Save(&wallet).Error; err != nil {
			return err
		}

		// Create wallet transaction
		walletTx = &model.WalletTransaction{
			ID:            uuid.NewString(),
			WalletID:      walletID,
			Type:          txType,
			Amount:        math.Abs(amount),
			ReferenceType: refType,
			ReferenceID:   refID,
			Description:   &desc,
			Status:        status,
		}
		if err := tx.Create(walletTx).Error; err != nil {
			return err
		}
		return nil
	})

	if err != nil {
		return nil, err
	}

	return walletTx, nil
}

// CreditWalletBalance atomically credits (or debits if negative) the wallet balance using FOR UPDATE lock.
// Does NOT create a wallet_transaction record — caller is responsible for that.
func (r *walletRepository) CreditWalletBalance(walletID string, amount float64) error {
	return r.db.Transaction(func(tx *gorm.DB) error {
		var wallet model.Wallet
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("id = ?", walletID).First(&wallet).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrWalletNotFound
			}
			return err
		}

		if wallet.Status != model.WalletStatusActive {
			return errors.New("wallet is inactive")
		}

		newBalance := wallet.Balance + amount
		if newBalance < 0 {
			return ErrInsufficientBalance
		}

		wallet.Balance = newBalance
		return tx.Save(&wallet).Error
	})
}
