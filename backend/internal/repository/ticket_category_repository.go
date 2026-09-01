package repository

import (
	"errors"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
)

type TicketCategoryRepository interface {
	FindByID(id string) (*model.TicketCategory, error)
	FindByEventID(eventID string) ([]model.TicketCategory, error)
}

type ticketCategoryRepository struct {
	db *gorm.DB
}

func NewTicketCategoryRepository(db *gorm.DB) TicketCategoryRepository {
	return &ticketCategoryRepository{db: db}
}

func (r *ticketCategoryRepository) FindByID(id string) (*model.TicketCategory, error) {
	var category model.TicketCategory
	err := r.db.Where("id = ?", id).First(&category).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &category, nil
}

func (r *ticketCategoryRepository) FindByEventID(eventID string) ([]model.TicketCategory, error) {
	var categories []model.TicketCategory
	err := r.db.Where("event_id = ?", eventID).Order("price DESC").Find(&categories).Error
	return categories, err
}

