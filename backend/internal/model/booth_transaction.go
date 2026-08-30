package model

import "time"

// BoothTransaction types
const (
	BoothTxTypePurchase = "PURCHASE"
	BoothTxTypeRefund   = "REFUND"
)

// BoothTransaction statuses
const (
	BoothTxStatusCompleted = "COMPLETED"
	BoothTxStatusCancelled = "CANCELLED"
)

// BoothTransaction represents the booth_transactions table schema in MariaDB.
type BoothTransaction struct {
	ID                  string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	BoothID             string    `gorm:"column:booth_id;type:varchar(36);not null" json:"boothId"`
	WalletID            string    `gorm:"column:wallet_id;type:varchar(36);not null" json:"walletId"`
	WalletTransactionID string    `gorm:"column:wallet_transaction_id;type:varchar(36);unique;not null" json:"walletTransactionId"`
	Amount              float64   `gorm:"type:decimal(15,2);not null" json:"amount"`
	Type                string    `gorm:"type:enum('PURCHASE','REFUND');default:'PURCHASE';not null" json:"type"`
	Status              string    `gorm:"type:enum('COMPLETED','CANCELLED');default:'COMPLETED';not null" json:"status"`
	CreatedAt           time.Time `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt           time.Time `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`
}
