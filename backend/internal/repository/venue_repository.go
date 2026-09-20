package repository

import (
	"errors"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
)

// VenueRepository defines operations for the venues table.
type VenueRepository interface {
	Create(venue *model.Venue) error
	FindByID(id string, tenantID string) (*model.Venue, error)
	FindAllByTenant(tenantID string, page, limit int) ([]model.Venue, int64, error)
	Update(venue *model.Venue) error
	HasActiveEvents(venueID string) (bool, error)
}

type venueRepository struct {
	db *gorm.DB
}

// NewVenueRepository creates a new VenueRepository instance.
func NewVenueRepository(db *gorm.DB) VenueRepository {
	return &venueRepository{db: db}
}

func (r *venueRepository) Create(venue *model.Venue) error {
	return r.db.Create(venue).Error
}

func (r *venueRepository) FindByID(id string, tenantID string) (*model.Venue, error) {
	var venue model.Venue
	err := r.db.Where("id = ?", id).First(&venue).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &venue, nil
}

func (r *venueRepository) FindAllByTenant(tenantID string, page, limit int) ([]model.Venue, int64, error) {
	var venues []model.Venue
	var total int64

	// Organizers have access to all ACTIVE master venues across the platform
	// (input by Super Admin or any registered Organizer)
	query := r.db.Model(&model.Venue{}).Where("status = 'ACTIVE'")

	if err := query.Count(&total).Error; err != nil {
		return nil, 0, err
	}

	offset := (page - 1) * limit
	err := query.Limit(limit).Offset(offset).Order("created_at DESC").Find(&venues).Error
	if err != nil {
		return nil, 0, err
	}

	return venues, total, nil
}

func (r *venueRepository) Update(venue *model.Venue) error {
	return r.db.Save(venue).Error
}

func (r *venueRepository) HasActiveEvents(venueID string) (bool, error) {
	var count int64
	// Active status is DRAFT or PUBLISHED
	err := r.db.Model(&model.Event{}).
		Where("venue_id = ? AND status IN ('DRAFT', 'PUBLISHED')", venueID).
		Count(&count).Error
	if err != nil {
		return false, err
	}
	return count > 0, nil
}
