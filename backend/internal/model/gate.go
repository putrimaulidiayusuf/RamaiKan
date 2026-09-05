package model

import "time"

// Gate statuses
const (
	GateStatusActive   = "ACTIVE"
	GateStatusInactive = "INACTIVE"
)

// Gate represents an entry gate configured for a venue.
type Gate struct {
	ID        string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	VenueID   string    `gorm:"column:venue_id;type:varchar(36);not null" json:"venueId"`
	EventID   *string   `gorm:"column:event_id;type:varchar(36)" json:"eventId,omitempty"`
	Name             string    `gorm:"type:varchar(100);not null" json:"name"`
	Location         *string   `gorm:"type:varchar(100)" json:"location,omitempty"`
	AccessCode       string    `gorm:"column:access_code;type:varchar(50)" json:"accessCode"`
	BarcodeToken     *string   `gorm:"column:barcode_token;type:varchar(255)" json:"barcodeToken,omitempty"`
	CurrentStaffName *string   `gorm:"column:current_staff_name;type:varchar(100)" json:"currentStaffName,omitempty"`
	CurrentLocation  *string   `gorm:"column:current_location;type:varchar(150)" json:"currentLocation,omitempty"`
	Status           string    `gorm:"type:enum('ACTIVE','INACTIVE');default:'ACTIVE';not null" json:"status"`
	CreatedAt        time.Time `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt time.Time `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`
	Venue     *Venue    `gorm:"foreignKey:VenueID" json:"venue,omitempty"`
	Event     *Event    `gorm:"foreignKey:EventID" json:"event,omitempty"`
}
