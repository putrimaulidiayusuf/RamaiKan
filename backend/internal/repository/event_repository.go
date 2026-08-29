package repository

import (
	"errors"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
)

// EventRepository defines the interface for database operations on events.
type EventRepository interface {
	Create(event *model.Event) error
	FindByID(id string, tenantID string) (*model.Event, error)
	FindAllByTenant(tenantID string, page, limit int) ([]model.Event, int64, error)
	FindPublicByID(id string) (*model.Event, error)
	FindAllPublic(page, limit int) ([]model.Event, int64, error)
	Update(event *model.Event) error
	CheckVenueExists(venueID string, tenantID string) (bool, error)
}

type eventRepository struct {
	db *gorm.DB
}

// NewEventRepository creates a new EventRepository instance.
func NewEventRepository(db *gorm.DB) EventRepository {
	return &eventRepository{db: db}
}

// Create inserts a new event record.
func (r *eventRepository) Create(event *model.Event) error {
	return r.db.Create(event).Error
}

// FindByID searches for an event by ID and tenant ID (with preloaded Venue details).
func (r *eventRepository) FindByID(id string, tenantID string) (*model.Event, error) {
	var event model.Event
	err := r.db.Preload("Venue").Where("id = ? AND tenant_id = ?", id, tenantID).First(&event).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &event, nil
}

// FindAllByTenant retrieves a paginated list of events for a specific tenant ID.
func (r *eventRepository) FindAllByTenant(tenantID string, page, limit int) ([]model.Event, int64, error) {
	var events []model.Event
	var total int64

	// Base query
	query := r.db.Model(&model.Event{}).Where("tenant_id = ?", tenantID)

	// Count total
	if err := query.Count(&total).Error; err != nil {
		return nil, 0, err
	}

	// Fetch paginated
	offset := (page - 1) * limit
	err := query.Preload("Venue").Limit(limit).Offset(offset).Order("created_at DESC").Find(&events).Error
	if err != nil {
		return nil, 0, err
	}

	return events, total, nil
}

// FindPublicByID searches for a published event by ID.
func (r *eventRepository) FindPublicByID(id string) (*model.Event, error) {
	var event model.Event
	err := r.db.Preload("Venue").Where("id = ? AND status = ?", id, model.EventStatusPublished).First(&event).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &event, nil
}

// FindAllPublic retrieves a paginated list of published events.
func (r *eventRepository) FindAllPublic(page, limit int) ([]model.Event, int64, error) {
	var events []model.Event
	var total int64

	// Filter by published status
	query := r.db.Model(&model.Event{}).Where("status = ?", model.EventStatusPublished)

	if err := query.Count(&total).Error; err != nil {
		return nil, 0, err
	}

	offset := (page - 1) * limit
	err := query.Preload("Venue").Limit(limit).Offset(offset).Order("created_at DESC").Find(&events).Error
	if err != nil {
		return nil, 0, err
	}

	return events, total, nil
}

// Update saves modification to an event record.
func (r *eventRepository) Update(event *model.Event) error {
	return r.db.Save(event).Error
}

// CheckVenueExists verifies that a venue exists and belongs to the given tenant.
func (r *eventRepository) CheckVenueExists(venueID string, tenantID string) (bool, error) {
	var count int64
	err := r.db.Model(&model.Venue{}).Where("id = ? AND tenant_id = ?", venueID, tenantID).Count(&count).Error
	if err != nil {
		return false, err
	}
	return count > 0, nil
}
