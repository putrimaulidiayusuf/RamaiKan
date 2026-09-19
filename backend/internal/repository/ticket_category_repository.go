package repository

import (
	"errors"
	"time"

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

func (r *ticketCategoryRepository) computeRealAvailable(category *model.TicketCategory) {
	if category == nil {
		return
	}
	var soldCount int64
	_ = r.db.Table("tickets").Where("ticket_category_id = ? AND status != 'REFUNDED'", category.ID).Count(&soldCount).Error

	var activeHoldCount int64
	now := time.Now()
	_ = r.db.Model(&model.TicketHold{}).Where(
		"ticket_category_id = ? AND status = ? AND expires_at > ?",
		category.ID, model.HoldStatusHeld, now,
	).Count(&activeHoldCount).Error

	realAvailable := category.Capacity - int(soldCount) - int(activeHoldCount)
	if realAvailable < 0 {
		realAvailable = 0
	}
	category.Available = realAvailable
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
	r.computeRealAvailable(&category)
	return &category, nil
}

func (r *ticketCategoryRepository) FindByEventID(eventID string) ([]model.TicketCategory, error) {
	var categories []model.TicketCategory
	err := r.db.Where("event_id = ?", eventID).Order("price DESC").Find(&categories).Error
	if err != nil {
		return nil, err
	}
	for i := range categories {
		r.computeRealAvailable(&categories[i])
	}
	return categories, nil
}

func (r *ticketCategoryRepository) HasTicketsSold(categoryID string) (bool, error) {
	var count int64
	err := r.db.Table("tickets").Where("ticket_category_id = ?", categoryID).Count(&count).Error
	return count > 0, err
}
