package model

import "time"

// Event statuses
const (
	EventStatusDraft     = "DRAFT"
	EventStatusPublished = "PUBLISHED"
	EventStatusCancelled = "CANCELLED"
	EventStatusCompleted = "COMPLETED"
)

// Event represents an event in the system.
type Event struct {
	ID          string     `gorm:"primaryKey;type:varchar(36)" json:"id"`
	TenantID    string     `gorm:"column:tenant_id;type:varchar(36);not null" json:"tenantId"`
	OrganizerID string     `gorm:"column:organizer_id;type:varchar(36);not null" json:"organizerId"`
	VenueID     string     `gorm:"column:venue_id;type:varchar(36);not null" json:"venueId"`
	SeatMapID   *string    `gorm:"column:seat_map_id;type:varchar(36)" json:"seatMapId,omitempty"`
	Title       string     `gorm:"type:varchar(150);not null" json:"title"`
	Description *string    `gorm:"type:text" json:"description,omitempty"`
	BannerURL   *string    `gorm:"column:banner_url;type:varchar(255)" json:"bannerUrl,omitempty"`
	StartAt     time.Time  `gorm:"column:start_at;type:datetime;not null" json:"startAt"`
	EndAt       time.Time  `gorm:"column:end_at;type:datetime;not null" json:"endAt"`
	Status              string     `gorm:"type:enum('DRAFT','PUBLISHED','CANCELLED','COMPLETED');default:'DRAFT';not null" json:"status"`
	Scale               string     `gorm:"type:varchar(30);default:'LARGE_COMMERCIAL';not null" json:"scale"`
	Category            string     `gorm:"type:varchar(50);default:'CONCERT_MUSIC';not null" json:"category"`
	ComplianceChecklist *string    `gorm:"column:compliance_checklist;type:text" json:"complianceChecklist,omitempty"`
	CreatedAt           time.Time  `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt   time.Time  `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`
	Venue       *Venue     `gorm:"foreignKey:VenueID" json:"venue,omitempty"`
}
