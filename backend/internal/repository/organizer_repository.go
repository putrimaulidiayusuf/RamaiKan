package repository

import (
	"errors"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
)

// OrganizerRepository defines operations for organizer-related DB queries.
type OrganizerRepository interface {
	FindContextByUserID(userID string) (*model.Organizer, error)
}

type organizerRepository struct {
	db *gorm.DB
}

// NewOrganizerRepository creates a new OrganizerRepository instance.
func NewOrganizerRepository(db *gorm.DB) OrganizerRepository {
	return &organizerRepository{db: db}
}

// FindContextByUserID resolves the organizer record associated with a user ID (owner or staff).
func (r *organizerRepository) FindContextByUserID(userID string) (*model.Organizer, error) {
	var organizer model.Organizer

	// 1. Check if user is the direct owner of an organizer
	err := r.db.Where("user_id = ?", userID).First(&organizer).Error
	if err == nil {
		return &organizer, nil
	}

	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, err
	}

	// 2. Check if user is a staff member of an organizer
	var staff model.OrganizerStaff
	err = r.db.Where("user_id = ?", userID).First(&staff).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil // Not associated with any organizer
		}
		return nil, err
	}

	// Load organizer for the staff
	err = r.db.Where("id = ?", staff.OrganizerID).First(&organizer).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}

	return &organizer, nil
}
