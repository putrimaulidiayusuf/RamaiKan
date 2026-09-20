package model

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// War Ticket Queue Statuses
const (
	WarQueueStatusWaiting   = "WAITING"
	WarQueueStatusActive    = "ACTIVE"
	WarQueueStatusCompleted = "COMPLETED"
	WarQueueStatusExpired   = "EXPIRED"
	WarQueueStatusCancelled = "CANCELLED"
)

// WarTicketQueue manages high-demand concurrency gating for checkout & payment sessions.
type WarTicketQueue struct {
	ID               string     `gorm:"primaryKey;type:varchar(36)" json:"id"`
	EventID          string     `gorm:"column:event_id;type:varchar(36);not null;index:idx_war_event_status" json:"eventId"`
	ScheduleID       string     `gorm:"column:schedule_id;type:varchar(36);not null" json:"scheduleId"`
	TicketCategoryID *string    `gorm:"column:ticket_category_id;type:varchar(36)" json:"ticketCategoryId,omitempty"`
	UserID           string     `gorm:"column:user_id;type:varchar(36);not null;index:idx_war_user" json:"userId"`
	HoldID           string     `gorm:"column:hold_id;type:varchar(36);not null;index:idx_war_hold" json:"holdId"`
	OrderID          *string    `gorm:"column:order_id;type:varchar(36)" json:"orderId,omitempty"`
	ClientTimestamp  int64      `gorm:"column:client_timestamp;type:bigint;not null;default:0" json:"clientTimestamp"`
	ArrivalTimestamp int64      `gorm:"column:arrival_timestamp;type:bigint;not null;default:0;index:idx_war_arrival" json:"arrivalTimestamp"`
	PriorityScore    int64      `gorm:"column:priority_score;type:bigint;not null;default:0" json:"priorityScore"`
	Status           string     `gorm:"type:enum('WAITING','ACTIVE','COMPLETED','EXPIRED','CANCELLED');default:'WAITING';not null" json:"status"`
	ExpiresAt        *time.Time `gorm:"column:expires_at;type:datetime" json:"expiresAt,omitempty"`
	CreatedAt        time.Time  `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt        time.Time  `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`
}

func (q *WarTicketQueue) BeforeCreate(tx *gorm.DB) error {
	if q.ID == "" {
		q.ID = uuid.New().String()
	}
	return nil
}

func (WarTicketQueue) TableName() string {
	return "war_ticket_queues"
}
