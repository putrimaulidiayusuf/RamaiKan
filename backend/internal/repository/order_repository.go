package repository

import (
	"errors"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
)

type OrderRepository interface {
	CreateWithHold(order *model.Order, items []model.OrderItem, hold *model.TicketHold) error
	CreateWithHolds(order *model.Order, items []model.OrderItem, holds []model.TicketHold) error
	FindByID(id string, userID string) (*model.Order, error)
	FindByIDWithoutUser(id string) (*model.Order, error)
}

type orderRepository struct {
	db *gorm.DB
}

func NewOrderRepository(db *gorm.DB) OrderRepository {
	return &orderRepository{db: db}
}

func (r *orderRepository) CreateWithHold(order *model.Order, items []model.OrderItem, hold *model.TicketHold) error {
	return r.CreateWithHolds(order, items, []model.TicketHold{*hold})
}

func (r *orderRepository) CreateWithHolds(order *model.Order, items []model.OrderItem, holds []model.TicketHold) error {
	return r.db.Transaction(func(tx *gorm.DB) error {
		// Update hold statuses to checked out
		for i := range holds {
			holds[i].Status = model.HoldStatusCheckedOut
			if err := tx.Save(&holds[i]).Error; err != nil {
				return err
			}
		}
		// Create the order
		if err := tx.Create(order).Error; err != nil {
			return err
		}
		// Create order items
		if len(items) > 0 {
			if err := tx.Create(&items).Error; err != nil {
				return err
			}
		}
		return nil
	})
}

func (r *orderRepository) FindByID(id string, userID string) (*model.Order, error) {
	var order model.Order
	err := r.db.Preload("Items").Where("id = ? AND user_id = ?", id, userID).First(&order).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &order, nil
}

func (r *orderRepository) FindByIDWithoutUser(id string) (*model.Order, error) {
	var order model.Order
	err := r.db.Preload("Items").Where("id = ?", id).First(&order).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &order, nil
}
