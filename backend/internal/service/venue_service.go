package service

import (
	"errors"
	"fmt"

	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/repository"
)

var (
	ErrVenueHasActive    = errors.New("venue cannot be modified/deactivated because it has active events")
	ErrInvalidVenueValue = errors.New("invalid venue property value")
)

// CreateVenueRequest holds payload for creating a venue.
type CreateVenueRequest struct {
	Name        string   `json:"name" binding:"required"`
	Address     string   `json:"address" binding:"required"`
	City        string   `json:"city" binding:"required"`
	Capacity        int      `json:"capacity" binding:"required,gt=0"`
	RentalStartDate *string  `json:"rentalStartDate"`
	RentalEndDate   *string  `json:"rentalEndDate"`
	OpeningTime     *string  `json:"openingTime"`
	ClosingTime     *string  `json:"closingTime"`
	Latitude        *float64 `json:"latitude"`
	Longitude       *float64 `json:"longitude"`
}

// UpdateVenueRequest holds payload for updating a venue.
type UpdateVenueRequest struct {
	Name            *string  `json:"name"`
	Address         *string  `json:"address"`
	City            *string  `json:"city"`
	Capacity        *int     `json:"capacity" binding:"omitempty,gt=0"`
	RentalStartDate *string  `json:"rentalStartDate"`
	RentalEndDate   *string  `json:"rentalEndDate"`
	OpeningTime     *string  `json:"openingTime"`
	ClosingTime     *string  `json:"closingTime"`
	Latitude        *float64 `json:"latitude"`
	Longitude       *float64 `json:"longitude"`
	Status          *string  `json:"status" binding:"omitempty,oneof=ACTIVE INACTIVE"`
}

// VenueService defines business operations for venues.
type VenueService interface {
	CreateVenue(userID string, req *CreateVenueRequest) (*model.Venue, error)
	ListVenues(userID string, page, limit int) ([]model.Venue, int64, error)
	GetVenue(userID string, id string) (*model.Venue, error)
	UpdateVenue(userID string, id string, req *UpdateVenueRequest) (*model.Venue, error)
	DeleteVenue(userID string, id string) error
}

type venueService struct {
	venueRepo     repository.VenueRepository
	organizerRepo repository.OrganizerRepository
}

// NewVenueService creates a new VenueService instance.
func NewVenueService(venueRepo repository.VenueRepository, organizerRepo repository.OrganizerRepository) VenueService {
	return &venueService{
		venueRepo:     venueRepo,
		organizerRepo: organizerRepo,
	}
}

func (s *venueService) resolveOrganizerContext(userID string) (*model.Organizer, error) {
	orgContext, err := s.organizerRepo.FindContextByUserID(userID)
	if err != nil {
		return nil, fmt.Errorf("failed to check organizer context: %w", err)
	}
	if orgContext == nil {
		return nil, ErrNotAnOrganizer
	}
	return orgContext, nil
}

func (s *venueService) CreateVenue(userID string, req *CreateVenueRequest) (*model.Venue, error) {
	org, err := s.resolveOrganizerContext(userID)
	if err != nil {
		return nil, err
	}

	venue := &model.Venue{
		ID:          uuid.New().String(),
		TenantID:    org.TenantID,
		OrganizerID: org.ID,
		Name:        req.Name,
		Address:     req.Address,
		City:            req.City,
		Capacity:        req.Capacity,
		RentalStartDate: req.RentalStartDate,
		RentalEndDate:   req.RentalEndDate,
		OpeningTime:     req.OpeningTime,
		ClosingTime:     req.ClosingTime,
		Latitude:        req.Latitude,
		Longitude:       req.Longitude,
		Status:          "ACTIVE",
	}

	if err := s.venueRepo.Create(venue); err != nil {
		return nil, fmt.Errorf("failed to save venue: %w", err)
	}

	return venue, nil
}

func (s *venueService) ListVenues(userID string, page, limit int) ([]model.Venue, int64, error) {
	org, err := s.resolveOrganizerContext(userID)
	if err != nil {
		return nil, 0, err
	}

	return s.venueRepo.FindAllByTenant(org.TenantID, page, limit)
}

func (s *venueService) GetVenue(userID string, id string) (*model.Venue, error) {
	org, err := s.resolveOrganizerContext(userID)
	if err != nil {
		return nil, err
	}

	venue, err := s.venueRepo.FindByID(id, org.TenantID)
	if err != nil {
		return nil, fmt.Errorf("failed to retrieve venue: %w", err)
	}
	if venue == nil {
		return nil, ErrVenueNotFound
	}

	return venue, nil
}

func (s *venueService) UpdateVenue(userID string, id string, req *UpdateVenueRequest) (*model.Venue, error) {
	org, err := s.resolveOrganizerContext(userID)
	if err != nil {
		return nil, err
	}

	venue, err := s.venueRepo.FindByID(id, org.TenantID)
	if err != nil {
		return nil, fmt.Errorf("failed to find venue: %w", err)
	}
	if venue == nil {
		return nil, ErrVenueNotFound
	}

	// If changing status to INACTIVE, verify no active events first
	if req.Status != nil && *req.Status == "INACTIVE" && venue.Status == "ACTIVE" {
		active, err := s.venueRepo.HasActiveEvents(id)
		if err != nil {
			return nil, fmt.Errorf("failed to check active events: %w", err)
		}
		if active {
			return nil, ErrVenueHasActive
		}
	}

	// Apply updates
	if req.Name != nil {
		venue.Name = *req.Name
	}
	if req.Address != nil {
		venue.Address = *req.Address
	}
	if req.City != nil {
		venue.City = *req.City
	}
	if req.Capacity != nil {
		venue.Capacity = *req.Capacity
	}
	if req.RentalStartDate != nil {
		venue.RentalStartDate = req.RentalStartDate
	}
	if req.RentalEndDate != nil {
		venue.RentalEndDate = req.RentalEndDate
	}
	if req.OpeningTime != nil {
		venue.OpeningTime = req.OpeningTime
	}
	if req.ClosingTime != nil {
		venue.ClosingTime = req.ClosingTime
	}
	if req.Latitude != nil {
		venue.Latitude = req.Latitude
	}
	if req.Longitude != nil {
		venue.Longitude = req.Longitude
	}
	if req.Status != nil {
		venue.Status = *req.Status
	}

	if err := s.venueRepo.Update(venue); err != nil {
		return nil, fmt.Errorf("failed to update venue: %w", err)
	}

	return venue, nil
}

func (s *venueService) DeleteVenue(userID string, id string) error {
	org, err := s.resolveOrganizerContext(userID)
	if err != nil {
		return err
	}

	venue, err := s.venueRepo.FindByID(id, org.TenantID)
	if err != nil {
		return fmt.Errorf("failed to find venue: %w", err)
	}
	if venue == nil {
		return ErrVenueNotFound
	}

	// Verify no active events referencing this venue
	active, err := s.venueRepo.HasActiveEvents(id)
	if err != nil {
		return fmt.Errorf("failed to check active events: %w", err)
	}
	if active {
		return ErrVenueHasActive
	}

	// Logical delete by marking as INACTIVE
	venue.Status = "INACTIVE"
	if err := s.venueRepo.Update(venue); err != nil {
		return fmt.Errorf("failed to deactivate venue: %w", err)
	}

	return nil
}
