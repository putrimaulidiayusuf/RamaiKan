package model

import "time"

// Gate statuses
const (
	GateStatusActive   = "ACTIVE"
	GateStatusInactive = "INACTIVE"
)

// Gate represents an entry gate configured for a venue or vendor booth.
type Gate struct {
	ID               string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	VenueID          *string   `gorm:"column:venue_id;type:varchar(36)" json:"venueId,omitempty"`
	EventID          *string   `gorm:"column:event_id;type:varchar(36)" json:"eventId,omitempty"`
	VendorID         *string   `gorm:"column:vendor_id;type:varchar(36)" json:"vendorId,omitempty"`
	Name             string    `gorm:"type:varchar(100);not null" json:"name"`
	Location         *string   `gorm:"type:varchar(100)" json:"location,omitempty"`
	AccessCode       string    `gorm:"column:access_code;type:varchar(50)" json:"accessCode"`
	BarcodeToken     *string   `gorm:"column:barcode_token;type:varchar(255)" json:"barcodeToken,omitempty"`
	CurrentStaffName *string   `gorm:"column:current_staff_name;type:varchar(100)" json:"currentStaffName,omitempty"`
	StaffPhone       *string   `gorm:"column:staff_phone;type:varchar(50)" json:"staffPhone,omitempty"`
	CurrentLocation  *string   `gorm:"column:current_location;type:varchar(150)" json:"currentLocation,omitempty"`
	ScanStartTime    *string   `gorm:"column:scan_start_time;type:varchar(10)" json:"scanStartTime,omitempty"`
	ScanEndTime      *string   `gorm:"column:scan_end_time;type:varchar(10)" json:"scanEndTime,omitempty"`
	Status           string    `gorm:"type:enum('ACTIVE','INACTIVE');default:'ACTIVE';not null" json:"status"`
	CreatedAt        time.Time `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt        time.Time `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`
	Venue            *Venue    `gorm:"foreignKey:VenueID" json:"venue,omitempty"`
	Event            *Event    `gorm:"foreignKey:EventID" json:"event,omitempty"`
	Vendor           *Vendor   `gorm:"foreignKey:VendorID" json:"vendor,omitempty"`
}
