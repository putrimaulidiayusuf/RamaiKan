package model

import "time"

// Subscription statuses
const (
	SubscriptionStatusActive    = "ACTIVE"
	SubscriptionStatusExpired   = "EXPIRED"
	SubscriptionStatusInactive  = "INACTIVE"
	SubscriptionStatusPastDue   = "PAST_DUE"
	SubscriptionStatusCancelled = "CANCELLED"
)

type Subscription struct {
	ID               string     `gorm:"primaryKey;type:varchar(36)" json:"id"`
	TenantID         *string    `gorm:"column:tenant_id;type:varchar(36)" json:"tenantId,omitempty"`
	UserID           *string    `gorm:"column:user_id;type:varchar(36)" json:"userId,omitempty"`
	AccountType      string     `gorm:"column:account_type;type:varchar(20);default:'ORGANIZER';not null" json:"accountType"`
	StartDate        *time.Time `gorm:"column:start_date;type:date" json:"startDate,omitempty"`
	EndDate          *time.Time `gorm:"column:end_date;type:date" json:"endDate,omitempty"`
	ContractDuration *string    `gorm:"column:contract_duration;type:varchar(50)" json:"contractDuration,omitempty"`
	ContractFile     *string    `gorm:"column:contract_file;type:longtext" json:"contractFile,omitempty"`
	Plan                  string     `gorm:"type:varchar(100);default:'BASIC';not null" json:"plan"`
	BarcodeType           string     `gorm:"column:barcode_type;type:varchar(20);default:'ALL';not null" json:"barcodeType"`
	AllowCustomCategories bool       `gorm:"column:allow_custom_categories;type:boolean;default:true;not null" json:"allowCustomCategories"`
	AllowedCategories     string     `gorm:"column:allowed_categories;type:text;default:''" json:"allowedCategories"`
	CustomConfig          *string    `gorm:"column:custom_config;type:text" json:"customConfig,omitempty"`
	Status                string     `gorm:"type:varchar(20);default:'ACTIVE';not null" json:"status"`
	NextBillingDate  *time.Time `gorm:"column:next_billing_date;type:date" json:"nextBillingDate,omitempty"`
	CreatedAt        time.Time  `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt        time.Time  `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`

	User   *User   `gorm:"foreignKey:UserID" json:"user,omitempty"`
	Tenant *Tenant `gorm:"foreignKey:TenantID" json:"tenant,omitempty"`
}

// SubscriptionPayment tracks Midtrans Snap transactions for self-service subscription checkouts.
// Kept separate from ticket `payments` (which has a strict FK to `orders`).
type SubscriptionPayment struct {
	ID             string     `gorm:"primaryKey;type:varchar(36)" json:"id"`
	OrderID        string     `gorm:"column:order_id;type:varchar(64);uniqueIndex;not null" json:"orderId"`
	SubscriptionID *string    `gorm:"column:subscription_id;type:varchar(36);index" json:"subscriptionId,omitempty"`
	UserID         *string    `gorm:"column:user_id;type:varchar(36);index" json:"userId,omitempty"`
	PlanCode       string     `gorm:"column:plan_code;type:varchar(100);not null" json:"planCode"`
	PlanName       string     `gorm:"column:plan_name;type:varchar(150);not null" json:"planName"`
	DurationMonths int        `gorm:"column:duration_months;not null;default:1" json:"durationMonths"`
	CustomConfig   *string    `gorm:"column:custom_config;type:text" json:"customConfig,omitempty"`
	CustomerName   string     `gorm:"column:customer_name;type:varchar(150)" json:"customerName"`
	CustomerEmail  string     `gorm:"column:customer_email;type:varchar(150);index" json:"customerEmail"`
	CustomerPhone  string     `gorm:"column:customer_phone;type:varchar(50)" json:"customerPhone"`
	Organization   string     `gorm:"column:organization;type:varchar(150)" json:"organization"`
	PaymentMethod  string     `gorm:"column:payment_method;type:varchar(50);not null" json:"paymentMethod"`
	TransactionID  *string    `gorm:"column:transaction_id;type:varchar(100)" json:"transactionId,omitempty"`
	Amount         float64    `gorm:"column:amount;type:decimal(15,2);not null" json:"amount"`
	Status         string     `gorm:"column:status;type:varchar(20);default:'PENDING';not null" json:"status"`
	SnapToken      *string    `gorm:"column:snap_token;type:varchar(255)" json:"snapToken,omitempty"`
	RedirectURL    *string    `gorm:"column:redirect_url;type:varchar(500)" json:"redirectUrl,omitempty"`
	PaidAt         *time.Time `gorm:"column:paid_at;type:datetime" json:"paidAt,omitempty"`
	CreatedAt      time.Time  `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt      time.Time  `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`
}

