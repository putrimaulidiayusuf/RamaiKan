package service

import (
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/repository"
)

var (
	ErrNotAnOrganizer = errors.New("user is not associated with any organizer")
	ErrInvalidDates   = errors.New("event start time must be before end time")
	ErrVenueNotFound  = errors.New("specified venue does not exist or belong to this tenant")
	ErrEventNotFound  = errors.New("event not found or access denied")
	ErrInvalidStatus  = errors.New("invalid status value")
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
	Title       string    `json:"title" binding:"required"`
	Description *string   `json:"description"`
	BannerURL   *string   `json:"bannerUrl" binding:"omitempty,uri"`
	VenueID     string    `json:"venueId" binding:"required,uuid"`
	StartAt     time.Time `json:"startAt" binding:"required"`
	EndAt       time.Time `json:"endAt" binding:"required"`
	Status      string    `json:"status" binding:"omitempty,oneof=DRAFT PUBLISHED"`
}

// UpdateEventRequest holds payload for updating event details.
type UpdateEventRequest struct {
	Title       *string    `json:"title"`
	Description *string    `json:"description"`
	BannerURL   *string    `json:"bannerUrl" binding:"omitempty,uri"`
	StartAt     *time.Time `json:"startAt"`
	EndAt       *time.Time `json:"endAt"`
	Status      *string    `json:"status" binding:"omitempty,oneof=DRAFT PUBLISHED CANCELLED COMPLETED"`
}

// EventService defines business logic operations on events.
type EventService interface {
	CreateEvent(userID string, req *CreateEventRequest) (*model.Event, error)
	ListEvents(userID string, page, limit int) ([]model.Event, int64, error)
	GetEvent(userID string, id string) (*model.Event, error)
	UpdateEvent(userID string, id string, req *UpdateEventRequest) (*model.Event, error)
	ListPublicEvents(page, limit int) ([]model.Event, int64, error)
	GetPublicEvent(id string) (*model.Event, error)
	GetEventSchedules(eventID string) ([]model.EventSchedule, error)
	GetEventCategories(eventID string) ([]model.TicketCategory, error)
	GetSalesReport(userID string, eventID string) (totalSales float64, ticketsSold int, targetCapacity int, err error)
	GetAttendees(userID string, eventID string, page, limit int) ([]model.Ticket, int64, error)
	GetAnalytics(userID string, eventID string) (ticketsSold int, checkInCount int, vendorGross float64, err error)
	CreatePayout(userID string, req *CreatePayoutRequest) (*PayoutResponse, error)
}

type eventService struct {
	eventRepo          repository.EventRepository
	organizerRepo      repository.OrganizerRepository
	eventScheduleRepo  repository.EventScheduleRepository
	ticketCategoryRepo repository.TicketCategoryRepository
}

// NewEventService creates a new EventService instance.
func NewEventService(
	eventRepo repository.EventRepository,
	organizerRepo repository.OrganizerRepository,
	eventScheduleRepo repository.EventScheduleRepository,
	ticketCategoryRepo repository.TicketCategoryRepository,
) EventService {
	return &eventService{
		eventRepo:          eventRepo,
		organizerRepo:      organizerRepo,
		eventScheduleRepo:  eventScheduleRepo,
		ticketCategoryRepo: ticketCategoryRepo,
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

	event := &model.Event{
		ID:          uuid.New().String(),
		TenantID:    org.TenantID,
		OrganizerID: org.ID,
		VenueID:     req.VenueID,
		Title:       req.Title,
		Description: req.Description,
		BannerURL:   req.BannerURL,
		StartAt:     req.StartAt,
		EndAt:       req.EndAt,
		Status:      status,
	}

	if err := s.eventRepo.Create(event); err != nil {
		return nil, fmt.Errorf("failed to save event: %w", err)
	}

	// Load full details (preloading venue)
	loaded, err := s.eventRepo.FindByID(event.ID, org.TenantID)
	if err != nil {
		return event, nil // Return basic info if reload fails
	}
	return loaded, nil
}

// ListEvents lists all events owned by the organizer.
func (s *eventService) ListEvents(userID string, page, limit int) ([]model.Event, int64, error) {
	org, err := s.resolveOrganizerContext(userID)
	if err != nil {
		return nil, 0, err
	}

	return s.eventRepo.FindAllByOrganizer(org.TenantID, org.ID, page, limit)
}

// GetEvent retrieves a specific event under the organizer's tenant context.
func (s *eventService) GetEvent(userID string, id string) (*model.Event, error) {
	org, err := s.resolveOrganizerContext(userID)
	if err != nil {
		return nil, err
	}

	event, err := s.eventRepo.FindByID(id, org.TenantID)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch event: %w", err)
	}
	if event == nil || event.OrganizerID != org.ID {
		return nil, ErrEventNotFound
	}

	return event, nil
}

// UpdateEvent updates details of a specific event.
func (s *eventService) UpdateEvent(userID string, id string, req *UpdateEventRequest) (*model.Event, error) {
	org, err := s.resolveOrganizerContext(userID)
	if err != nil {
		return nil, err
	}

	event, err := s.eventRepo.FindByID(id, org.TenantID)
	if err != nil {
		return nil, fmt.Errorf("failed to find event: %w", err)
	}
	if event == nil || event.OrganizerID != org.ID {
		return nil, ErrEventNotFound
	}

	// Apply updates if present
	if req.Title != nil {
		event.Title = *req.Title
	}
	if req.Description != nil {
		event.Description = req.Description
	}
	if req.BannerURL != nil {
		event.BannerURL = req.BannerURL
	}
	if req.Status != nil {
		event.Status = *req.Status
	}

	// Re-evaluate dates
	start := event.StartAt
	end := event.EndAt
	if req.StartAt != nil {
		start = *req.StartAt
	}
	if req.EndAt != nil {
		end = *req.EndAt
	}

	if start.After(end) || start.Equal(end) {
		return nil, ErrInvalidDates
	}

	event.StartAt = start
	event.EndAt = end

	if err := s.eventRepo.Update(event); err != nil {
		return nil, fmt.Errorf("failed to update event: %w", err)
	}

	// Fetch fresh copy with preloaded relationships
	return s.eventRepo.FindByID(id, org.TenantID)
}

// ListPublicEvents retrieves all published events.
func (s *eventService) ListPublicEvents(page, limit int) ([]model.Event, int64, error) {
	return s.eventRepo.FindAllPublic(page, limit)
}

// GetPublicEvent retrieves a published event by ID.
func (s *eventService) GetPublicEvent(id string) (*model.Event, error) {
	event, err := s.eventRepo.FindPublicByID(id)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch public event: %w", err)
	}
	if event == nil {
		return nil, ErrEventNotFound
	}
	return event, nil
}

// GetEventSchedules retrieves schedules for a specific event.
func (s *eventService) GetEventSchedules(eventID string) ([]model.EventSchedule, error) {
	// Verify event exists first
	event, err := s.eventRepo.FindPublicByID(eventID)
	if err != nil {
		return nil, err
	}
	if event == nil {
		return nil, ErrEventNotFound
	}
	return s.eventScheduleRepo.FindAllByEventID(eventID)
}

// GetEventCategories retrieves ticket categories for a specific event.
func (s *eventService) GetEventCategories(eventID string) ([]model.TicketCategory, error) {
	event, err := s.eventRepo.FindPublicByID(eventID)
	if err != nil {
		return nil, err
	}
	if event == nil {
		return nil, ErrEventNotFound
	}
	return s.ticketCategoryRepo.FindByEventID(eventID)
}

// verifyEventOwnership verifies that the user is an organizer and owns the event (organizer and tenant isolation).
func (s *eventService) verifyEventOwnership(userID string, eventID string) error {
	org, err := s.resolveOrganizerContext(userID)
	if err != nil {
		return err
	}
	event, err := s.eventRepo.FindByID(eventID, org.TenantID)
	if err != nil {
		return err
	}
	if event == nil || event.OrganizerID != org.ID {
		return ErrEventNotFound
	}
	return nil
}

// GetSalesReport retrieves the sales report for an event.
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

// CreatePayout simulates requesting a sales payout settlement.
func (s *eventService) CreatePayout(userID string, req *CreatePayoutRequest) (*PayoutResponse, error) {
	if err := s.verifyEventOwnership(userID, req.EventID); err != nil {
		return nil, err
	}

	return &PayoutResponse{
		PayoutID:    uuid.New().String(),
		Status:      "PENDING",
		Amount:      req.Amount,
		RequestedAt: time.Now(),
	}, nil
}
