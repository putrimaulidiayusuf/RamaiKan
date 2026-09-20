package repository

import (
	"errors"
	"time"

	"github.com/google/uuid"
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
	if err == nil {
		// Load organizer for the staff
		err = r.db.Where("id = ?", staff.OrganizerID).First(&organizer).Error
		if err == nil {
			return &organizer, nil
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, err
		}
	} else if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, err
	}

	// 3. If user is an ORGANIZER role, auto-provision default organizer record
	var user model.User
	if uErr := r.db.Where("id = ?", userID).First(&user).Error; uErr == nil {
		if user.Role == model.RoleOrganizer {
			tenantID := ""
			if user.TenantID != nil && *user.TenantID != "" {
				tenantID = *user.TenantID
			} else {
				var tenant model.Tenant
				if tErr := r.db.Order("created_at ASC").First(&tenant).Error; tErr == nil {
					tenantID = tenant.ID
				}
			}
			now := time.Now()
			newOrg := &model.Organizer{
				ID:          uuid.New().String(),
				TenantID:    tenantID,
				UserID:      user.ID,
				CompanyName: user.Name + " Organizer",
				Phone:       user.Phone,
				Status:      "ACTIVE",
				CreatedAt:   now,
				UpdatedAt:   now,
			}
			if cErr := r.db.Create(newOrg).Error; cErr == nil {
				return newOrg, nil
			}
		}
	}

	return nil, nil // Not associated with any organizer
}
