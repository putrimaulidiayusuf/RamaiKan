package model

import "time"

// Vendor types
const (
	VendorTypeFood        = "FOOD"
	VendorTypeMerchandise = "MERCHANDISE"
	VendorTypeOthers      = "OTHERS"
)

// Vendor statuses
const (
	VendorStatusActive   = "ACTIVE"
	VendorStatusInactive = "INACTIVE"
)

// Vendor represents the vendors table schema in MariaDB.
type Vendor struct {
	ID          string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	TenantID    string    `gorm:"column:tenant_id;type:varchar(36);not null" json:"tenantId"`
	OrganizerID string    `gorm:"column:organizer_id;type:varchar(36);not null" json:"organizerId"`
	OwnerID     *string   `gorm:"column:owner_id;type:varchar(36)" json:"ownerId"`
	Name        string    `gorm:"type:varchar(100);not null" json:"name"`
	Type        string    `gorm:"type:enum('FOOD','MERCHANDISE','OTHERS');not null" json:"type"`
	BankAccount *string   `gorm:"column:bank_account;type:varchar(50)" json:"bankAccount"`
	Status      string    `gorm:"type:enum('ACTIVE','INACTIVE');default:'ACTIVE';not null" json:"status"`
	CreatedAt   time.Time `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt   time.Time `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`
}
