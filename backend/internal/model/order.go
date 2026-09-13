package model

import "time"

// Order status constants
const (
	OrderStatusPendingPayment = "PENDING_PAYMENT"
	OrderStatusPaid           = "PAID"
	OrderStatusExpired        = "EXPIRED"
	OrderStatusCancelled      = "CANCELLED"
)

// Order represents an order placed by a visitor.
type Order struct {
	ID             string      `gorm:"primaryKey;type:varchar(36)" json:"id"`
	UserID         string      `gorm:"column:user_id;type:varchar(36);not null" json:"userId"`
	EventID        string      `gorm:"column:event_id;type:varchar(36);not null" json:"eventId"`
	Status         string      `gorm:"type:enum('PENDING_PAYMENT','PAID','EXPIRED','CANCELLED');default:'PENDING_PAYMENT';not null" json:"status"`
	Subtotal       float64     `gorm:"column:subtotal;type:decimal(15,2);not null" json:"subtotal"`
	TaxAmount      float64     `gorm:"column:tax_amount;type:decimal(15,2);default:0.00;not null" json:"taxAmount"`
	DiscountAmount float64     `gorm:"column:discount_amount;type:decimal(15,2);default:0.00;not null" json:"discountAmount"`
	TotalAmount    float64     `gorm:"column:total_amount;type:decimal(15,2);not null" json:"totalAmount"`
	ExpiresAt      time.Time   `gorm:"column:expires_at;type:datetime;not null" json:"expiresAt"`
	CreatedAt      time.Time   `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt      time.Time   `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`
	Items          []OrderItem `gorm:"foreignKey:OrderID" json:"items,omitempty"`
}
