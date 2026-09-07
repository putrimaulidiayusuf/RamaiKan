package model

import "time"

// Booth statuses
const (
	BoothStatusActive   = "ACTIVE"
	BoothStatusInactive = "INACTIVE"
)

// Booth represents the booths table schema in MariaDB.
type Booth struct {
	ID            string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	VendorID      string    `gorm:"column:vendor_id;type:varchar(36);not null" json:"vendorId"`
	EventID       string    `gorm:"column:event_id;type:varchar(36);not null" json:"eventId"`
	BoothName     string    `gorm:"column:booth_name;type:varchar(100);not null" json:"boothName"`
	BoothLocation *string   `gorm:"column:booth_location;type:varchar(100)" json:"boothLocation"`
	GateID        *string   `gorm:"column:gate_id;type:varchar(36)" json:"gateId,omitempty"`
	Status        string    `gorm:"type:enum('ACTIVE','INACTIVE');default:'ACTIVE';not null" json:"status"`
	CreatedAt     time.Time `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt     time.Time `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`

	// Associations
	Event  *Event  `gorm:"foreignKey:EventID" json:"event,omitempty"`
	Vendor *Vendor `gorm:"foreignKey:VendorID" json:"vendor,omitempty"`
	Gate   *Gate   `gorm:"foreignKey:GateID" json:"gate,omitempty"`
}
