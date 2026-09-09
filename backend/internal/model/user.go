package model

import "time"

// User roles
const (
	RoleVisitor    = "VISITOR"
	RoleOrganizer  = "ORGANIZER"
	RoleGateStaff  = "GATE_STAFF"
	RoleVendor     = "VENDOR"
	RoleCashier    = "CASHIER"
	RoleSuperAdmin = "SUPER_ADMIN"
)

// User statuses
const (
	StatusActive    = "ACTIVE"
	StatusInactive  = "INACTIVE"
	StatusSuspended = "SUSPENDED"
)

// User represents the users table schema in MariaDB.
type User struct {
	ID        string     `gorm:"primaryKey;type:varchar(36)" json:"id"`
	TenantID  *string    `gorm:"type:varchar(36);column:tenant_id" json:"tenantId"`
	Name      string     `gorm:"type:varchar(100);not null" json:"name"`
	Email     string     `gorm:"type:varchar(100);unique;not null" json:"email"`
	Password  string     `gorm:"type:varchar(255);not null" json:"-"` // Excluded from JSON responses
	Phone     *string    `gorm:"type:varchar(20)" json:"phone"`
	Role      string     `gorm:"type:enum('VISITOR','ORGANIZER','GATE_STAFF','VENDOR','CASHIER','SUPER_ADMIN');not null" json:"role"`
	Provider  string     `gorm:"type:varchar(30);default:'LOCAL';not null" json:"provider"`
	ProviderID *string   `gorm:"type:varchar(100);column:provider_id" json:"providerId"`
	AvatarURL *string    `gorm:"type:varchar(255);column:avatar_url" json:"avatarUrl"`
	AccessCode *string   `gorm:"type:varchar(64);column:access_code" json:"accessCode,omitempty"`
	Status    string     `gorm:"type:enum('ACTIVE','INACTIVE','SUSPENDED');default:'ACTIVE';not null" json:"status"`
	DeletedAt *time.Time `gorm:"column:deleted_at" json:"deletedAt,omitempty"`
	CreatedAt time.Time  `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt time.Time  `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`
}
