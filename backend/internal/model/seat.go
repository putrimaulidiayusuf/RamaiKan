package model

import "time"

// Seat status constants
const (
	SeatStatusAvailable = "AVAILABLE"
	SeatStatusHeld      = "HELD"
	SeatStatusBooked    = "BOOKED"
	SeatStatusBlocked   = "BLOCKED"
)

// Seat represents a physical seat instance tied to a specific event, seat map, and ticket category.
type Seat struct {
	ID               string          `gorm:"primaryKey;type:varchar(36)" json:"id"`
	SeatMapID        string          `gorm:"column:seat_map_id;type:varchar(36);not null" json:"seatMapId"`
	EventID          string          `gorm:"column:event_id;type:varchar(36);not null" json:"eventId"`
	TicketCategoryID string          `gorm:"column:ticket_category_id;type:varchar(36);not null" json:"ticketCategoryId"`
	RowLabel         string          `gorm:"column:row_label;type:varchar(10);not null" json:"row"`
	SeatNumber       int             `gorm:"column:seat_number;type:int;not null" json:"number"`
	Status           string          `gorm:"type:enum('AVAILABLE','HELD','BOOKED','BLOCKED');default:'AVAILABLE';not null" json:"status"`
	CreatedAt        time.Time       `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt        time.Time       `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`
	TicketCategory   *TicketCategory `gorm:"foreignKey:TicketCategoryID" json:"ticketCategory,omitempty"`
}
