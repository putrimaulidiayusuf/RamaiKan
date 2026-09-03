package model

import "time"

// Favorite represents a user's favorited / wishlisted event.
type Favorite struct {
	ID        string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	TenantID  string    `gorm:"column:tenant_id;type:varchar(36);not null" json:"tenantId"`
	UserID    string    `gorm:"column:user_id;type:varchar(36);not null" json:"userId"`
	EventID   string    `gorm:"column:event_id;type:varchar(36);not null" json:"eventId"`
	CreatedAt time.Time `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt time.Time `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`

	// Relational metadata
	User  *User  `gorm:"foreignKey:UserID" json:"user,omitempty"`
	Event *Event `gorm:"foreignKey:EventID" json:"event,omitempty"`
}

// TableName overrides the default table name to "favorites"
func (Favorite) TableName() string {
	return "favorites"
}
