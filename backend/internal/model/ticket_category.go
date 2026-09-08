package model

import "time"

// TicketCategory represents a pricing tier / category of tickets for an event.
type TicketCategory struct {
	ID          string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	EventID     string    `gorm:"column:event_id;type:varchar(36);not null" json:"eventId"`
	Name        string    `gorm:"type:varchar(50);not null" json:"name"`
	Description *string   `gorm:"type:text" json:"description,omitempty"`
	Price       float64   `gorm:"type:decimal(15,2);not null" json:"price"`
	Capacity    int       `gorm:"type:int;not null" json:"capacity"`
	Available   int       `gorm:"type:int;not null" json:"available"`
	SaleStartAt   time.Time `gorm:"column:sale_start_at;type:datetime;not null" json:"saleStartAt"`
	SaleEndAt     time.Time `gorm:"column:sale_end_at;type:datetime;not null" json:"saleEndAt"`
	IsRefundable  bool      `gorm:"column:is_refundable;default:false;not null" json:"isRefundable"`
	WhatsIncluded *string   `gorm:"column:whats_included;type:text" json:"whatsIncluded,omitempty"`
	CreatedAt     time.Time `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt     time.Time `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`
}
