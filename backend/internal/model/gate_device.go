package model

import "time"

// GateDevice types
const (
	DeviceTypeQrScanner = "QR_SCANNER"
	DeviceTypeNfc       = "NFC"
)

// GateDevice statuses
const (
	DeviceStatusActive   = "ACTIVE"
	DeviceStatusInactive = "INACTIVE"
)

// GateDevice represents a physical device associated with a venue.
type GateDevice struct {
	ID         string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	VenueID    string    `gorm:"column:venue_id;type:varchar(36);not null" json:"venueId"`
	DeviceName string    `gorm:"column:device_name;type:varchar(100);not null" json:"deviceName"`
	DeviceType string    `gorm:"column:device_type;type:enum('QR_SCANNER','NFC');default:'QR_SCANNER';not null" json:"deviceType"`
	Status     string    `gorm:"type:enum('ACTIVE','INACTIVE');default:'ACTIVE';not null" json:"status"`
	CreatedAt  time.Time `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt  time.Time `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`
	Venue      *Venue    `gorm:"foreignKey:VenueID" json:"venue,omitempty"`
}
