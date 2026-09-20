package repository

import (
	"errors"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
)

// UserRepository defines the interface for database operations on users.
type UserRepository interface {
	Create(user *model.User) error
	FindByEmail(email string) (*model.User, error)
	FindByID(id string) (*model.User, error)
	Update(user *model.User) error
	FindStaffByUserID(userID string) (*model.OrganizerStaff, error)
	FindStaffByCode(staffCode string) (*model.OrganizerStaff, error)
	FindLatestSubscriptionByUserID(userID string) (*model.Subscription, error)
	UpdateSubscriptionStatus(subscriptionID string, status string) error
	// DeleteAllExcept removes all users except those with emails in the whitelist.
	DeleteAllExcept(emails []string) error
}

type userRepository struct {
	db *gorm.DB
}

// NewUserRepository creates a new UserRepository instance.
func NewUserRepository(db *gorm.DB) UserRepository {
	return &userRepository{db: db}
}

// Create inserts a new user record.
func (r *userRepository) Create(user *model.User) error {
	return r.db.Create(user).Error
}

// FindByEmail searches for a user by email.
func (r *userRepository) FindByEmail(email string) (*model.User, error) {
	var user model.User
	err := r.db.Where("email = ?", email).First(&user).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &user, nil
}

// FindByID searches for a user by ID.
func (r *userRepository) FindByID(id string) (*model.User, error) {
	var user model.User
	err := r.db.Where("id = ?", id).First(&user).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &user, nil
}

// Update updates an existing user record.
func (r *userRepository) Update(user *model.User) error {
	return r.db.Save(user).Error
}

// FindStaffByUserID retrieves the organizer staff record for a given user ID.
func (r *userRepository) FindStaffByUserID(userID string) (*model.OrganizerStaff, error) {
	var staff model.OrganizerStaff
	err := r.db.Preload("Gate").Where("user_id = ?", userID).First(&staff).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &staff, nil
}

// FindStaffByCode retrieves the organizer staff record by staff code with preloaded User and Gate.
func (r *userRepository) FindStaffByCode(staffCode string) (*model.OrganizerStaff, error) {
	var staff model.OrganizerStaff
	err := r.db.Preload("User").Preload("Gate").Where("staff_code = ?", staffCode).First(&staff).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &staff, nil
}

// FindLatestSubscriptionByUserID retrieves the most recent subscription for a user.
func (r *userRepository) FindLatestSubscriptionByUserID(userID string) (*model.Subscription, error) {
	var sub model.Subscription
	err := r.db.Where("user_id = ?", userID).Order("created_at DESC").First(&sub).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &sub, nil
}

// UpdateSubscriptionStatus updates the status of a subscription.
func (r *userRepository) UpdateSubscriptionStatus(subscriptionID string, status string) error {
	return r.db.Model(&model.Subscription{}).Where("id = ?", subscriptionID).Update("status", status).Error
}

// DeleteAllExcept permanently removes all users except those whose email is in the whitelist.
func (r *userRepository) DeleteAllExcept(emails []string) error {
    // Disable foreign key checks to allow safe bulk deletion.
    tx := r.db.Begin()
    if err := tx.Error; err != nil {
        return err
    }
    tx.Exec("SET FOREIGN_KEY_CHECKS=0")
    if err := tx.Where("email NOT IN ?", emails).Delete(&model.User{}).Error; err != nil {
        tx.Rollback()
        return err
    }
    tx.Exec("SET FOREIGN_KEY_CHECKS=1")
    return tx.Commit().Error
}

