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
	FindPaidOrdersWithoutTickets(userID string) ([]model.Order, error)
	FindEventOrganizerUserID(eventID string) (organizerUserID string, eventTitle string, err error)
	FindAdminUserID() (string, error)
	GetEventBarcodeType(eventID string) string
	SyncTicketBarcodeTypes() error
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

func (r *orderRepository) FindEventOrganizerUserID(eventID string) (string, string, error) {
	var res struct {
		UserID string
		Title  string
	}
	err := r.db.Table("events").
		Select("organizers.user_id, events.title").
		Joins("JOIN organizers ON organizers.id = events.organizer_id").
		Where("events.id = ?", eventID).
		Scan(&res).Error
	if err != nil {
		return "", "", err
	}
	return res.UserID, res.Title, nil
}

func (r *orderRepository) FindAdminUserID() (string, error) {
	var adminUser model.User
	err := r.db.Where("role = ? AND deleted_at IS NULL", model.RoleSuperAdmin).Order("created_at ASC").First(&adminUser).Error
	if err != nil {
		return "", err
	}
	return adminUser.ID, nil
}

func (r *orderRepository) FindPaidOrdersWithoutTickets(userID string) ([]model.Order, error) {
	var orders []model.Order
	err := r.db.Preload("Items").
		Joins("LEFT JOIN tickets ON tickets.order_id = orders.id").
		Where("orders.user_id = ? AND orders.status = ? AND tickets.id IS NULL", userID, model.OrderStatusPaid).
		Find(&orders).Error
	return orders, err
}

func (r *orderRepository) GetEventBarcodeType(eventID string) string {
	if eventID == "" {
		return "DYNAMIC"
	}
	var res struct {
		BarcodeType string
	}
	if err := r.db.Table("events").Select("barcode_type").Where("id = ?", eventID).Scan(&res).Error; err == nil && res.BarcodeType != "" {
		return res.BarcodeType
	}
	return "DYNAMIC"
}

func (r *orderRepository) SyncTicketBarcodeTypes() error {
	return r.db.Exec(`
		UPDATE tickets t
		JOIN orders o ON t.order_id = o.id
		JOIN events e ON o.event_id = e.id
		SET t.barcode_type = e.barcode_type
		WHERE e.barcode_type != '' AND t.barcode_type != e.barcode_type
	`).Error
}

