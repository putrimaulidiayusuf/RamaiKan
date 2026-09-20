package handler

import (
	"fmt"
	"strings"
	"time"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
)

// ============================================================
// DTO Response types that match OpenAPI schema contracts.
// These filter out internal GORM fields (tenantId, organizerId, etc.)
// ============================================================

// UserDTO matches OpenAPI User schema
type UserDTO struct {
	ID        string    `json:"id"`
	Email     string    `json:"email"`
	Name      string    `json:"name"`
	Role      string    `json:"role"`
	Phone     *string   `json:"phone"`
	Provider  string    `json:"provider"`
	AvatarURL *string   `json:"avatarUrl"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

func mapUser(u *model.User) UserDTO {
	return UserDTO{
		ID:        u.ID,
		Email:     u.Email,
		Name:      u.Name,
		Role:      u.Role,
		Phone:     u.Phone,
		Provider:  u.Provider,
		AvatarURL: u.AvatarURL,
		CreatedAt: u.CreatedAt,
		UpdatedAt: u.UpdatedAt,
	}
}

// LoginResponseDTO matches OpenAPI login response
type LoginResponseDTO struct {
	AccessToken  string  `json:"accessToken"`
	RefreshToken string  `json:"refreshToken"`
	User         UserDTO `json:"user"`
}

// VenueDTO matches OpenAPI Venue schema
type VenueDTO struct {
	ID              string    `json:"id"`
	TenantID        string    `json:"tenantId,omitempty"`
	OrganizerID     string    `json:"organizerId,omitempty"`
	Name            string    `json:"name"`
	Address         string    `json:"address"`
	City            string    `json:"city"`
	Latitude        *float64  `json:"latitude"`
	Longitude       *float64  `json:"longitude"`
	Capacity        int       `json:"capacity"`
	RentalStartDate *string   `json:"rentalStartDate,omitempty"`
	RentalEndDate   *string   `json:"rentalEndDate,omitempty"`
	OpeningTime     *string   `json:"openingTime,omitempty"`
	ClosingTime     *string   `json:"closingTime,omitempty"`
	Status          string    `json:"status"`
	CreatedAt       time.Time `json:"createdAt"`
	UpdatedAt       time.Time `json:"updatedAt"`
}

func mapVenueDTO(v *model.Venue) VenueDTO {
	return VenueDTO{
		ID:              v.ID,
		TenantID:        v.TenantID,
		OrganizerID:     v.OrganizerID,
		Name:            v.Name,
		Address:         v.Address,
		City:            v.City,
		Latitude:        v.Latitude,
		Longitude:       v.Longitude,
		Capacity:        v.Capacity,
		RentalStartDate: v.RentalStartDate,
		RentalEndDate:   v.RentalEndDate,
		OpeningTime:     v.OpeningTime,
		ClosingTime:     v.ClosingTime,
		Status:          v.Status,
		CreatedAt:       v.CreatedAt,
		UpdatedAt:       v.UpdatedAt,
	}
}

func mapVenueDTOs(venues []model.Venue) []VenueDTO {
	res := make([]VenueDTO, len(venues))
	for i := range venues {
		res[i] = mapVenueDTO(&venues[i])
	}
	return res
}

// EventDTO matches OpenAPI Event schema
type EventDTO struct {
	ID                  string    `json:"id"`
	Title               string    `json:"title"`
	Description         *string   `json:"description"`
	BannerURL           *string   `json:"bannerUrl"`
	SeatLayoutURL       *string   `json:"seatLayoutUrl,omitempty"`
	Status              string    `json:"status"`
	Scale                string    `json:"scale"`
	Category             string    `json:"category"`
	ComplianceChecklist  *string   `json:"complianceChecklist,omitempty"`
	PromotionBannerURL   *string   `json:"promotionBannerUrl,omitempty"`
	PromotionDescription *string   `json:"promotionDescription,omitempty"`
	PromotionStatus      string    `json:"promotionStatus,omitempty"`
	AdminReviewChecklist *string   `json:"adminReviewChecklist,omitempty"`
	IsVerified           bool      `json:"isVerified"`
	VerificationStatus   string    `json:"verificationStatus"`
	VenueID              string    `json:"venueId"`
	Venue                *VenueDTO `json:"venue,omitempty"`
	StartAt              time.Time `json:"startAt"`
	EndAt                time.Time `json:"endAt"`
	CreatedAt            time.Time `json:"createdAt"`
	UpdatedAt            time.Time `json:"updatedAt"`
}

func mapEventDTO(e *model.Event) EventDTO {
	scale := e.Scale
	if scale == "" {
		scale = "LARGE_COMMERCIAL"
	}
	category := e.Category
	if category == "" {
		category = "CONCERT_MUSIC"
	}
	isVerified := false
	verificationStatus := "UNVERIFIED"
	if e.AdminReviewChecklist != nil && strings.Contains(*e.AdminReviewChecklist, `"REJECTED"`) {
		verificationStatus = "REJECTED"
		isVerified = false
	} else if e.AdminReviewChecklist != nil && *e.AdminReviewChecklist != "" && *e.AdminReviewChecklist != "[]" && !strings.Contains(*e.AdminReviewChecklist, "PENDING") {
		verificationStatus = "VERIFIED"
		isVerified = true
	} else if e.Status == model.EventStatusPendingReview || (e.AdminReviewChecklist != nil && strings.Contains(*e.AdminReviewChecklist, "PENDING")) {
		verificationStatus = "PENDING"
		isVerified = false
	} else if e.Status == model.EventStatusPublished {
		verificationStatus = "UNVERIFIED"
		isVerified = false
	} else if e.Status == model.EventStatusDraft {
		verificationStatus = "DRAFT"
		isVerified = false
	}

	dto := EventDTO{
		ID:                   e.ID,
		Title:                e.Title,
		Description:          e.Description,
		BannerURL:            e.BannerURL,
		SeatLayoutURL:        e.SeatLayoutURL,
		Status:               e.Status,
		Scale:                scale,
		Category:             category,
		ComplianceChecklist:  e.ComplianceChecklist,
		PromotionBannerURL:   e.PromotionBannerURL,
		PromotionDescription: e.PromotionDescription,
		PromotionStatus:      e.PromotionStatus,
		AdminReviewChecklist: e.AdminReviewChecklist,
		IsVerified:           isVerified,
		VerificationStatus:   verificationStatus,
		VenueID:              e.VenueID,
		StartAt:              e.StartAt,
		EndAt:                e.EndAt,
		CreatedAt:            e.CreatedAt,
		UpdatedAt:            e.UpdatedAt,
	}
	if e.Venue != nil {
		v := mapVenueDTO(e.Venue)
		dto.Venue = &v
	}
	return dto
}

func mapEventDTOs(events []model.Event) []EventDTO {
	res := make([]EventDTO, len(events))
	for i := range events {
		res[i] = mapEventDTO(&events[i])
	}
	return res
}

// SeatMapDTO matches OpenAPI SeatMap schema
type SeatMapDTO struct {
	ID        string  `json:"id"`
	EventID   string  `json:"eventId"`
	LayoutURL *string `json:"layoutUrl"`
	Rows      int     `json:"rows"`
	Cols      int     `json:"cols"`
	CreatedAt time.Time `json:"createdAt"`
}

func mapSeatMapDTO(sm *model.SeatMap, eventID string) SeatMapDTO {
	return SeatMapDTO{
		ID:        sm.ID,
		EventID:   eventID,
		LayoutURL: sm.LayoutURL,
		Rows:      sm.RowCount,
		Cols:      sm.ColCount,
		CreatedAt: sm.CreatedAt,
	}
}

func mapSeatMapDTOs(seatMaps []model.SeatMap, eventID string) []SeatMapDTO {
	res := make([]SeatMapDTO, len(seatMaps))
	for i := range seatMaps {
		res[i] = mapSeatMapDTO(&seatMaps[i], eventID)
	}
	return res
}

// SeatDTO matches OpenAPI Seat schema
type SeatDTO struct {
	ID               string  `json:"id"`
	SeatMapID        string  `json:"seatMapId"`
	TicketCategoryID string  `json:"ticketCategoryId,omitempty"`
	Row              string  `json:"row"`
	Number           int     `json:"number"`
	Category         string  `json:"category"`
	Status           string  `json:"status"`
	Price            float64 `json:"price"`
}

func mapSeatDTO(s *model.Seat) SeatDTO {
	dto := SeatDTO{
		ID:               s.ID,
		SeatMapID:        s.SeatMapID,
		TicketCategoryID: s.TicketCategoryID,
		Row:              s.RowLabel,
		Number:           s.SeatNumber,
		Status:           s.Status,
	}
	if s.TicketCategory != nil {
		dto.Category = s.TicketCategory.Name
		dto.Price = s.TicketCategory.Price
	}
	return dto
}

func mapSeatDTOs(seats []model.Seat) []SeatDTO {
	res := make([]SeatDTO, len(seats))
	for i := range seats {
		res[i] = mapSeatDTO(&seats[i])
	}
	return res
}

// TicketHoldDTO matches OpenAPI TicketHold schema
type TicketHoldDTO struct {
	ID               string    `json:"id"`
	ScheduleID       string    `json:"scheduleId"`
	SeatID           *string   `json:"seatId"`
	TicketCategoryID string    `json:"ticketCategoryId"`
	UserID           string    `json:"userId"`
	Status           string    `json:"status"`
	ExpiresAt        time.Time `json:"expiresAt"`
	CreatedAt        time.Time `json:"createdAt"`
}

func mapTicketHoldDTO(h *model.TicketHold) TicketHoldDTO {
	return TicketHoldDTO{
		ID:               h.ID,
		ScheduleID:       h.ScheduleID,
		SeatID:           h.SeatID,
		TicketCategoryID: h.TicketCategoryID,
		UserID:           h.UserID,
		Status:           h.Status,
		ExpiresAt:        h.ExpiresAt,
		CreatedAt:        h.CreatedAt,
	}
}

// OrderItemDTO matches OpenAPI OrderItem schema
type OrderItemDTO struct {
	ID               string  `json:"id"`
	OrderID          string  `json:"orderId"`
	TicketCategoryID string  `json:"ticketCategoryId"`
	SeatID           *string `json:"seatId"`
	Price            float64 `json:"price"`
}

func mapOrderItemDTO(oi *model.OrderItem) OrderItemDTO {
	return OrderItemDTO{
		ID:               oi.ID,
		OrderID:          oi.OrderID,
		TicketCategoryID: oi.TicketCategoryID,
		SeatID:           oi.SeatID,
		Price:            oi.Price,
	}
}

func mapOrderItemDTOs(items []model.OrderItem) []OrderItemDTO {
	res := make([]OrderItemDTO, len(items))
	for i := range items {
		res[i] = mapOrderItemDTO(&items[i])
	}
	return res
}

// OrderDTO matches OpenAPI Order schema
type OrderDTO struct {
	ID          string         `json:"id"`
	UserID      string         `json:"userId"`
	Status      string         `json:"status"`
	TotalAmount float64        `json:"totalAmount"`
	ExpiresAt   time.Time      `json:"expiresAt"`
	Items       []OrderItemDTO `json:"items"`
	CreatedAt   time.Time      `json:"createdAt"`
}

func mapOrderDTO(o *model.Order) OrderDTO {
	return OrderDTO{
		ID:          o.ID,
		UserID:      o.UserID,
		Status:      o.Status,
		TotalAmount: o.TotalAmount,
		ExpiresAt:   o.ExpiresAt,
		Items:       mapOrderItemDTOs(o.Items),
		CreatedAt:   o.CreatedAt,
	}
}

// TicketDTO matches OpenAPI Ticket schema
type TicketDTO struct {
	ID               string     `json:"id"`
	OrderID          string     `json:"orderId"`
	TicketCode       string     `json:"ticketCode"`
	BarcodeType      string     `json:"barcodeType"`
	DynamicQRToken   *string    `json:"dynamicQrToken"`
	ExpiresAt        *time.Time `json:"expiresAt"`
	Status           string     `json:"status"`
	HolderName       string     `json:"holderName"`
	HolderEmail      string     `json:"holderEmail"`
	HolderNIK        *string    `json:"holderNik,omitempty"`
	HolderPhone      *string    `json:"holderPhone,omitempty"`
	EmergencyContact *string    `json:"emergencyContact,omitempty"`
	Price            float64    `json:"price"`
	IsRefundable     bool       `json:"isRefundable"`
	WhatsIncluded    *string    `json:"whatsIncluded,omitempty"`
	SeatID           *string    `json:"seatId"`
	TicketCategoryID string     `json:"ticketCategoryId"`
	CreatedAt        time.Time  `json:"createdAt"`
	// Rich Metadata
	EventID          string     `json:"eventId,omitempty"`
	EventTitle       string     `json:"eventTitle,omitempty"`
	EventBannerURL   *string    `json:"eventBannerUrl,omitempty"`
	VenueName        string     `json:"venueName,omitempty"`
	VenueAddress     string     `json:"venueAddress,omitempty"`
	EventStartAt     *time.Time `json:"eventStartAt,omitempty"`
	EventEndAt       *time.Time `json:"eventEndAt,omitempty"`
	CategoryName     string     `json:"categoryName,omitempty"`
	CategoryColor    string     `json:"categoryColor,omitempty"`
	CategoryPosture  string     `json:"categoryPosture,omitempty"`
	SeatLabel        string     `json:"seatLabel,omitempty"`
	OrganizerID      string     `json:"organizerId,omitempty"`
	OrganizerName    string     `json:"organizerName,omitempty"`
	OrganizerLogoURL *string    `json:"organizerLogoUrl,omitempty"`
	OrganizerPhone   *string    `json:"organizerPhone,omitempty"`
	OrganizerRating  float64    `json:"organizerRating,omitempty"`
}

func mapTicketDTO(t *model.Ticket) TicketDTO {
	categoryName := t.CategoryName
	categoryColor := "blue"
	categoryPosture := "DUDUK"

	if t.CategoryDesc != "" {
		parts := strings.Split(t.CategoryDesc, "|")
		if len(parts) >= 2 && parts[1] != "" {
			categoryPosture = strings.ToUpper(strings.TrimSpace(parts[1]))
		}
		if len(parts) >= 3 && parts[2] != "" {
			categoryColor = strings.ToLower(strings.TrimSpace(parts[2]))
		}
	}

	seatLabel := "Festival Standing"
	if t.SeatRow != nil && t.SeatNumber != nil {
		seatLabel = fmt.Sprintf("Row %s - Seat %d", *t.SeatRow, *t.SeatNumber)
	} else if categoryPosture == "BERDIRI" {
		seatLabel = "Free Standing (Festival Pit)"
	}

	orgRating := t.OrganizerRating
	if orgRating == 0 {
		orgRating = 4.9
	}

	return TicketDTO{
		ID:               t.ID,
		OrderID:          t.OrderID,
		TicketCode:       t.TicketCode,
		BarcodeType:      t.BarcodeType,
		DynamicQRToken:   t.DynamicQRToken,
		ExpiresAt:        t.ExpiresAt,
		Status:           t.Status,
		HolderName:       t.HolderName,
		HolderEmail:      t.HolderEmail,
		HolderNIK:        t.HolderNIK,
		HolderPhone:      t.HolderPhone,
		EmergencyContact: t.EmergencyContact,
		Price:            t.Price,
		IsRefundable:     t.IsRefundable,
		WhatsIncluded:    t.WhatsIncluded,
		SeatID:           t.SeatID,
		TicketCategoryID: t.TicketCategoryID,
		CreatedAt:        t.CreatedAt,
		EventID:          t.EventID,
		EventTitle:       t.EventTitle,
		EventBannerURL:   t.EventBannerURL,
		VenueName:        t.VenueName,
		VenueAddress:     t.VenueAddress,
		EventStartAt:     t.EventStartAt,
		EventEndAt:       t.EventEndAt,
		CategoryName:     categoryName,
		CategoryColor:    categoryColor,
		CategoryPosture:  categoryPosture,
		SeatLabel:        seatLabel,
		OrganizerID:      t.OrganizerID,
		OrganizerName:    t.OrganizerName,
		OrganizerLogoURL: t.OrganizerLogoURL,
		OrganizerPhone:   t.OrganizerPhone,
		OrganizerRating:  orgRating,
	}
}

func mapTicketDTOs(tickets []model.Ticket) []TicketDTO {
	res := make([]TicketDTO, len(tickets))
	for i := range tickets {
		res[i] = mapTicketDTO(&tickets[i])
	}
	return res
}

// PaymentDTO matches OpenAPI Payment schema
type PaymentDTO struct {
	ID            string     `json:"id"`
	OrderID       string     `json:"orderId"`
	PaymentMethod string     `json:"paymentMethod"`
	Amount        float64    `json:"amount"`
	Status        string     `json:"status"`
	TransactionID *string    `json:"transactionId"`
	PaidAt        *time.Time `json:"paidAt"`
	CreatedAt     time.Time  `json:"createdAt"`
	SnapToken     *string    `json:"snapToken,omitempty"`
	RedirectURL   *string    `json:"redirectUrl,omitempty"`
}

func mapPaymentDTO(p *model.Payment) PaymentDTO {
	return PaymentDTO{
		ID:            p.ID,
		OrderID:       p.OrderID,
		PaymentMethod: p.PaymentMethod,
		Amount:        p.Amount,
		Status:        p.Status,
		TransactionID: p.TransactionID,
		PaidAt:        p.PaidAt,
		CreatedAt:     p.CreatedAt,
		SnapToken:     p.SnapToken,
		RedirectURL:   p.RedirectURL,
	}
}

// EventScheduleDTO matches OpenAPI EventSchedule schema
type EventScheduleDTO struct {
	ID        string    `json:"id"`
	EventID   string    `json:"eventId"`
	Name      string    `json:"name"`
	StartTime time.Time `json:"startTime"`
	EndTime   time.Time `json:"endTime"`
	Status    string    `json:"status"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

func mapEventScheduleDTO(es *model.EventSchedule) EventScheduleDTO {
	return EventScheduleDTO{
		ID:        es.ID,
		EventID:   es.EventID,
		Name:      es.Name,
		StartTime: es.StartTime,
		EndTime:   es.EndTime,
		Status:    es.Status,
		CreatedAt: es.CreatedAt,
		UpdatedAt: es.UpdatedAt,
	}
}

func mapEventScheduleDTOs(schedules []model.EventSchedule) []EventScheduleDTO {
	res := make([]EventScheduleDTO, len(schedules))
	for i := range schedules {
		res[i] = mapEventScheduleDTO(&schedules[i])
	}
	return res
}

type AttendeeDTO struct {
	TicketID         string     `json:"ticketId"`
	TicketCode       string     `json:"ticketCode"`
	OrderID          string     `json:"orderId"`
	HolderName       string     `json:"holderName"`
	HolderNIK        *string    `json:"holderNIK,omitempty"`
	HolderEmail      string     `json:"holderEmail"`
	HolderPhone      *string    `json:"holderPhone,omitempty"`
	EmergencyContact *string    `json:"emergencyContact,omitempty"`
	Status           string     `json:"status"`
	Price            float64    `json:"price"`
	IsRefundable     bool       `json:"isRefundable"`
	WhatsIncluded    *string    `json:"whatsIncluded,omitempty"`
	PurchasedAt      time.Time  `json:"purchasedAt"`
	ValidatedAt      *time.Time `json:"validatedAt,omitempty"`
	ScannedBy        *string    `json:"scannedBy,omitempty"`
	GateName         *string    `json:"gateName,omitempty"`
	SessionName      *string    `json:"sessionName,omitempty"`
	CategoryName     string     `json:"categoryName,omitempty"`
	SeatLabel        string     `json:"seatLabel,omitempty"`
}

func mapAttendeeDTO(t *model.Ticket) AttendeeDTO {
	catName := t.CategoryName
	if catName == "" {
		catName = "General / Regular"
	}
	seatLabel := "Festival Standing"
	if t.SeatRow != nil && t.SeatNumber != nil {
		seatLabel = fmt.Sprintf("Row %s - Seat %d", *t.SeatRow, *t.SeatNumber)
	}
	return AttendeeDTO{
		TicketID:         t.ID,
		TicketCode:       t.TicketCode,
		OrderID:          t.OrderID,
		HolderName:       t.HolderName,
		HolderNIK:        t.HolderNIK,
		HolderEmail:      t.HolderEmail,
		HolderPhone:      t.HolderPhone,
		EmergencyContact: t.EmergencyContact,
		Status:           t.Status,
		Price:            t.Price,
		IsRefundable:     t.IsRefundable,
		WhatsIncluded:    t.WhatsIncluded,
		PurchasedAt:      t.CreatedAt,
		ValidatedAt:      t.UsedAt,
		ScannedBy:        t.ScannedBy,
		GateName:         t.GateName,
		SessionName:      t.SessionName,
		CategoryName:     catName,
		SeatLabel:        seatLabel,
	}
}

func mapAttendeeDTOs(tickets []model.Ticket) []AttendeeDTO {
	res := make([]AttendeeDTO, len(tickets))
	for i := range tickets {
		res[i] = mapAttendeeDTO(&tickets[i])
	}
	return res
}

// TicketCategoryDTO matches OpenAPI TicketCategory schema with rich UI details
type TicketCategoryDTO struct {
	ID            string    `json:"id"`
	EventID       string    `json:"eventId"`
	Name          string    `json:"name"`
	Description   *string   `json:"description"`
	Section       string    `json:"section"`
	Posture       string    `json:"posture"` // "DUDUK" or "BERDIRI"
	Color         string    `json:"color"`   // "amber", "pink", "purple", "blue", "yellow", "green"
	Perks         string    `json:"perks"`
	Price         float64   `json:"price"`
	Capacity      int       `json:"capacity"`
	Available     int       `json:"available"`
	IsRefundable  bool      `json:"isRefundable"`
	WhatsIncluded *string   `json:"whatsIncluded,omitempty"`
	SaleStartAt   time.Time `json:"saleStartAt"`
	SaleEndAt     time.Time `json:"saleEndAt"`
}

func mapTicketCategoryDTO(tc *model.TicketCategory) TicketCategoryDTO {
	section := "Main Area"
	posture := "DUDUK"
	color := "blue"
	perks := ""
	if tc.Description != nil {
		parts := strings.Split(*tc.Description, "|")
		if len(parts) >= 4 {
			section = parts[0]
			posture = parts[1]
			color = parts[2]
			perks = parts[3]
		} else {
			perks = *tc.Description
		}
	}

	return TicketCategoryDTO{
		ID:            tc.ID,
		EventID:       tc.EventID,
		Name:          tc.Name,
		Description:   tc.Description,
		Section:       section,
		Posture:       posture,
		Color:         color,
		Perks:         perks,
		Price:         tc.Price,
		Capacity:      tc.Capacity,
		Available:     tc.Available,
		IsRefundable:  tc.IsRefundable,
		WhatsIncluded: tc.WhatsIncluded,
		SaleStartAt:   tc.SaleStartAt,
		SaleEndAt:     tc.SaleEndAt,
	}
}

func mapTicketCategoryDTOs(categories []model.TicketCategory) []TicketCategoryDTO {
	res := make([]TicketCategoryDTO, len(categories))
	for i := range categories {
		res[i] = mapTicketCategoryDTO(&categories[i])
	}
	return res
}

