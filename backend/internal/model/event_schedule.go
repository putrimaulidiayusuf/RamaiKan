package model

import "time"

// EventSchedule represents a specific slot/schedule of an event.
type EventSchedule struct {
	ID        string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	EventID   string    `gorm:"column:event_id;type:varchar(36);not null" json:"eventId"`
	Name      string    `gorm:"type:varchar(100);not null" json:"name"`
	StartTime time.Time `gorm:"column:start_time;type:datetime;not null" json:"startTime"`
	EndTime   time.Time `gorm:"column:end_time;type:datetime;not null" json:"endTime"`
	Status    string    `gorm:"type:enum('ACTIVE','INACTIVE');default:'ACTIVE';not null" json:"status"`
	CreatedAt time.Time `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt time.Time `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`
}
