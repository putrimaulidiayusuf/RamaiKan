package repository

import (
	"errors"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
)

type PaymentRepository interface {
	Create(payment *model.Payment) error
	Update(payment *model.Payment) error
	FindByID(id string) (*model.Payment, error)
	FindByOrderID(orderID string) (*model.Payment, error)
	FindPendingPaymentsByUserID(userID string) ([]model.Payment, error)
	UpdatePaymentAndSettleOrder(payment *model.Payment, order *model.Order, tickets []model.Ticket) error
	SaveCallback(callback *model.PaymentCallback) error
	FindCallback(transactionID string, status string) (*model.PaymentCallback, error)
}

type paymentRepository struct {
	db *gorm.DB
}

func NewPaymentRepository(db *gorm.DB) PaymentRepository {
	return &paymentRepository{db: db}
}

func (r *paymentRepository) Create(payment *model.Payment) error {
	return r.db.Create(payment).Error
}

func (r *paymentRepository) Update(payment *model.Payment) error {
	return r.db.Save(payment).Error
}

func (r *paymentRepository) FindByID(id string) (*model.Payment, error) {
	var payment model.Payment
	err := r.db.Where("id = ?", id).First(&payment).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &payment, nil
}

func (r *paymentRepository) FindByOrderID(orderID string) (*model.Payment, error) {
	var payment model.Payment
	err := r.db.Where("order_id = ?", orderID).First(&payment).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &payment, nil
}

func (r *paymentRepository) FindPendingPaymentsByUserID(userID string) ([]model.Payment, error) {
	var payments []model.Payment
	err := r.db.Table("payments").
		Joins("JOIN orders ON orders.id = payments.order_id").
		Where("orders.user_id = ? AND payments.status = ?", userID, model.PaymentStatusPending).
		Order("payments.created_at DESC").
		Limit(10).
		Find(&payments).Error
	return payments, err
}

func (r *paymentRepository) UpdatePaymentAndSettleOrder(payment *model.Payment, order *model.Order, tickets []model.Ticket) error {
	return r.db.Transaction(func(tx *gorm.DB) error {
		// Update payment status and details
		if err := tx.Save(payment).Error; err != nil {
			return err
		}
		// Update order status without interfering with preloaded items
		if err := tx.Model(&model.Order{}).Where("id = ?", order.ID).Updates(map[string]interface{}{
			"status":     order.Status,
			"updated_at": order.UpdatedAt,
		}).Error; err != nil {
			return err
		}
		// Create tickets
		if len(tickets) > 0 {
			if err := tx.Create(&tickets).Error; err != nil {
				return err
			}
		}
		return nil
	})
}

func (r *paymentRepository) SaveCallback(callback *model.PaymentCallback) error {
	return r.db.Create(callback).Error
}

func (r *paymentRepository) FindCallback(transactionID string, status string) (*model.PaymentCallback, error) {
	if transactionID == "" {
		return nil, nil
	}
	var cb model.PaymentCallback
	err := r.db.Where("transaction_id = ? AND status = ?", transactionID, status).First(&cb).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &cb, nil
}
