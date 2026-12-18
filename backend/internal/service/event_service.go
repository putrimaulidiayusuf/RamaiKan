package service

import (
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/repository"
)

var (
	ErrNotAnOrganizer      = errors.New("user is not associated with any organizer")
	ErrInvalidDates        = errors.New("event start time must be before end time")
	ErrVenueNotFound       = errors.New("specified venue does not exist or belong to this tenant")
	ErrEventNotFound       = errors.New("event not found or access denied")
	ErrInvalidStatus       = errors.New("invalid status value")
	ErrInsufficientRevenue = errors.New("requested payout amount exceeds available event revenue")
	ErrCategoryHasTickets  = errors.New("cannot delete ticket category because tickets have already been sold")
)

type CreatePayoutRequest struct {
	EventID            string  `json:"eventId" binding:"required,uuid"`
	Amount             float64 `json:"amount" binding:"required,gte=100000"`
	DestinationBank    string  `json:"destinationBank" binding:"required"`
	DestinationAccount string  `json:"destinationAccount" binding:"required"`
}

type PayoutResponse struct {
	PayoutID    string    `json:"payoutId"`
	Status      string    `json:"status"`
	Amount      float64   `json:"amount"`
	RequestedAt time.Time `json:"requestedAt"`
}

// CreateEventRequest holds payload for creating an event.
type CreateEventRequest struct {
	Title               string    `json:"title" binding:"required"`
	Description         *string   `json:"description"`
	BannerURL           *string   `json:"bannerUrl"`
	SeatLayoutURL       *string   `json:"seatLayoutUrl"`
	VenueID             string    `json:"venueId" binding:"required,uuid"`
	Scale               string    `json:"scale"`
	Category            string    `json:"category"`
	ComplianceChecklist *string   `json:"complianceChecklist"`
	BarcodeType         string    `json:"barcodeType"`
	StartAt             time.Time `json:"startAt" binding:"required"`
	EndAt               time.Time `json:"endAt" binding:"required"`
	Status              string    `json:"status" binding:"omitempty,oneof=DRAFT PENDING_REVIEW PUBLISHED"`
}

// UpdateEventRequest holds payload for updating event details.
type UpdateEventRequest struct {
	Title               *string    `json:"title"`
	Description         *string    `json:"description"`
	BannerURL           *string    `json:"bannerUrl"`
	SeatLayoutURL       *string    `json:"seatLayoutUrl"`
	VenueID             *string    `json:"venueId"`
	Scale               *string    `json:"scale"`
	Category            *string    `json:"category"`
	ComplianceChecklist *string    `json:"complianceChecklist"`
	BarcodeType         *string    `json:"barcodeType"`
	StartAt             *time.Time `json:"startAt"`
	EndAt               *time.Time `json:"endAt"`
	Status              *string    `json:"status" binding:"omitempty,oneof=DRAFT PENDING_REVIEW PUBLISHED CANCELLED COMPLETED"`
}

type SubmitPromotionRequest struct {
	BannerURL   string `json:"bannerUrl" binding:"required"`
	Description string `json:"description" binding:"required,max=1000"`
}

type CreateTicketCategoryRequest struct {
	Name          string     `json:"name" binding:"required"`
	Description   *string    `json:"description"`
	Price         *float64   `json:"price" binding:"required,gte=0"`
	Capacity      int        `json:"capacity"`
	Quota         int        `json:"quota"`
	IsRefundable  *bool      `json:"isRefundable"`
	WhatsIncluded *string    `json:"whatsIncluded"`
	SaleStartAt   *time.Time `json:"saleStartAt"`
	SaleEndAt     *time.Time `json:"saleEndAt"`
}

type UpdateTicketCategoryRequest struct {
	Name          *string    `json:"name"`
	Description   *string    `json:"description"`
	Price         *float64   `json:"price" binding:"omitempty,gte=0"`
	Capacity      *int       `json:"capacity"`
	Quota         *int       `json:"quota"`
	IsRefundable  *bool      `json:"isRefundable"`
	WhatsIncluded *string    `json:"whatsIncluded"`
	SaleStartAt   *time.Time `json:"saleStartAt"`
	SaleEndAt     *time.Time `json:"saleEndAt"`
}

type CreateEventScheduleRequest struct {
	Name      string    `json:"name" binding:"required"`
	StartTime time.Time `json:"startTime" binding:"required"`
	EndTime   time.Time `json:"endTime" binding:"required"`
}

type UpdateEventScheduleRequest struct {
	Name      *string    `json:"name"`
	StartTime *time.Time `json:"startTime"`
	EndTime   *time.Time `json:"endTime"`
	Status    *string    `json:"status" binding:"omitempty,oneof=ACTIVE INACTIVE"`
}

// EventService defines business logic operations on events.
type EventService interface {
	CreateEvent(userID string, req *CreateEventRequest) (*model.Event, error)
	ListEvents(userID string, page, limit int) ([]model.Event, int64, error)
	GetEvent(userID string, id string) (*model.Event, error)
	UpdateEvent(userID string, id string, req *UpdateEventRequest) (*model.Event, error)
	DeleteEvent(userID string, id string) error
	ListPublicEvents(page, limit int) ([]model.Event, int64, error)
	GetPublicEvent(id string) (*model.Event, error)
	GetEventSchedules(eventID string) ([]model.EventSchedule, error)
	GetEventCategories(eventID string) ([]model.TicketCategory, error)
	GetSalesReport(userID string, eventID string) (totalSales float64, ticketsSold int, targetCapacity int, err error)
	GetAttendees(userID string, eventID string, page, limit int) ([]model.Ticket, int64, error)
	GetAnalytics(userID string, eventID string) (ticketsSold int, checkInCount int, vendorGross float64, err error)
	CreatePayout(userID string, req *CreatePayoutRequest) (*model.EventPayout, error)
	ListPayouts(userID string, page, limit int) ([]model.EventPayout, int64, error)

	// Ticket category configuration
	CreateTicketCategory(userID string, eventID string, req *CreateTicketCategoryRequest) (*model.TicketCategory, error)
	ListTicketCategories(userID string, eventID string) ([]model.TicketCategory, error)
	UpdateTicketCategory(userID string, eventID string, categoryID string, req *UpdateTicketCategoryRequest) (*model.TicketCategory, error)
	DeleteTicketCategory(userID string, eventID string, categoryID string) error

	// Event schedule configuration
	CreateEventSchedule(userID string, eventID string, req *CreateEventScheduleRequest) (*model.EventSchedule, error)
	ListEventSchedules(userID string, eventID string) ([]model.EventSchedule, error)
	UpdateEventSchedule(userID string, eventID string, scheduleID string, req *UpdateEventScheduleRequest) (*model.EventSchedule, error)
	DeleteEventSchedule(userID string, eventID string, scheduleID string) error

	// Event Review & Promotion
	RequestEventReview(userID string, eventID string) (*model.Event, error)
	SubmitEventPromotion(userID string, eventID string, req *SubmitPromotionRequest) (*model.Event, error)
	SetEntitlementService(entitlementSvc EntitlementService)
}

type eventService struct {
	eventRepo          repository.EventRepository
	organizerRepo      repository.OrganizerRepository
	eventScheduleRepo  repository.EventScheduleRepository
	ticketCategoryRepo repository.TicketCategoryRepository
	payoutRepo         repository.PayoutRepository
	gateRepo           repository.GateRepository
	entitlementSvc     EntitlementService
}

func (s *eventService) SetEntitlementService(entitlementSvc EntitlementService) {
	s.entitlementSvc = entitlementSvc
}

// NewEventService creates a new EventService instance.
func NewEventService(
	eventRepo repository.EventRepository,
	organizerRepo repository.OrganizerRepository,
	eventScheduleRepo repository.EventScheduleRepository,
	ticketCategoryRepo repository.TicketCategoryRepository,
	payoutRepo repository.PayoutRepository,
	gateRepo repository.GateRepository,
) EventService {
	return &eventService{
		eventRepo:          eventRepo,
		organizerRepo:      organizerRepo,
		eventScheduleRepo:  eventScheduleRepo,
		ticketCategoryRepo: ticketCategoryRepo,
		payoutRepo:         payoutRepo,
		gateRepo:           gateRepo,
	}
}

// resolveOrganizerContext looks up the organizer linked to a user.
func (s *eventService) resolveOrganizerContext(userID string) (*model.Organizer, error) {
	orgContext, err := s.organizerRepo.FindContextByUserID(userID)
	if err != nil {
		return nil, fmt.Errorf("failed to check organizer context: %w", err)
	}
	if orgContext == nil {
		return nil, ErrNotAnOrganizer
	}
	return orgContext, nil
}

// CreateEvent validates inputs and persists a new event.
func (s *eventService) CreateEvent(userID string, req *CreateEventRequest) (*model.Event, error) {
	org, err := s.resolveOrganizerContext(userID)
	if err != nil {
		return nil, err
	}

	// 0. Entitlement & Subscription Limit check
	if s.entitlementSvc != nil {
		if err := s.entitlementSvc.CheckOrganizerLimit(userID, "events", 1); err != nil {
			return nil, err
		}
	}

	// 1. Date validation
	if req.StartAt.After(req.EndAt) || req.StartAt.Equal(req.EndAt) {
		return nil, ErrInvalidDates
	}

	// 2. Venue validation
	exists, err := s.eventRepo.CheckVenueExists(req.VenueID, org.TenantID)
	if err != nil {
		return nil, fmt.Errorf("failed to verify venue: %w", err)
	}
	if !exists {
		return nil, ErrVenueNotFound
	}

	// 3. Default status
	status := model.EventStatusDraft
	if req.Status != "" {
		status = req.Status
	}

	scale := "LARGE_COMMERCIAL"
	if req.Scale != "" {
		scale = req.Scale
	}
	category := "CONCERT_MUSIC"
	if req.Category != "" {
		category = req.Category
	}

	barcodeType := "DYNAMIC"
	if req.BarcodeType != "" {
		barcodeType = strings.ToUpper(strings.TrimSpace(req.BarcodeType))
	}
	if barcodeType != "STATIC" && barcodeType != "DYNAMIC" && barcodeType != "BOTH" {
		barcodeType = "DYNAMIC"
	}

	if s.entitlementSvc != nil {
		if err := s.entitlementSvc.CheckOrganizerBarcodeType(userID, barcodeType); err != nil {
			return nil, err
		}
	}

	event := &model.Event{
		ID:                  uuid.New().String(),
		TenantID:            org.TenantID,
		OrganizerID:         org.ID,
		VenueID:             req.VenueID,
		SeatLayoutURL:       req.SeatLayoutURL,
		Title:               req.Title,
		Description:         req.Description,
		BannerURL:           req.BannerURL,
		Scale:               scale,
		Category:            category,
		BarcodeType:         barcodeType,
		ComplianceChecklist: req.ComplianceChecklist,
		StartAt:             req.StartAt,
		EndAt:               req.EndAt,
		Status:              status,
	}

	if err := s.eventRepo.Create(event); err != nil {
		return nil, fmt.Errorf("failed to create event: %w", err)
	}

	// Automatically create a default primary event schedule matching the event start/end times
	defaultSched := &model.EventSchedule{
		ID:        uuid.New().String(),
		EventID:   event.ID,
		Name:      "Sesi Utama",
		StartTime: req.StartAt,
		EndTime:   req.EndAt,
		Status:    "ACTIVE",
	}
	_ = s.eventScheduleRepo.Create(defaultSched)

	return event, nil
}

// ListEvents retrieves paginated events owned by the organizer.
func (s *eventService) ListEvents(userID string, page, limit int) ([]model.Event, int64, error) {
	org, err := s.resolveOrganizerContext(userID)
	if err != nil {
		return nil, 0, err
	}
	return s.eventRepo.FindAllByOrganizer(org.TenantID, org.ID, page, limit)
}

// verifyEventOwnership verifies that an event exists and is owned by the organizer.
func (s *eventService) verifyEventOwnership(userID, eventID string) error {
	org, err := s.resolveOrganizerContext(userID)
	if err != nil {
		return err
	}

	event, err := s.eventRepo.FindByID(eventID, org.TenantID)
	if err != nil || event == nil {
		return ErrEventNotFound
	}

	if event.OrganizerID != org.ID {
		return ErrEventNotFound
	}

	return nil
}

// GetEvent retrieves an event belonging to the organizer.
func (s *eventService) GetEvent(userID string, id string) (*model.Event, error) {
	org, err := s.resolveOrganizerContext(userID)
	if err != nil {
		return nil, err
	}

	event, err := s.eventRepo.FindByID(id, org.TenantID)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch event: %w", err)
	}
	if event == nil {
		return nil, ErrEventNotFound
	}

	if event.OrganizerID != org.ID {
		return nil, ErrEventNotFound
	}

	return event, nil
}

// UpdateEvent modifies fields of an event if permitted.
func (s *eventService) UpdateEvent(userID string, id string, req *UpdateEventRequest) (*model.Event, error) {
	event, err := s.GetEvent(userID, id)
	if err != nil {
		return nil, err
	}

	if req.Title != nil {
		event.Title = *req.Title
	}
	if req.Description != nil {
		event.Description = req.Description
	}
	if req.BannerURL != nil {
		event.BannerURL = req.BannerURL
	}
	if req.SeatLayoutURL != nil {
		event.SeatLayoutURL = req.SeatLayoutURL
	}
	if req.StartAt != nil {
		event.StartAt = *req.StartAt
	}
	if req.EndAt != nil {
		event.EndAt = *req.EndAt
	}
	if event.StartAt.After(event.EndAt) || event.StartAt.Equal(event.EndAt) {
		return nil, ErrInvalidDates
	}

	if req.VenueID != nil && *req.VenueID != "" {
		exists, err := s.eventRepo.CheckVenueExists(*req.VenueID, event.TenantID)
		if err != nil {
			return nil, fmt.Errorf("failed to verify venue: %w", err)
		}
		if !exists {
			return nil, ErrVenueNotFound
		}
		event.VenueID = *req.VenueID
	}
	if req.Scale != nil && *req.Scale != "" {
		event.Scale = *req.Scale
	}
	if req.Category != nil && *req.Category != "" {
		event.Category = *req.Category
	}
	if req.ComplianceChecklist != nil {
		event.ComplianceChecklist = req.ComplianceChecklist
	}

	if req.Status != nil {
		switch *req.Status {
		case model.EventStatusDraft, model.EventStatusPendingReview, model.EventStatusPublished, model.EventStatusCancelled, model.EventStatusCompleted:
			if *req.Status == model.EventStatusPendingReview {
				pendingReviewStr := `["PENDING_REVIEW"]`
				event.AdminReviewChecklist = &pendingReviewStr
			}
			if event.Status == model.EventStatusPendingReview && *req.Status == model.EventStatusPublished {
				if event.AdminReviewChecklist == nil || *event.AdminReviewChecklist == "" || *event.AdminReviewChecklist == "[]" {
					pendingReviewStr := `["PENDING_REVIEW"]`
					event.AdminReviewChecklist = &pendingReviewStr
				}
			}
			event.Status = *req.Status
		default:
			return nil, ErrInvalidStatus
		}
	}

	if req.BarcodeType != nil && *req.BarcodeType != "" {
		bt := strings.ToUpper(strings.TrimSpace(*req.BarcodeType))
		if bt == "STATIC" || bt == "DYNAMIC" || bt == "BOTH" {
			if s.entitlementSvc != nil {
				if err := s.entitlementSvc.CheckOrganizerBarcodeType(userID, bt); err != nil {
					return nil, err
				}
			}
			event.BarcodeType = bt
		}
	}

	if err := s.eventRepo.Update(event); err != nil {
		return nil, fmt.Errorf("failed to update event: %w", err)
	}

	return event, nil
}

// ListPublicEvents returns all published events for visitors.
func (s *eventService) ListPublicEvents(page, limit int) ([]model.Event, int64, error) {
	return s.eventRepo.FindAllPublic(page, limit)
}

// GetPublicEvent returns details of a published event for visitors.
func (s *eventService) GetPublicEvent(id string) (*model.Event, error) {
	event, err := s.eventRepo.FindPublicByID(id)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch event: %w", err)
	}
	if event == nil {
		return nil, ErrEventNotFound
	}
	return event, nil
}

// GetEventSchedules retrieves schedules for a specific event.
// If a published event has no schedule rows yet, a default "Sesi Utama" schedule is created so ticket holds work immediately.
func (s *eventService) GetEventSchedules(eventID string) ([]model.EventSchedule, error) {
	event, err := s.eventRepo.FindPublicByID(eventID)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch event: %w", err)
	}
	if event == nil {
		return nil, ErrEventNotFound
	}

	schedules, err := s.eventScheduleRepo.FindAllByEventID(eventID)
	if err != nil {
		return nil, err
	}
	if len(schedules) == 0 && event.Status == model.EventStatusPublished {
		start := event.StartAt
		end := event.EndAt
		if start.IsZero() {
			start = time.Now().Add(24 * time.Hour)
		}
		if end.IsZero() || !end.After(start) {
			end = start.Add(6 * time.Hour)
		}
		defaultSched := &model.EventSchedule{
			ID:        uuid.New().String(),
			EventID:   event.ID,
			Name:      "Sesi Utama",
			StartTime: start,
			EndTime:   end,
			Status:    "ACTIVE",
		}
		if createErr := s.eventScheduleRepo.Create(defaultSched); createErr == nil {
			return []model.EventSchedule{*defaultSched}, nil
		}
	}
	return schedules, nil
}

// GetEventCategories retrieves ticket pricing categories for an event.
func (s *eventService) GetEventCategories(eventID string) ([]model.TicketCategory, error) {
	event, err := s.eventRepo.FindPublicByID(eventID)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch event: %w", err)
	}
	if event == nil {
		return nil, ErrEventNotFound
	}
	return s.ticketCategoryRepo.FindByEventID(eventID)
}

// GetSalesReport retrieves the sales summary for an organizer event.
func (s *eventService) GetSalesReport(userID string, eventID string) (totalSales float64, ticketsSold int, targetCapacity int, err error) {
	if err = s.verifyEventOwnership(userID, eventID); err != nil {
		return
	}
	return s.eventRepo.GetSalesReport(eventID)
}

// GetAttendees retrieves the paginated attendees list for an event.
func (s *eventService) GetAttendees(userID string, eventID string, page, limit int) ([]model.Ticket, int64, error) {
	if err := s.verifyEventOwnership(userID, eventID); err != nil {
		return nil, 0, err
	}
	return s.eventRepo.GetAttendees(eventID, page, limit)
}

// GetAnalytics retrieves the real-time event analytics.
func (s *eventService) GetAnalytics(userID string, eventID string) (ticketsSold int, checkInCount int, vendorGross float64, err error) {
	if err = s.verifyEventOwnership(userID, eventID); err != nil {
		return
	}
	return s.eventRepo.GetAnalytics(eventID)
}

// CreatePayout handles requesting a sales payout settlement persisted in DB with revenue checks.
func (s *eventService) CreatePayout(userID string, req *CreatePayoutRequest) (*model.EventPayout, error) {
	org, err := s.resolveOrganizerContext(userID)
	if err != nil {
		return nil, err
	}

	event, err := s.eventRepo.FindByID(req.EventID, org.TenantID)
	if err != nil || event == nil || event.OrganizerID != org.ID {
		return nil, ErrEventNotFound
	}

	// Calculate total sales
	totalSales, _, _, err := s.eventRepo.GetSalesReport(req.EventID)
	if err != nil {
		return nil, fmt.Errorf("failed to calculate event sales: %w", err)
	}

	// Calculate existing payouts (PENDING or APPROVED)
	totalExistingPayouts, err := s.payoutRepo.GetTotalPayoutsByEventID(req.EventID)
	if err != nil {
		return nil, fmt.Errorf("failed to check existing payouts: %w", err)
	}

	availableRevenue := totalSales - totalExistingPayouts
	if req.Amount > availableRevenue {
		return nil, fmt.Errorf("%w: requested amount (Rp%.2f) exceeds available event revenue (Rp%.2f)", ErrInsufficientRevenue, req.Amount, availableRevenue)
	}

	payout := &model.EventPayout{
		ID:                 uuid.New().String(),
		TenantID:           org.TenantID,
		OrganizerID:        org.ID,
		EventID:            req.EventID,
		Amount:             req.Amount,
		DestinationBank:    req.DestinationBank,
		DestinationAccount: req.DestinationAccount,
		Status:             model.PayoutStatusPending,
		RequestedAt:        time.Now(),
	}

	if err := s.payoutRepo.Create(payout); err != nil {
		return nil, fmt.Errorf("failed to persist payout request: %w", err)
	}

	return payout, nil
}

// ListPayouts lists all payout requests for the organizer.
func (s *eventService) ListPayouts(userID string, page, limit int) ([]model.EventPayout, int64, error) {
	org, err := s.resolveOrganizerContext(userID)
	if err != nil {
		return nil, 0, err
	}
	return s.payoutRepo.ListByOrganizerID(org.ID, page, limit)
}

// CreateTicketCategory allows an organizer to configure a ticket category tier.
func (s *eventService) CreateTicketCategory(userID string, eventID string, req *CreateTicketCategoryRequest) (*model.TicketCategory, error) {
	if err := s.verifyEventOwnership(userID, eventID); err != nil {
		return nil, err
	}

	saleStart := time.Now()
	if req.SaleStartAt != nil && !req.SaleStartAt.IsZero() {
		saleStart = *req.SaleStartAt
	}
	saleEnd := saleStart.Add(30 * 24 * time.Hour)
	if req.SaleEndAt != nil && !req.SaleEndAt.IsZero() {
		saleEnd = *req.SaleEndAt
	}

	if saleStart.After(saleEnd) {
		return nil, errors.New("sale start time must be before sale end time")
	}

	isRefundable := false
	if req.IsRefundable != nil {
		isRefundable = *req.IsRefundable
	}

	capacity := req.Capacity
	if capacity <= 0 && req.Quota > 0 {
		capacity = req.Quota
	}
	if capacity <= 0 {
		capacity = 100
	}

	if s.entitlementSvc != nil {
		existingCats, _ := s.ticketCategoryRepo.FindByEventID(eventID)
		totalCap := capacity
		for _, c := range existingCats {
			totalCap += c.Capacity
		}
		if err := s.entitlementSvc.CheckAttendeeLimit(userID, totalCap); err != nil {
			return nil, err
		}
	}

	// Validate against venue capacity if event has a venue
	org, _ := s.resolveOrganizerContext(userID)
	if org != nil {
		ev, _ := s.eventRepo.FindByID(eventID, org.TenantID)
		if ev != nil && ev.Venue != nil && ev.Venue.Capacity > 0 {
			existingCats, _ := s.ticketCategoryRepo.FindByEventID(eventID)
			totalCap := capacity
			for _, c := range existingCats {
				totalCap += c.Capacity
			}
			if totalCap > ev.Venue.Capacity {
				return nil, fmt.Errorf("total kuota tiket (%d) melebihi kapasitas venue %s (%d pax)", totalCap, ev.Venue.Name, ev.Venue.Capacity)
			}
		}
	}

	price := 0.0
	if req.Price != nil {
		price = *req.Price
	}

	cat := &model.TicketCategory{
		ID:            uuid.New().String(),
		EventID:       eventID,
		Name:          req.Name,
		Description:   req.Description,
		Price:         price,
		Capacity:      capacity,
		Available:     capacity,
		IsRefundable:  isRefundable,
		WhatsIncluded: req.WhatsIncluded,
		SaleStartAt:   saleStart,
		SaleEndAt:     saleEnd,
	}

	if err := s.ticketCategoryRepo.Create(cat); err != nil {
		return nil, fmt.Errorf("failed to create ticket category: %w", err)
	}
	return cat, nil
}

// ListTicketCategories allows an organizer to view ticket categories of their event (draft or published).
func (s *eventService) ListTicketCategories(userID string, eventID string) ([]model.TicketCategory, error) {
	if err := s.verifyEventOwnership(userID, eventID); err != nil {
		return nil, err
	}
	return s.ticketCategoryRepo.FindByEventID(eventID)
}

// UpdateTicketCategory allows an organizer to update pricing, quota, and sale periods.
func (s *eventService) UpdateTicketCategory(userID string, eventID string, categoryID string, req *UpdateTicketCategoryRequest) (*model.TicketCategory, error) {
	if err := s.verifyEventOwnership(userID, eventID); err != nil {
		return nil, err
	}
	cat, err := s.ticketCategoryRepo.FindByID(categoryID)
	if err != nil || cat == nil || cat.EventID != eventID {
		return nil, errors.New("ticket category not found")
	}

	if req.Name != nil {
		cat.Name = *req.Name
	}
	if req.Description != nil {
		cat.Description = req.Description
	}
	if req.Price != nil {
		cat.Price = *req.Price
	}
	if req.Capacity != nil && *req.Capacity > 0 {
		newCap := *req.Capacity
		if s.entitlementSvc != nil && newCap > cat.Capacity {
			existingCats, _ := s.ticketCategoryRepo.FindByEventID(eventID)
			totalCap := newCap
			for _, c := range existingCats {
				if c.ID != cat.ID {
					totalCap += c.Capacity
				}
			}
			if err := s.entitlementSvc.CheckAttendeeLimit(userID, totalCap); err != nil {
				return nil, err
			}
		}

		// Validate against venue capacity if event has a venue
		org, _ := s.resolveOrganizerContext(userID)
		if org != nil {
			ev, _ := s.eventRepo.FindByID(eventID, org.TenantID)
			if ev != nil && ev.Venue != nil && ev.Venue.Capacity > 0 {
				existingCats, _ := s.ticketCategoryRepo.FindByEventID(eventID)
				totalCap := newCap
				for _, c := range existingCats {
					if c.ID != cat.ID {
						totalCap += c.Capacity
					}
				}
				if totalCap > ev.Venue.Capacity {
					return nil, fmt.Errorf("total kuota tiket (%d) melebihi kapasitas venue %s (%d pax)", totalCap, ev.Venue.Name, ev.Venue.Capacity)
				}
			}
		}
		diff := newCap - cat.Capacity
		cat.Capacity = newCap
		cat.Available += diff
		if cat.Available < 0 {
			cat.Available = 0
		}
	} else if req.Quota != nil && *req.Quota > 0 {
		newCap := *req.Quota
		if s.entitlementSvc != nil && newCap > cat.Capacity {
			existingCats, _ := s.ticketCategoryRepo.FindByEventID(eventID)
			totalCap := newCap
			for _, c := range existingCats {
				if c.ID != cat.ID {
					totalCap += c.Capacity
				}
			}
			if err := s.entitlementSvc.CheckAttendeeLimit(userID, totalCap); err != nil {
				return nil, err
			}
		}
		diff := newCap - cat.Capacity
		cat.Capacity = newCap
		cat.Available += diff
		if cat.Available < 0 {
			cat.Available = 0
		}
	}
	if req.IsRefundable != nil {
		cat.IsRefundable = *req.IsRefundable
	}
	if req.WhatsIncluded != nil {
		cat.WhatsIncluded = req.WhatsIncluded
	}
	if req.SaleStartAt != nil {
		cat.SaleStartAt = *req.SaleStartAt
	}
	if req.SaleEndAt != nil {
		cat.SaleEndAt = *req.SaleEndAt
	}

	if err := s.ticketCategoryRepo.Update(cat); err != nil {
		return nil, fmt.Errorf("failed to update ticket category: %w", err)
	}
	return cat, nil
}

// DeleteTicketCategory allows an organizer to delete a category tier if no tickets were purchased.
func (s *eventService) DeleteTicketCategory(userID string, eventID string, categoryID string) error {
	if err := s.verifyEventOwnership(userID, eventID); err != nil {
		return err
	}
	cat, err := s.ticketCategoryRepo.FindByID(categoryID)
	if err != nil || cat == nil || cat.EventID != eventID {
		return errors.New("ticket category not found")
	}

	hasSold, err := s.ticketCategoryRepo.HasTicketsSold(categoryID)
	if err != nil {
		return fmt.Errorf("failed to check tickets sold: %w", err)
	}
	if hasSold {
		return ErrCategoryHasTickets
	}

	return s.ticketCategoryRepo.Delete(categoryID)
}

// CreateEventSchedule allows an organizer to configure a show schedule/slot.
func (s *eventService) CreateEventSchedule(userID string, eventID string, req *CreateEventScheduleRequest) (*model.EventSchedule, error) {
	if err := s.verifyEventOwnership(userID, eventID); err != nil {
		return nil, err
	}
	if req.StartTime.After(req.EndTime) {
		return nil, errors.New("schedule start time must be before end time")
	}

	sched := &model.EventSchedule{
		ID:        uuid.New().String(),
		EventID:   eventID,
		Name:      req.Name,
		StartTime: req.StartTime,
		EndTime:   req.EndTime,
		Status:    "ACTIVE",
	}

	if err := s.eventScheduleRepo.Create(sched); err != nil {
		return nil, fmt.Errorf("failed to create schedule: %w", err)
	}
	return sched, nil
}

// ListEventSchedules allows an organizer to view schedules of their event (draft or published).
func (s *eventService) ListEventSchedules(userID string, eventID string) ([]model.EventSchedule, error) {
	if err := s.verifyEventOwnership(userID, eventID); err != nil {
		return nil, err
	}
	return s.eventScheduleRepo.FindAllByEventID(eventID)
}

// UpdateEventSchedule allows an organizer to update an event schedule.
func (s *eventService) UpdateEventSchedule(userID string, eventID string, scheduleID string, req *UpdateEventScheduleRequest) (*model.EventSchedule, error) {
	if err := s.verifyEventOwnership(userID, eventID); err != nil {
		return nil, err
	}
	sched, err := s.eventScheduleRepo.FindByID(scheduleID)
	if err != nil || sched == nil || sched.EventID != eventID {
		return nil, errors.New("event schedule not found")
	}

	if req.Name != nil {
		sched.Name = *req.Name
	}
	if req.StartTime != nil {
		sched.StartTime = *req.StartTime
	}
	if req.EndTime != nil {
		sched.EndTime = *req.EndTime
	}
	if req.Status != nil {
		sched.Status = *req.Status
	}

	if err := s.eventScheduleRepo.Update(sched); err != nil {
		return nil, fmt.Errorf("failed to update schedule: %w", err)
	}
	return sched, nil
}

// DeleteEventSchedule allows an organizer to delete an event schedule.
func (s *eventService) DeleteEventSchedule(userID string, eventID string, scheduleID string) error {
	if err := s.verifyEventOwnership(userID, eventID); err != nil {
		return err
	}
	sched, err := s.eventScheduleRepo.FindByID(scheduleID)
	if err != nil || sched == nil || sched.EventID != eventID {
		return errors.New("event schedule not found")
	}
	return s.eventScheduleRepo.Delete(scheduleID)
}

// RequestEventReview submits an event to Superadmin for publication review.
func (s *eventService) RequestEventReview(userID string, eventID string) (*model.Event, error) {
	organizer, err := s.organizerRepo.FindContextByUserID(userID)
	if err != nil {
		return nil, fmt.Errorf("failed to find organizer: %w", err)
	}
	if organizer == nil {
		return nil, ErrEventNotFound
	}

	event, err := s.eventRepo.FindByID(eventID, organizer.TenantID)
	if err != nil {
		return nil, fmt.Errorf("failed to find event: %w", err)
	}
	if event == nil || event.OrganizerID != organizer.ID {
		return nil, ErrEventNotFound
	}

	// Validation checks for event review submission
	if event.VenueID == "" {
		return nil, errors.New("venue acara belum dipilih")
	}
	if event.BannerURL == nil || *event.BannerURL == "" {
		return nil, errors.New("banner/poster acara wajib diunggah")
	}
	if event.Description == nil || *event.Description == "" {
		return nil, errors.New("deskripsi acara belum diisi")
	}
	categories, err := s.ticketCategoryRepo.FindByEventID(eventID)
	if err != nil || len(categories) == 0 {
		return nil, errors.New("belum ada kategori tiket yang dikonfigurasi")
	}
	for _, cat := range categories {
		if cat.Capacity <= 0 {
			return nil, fmt.Errorf("kategori tiket '%s' memiliki kuota 0", cat.Name)
		}
	}
	schedules, err := s.eventScheduleRepo.FindAllByEventID(eventID)
	if err != nil || len(schedules) == 0 {
		return nil, errors.New("rundown jadwal panggung belum dikonfigurasi")
	}
	gates, err := s.gateRepo.FindGatesByEventID(eventID)
	if err != nil || len(gates) == 0 {
		return nil, errors.New("pintu akses masuk (scanner gate) belum didaftarkan")
	}
	if event.ComplianceChecklist == nil || *event.ComplianceChecklist == "" || *event.ComplianceChecklist == "{}" {
		return nil, errors.New("dokumen kepatuhan dan legalitas regulasi acara belum dilengkapi")
	}

	if event.Status != model.EventStatusPublished {
		event.Status = model.EventStatusPendingReview
	}
	pendingReviewStr := `["PENDING_REVIEW"]`
	event.AdminReviewChecklist = &pendingReviewStr

	if err := s.eventRepo.Update(event); err != nil {
		return nil, fmt.Errorf("failed to submit review: %w", err)
	}

	return event, nil
}

// SubmitEventPromotion submits promotion materials (3:4 photo and <= 1000 char description).
func (s *eventService) SubmitEventPromotion(userID string, eventID string, req *SubmitPromotionRequest) (*model.Event, error) {
	organizer, err := s.organizerRepo.FindContextByUserID(userID)
	if err != nil {
		return nil, fmt.Errorf("failed to find organizer: %w", err)
	}
	if organizer == nil {
		return nil, ErrEventNotFound
	}

	event, err := s.eventRepo.FindByID(eventID, organizer.TenantID)
	if err != nil {
		return nil, fmt.Errorf("failed to find event: %w", err)
	}
	if event == nil || event.OrganizerID != organizer.ID {
		return nil, ErrEventNotFound
	}

	event.PromotionBannerURL = &req.BannerURL
	event.PromotionDescription = &req.Description
	event.PromotionStatus = model.PromotionStatusRequested

	if err := s.eventRepo.Update(event); err != nil {
		return nil, fmt.Errorf("failed to submit promotion: %w", err)
	}

	return event, nil
}

// DeleteEvent allows an organizer to delete their own event and its dependent records.
func (s *eventService) DeleteEvent(userID string, id string) error {
	organizer, err := s.organizerRepo.FindContextByUserID(userID)
	if err != nil {
		return fmt.Errorf("failed to find organizer: %w", err)
	}
	if organizer == nil {
		return ErrEventNotFound
	}

	event, err := s.eventRepo.FindByID(id, organizer.TenantID)
	if err != nil {
		return fmt.Errorf("failed to find event: %w", err)
	}
	if event == nil || event.OrganizerID != organizer.ID {
		return ErrEventNotFound
	}

	return s.eventRepo.Delete(id, organizer.TenantID)
}

