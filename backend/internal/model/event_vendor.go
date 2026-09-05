package model

import "time"

// EventVendor types
const (
	EventVendorTypeApplication = "APPLICATION"
	EventVendorTypeInvitation  = "INVITATION"
)

// EventVendor statuses
const (
	EventVendorStatusPending   = "PENDING"
	EventVendorStatusApproved  = "APPROVED"
	EventVendorStatusRejected  = "REJECTED"
	EventVendorStatusCancelled = "CANCELLED"
)

// EventVendor represents the event_vendors table schema in MariaDB.
type EventVendor struct {
	ID          string     `gorm:"primaryKey;type:varchar(36)" json:"id"`
	EventID     string     `gorm:"column:event_id;type:varchar(36);not null" json:"eventId"`
	VendorID    string     `gorm:"column:vendor_id;type:varchar(36);not null" json:"vendorId"`
	BoothID     *string    `gorm:"column:booth_id;type:varchar(36)" json:"boothId,omitempty"`
	Type        string     `gorm:"type:enum('APPLICATION','INVITATION');not null" json:"type"`
	Status      string     `gorm:"type:enum('PENDING','APPROVED','REJECTED','CANCELLED');default:'PENDING';not null" json:"status"`
	Notes       *string    `gorm:"type:text" json:"notes,omitempty"`
	RequestedAt time.Time  `gorm:"column:requested_at;autoCreateTime" json:"requestedAt"`
	ReviewedAt  *time.Time `gorm:"column:reviewed_at" json:"reviewedAt,omitempty"`
	CreatedAt   time.Time  `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt   time.Time  `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`

	// Associations
	Event  *Event  `gorm:"foreignKey:EventID" json:"event,omitempty"`
	Vendor *Vendor `gorm:"foreignKey:VendorID" json:"vendor,omitempty"`
	Booth  *Booth  `gorm:"foreignKey:BoothID" json:"booth,omitempty"`
}
