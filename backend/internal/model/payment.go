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
	PaymentMethodVirtualAccount   = "VIRTUAL_ACCOUNT"
	PaymentMethodCreditCard       = "CREDIT_CARD"
	PaymentMethodQris             = "QRIS"
	PaymentMethodManualSimulation = "MANUAL_SIMULATION"
)

// Payment represents a payment record for an order.
type Payment struct {
	ID            string     `gorm:"primaryKey;type:varchar(36)" json:"id"`
	OrderID       string     `gorm:"column:order_id;type:varchar(36);unique;not null" json:"orderId"`
	PaymentMethod string     `gorm:"column:payment_method;type:varchar(50);not null" json:"paymentMethod"`
	TransactionID *string    `gorm:"column:transaction_id;type:varchar(100);unique" json:"transactionId,omitempty"`
	Amount        float64    `gorm:"column:amount;type:decimal(15,2);not null" json:"amount"`
	Status        string     `gorm:"type:enum('PENDING','SETTLED','FAILED','EXPIRED');default:'PENDING';not null" json:"status"`
	PaidAt        *time.Time `gorm:"column:paid_at;type:datetime" json:"paidAt,omitempty"`
	CreatedAt     time.Time  `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt     time.Time  `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`

	// Transient metadata fields for Midtrans Snap response
	SnapToken   *string `gorm:"-" json:"snapToken,omitempty"`
	RedirectURL *string `gorm:"-" json:"redirectUrl,omitempty"`
}

// PaymentCallback represents an incoming webhook notification from a payment gateway (e.g. Midtrans).
type PaymentCallback struct {
	ID            string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	PaymentID     string    `gorm:"column:payment_id;type:varchar(36);not null" json:"paymentId"`
	Gateway       string    `gorm:"column:gateway;type:varchar(50);not null" json:"gateway"`
	TransactionID string    `gorm:"column:transaction_id;type:varchar(100);not null" json:"transactionId"`
	Status        string    `gorm:"column:status;type:varchar(50);not null" json:"status"`
	Payload       string    `gorm:"column:payload;type:longtext;not null" json:"payload"`
	ReceivedAt    time.Time `gorm:"column:received_at;type:datetime;not null" json:"receivedAt"`
	CreatedAt     time.Time `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
}
