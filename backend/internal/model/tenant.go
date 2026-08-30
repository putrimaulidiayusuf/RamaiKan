package model

import "time"

type Tenant struct {
	ID        string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	Name      string    `gorm:"type:varchar(100);not null" json:"name"`
	Subdomain string    `gorm:"type:varchar(50);unique;not null" json:"subdomain"`
	LogoURL   *string   `gorm:"column:logo_url;type:varchar(255)" json:"logoUrl,omitempty"`
	Status    string    `gorm:"type:enum('ACTIVE','SUSPENDED','DELETED');default:'ACTIVE';not null" json:"status"`
	CreatedAt time.Time `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt time.Time `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`
}
