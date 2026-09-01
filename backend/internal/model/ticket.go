package model

import "time"

// Ticket status constants
const (
	TicketStatusUnused    = "UNUSED"
	TicketStatusUsed      = "USED"
	TicketStatusVoid      = "VOID"
	TicketStatusCancelled = "CANCELLED"
	TicketStatusRefunded  = "REFUNDED"
)

// Ticket represents a validated event entry pass generated after order payment.
type Ticket struct {
	ID               string     `gorm:"primaryKey;type:varchar(36)" json:"id"`
	OrderID          string     `gorm:"column:order_id;type:varchar(36);not null" json:"orderId"`
	OrderItemID      string     `gorm:"column:order_item_id;type:varchar(36);not null" json:"orderItemId"`
	TicketCategoryID string     `gorm:"column:ticket_category_id;type:varchar(36);not null" json:"ticketCategoryId"`
	SeatID           *string    `gorm:"column:seat_id;type:varchar(36)" json:"seatId,omitempty"`
	TicketCode       string     `gorm:"column:ticket_code;type:varchar(50);not null" json:"ticketCode"`
	DynamicQRToken   *string    `gorm:"column:dynamic_qr_token;type:varchar(255)" json:"dynamicQrToken,omitempty"`
	ExpiresAt        *time.Time `gorm:"column:expires_at;type:datetime" json:"expiresAt,omitempty"`
	Status           string     `gorm:"type:enum('UNUSED','USED','VOID','CANCELLED','REFUNDED');default:'UNUSED';not null" json:"status"`
	HolderName       string     `gorm:"column:holder_name;type:varchar(100);not null" json:"holderName"`
	HolderEmail      string     `gorm:"column:holder_email;type:varchar(100);not null" json:"holderEmail"`
	UsedAt           *time.Time `gorm:"column:used_at;type:datetime" json:"usedAt,omitempty"`
	CreatedAt        time.Time  `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt        time.Time  `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`

	// Enriched metadata fields (populated via joins)
	EventID          string     `gorm:"->" json:"eventId,omitempty"`
	CategoryName     string     `gorm:"->" json:"categoryName,omitempty"`
	CategoryDesc     string     `gorm:"->" json:"categoryDesc,omitempty"`
	SeatRow          *string    `gorm:"->" json:"seatRow,omitempty"`
	SeatNumber       *int       `gorm:"->" json:"seatNumber,omitempty"`
	EventTitle       string     `gorm:"->" json:"eventTitle,omitempty"`
	EventBannerURL   *string    `gorm:"->" json:"eventBannerUrl,omitempty"`
	VenueName        string     `gorm:"->" json:"venueName,omitempty"`
	VenueAddress     string     `gorm:"->" json:"venueAddress,omitempty"`
	EventStartAt     *time.Time `gorm:"->" json:"eventStartAt,omitempty"`
	OrganizerID      string     `gorm:"->" json:"organizerId,omitempty"`
	OrganizerName    string     `gorm:"->" json:"organizerName,omitempty"`
	OrganizerLogoURL *string    `gorm:"->" json:"organizerLogoUrl,omitempty"`
	OrganizerRating  float64    `gorm:"->" json:"organizerRating,omitempty"`
}
