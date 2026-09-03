package repository

import (
	"errors"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
)

type FavoriteRepository interface {
	Create(fav *model.Favorite) error
	Delete(userID, eventID string) error
	FindByUserAndEvent(userID, eventID string) (*model.Favorite, error)
	ListByUser(userID string, page, limit int) ([]model.Favorite, int64, error)
	GetFavoriteEventIDs(userID string) ([]string, error)
	CountByUser(userID string) (int64, error)
}

type favoriteRepository struct {
	db *gorm.DB
}

func NewFavoriteRepository(db *gorm.DB) FavoriteRepository {
	return &favoriteRepository{db: db}
}

func (r *favoriteRepository) Create(fav *model.Favorite) error {
	return r.db.Create(fav).Error
}

func (r *favoriteRepository) Delete(userID, eventID string) error {
	return r.db.Where("user_id = ? AND event_id = ?", userID, eventID).Delete(&model.Favorite{}).Error
}

func (r *favoriteRepository) FindByUserAndEvent(userID, eventID string) (*model.Favorite, error) {
	var fav model.Favorite
	err := r.db.Where("user_id = ? AND event_id = ?", userID, eventID).First(&fav).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &fav, nil
}

func (r *favoriteRepository) ListByUser(userID string, page, limit int) ([]model.Favorite, int64, error) {
	if page < 1 {
		page = 1
	}
	if limit < 1 {
		limit = 20
	}
	offset := (page - 1) * limit

	var total int64
	if err := r.db.Model(&model.Favorite{}).Where("user_id = ?", userID).Count(&total).Error; err != nil {
		return nil, 0, err
	}

	var favorites []model.Favorite
	err := r.db.
		Preload("Event").
		Preload("Event.Venue").
		Where("user_id = ?", userID).
		Order("created_at DESC").
		Offset(offset).
		Limit(limit).
		Find(&favorites).Error

	if err != nil {
		return nil, 0, err
	}
	return favorites, total, nil
}

func (r *favoriteRepository) GetFavoriteEventIDs(userID string) ([]string, error) {
	var ids []string
	err := r.db.Model(&model.Favorite{}).
		Where("user_id = ?", userID).
		Pluck("event_id", &ids).Error
	if err != nil {
		return nil, err
	}
	return ids, nil
}

func (r *favoriteRepository) CountByUser(userID string) (int64, error) {
	var total int64
	err := r.db.Model(&model.Favorite{}).Where("user_id = ?", userID).Count(&total).Error
	return total, err
}
