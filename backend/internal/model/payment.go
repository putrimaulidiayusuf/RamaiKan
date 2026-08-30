package model

import "time"

// Payment status constants
const (
	PaymentStatusPending = "PENDING"
	PaymentStatusSettled = "SETTLED"
	PaymentStatusFailed  = "FAILED"
	PaymentStatusExpired = "EXPIRED"
)

// Payment methods constants
const (
	PaymentMethodVirtualAccount = "VIRTUAL_ACCOUNT"
	PaymentMethodCreditCard     = "CREDIT_CARD"
	PaymentMethodQris           = "QRIS"
)

// Payment represents a payment record for an order.
type Payment struct {
	ID            string     `gorm:"primaryKey;type:varchar(36)" json:"id"`
	OrderID       string     `gorm:"column:order_id;type:varchar(36);unique;not null" json:"orderId"`
	PaymentMethod string     `gorm:"column:payment_method;type:enum('VIRTUAL_ACCOUNT','CREDIT_CARD','QRIS');not null" json:"paymentMethod"`
	TransactionID *string    `gorm:"column:transaction_id;type:varchar(100);unique" json:"transactionId,omitempty"`
	Amount        float64    `gorm:"column:amount;type:decimal(15,2);not null" json:"amount"`
	Status        string     `gorm:"type:enum('PENDING','SETTLED','FAILED','EXPIRED');default:'PENDING';not null" json:"status"`
	PaidAt        *time.Time `gorm:"column:paid_at;type:datetime" json:"paidAt,omitempty"`
	CreatedAt     time.Time  `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt     time.Time  `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`
}
