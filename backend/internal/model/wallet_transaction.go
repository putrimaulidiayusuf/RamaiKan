package model

import "time"

// WalletTransaction types
const (
	TxTypeTopUp   = "TOP_UP"
	TxTypePayment = "PAYMENT"
	TxTypeRefund  = "REFUND"
	TxTypePayout  = "PAYOUT"
	TxTypeFee     = "FEE"
)

// WalletTransaction reference types
const (
	RefTypeOrder            = "ORDER"
	RefTypeRefund           = "REFUND"
	RefTypePayout           = "PAYOUT"
	RefTypeBoothTransaction = "BOOTH_TRANSACTION"
)

// WalletTransaction statuses
const (
	TxStatusPending   = "PENDING"
	TxStatusCompleted = "COMPLETED"
	TxStatusFailed    = "FAILED"
)

// WalletTransaction represents the wallet_transactions table schema in MariaDB.
type WalletTransaction struct {
	ID            string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	WalletID      string    `gorm:"column:wallet_id;type:varchar(36);not null" json:"walletId"`
	Type          string    `gorm:"type:enum('TOP_UP','PAYMENT','REFUND','PAYOUT','FEE');not null" json:"type"`
	Amount        float64   `gorm:"type:decimal(15,2);not null" json:"amount"`
	ReferenceType string    `gorm:"column:reference_type;type:enum('ORDER','REFUND','PAYOUT','BOOTH_TRANSACTION');not null" json:"referenceType"`
	ReferenceID   string    `gorm:"column:reference_id;type:varchar(36);not null" json:"referenceId"`
	Description   *string   `gorm:"type:varchar(255)" json:"description"`
	Status        string    `gorm:"type:enum('PENDING','COMPLETED','FAILED');default:'PENDING';not null" json:"status"`
	CreatedAt     time.Time `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt     time.Time `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`
}
