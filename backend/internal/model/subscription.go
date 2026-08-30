package model

import "time"

type Subscription struct {
	ID              string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	TenantID        string    `gorm:"column:tenant_id;type:varchar(36);not null" json:"tenantId"`
	Plan            string    `gorm:"type:enum('BASIC','PRO','ENTERPRISE');default:'BASIC';not null" json:"plan"`
	Status          string    `gorm:"type:enum('ACTIVE','PAST_DUE','CANCELLED');default:'ACTIVE';not null" json:"status"`
	NextBillingDate time.Time `gorm:"column:next_billing_date;type:date;not null" json:"nextBillingDate"`
	CreatedAt       time.Time `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt       time.Time `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`
}
