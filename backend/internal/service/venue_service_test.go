package service

import (
	"errors"
	"testing"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
)

type MockVenueRepository struct {
	venues       map[string]*model.Venue
	activeEvents map[string]bool
}

func NewMockVenueRepository() *MockVenueRepository {
	return &MockVenueRepository{
		venues:       make(map[string]*model.Venue),
		activeEvents: make(map[string]bool),
	}
}

func (m *MockVenueRepository) Create(venue *model.Venue) error {
	m.venues[venue.ID] = venue
	return nil
}

func (m *MockVenueRepository) FindByID(id string, tenantID string) (*model.Venue, error) {
	venue, ok := m.venues[id]
	if ok && venue.TenantID == tenantID {
		return venue, nil
	}
	return nil, nil
}

func (m *MockVenueRepository) FindAllByTenant(tenantID string, page, limit int) ([]model.Venue, int64, error) {
	var result []model.Venue
	for _, v := range m.venues {
		if v.TenantID == tenantID && v.Status == "ACTIVE" {
			result = append(result, *v)
		}
	}
	return result, int64(len(result)), nil
}

func (m *MockVenueRepository) Update(venue *model.Venue) error {
	m.venues[venue.ID] = venue
	return nil
}

func (m *MockVenueRepository) HasActiveEvents(venueID string) (bool, error) {
	return m.activeEvents[venueID], nil
}

func TestVenueService_CreateVenue(t *testing.T) {
	venueRepo := NewMockVenueRepository()
	orgRepo := NewMockOrganizerRepository()
	svc := NewVenueService(venueRepo, orgRepo)

	userID := "user-1"
	tenantID := "tenant-1"
	orgRepo.contexts[userID] = &model.Organizer{
		ID:       "org-1",
		TenantID: tenantID,
		UserID:   userID,
	}

	req := &CreateVenueRequest{
		Name:     "Stadium Gelora",
		Address:  "Jl. Sudirman No 1",
		City:     "Jakarta",
		Capacity: 50000,
	}

	venue, err := svc.CreateVenue(userID, req)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}

	if venue.Name != req.Name || venue.Capacity != req.Capacity || venue.TenantID != tenantID {
		t.Errorf("created venue properties mismatch: %+v", venue)
	}
}

func TestVenueService_DeactivationWithActiveEvents(t *testing.T) {
	venueRepo := NewMockVenueRepository()
	orgRepo := NewMockOrganizerRepository()
	svc := NewVenueService(venueRepo, orgRepo)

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
		Status:   "ACTIVE",
	}

	// Mock active events exist
	venueRepo.activeEvents[venueID] = true

	// 1. Update status to INACTIVE - should fail
	inactiveStatus := "INACTIVE"
	_, err := svc.UpdateVenue(userID, venueID, &UpdateVenueRequest{Status: &inactiveStatus})
	if !errors.Is(err, ErrVenueHasActive) {
		t.Errorf("expected ErrVenueHasActive, got %v", err)
	}

	// 2. Delete venue - should fail
	err = svc.DeleteVenue(userID, venueID)
	if !errors.Is(err, ErrVenueHasActive) {
		t.Errorf("expected ErrVenueHasActive, got %v", err)
	}

	// Clear active events
	venueRepo.activeEvents[venueID] = false

	// 3. Update status to INACTIVE - should succeed now
	updatedVenue, err := svc.UpdateVenue(userID, venueID, &UpdateVenueRequest{Status: &inactiveStatus})
	if err != nil {
		t.Fatalf("expected success, got %v", err)
	}
	if updatedVenue.Status != "INACTIVE" {
		t.Errorf("expected status INACTIVE, got %s", updatedVenue.Status)
	}
}
