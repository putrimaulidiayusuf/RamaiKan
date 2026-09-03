package repository

import (
	"errors"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
)

type TicketCategoryRepository interface {
	Create(category *model.TicketCategory) error
	Update(category *model.TicketCategory) error
	Delete(id string) error
	FindByID(id string) (*model.TicketCategory, error)
	FindByEventID(eventID string) ([]model.TicketCategory, error)
	HasTicketsSold(categoryID string) (bool, error)
}

type ticketCategoryRepository struct {
	db *gorm.DB
}

func NewTicketCategoryRepository(db *gorm.DB) TicketCategoryRepository {
	return &ticketCategoryRepository{db: db}
}

func (r *ticketCategoryRepository) Create(category *model.TicketCategory) error {
	return r.db.Create(category).Error
}

func (r *ticketCategoryRepository) Update(category *model.TicketCategory) error {
	return r.db.Save(category).Error
}

func (r *ticketCategoryRepository) Delete(id string) error {
	return r.db.Where("id = ?", id).Delete(&model.TicketCategory{}).Error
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

func (r *ticketCategoryRepository) HasTicketsSold(categoryID string) (bool, error) {
	var count int64
	err := r.db.Table("tickets").Where("ticket_category_id = ?", categoryID).Count(&count).Error
	return count > 0, err
}
