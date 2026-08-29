package model

import "time"

// TicketHold status constants
const (
	HoldStatusHeld       = "HELD"
	HoldStatusReleased   = "RELEASED"
	HoldStatusCheckedOut = "CHECKED_OUT"
)

// TicketHold represents a temporary seat or ticket reservation during checkout.
type TicketHold struct {
	ID               string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	ScheduleID       string    `gorm:"column:schedule_id;type:varchar(36);not null" json:"scheduleId"`
	TicketCategoryID string    `gorm:"column:ticket_category_id;type:varchar(36);not null" json:"ticketCategoryId"`
	SeatID           *string   `gorm:"column:seat_id;type:varchar(36)" json:"seatId,omitempty"`
	UserID           string    `gorm:"column:user_id;type:varchar(36);not null" json:"userId"`
	ExpiresAt        time.Time `gorm:"column:expires_at;type:datetime;not null" json:"expiresAt"`
	Status           string    `gorm:"type:enum('HELD','RELEASED','CHECKED_OUT');default:'HELD';not null" json:"status"`
	CreatedAt        time.Time `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt        time.Time `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`
}
