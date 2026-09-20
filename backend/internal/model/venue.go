package model

import "time"

// Venue represents the physical location of an event.
type Venue struct {
	ID          string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	TenantID    string    `gorm:"column:tenant_id;type:varchar(36);not null" json:"tenantId"`
	OrganizerID string     `gorm:"column:organizer_id;type:varchar(36);not null" json:"organizerId"`
	Organizer   *Organizer `gorm:"foreignKey:OrganizerID;references:ID" json:"organizer,omitempty"`
	Name        string    `gorm:"type:varchar(100);not null" json:"name"`
	Address     string    `gorm:"type:text;not null" json:"address"`
	City        string    `gorm:"type:varchar(50);not null" json:"city"`
	Capacity        int        `gorm:"type:int(11);not null" json:"capacity"`
	RentalStartDate *string    `gorm:"column:rental_start_date;type:varchar(20)" json:"rentalStartDate,omitempty"`
	RentalEndDate   *string    `gorm:"column:rental_end_date;type:varchar(20)" json:"rentalEndDate,omitempty"`
	OpeningTime     *string    `gorm:"column:opening_time;type:varchar(10)" json:"openingTime,omitempty"`
	ClosingTime     *string    `gorm:"column:closing_time;type:varchar(10)" json:"closingTime,omitempty"`
	Latitude    *float64  `gorm:"type:double" json:"latitude,omitempty"`
	Longitude   *float64  `gorm:"type:double" json:"longitude,omitempty"`
	Status      string    `gorm:"type:enum('ACTIVE','INACTIVE');default:'ACTIVE';not null" json:"status"`
	CreatedAt   time.Time `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt   time.Time `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`
}
