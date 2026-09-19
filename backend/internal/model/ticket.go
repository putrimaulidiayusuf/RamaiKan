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
	BarcodeType      string     `gorm:"column:barcode_type;type:varchar(20);default:'DYNAMIC';not null" json:"barcodeType"`
	DynamicQRToken   *string    `gorm:"column:dynamic_qr_token;type:varchar(255)" json:"dynamicQrToken,omitempty"`
	ExpiresAt        *time.Time `gorm:"column:expires_at;type:datetime" json:"expiresAt,omitempty"`
	Status           string     `gorm:"type:enum('UNUSED','USED','VOID','CANCELLED','REFUNDED');default:'UNUSED';not null" json:"status"`
	HolderName       string     `gorm:"column:holder_name;type:varchar(100);not null" json:"holderName"`
	HolderNIK        *string    `gorm:"column:holder_nik;type:varchar(30)" json:"holderNIK,omitempty"`
	HolderEmail      string     `gorm:"column:holder_email;type:varchar(100);not null" json:"holderEmail"`
	HolderPhone      *string    `gorm:"column:holder_phone;type:varchar(30)" json:"holderPhone,omitempty"`
	EmergencyContact *string    `gorm:"column:emergency_contact;type:varchar(30)" json:"emergencyContact,omitempty"`
	UsedAt           *time.Time `gorm:"column:used_at;type:datetime" json:"usedAt,omitempty"`
	ScannedBy        *string    `gorm:"column:scanned_by;type:varchar(100)" json:"scannedBy,omitempty"`
	GateName         *string    `gorm:"column:gate_name;type:varchar(100)" json:"gateName,omitempty"`
	SessionName      *string    `gorm:"column:session_name;type:varchar(100)" json:"sessionName,omitempty"`
	CreatedAt        time.Time  `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt        time.Time  `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`

	// Enriched metadata fields (populated via joins)
	EventID          string     `gorm:"->" json:"eventId,omitempty"`
	CategoryName     string     `gorm:"->" json:"categoryName,omitempty"`
	CategoryDesc     string     `gorm:"->" json:"categoryDesc,omitempty"`
	Price            float64    `gorm:"->" json:"price,omitempty"`
	IsRefundable     bool       `gorm:"->" json:"isRefundable"`
	WhatsIncluded    *string    `gorm:"->" json:"whatsIncluded,omitempty"`
	SeatRow          *string    `gorm:"->" json:"seatRow,omitempty"`
	SeatNumber       *int       `gorm:"->" json:"seatNumber,omitempty"`
	EventTitle       string     `gorm:"->" json:"eventTitle,omitempty"`
	EventBannerURL   *string    `gorm:"->" json:"eventBannerUrl,omitempty"`
	VenueName        string     `gorm:"->" json:"venueName,omitempty"`
	VenueAddress     string     `gorm:"->" json:"venueAddress,omitempty"`
	EventStartAt     *time.Time `gorm:"->" json:"eventStartAt,omitempty"`
	EventEndAt       *time.Time `gorm:"->" json:"eventEndAt,omitempty"`
	OrganizerID      string     `gorm:"->" json:"organizerId,omitempty"`
	OrganizerName    string     `gorm:"->" json:"organizerName,omitempty"`
	OrganizerLogoURL *string    `gorm:"->" json:"organizerLogoUrl,omitempty"`
	OrganizerPhone   *string    `gorm:"->" json:"organizerPhone,omitempty"`
	OrganizerRating  float64    `gorm:"->" json:"organizerRating,omitempty"`
}
