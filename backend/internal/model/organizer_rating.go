package model

import "time"

// OrganizerRating represents a visitor's rating and feedback for an event organizer.
type OrganizerRating struct {
	ID          string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	TenantID    string    `gorm:"column:tenant_id;type:varchar(36);not null" json:"tenantId"`
	OrganizerID string    `gorm:"column:organizer_id;type:varchar(36);not null" json:"organizerId"`
	UserID      string    `gorm:"column:user_id;type:varchar(36);not null" json:"userId"`
	EventID     string    `gorm:"column:event_id;type:varchar(36);not null" json:"eventId"`
	Rating      int       `gorm:"column:rating;type:int;not null" json:"rating"`
	Feedback    string    `gorm:"column:feedback;type:text;not null" json:"feedback"`
	IsPinned    bool      `gorm:"column:is_pinned;type:boolean;default:false;not null" json:"isPinned"`
	CreatedAt   time.Time `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt   time.Time `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`

	// Relational metadata
	User  *User  `gorm:"foreignKey:UserID" json:"user,omitempty"`
	Event *Event `gorm:"foreignKey:EventID" json:"event,omitempty"`
}

// TableName overrides the default table name
func (OrganizerRating) TableName() string {
	return "organizer_ratings"
}
