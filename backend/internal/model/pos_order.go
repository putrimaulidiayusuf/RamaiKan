package model

import "time"

// POS Order Statuses
const (
	PosOrderStatusPendingConfirmation = "PENDING_CONFIRMATION"
	PosOrderStatusCompleted           = "COMPLETED"
	PosOrderStatusCancelled           = "CANCELLED"
	PosOrderStatusExpired             = "EXPIRED"
)

// PosOrder represents a point-of-sale order processed by a cashier at a vendor booth.
type PosOrder struct {
	ID               string         `gorm:"primaryKey;type:varchar(36)" json:"id"`
	OrderNumber      string         `gorm:"column:order_number;type:varchar(50);not null;unique" json:"orderNumber"`
	PaymentReference string         `gorm:"column:payment_reference;type:varchar(100);not null;unique" json:"paymentReference"`
	VendorID         string         `gorm:"column:vendor_id;type:varchar(36);not null" json:"vendorId"`
	BoothID          string         `gorm:"column:booth_id;type:varchar(36);not null" json:"boothId"`
	CashierID        *string        `gorm:"column:cashier_id;type:varchar(36)" json:"cashierId,omitempty"`
	Status           string         `gorm:"type:enum('PENDING_CONFIRMATION','COMPLETED','CANCELLED','EXPIRED');default:'PENDING_CONFIRMATION';not null" json:"status"`
	Subtotal         float64        `gorm:"type:decimal(15,2);default:0.00;not null" json:"subtotal"`
	DiscountAmount   float64        `gorm:"column:discount_amount;type:decimal(15,2);default:0.00;not null" json:"discountAmount"`
	TaxAmount        float64        `gorm:"column:tax_amount;type:decimal(15,2);default:0.00;not null" json:"taxAmount"`
	TotalAmount      float64        `gorm:"column:total_amount;type:decimal(15,2);default:0.00;not null" json:"totalAmount"`
	PaymentMethod    *string        `gorm:"column:payment_method;type:varchar(50)" json:"paymentMethod,omitempty"`
	SnapToken        *string        `gorm:"column:snap_token;type:varchar(255)" json:"snapToken,omitempty"`
	PaymentURL       *string        `gorm:"column:payment_url;type:text" json:"paymentUrl,omitempty"`
	Notes            *string        `gorm:"type:text" json:"notes,omitempty"`
	IdempotencyKey   *string        `gorm:"column:idempotency_key;type:varchar(100);index" json:"idempotencyKey,omitempty"`
	ExpiresAt        time.Time      `gorm:"column:expires_at;type:datetime;not null" json:"expiresAt"`
	ConfirmedAt      *time.Time     `gorm:"column:confirmed_at;type:datetime" json:"confirmedAt,omitempty"`
	CreatedAt        time.Time      `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt        time.Time      `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`

	// Associations
	Items   []PosOrderItem `gorm:"foreignKey:PosOrderID" json:"items,omitempty"`
	Vendor  *Vendor        `gorm:"foreignKey:VendorID" json:"vendor,omitempty"`
	Booth   *Booth         `gorm:"foreignKey:BoothID" json:"booth,omitempty"`
	Cashier *Cashier       `gorm:"foreignKey:CashierID" json:"cashier,omitempty"`
}

// PosOrderItem represents an individual line item inside a POS order.
type PosOrderItem struct {
	ID         string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	PosOrderID string    `gorm:"column:pos_order_id;type:varchar(36);not null" json:"posOrderId"`
	ProductID  string    `gorm:"column:product_id;type:varchar(36);not null" json:"productId"`
	Name       string    `gorm:"type:varchar(150);not null" json:"name"`
	Price      float64   `gorm:"type:decimal(12,2);default:0.00;not null" json:"price"`
	Quantity   int       `gorm:"type:int;default:1;not null" json:"quantity"`
	Subtotal   float64   `gorm:"type:decimal(12,2);default:0.00;not null" json:"subtotal"`
	CreatedAt  time.Time `gorm:"column:created_at;autoCreateTime" json:"createdAt"`

	// Associations
	Product *Product `gorm:"foreignKey:ProductID" json:"product,omitempty"`
}
