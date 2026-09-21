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

