package model

import "time"

// AuditLog represents security and system critical logs in the platform.
type AuditLog struct {
	ID          string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	UserID      *string   `gorm:"column:user_id;type:varchar(36)" json:"userId,omitempty"`
	Action      string    `gorm:"type:varchar(100);not null" json:"action"`
	EntityType  string    `gorm:"column:entity_type;type:varchar(50);not null" json:"entityType"`
	EntityID    *string   `gorm:"column:entity_id;type:varchar(36)" json:"entityId,omitempty"`
	Description *string   `gorm:"type:text" json:"description,omitempty"`
	CreatedAt   time.Time `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	User        *User     `gorm:"foreignKey:UserID" json:"user,omitempty"`
}
