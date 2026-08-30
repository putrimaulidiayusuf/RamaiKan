package model

import "time"

// OrderItem represents a line item within a visitor's order.
type OrderItem struct {
	ID               string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	OrderID          string    `gorm:"column:order_id;type:varchar(36);not null" json:"orderId"`
	TicketCategoryID string    `gorm:"column:ticket_category_id;type:varchar(36);not null" json:"ticketCategoryId"`
	SeatID           *string   `gorm:"column:seat_id;type:varchar(36)" json:"seatId,omitempty"`
	Price            float64   `gorm:"column:price;type:decimal(15,2);not null" json:"price"`
	Quantity         int       `gorm:"column:quantity;type:int;default:1;not null" json:"quantity"`
	Subtotal         float64   `gorm:"column:subtotal;type:decimal(15,2);not null" json:"subtotal"`
	CreatedAt        time.Time `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt        time.Time `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`
}
