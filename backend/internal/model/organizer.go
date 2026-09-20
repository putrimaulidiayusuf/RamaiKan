package model

import "time"

// Organizer represents an event organizing entity.
type Organizer struct {
	ID          string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	TenantID    string    `gorm:"column:tenant_id;type:varchar(36);not null" json:"tenantId"`
	UserID      string    `gorm:"column:user_id;type:varchar(36);not null;uniqueIndex:uq_organizers_user_id" json:"userId"`
	CompanyName string    `gorm:"column:company_name;type:varchar(100);not null" json:"companyName"`
	IDCard      *string   `gorm:"column:id_card;type:varchar(50)" json:"idCard,omitempty"`
	Address     *string   `gorm:"type:text" json:"address,omitempty"`
	Phone       *string   `gorm:"type:varchar(20)" json:"phone,omitempty"`
	Description *string   `gorm:"type:text" json:"description,omitempty"`
	LogoURL     *string   `gorm:"column:logo_url;type:varchar(255)" json:"logoUrl,omitempty"`
	Status              string    `gorm:"type:enum('ACTIVE','INACTIVE');default:'ACTIVE';not null" json:"status"`
	PaymentSecurityCode *string   `gorm:"column:payment_security_code;type:varchar(255)" json:"-"`
	CreatedAt           time.Time `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt           time.Time `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`

	User *User `gorm:"foreignKey:UserID" json:"user,omitempty"`
}

// OrganizerStaff represents a staff member employed by an Organizer.
type OrganizerStaff struct {
	ID          string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	OrganizerID string    `gorm:"column:organizer_id;type:varchar(36);not null" json:"organizerId"`
	UserID      string    `gorm:"column:user_id;type:varchar(36);not null" json:"userId"`
	StaffCode   *string   `gorm:"column:staff_code;type:varchar(50)" json:"staffCode,omitempty"`
	Position    *string   `gorm:"type:varchar(50)" json:"position,omitempty"`
	GateID      *string   `gorm:"column:gate_id;type:varchar(36)" json:"gateId,omitempty"`
	Status      string    `gorm:"type:enum('ACTIVE','INACTIVE');default:'ACTIVE';not null" json:"status"`
	CreatedAt   time.Time `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt   time.Time `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`

	User *User `gorm:"foreignKey:UserID" json:"user,omitempty"`
	Gate *Gate `gorm:"foreignKey:GateID" json:"gate,omitempty"`
}
