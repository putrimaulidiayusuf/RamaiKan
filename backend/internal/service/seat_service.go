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
	ErrSeatMapNotFound    = errors.New("seat map template not found")
	ErrSeatNotFound       = errors.New("seat not found")
	ErrInvalidSeatGrid    = errors.New("seat row or column exceeds seat map configuration limits")
	ErrDuplicateSeat      = errors.New("seat with the same row and number already exists")
)

// CreateSeatMapRequest holds payload for creating a seat map.
type CreateSeatMapRequest struct {
	VenueID     string  `json:"venueId" binding:"required,uuid"`
	Name        string  `json:"name" binding:"required"`
	Description *string `json:"description"`
	Rows        int     `json:"rows" binding:"required,gt=0"`
	Cols        int     `json:"cols" binding:"required,gt=0"`
	LayoutURL   *string `json:"layoutUrl" binding:"omitempty,uri"`
}

// CreateSeatItem holds payload for instantiating a single seat.
type CreateSeatItem struct {
	Row        string `json:"row" binding:"required"`
	Number     int    `json:"number" binding:"required,gt=0"`
	CategoryID string `json:"categoryId" binding:"required,uuid"`
	Status     string `json:"status" binding:"omitempty,oneof=AVAILABLE BLOCKED"`
}

// BulkCreateSeatsRequest holds payload for bulk instantiating seats.
type BulkCreateSeatsRequest struct {
	SeatMapID string           `json:"seatMapId" binding:"omitempty"`
	Seats     []CreateSeatItem `json:"seats" binding:"required,dive"`
}

// SeatService defines business operations for seat maps and seats.
type SeatService interface {
	CreateSeatMap(userID string, req *CreateSeatMapRequest) (*model.SeatMap, error)
	ListSeatMaps(userID string, venueID string) ([]model.SeatMap, error)
	GetEventSeatMap(eventID string) (*model.SeatMap, error)
	ListEventSeats(eventID string, scheduleID string) ([]model.Seat, error)
	BulkCreateSeats(userID string, eventID string, req *BulkCreateSeatsRequest) ([]model.Seat, error)
	UpdateSeatStatus(userID string, eventID string, seatID string, status string) (*model.Seat, error)
}

type seatService struct {
	seatMapRepo   repository.SeatMapRepository
	seatRepo      repository.SeatRepository
	venueRepo     repository.VenueRepository
	eventRepo     repository.EventRepository
	organizerRepo repository.OrganizerRepository
}

// NewSeatService creates a new SeatService instance.
func NewSeatService(
	seatMapRepo repository.SeatMapRepository,
	seatRepo repository.SeatRepository,
	venueRepo repository.VenueRepository,
	eventRepo repository.EventRepository,
	organizerRepo repository.OrganizerRepository,
) SeatService {
	return &seatService{
		seatMapRepo:   seatMapRepo,
		seatRepo:      seatRepo,
		venueRepo:     venueRepo,
		eventRepo:     eventRepo,
		organizerRepo: organizerRepo,
	}
}

func (s *seatService) resolveOrganizerContext(userID string) (*model.Organizer, error) {
	orgContext, err := s.organizerRepo.FindContextByUserID(userID)
	if err != nil {
		return nil, fmt.Errorf("failed to check organizer context: %w", err)
	}
	if orgContext == nil {
		return nil, ErrNotAnOrganizer
	}
	return orgContext, nil
}

func (s *seatService) CreateSeatMap(userID string, req *CreateSeatMapRequest) (*model.SeatMap, error) {
	org, err := s.resolveOrganizerContext(userID)
	if err != nil {
		return nil, err
	}

	// Verify venue exists and belongs to the organizer's tenant
	venue, err := s.venueRepo.FindByID(req.VenueID, org.TenantID)
	if err != nil {
		return nil, fmt.Errorf("failed to verify venue: %w", err)
	}
	if venue == nil {
		return nil, ErrVenueNotFound
	}

	seatMap := &model.SeatMap{
		ID:          uuid.New().String(),
		VenueID:     req.VenueID,
		Name:        req.Name,
		Description: req.Description,
		RowCount:    req.Rows,
		ColCount:    req.Cols,
		LayoutURL:   req.LayoutURL,
	}

	if err := s.seatMapRepo.Create(seatMap); err != nil {
		return nil, fmt.Errorf("failed to create seat map: %w", err)
	}

	return seatMap, nil
}

func (s *seatService) ListSeatMaps(userID string, venueID string) ([]model.SeatMap, error) {
	org, err := s.resolveOrganizerContext(userID)
	if err != nil {
		return nil, err
	}

	// Verify venue belongs to the organizer's tenant
	venue, err := s.venueRepo.FindByID(venueID, org.TenantID)
	if err != nil {
		return nil, fmt.Errorf("failed to verify venue: %w", err)
	}
	if venue == nil {
		return nil, ErrVenueNotFound
	}

	return s.seatMapRepo.FindAllByVenue(venueID)
}

func (s *seatService) GetEventSeatMap(eventID string) (*model.SeatMap, error) {
	// Find event publicly (can be any tenant context since it's a public read)
	// We'll search in a general way, or query GORM without tenant restriction
	// For simplicity, let's fetch event from DB to see if it has seat_map_id
	// GORM DB can be obtained, but we have repositories. Let's add a general FindPublicByID to EventRepository.
	// Oh wait, our eventRepo already has FindPublicByID!
	evt, err := s.eventRepo.FindPublicByID(eventID)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch event: %w", err)
	}
	if evt == nil {
		// Try finding as non-public event (organizer context or draft?)
		// Actually the route is public GET /events/:id/seat-map, so it should only display for PUBLISHED events.
		return nil, ErrEventNotFound
	}

	if evt.SeatMapID == nil {
		return nil, ErrSeatMapNotFound
	}

	seatMap, err := s.seatMapRepo.FindByID(*evt.SeatMapID)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch seat map: %w", err)
	}
	if seatMap == nil {
		return nil, ErrSeatMapNotFound
	}

	return seatMap, nil
}

func (s *seatService) ListEventSeats(eventID string, scheduleID string) ([]model.Seat, error) {
	// Fetch all instantiated seats for this event
	seats, err := s.seatRepo.FindAllByEvent(eventID)
	if err != nil {
		return nil, fmt.Errorf("failed to query seats: %w", err)
	}

	if scheduleID == "" {
		return seats, nil
	}

	// Fetch active holds for this schedule
	holds, err := s.seatRepo.FindActiveHoldsForSchedule(scheduleID)
	if err != nil {
		return nil, fmt.Errorf("failed to query holds: %w", err)
	}

	// Map holds by seat ID
	holdMap := make(map[string]string) // seatID -> status (HELD or BOOKED)
	for _, hold := range holds {
		if hold.SeatID != nil {
			status := model.SeatStatusHeld
			if hold.Status == model.HoldStatusCheckedOut {
				status = model.SeatStatusBooked
			}
			holdMap[*hold.SeatID] = status
		}
	}

	// Apply holds to derived seat status
	for i := range seats {
		if status, exists := holdMap[seats[i].ID]; exists {
			seats[i].Status = status
		}
	}

	return seats, nil
}

// Convert row label (A, B, Z, AA, AB) to spreadsheet column integer
func rowLabelToNum(label string) int {
	num := 0
	label = strings.ToUpper(label)
	for i := 0; i < len(label); i++ {
		ch := label[i]
		if ch >= 'A' && ch <= 'Z' {
			num = num*26 + int(ch-'A'+1)
		} else {
			return 0
		}
	}
	return num
}

func (s *seatService) BulkCreateSeats(userID string, eventID string, req *BulkCreateSeatsRequest) ([]model.Seat, error) {
	org, err := s.resolveOrganizerContext(userID)
	if err != nil {
		return nil, err
	}

	// Verify event exists and belongs to the organizer's tenant
	event, err := s.eventRepo.FindByID(eventID, org.TenantID)
	if err != nil {
		return nil, fmt.Errorf("failed to verify event: %w", err)
	}
	if event == nil || event.OrganizerID != org.ID {
		return nil, ErrEventNotFound
	}

	// Verify or resolve seat map
	var seatMap *model.SeatMap
	if req.SeatMapID != "" {
		seatMap, err = s.seatMapRepo.FindByID(req.SeatMapID)
		if err != nil {
			return nil, fmt.Errorf("failed to verify seat map: %w", err)
		}
	}

	if seatMap == nil {
		// Look up existing seat map for the venue
		existingMaps, _ := s.seatMapRepo.FindAllByVenue(event.VenueID)
		if len(existingMaps) > 0 {
			seatMap = &existingMaps[0]
		} else {
			// Auto-provision a default generous seat map for this venue
			newMap := &model.SeatMap{
				ID:        uuid.New().String(),
				VenueID:   event.VenueID,
				Name:      "Layout Utama Venue",
				RowCount:  100,
				ColCount:  100,
				CreatedAt: time.Now(),
				UpdatedAt: time.Now(),
			}
			if err := s.seatMapRepo.Create(newMap); err == nil {
				seatMap = newMap
			} else {
				return nil, fmt.Errorf("failed to create default seat map: %w", err)
			}
		}
	}

	// If using default map, auto-expand if needed; otherwise enforce strict grid boundaries
	if req.SeatMapID == "" {
		var needsMapUpdate bool
		for _, item := range req.Seats {
			rowNum := rowLabelToNum(item.Row)
			if rowNum > seatMap.RowCount {
				seatMap.RowCount = rowNum + 10
				needsMapUpdate = true
			}
			if item.Number > seatMap.ColCount {
				seatMap.ColCount = item.Number + 10
				needsMapUpdate = true
			}
		}
		if needsMapUpdate {
			_ = s.seatMapRepo.Update(seatMap)
		}
	}

	var seatsToCreate []model.Seat
	uniqueCheck := make(map[string]bool)

	for _, item := range req.Seats {
		rowNum := rowLabelToNum(item.Row)
		if rowNum <= 0 || rowNum > seatMap.RowCount {
			return nil, fmt.Errorf("%w: row label '%s' (converted as %d) exceeds seat map limits (max rows: %d)",
				ErrInvalidSeatGrid, item.Row, rowNum, seatMap.RowCount)
		}
		if item.Number <= 0 || item.Number > seatMap.ColCount {
			return nil, fmt.Errorf("%w: seat number %d exceeds seat map limits (max cols: %d)",
				ErrInvalidSeatGrid, item.Number, seatMap.ColCount)
		}

		key := fmt.Sprintf("%s-%d", strings.ToUpper(item.Row), item.Number)
		if uniqueCheck[key] {
			return nil, fmt.Errorf("%w: row %s number %d listed multiple times in payload", ErrDuplicateSeat, item.Row, item.Number)
		}
		uniqueCheck[key] = true

		status := model.SeatStatusAvailable
		if item.Status != "" {
			status = item.Status
		}

		seat := model.Seat{
			ID:               uuid.New().String(),
			SeatMapID:        seatMap.ID,
			EventID:          eventID,
			TicketCategoryID: item.CategoryID,
			RowLabel:         strings.ToUpper(item.Row),
			SeatNumber:       item.Number,
			Status:           status,
		}
		seatsToCreate = append(seatsToCreate, seat)
	}

	// GORM Bulk Insert
	if err := s.seatRepo.BulkCreate(seatsToCreate); err != nil {
		return nil, fmt.Errorf("failed to save seats: %w", err)
	}

	// Fetch and return the fully populated list
	return s.seatRepo.FindAllByEvent(eventID)
}

func (s *seatService) UpdateSeatStatus(userID string, eventID string, seatID string, status string) (*model.Seat, error) {
	org, err := s.resolveOrganizerContext(userID)
	if err != nil {
		return nil, err
	}

	// Verify event exists and belongs to organizer's tenant
	event, err := s.eventRepo.FindByID(eventID, org.TenantID)
	if err != nil {
		return nil, fmt.Errorf("failed to verify event: %w", err)
	}
	if event == nil || event.OrganizerID != org.ID {
		return nil, ErrEventNotFound
	}

	// Find the seat
	seat, err := s.seatRepo.FindByID(seatID, eventID)
	if err != nil {
		return nil, fmt.Errorf("failed to find seat: %w", err)
	}
	if seat == nil {
		return nil, ErrSeatNotFound
	}

	// Apply status update
	seat.Status = status
	if err := s.seatRepo.Update(seat); err != nil {
		return nil, fmt.Errorf("failed to update seat status: %w", err)
	}

	return seat, nil
}
