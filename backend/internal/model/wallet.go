package model

import "time"

// Wallet statuses
const (
	WalletStatusActive   = "ACTIVE"
	WalletStatusInactive = "INACTIVE"
)

// Wallet represents the wallets table schema in MariaDB.
type Wallet struct {
	ID        string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	UserID    string    `gorm:"column:user_id;type:varchar(36);unique;not null" json:"userId"`
	Balance   float64   `gorm:"type:decimal(15,2);not null;default:0.00" json:"balance"`
	Status    string    `gorm:"type:enum('ACTIVE','INACTIVE');default:'ACTIVE';not null" json:"status"`
	CreatedAt time.Time `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt time.Time `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`
}
