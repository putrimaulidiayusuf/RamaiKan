package model

import "time"

// EventPayout status constants
const (
	PayoutStatusPending  = "PENDING"
	PayoutStatusApproved = "APPROVED"
	PayoutStatusFailed   = "FAILED"
)

// EventPayout represents a revenue settlement withdrawal request by an organizer.
type EventPayout struct {
	ID                 string     `gorm:"primaryKey;type:varchar(36)" json:"id"`
	TenantID           string     `gorm:"column:tenant_id;type:varchar(36);not null" json:"tenantId"`
	OrganizerID        string     `gorm:"column:organizer_id;type:varchar(36);not null" json:"organizerId"`
	EventID            string     `gorm:"column:event_id;type:varchar(36);not null" json:"eventId"`
	Amount             float64    `gorm:"type:decimal(15,2);not null" json:"amount"`
	DestinationBank    string     `gorm:"column:destination_bank;type:varchar(50);not null" json:"destinationBank"`
	DestinationAccount string     `gorm:"column:destination_account;type:varchar(50);not null" json:"destinationAccount"`
	Status             string     `gorm:"type:enum('PENDING','APPROVED','FAILED');default:'PENDING';not null" json:"status"`
	Notes              *string    `gorm:"type:text" json:"notes,omitempty"`
	RequestedAt        time.Time  `gorm:"column:requested_at;not null" json:"requestedAt"`
	ProcessedAt        *time.Time `gorm:"column:processed_at" json:"processedAt,omitempty"`
	CreatedAt          time.Time  `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt          time.Time  `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`

	Event *Event `gorm:"foreignKey:EventID" json:"event,omitempty"`
}

func (EventPayout) TableName() string {
	return "event_payouts"
}
