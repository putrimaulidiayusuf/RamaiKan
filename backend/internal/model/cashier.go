package model

import "time"

// Cashier statuses
const (
	CashierStatusActive   = "ACTIVE"
	CashierStatusInactive = "INACTIVE"
)

// CashierAssignment statuses
const (
	AssignmentStatusActive    = "ACTIVE"
	AssignmentStatusEnded     = "ENDED"
	AssignmentStatusCancelled = "CANCELLED"
)

// Cashier represents a cashier operational staff member employed by a Vendor.
type Cashier struct {
	ID            string     `gorm:"primaryKey;type:varchar(36)" json:"id"`
	VendorID      string     `gorm:"column:vendor_id;type:varchar(36);not null" json:"vendorId"`
	UserID        string     `gorm:"column:user_id;type:varchar(36);not null;unique" json:"userId"`
	CashierCode   string     `gorm:"column:cashier_code;type:varchar(50);not null;unique" json:"cashierCode"`
	LoginCodeHash string     `gorm:"column:login_code_hash;type:varchar(255);not null" json:"-"`
	Phone         *string    `gorm:"column:phone;type:varchar(50)" json:"phone,omitempty"`
	Status        string     `gorm:"type:enum('ACTIVE','INACTIVE');default:'ACTIVE';not null" json:"status"`
	CreatedAt     time.Time  `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt     time.Time  `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`
	DeletedAt     *time.Time `gorm:"column:deleted_at;index" json:"deletedAt,omitempty"`

	// Associations
	Vendor           *Vendor            `gorm:"foreignKey:VendorID" json:"vendor,omitempty"`
	User             *User              `gorm:"foreignKey:UserID" json:"user,omitempty"`
	ActiveAssignment *CashierAssignment `gorm:"-" json:"activeAssignment,omitempty"`
}

// CashierAssignment links a Cashier to a specific Booth during an active duty window.
type CashierAssignment struct {
	ID        string     `gorm:"primaryKey;type:varchar(36)" json:"id"`
	CashierID string     `gorm:"column:cashier_id;type:varchar(36);not null" json:"cashierId"`
	BoothID   string     `gorm:"column:booth_id;type:varchar(36);not null" json:"boothId"`
	StartAt   time.Time  `gorm:"column:start_at;type:datetime;not null" json:"startAt"`
	EndAt     *time.Time `gorm:"column:end_at;type:datetime" json:"endAt,omitempty"`
	Status    string     `gorm:"type:enum('ACTIVE','ENDED','CANCELLED');default:'ACTIVE';not null" json:"status"`
	CreatedAt time.Time  `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt time.Time  `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`

	// Associations
	Cashier *Cashier `gorm:"foreignKey:CashierID" json:"cashier,omitempty"`
	Booth   *Booth   `gorm:"foreignKey:BoothID" json:"booth,omitempty"`
}
