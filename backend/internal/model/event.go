package model

import "time"

// Event statuses
const (
	EventStatusDraft         = "DRAFT"
	EventStatusPendingReview = "PENDING_REVIEW"
	EventStatusPublished     = "PUBLISHED"
	EventStatusCancelled     = "CANCELLED"
	EventStatusCompleted     = "COMPLETED"
)

// Promotion statuses
const (
	PromotionStatusNone      = "NONE"
	PromotionStatusRequested = "REQUESTED"
	PromotionStatusApproved  = "APPROVED"
	PromotionStatusRejected  = "REJECTED"
)

// Event represents an event in the system.
type Event struct {
	ID                   string     `gorm:"primaryKey;type:varchar(36)" json:"id"`
	TenantID             string     `gorm:"column:tenant_id;type:varchar(36);not null" json:"tenantId"`
	OrganizerID          string     `gorm:"column:organizer_id;type:varchar(36);not null" json:"organizerId"`
	VenueID              string     `gorm:"column:venue_id;type:varchar(36);not null" json:"venueId"`
	SeatLayoutURL        *string    `gorm:"column:seat_layout_url;type:longtext" json:"seatLayoutUrl,omitempty"`
	SeatMapID            *string    `gorm:"column:seat_map_id;type:varchar(36)" json:"seatMapId,omitempty"`
	Title                string     `gorm:"type:varchar(150);not null" json:"title"`
	Description          *string    `gorm:"type:text" json:"description,omitempty"`
	BannerURL            *string    `gorm:"column:banner_url;type:longtext" json:"bannerUrl,omitempty"`
	StartAt              time.Time  `gorm:"column:start_at;type:datetime;not null" json:"startAt"`
	EndAt                time.Time  `gorm:"column:end_at;type:datetime;not null" json:"endAt"`
	Status               string     `gorm:"type:enum('DRAFT','PENDING_REVIEW','PUBLISHED','CANCELLED','COMPLETED');default:'DRAFT';not null" json:"status"`
	Scale                string     `gorm:"type:varchar(30);default:'LARGE_COMMERCIAL';not null" json:"scale"`
	Category             string     `gorm:"type:varchar(50);default:'CONCERT_MUSIC';not null" json:"category"`
	ComplianceChecklist  *string    `gorm:"column:compliance_checklist;type:longtext" json:"complianceChecklist,omitempty"`
	PromotionBannerURL   *string    `gorm:"column:promotion_banner_url;type:longtext" json:"promotionBannerUrl,omitempty"`
	PromotionDescription *string    `gorm:"column:promotion_description;type:varchar(1000)" json:"promotionDescription,omitempty"`
	PromotionStatus      string     `gorm:"column:promotion_status;type:varchar(50);default:'NONE';not null" json:"promotionStatus"`
	BarcodeType          string     `gorm:"column:barcode_type;type:varchar(20);default:'DYNAMIC';not null" json:"barcodeType"`
	AdminReviewChecklist *string    `gorm:"column:admin_review_checklist;type:longtext" json:"adminReviewChecklist,omitempty"`
	CreatedAt            time.Time  `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt            time.Time  `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`
	DeletedAt            *time.Time `gorm:"column:deleted_at" json:"deletedAt,omitempty"`
	Venue                *Venue     `gorm:"foreignKey:VenueID" json:"venue,omitempty"`
	Organizer            *Organizer `gorm:"foreignKey:OrganizerID" json:"organizer,omitempty"`
}
