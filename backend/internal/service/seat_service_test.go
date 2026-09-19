package service

import (
	"errors"
	"testing"
	"time"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
)

type MockSeatMapRepository struct {
	seatMaps map[string]*model.SeatMap
}

func NewMockSeatMapRepository() *MockSeatMapRepository {
	return &MockSeatMapRepository{
		seatMaps: make(map[string]*model.SeatMap),
	}
}

func (m *MockSeatMapRepository) Create(seatMap *model.SeatMap) error {
	m.seatMaps[seatMap.ID] = seatMap
	return nil
}

func (m *MockSeatMapRepository) Update(seatMap *model.SeatMap) error {
	m.seatMaps[seatMap.ID] = seatMap
	return nil
}

func (m *MockSeatMapRepository) FindByID(id string) (*model.SeatMap, error) {
	return m.seatMaps[id], nil
}

func (m *MockSeatMapRepository) FindAllByVenue(venueID string) ([]model.SeatMap, error) {
	var result []model.SeatMap
	for _, sm := range m.seatMaps {
		if sm.VenueID == venueID {
			result = append(result, *sm)
		}
	}
	return result, nil
}

type MockSeatRepository struct {
	seats []model.Seat
	holds []model.TicketHold
}

func NewMockSeatRepository() *MockSeatRepository {
	return &MockSeatRepository{}
}

func (m *MockSeatRepository) BulkCreate(seats []model.Seat) error {
	m.seats = append(m.seats, seats...)
	return nil
}

func (m *MockSeatRepository) FindAllByEvent(eventID string) ([]model.Seat, error) {
	var result []model.Seat
	for _, s := range m.seats {
		if s.EventID == eventID {
			result = append(result, s)
		}
	}
	return result, nil
}

func (m *MockSeatRepository) FindByID(id string, eventID string) (*model.Seat, error) {
	for i := range m.seats {
		if m.seats[i].ID == id && m.seats[i].EventID == eventID {
			return &m.seats[i], nil
		}
	}
	return nil, nil
}

func (m *MockSeatRepository) Update(seat *model.Seat) error {
	for i := range m.seats {
		if m.seats[i].ID == seat.ID {
			m.seats[i] = *seat
			return nil
		}
	}
	return nil
}

func (m *MockSeatRepository) FindActiveHoldsForSchedule(scheduleID string) ([]model.TicketHold, error) {
	var result []model.TicketHold
	for _, h := range m.holds {
		if h.ScheduleID == scheduleID {
			result = append(result, h)
		}
	}
	return result, nil
}

func (m *MockSeatRepository) FindHoldByID(id string) (*model.TicketHold, error) {
	for i := range m.holds {
		if m.holds[i].ID == id {
			return &m.holds[i], nil
		}
	}
	return nil, nil
}

func (m *MockSeatRepository) CreateHold(hold *model.TicketHold) error {
	m.holds = append(m.holds, *hold)
	return nil
}

func (m *MockSeatRepository) UpdateHold(hold *model.TicketHold) error {
	for i := range m.holds {
		if m.holds[i].ID == hold.ID {
			m.holds[i] = *hold
			return nil
		}
	}
	return nil
}

func (m *MockSeatRepository) HasActiveHoldOrBooking(scheduleID string, seatID string) (bool, error) {
	now := time.Now()
	for _, h := range m.holds {
		if h.ScheduleID == scheduleID && h.SeatID != nil && *h.SeatID == seatID {
			if h.Status == "CHECKED_OUT" || (h.Status == "HELD" && h.ExpiresAt.After(now)) {
				return true, nil
			}
		}
	}
	return false, nil
}

func (m *MockSeatRepository) GetActiveGAHoldsAndBookings(scheduleID string, categoryID string) (int64, error) {
	var count int64
	now := time.Now()
	for _, h := range m.holds {
		if h.ScheduleID == scheduleID && h.TicketCategoryID == categoryID {
			if h.Status == "CHECKED_OUT" || (h.Status == "HELD" && h.ExpiresAt.After(now)) {
				count++
			}
		}
	}
	return count, nil
}

func (m *MockSeatRepository) FindHoldsByIDs(ids []string, userID string) ([]model.TicketHold, error) {
	var res []model.TicketHold
	for _, h := range m.holds {
		for _, id := range ids {
			if h.ID == id && h.UserID == userID {
				res = append(res, h)
			}
		}
	}
	return res, nil
}

func (m *MockSeatRepository) UpdateHolds(holds []model.TicketHold) error {
	for _, h := range holds {
		_ = m.UpdateHold(&h)
	}
	return nil
}

func (m *MockSeatRepository) FindAvailableSeatsByCategory(scheduleID string, categoryID string, limit int) ([]model.Seat, error) {
	var res []model.Seat
	for _, s := range m.seats {
		if s.TicketCategoryID == categoryID && s.Status == "AVAILABLE" {
			held, _ := m.HasActiveHoldOrBooking(scheduleID, s.ID)
			if !held {
				res = append(res, s)
				if len(res) >= limit {
					break
				}
			}
		}
	}
	return res, nil
}

func (m *MockSeatRepository) FindSiblingHolds(scheduleID, categoryID, userID string, expiresAt time.Time) ([]model.TicketHold, error) {
	var res []model.TicketHold
	for _, h := range m.holds {
		if h.ScheduleID == scheduleID && h.TicketCategoryID == categoryID && h.UserID == userID && h.Status == "HELD" {
			res = append(res, h)
		}
	}
	return res, nil
}

func TestSeatService_CreateSeatMap(t *testing.T) {
	seatMapRepo := NewMockSeatMapRepository()
	seatRepo := NewMockSeatRepository()
	venueRepo := NewMockVenueRepository()
	eventRepo := NewMockEventRepository()
	orgRepo := NewMockOrganizerRepository()

	svc := NewSeatService(seatMapRepo, seatRepo, venueRepo, eventRepo, orgRepo)

	userID := "user-1"
	tenantID := "tenant-1"
	venueID := "venue-1"

	orgRepo.contexts[userID] = &model.Organizer{
		ID:       "org-1",
		TenantID: tenantID,
		UserID:   userID,
	}

	venueRepo.venues[venueID] = &model.Venue{
		ID:       venueID,
		TenantID: tenantID,
	}

	req := &CreateSeatMapRequest{
		VenueID: venueID,
		Name:    "Seating VIP",
		Rows:    10,
		Cols:    8,
	}

	seatMap, err := svc.CreateSeatMap(userID, req)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}

	if seatMap.RowCount != 10 || seatMap.ColCount != 8 || seatMap.VenueID != venueID {
		t.Errorf("created seat map mismatches request: %+v", seatMap)
	}
}

func TestSeatService_BulkCreateSeats(t *testing.T) {
	seatMapRepo := NewMockSeatMapRepository()
	seatRepo := NewMockSeatRepository()
	venueRepo := NewMockVenueRepository()
	eventRepo := NewMockEventRepository()
	orgRepo := NewMockOrganizerRepository()

	svc := NewSeatService(seatMapRepo, seatRepo, venueRepo, eventRepo, orgRepo)

	userID := "user-1"
	tenantID := "tenant-1"
	eventID := "event-1"
	seatMapID := "seat-map-1"

	orgRepo.contexts[userID] = &model.Organizer{
		ID:       "org-1",
		TenantID: tenantID,
		UserID:   userID,
	}

	eventRepo.events[eventID] = &model.Event{
		ID:          eventID,
		TenantID:    tenantID,
		OrganizerID: "org-1",
	}

	seatMapRepo.seatMaps[seatMapID] = &model.SeatMap{
		ID:       seatMapID,
		RowCount: 5,
		ColCount: 5,
	}

	// 1. Success Create Seats
	req := &BulkCreateSeatsRequest{
		SeatMapID: seatMapID,
		Seats: []CreateSeatItem{
			{Row: "A", Number: 1, CategoryID: "cat-1"},
			{Row: "A", Number: 2, CategoryID: "cat-1"},
			{Row: "B", Number: 5, CategoryID: "cat-2"},
		},
	}

	seats, err := svc.BulkCreateSeats(userID, eventID, req)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if len(seats) != 3 {
		t.Errorf("expected 3 seats created, got %d", len(seats))
	}

	// 2. Failure: row label outside limit
	invalidRowReq := &BulkCreateSeatsRequest{
		SeatMapID: seatMapID,
		Seats: []CreateSeatItem{
			{Row: "F", Number: 1, CategoryID: "cat-1"}, // Row F is 6th row (max 5)
		},
	}
	_, err = svc.BulkCreateSeats(userID, eventID, invalidRowReq)
	if !errors.Is(err, ErrInvalidSeatGrid) {
		t.Errorf("expected ErrInvalidSeatGrid, got %v", err)
	}

	// 3. Failure: col label outside limit
	invalidColReq := &BulkCreateSeatsRequest{
		SeatMapID: seatMapID,
		Seats: []CreateSeatItem{
			{Row: "C", Number: 6, CategoryID: "cat-1"}, // col 6 (max 5)
		},
	}
	_, err = svc.BulkCreateSeats(userID, eventID, invalidColReq)
	if !errors.Is(err, ErrInvalidSeatGrid) {
		t.Errorf("expected ErrInvalidSeatGrid, got %v", err)
	}
}

func TestSeatService_ListEventSeatsWithHolds(t *testing.T) {
	seatMapRepo := NewMockSeatMapRepository()
	seatRepo := NewMockSeatRepository()
	venueRepo := NewMockVenueRepository()
	eventRepo := NewMockEventRepository()
	orgRepo := NewMockOrganizerRepository()

	svc := NewSeatService(seatMapRepo, seatRepo, venueRepo, eventRepo, orgRepo)

	eventID := "event-1"
	scheduleID := "schedule-1"
	seat1ID := "seat-1"
	seat2ID := "seat-2"
	seat3ID := "seat-3"

	// Mock instantiated seats
	seatRepo.seats = []model.Seat{
		{ID: seat1ID, EventID: eventID, RowLabel: "A", SeatNumber: 1, Status: model.SeatStatusAvailable},
		{ID: seat2ID, EventID: eventID, RowLabel: "A", SeatNumber: 2, Status: model.SeatStatusAvailable},
		{ID: seat3ID, EventID: eventID, RowLabel: "A", SeatNumber: 3, Status: model.SeatStatusBlocked},
	}

	// Mock active holds
	seatRepo.holds = []model.TicketHold{
		{
			ID:         "hold-1",
			ScheduleID: scheduleID,
			SeatID:     &seat1ID,
			Status:     model.HoldStatusHeld,
			ExpiresAt:  time.Now().Add(10 * time.Minute),
		},
		{
			ID:         "hold-2",
			ScheduleID: scheduleID,
			SeatID:     &seat2ID,
			Status:     model.HoldStatusCheckedOut,
			ExpiresAt:  time.Now().Add(10 * time.Minute),
		},
	}

	seats, err := svc.ListEventSeats(eventID, scheduleID)
	if err != nil {
		t.Fatalf("expected success, got error: %v", err)
	}

	// seat-1 should be HELD
	if seats[0].Status != model.SeatStatusHeld {
		t.Errorf("expected seat-1 status HELD, got %s", seats[0].Status)
	}

	// seat-2 should be BOOKED
	if seats[1].Status != model.SeatStatusBooked {
		t.Errorf("expected seat-2 status BOOKED, got %s", seats[1].Status)
	}

	// seat-3 should remain BLOCKED
	if seats[2].Status != model.SeatStatusBlocked {
		t.Errorf("expected seat-3 status BLOCKED, got %s", seats[2].Status)
	}
}
