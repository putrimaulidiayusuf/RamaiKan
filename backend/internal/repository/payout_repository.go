package repository

import (
	"errors"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
)

type PayoutRepository interface {
	Create(payout *model.EventPayout) error
	FindByID(id string) (*model.EventPayout, error)
	ListByOrganizerID(organizerID string, page, limit int) ([]model.EventPayout, int64, error)
	ListAll(page, limit int, statusFilter string) ([]model.EventPayout, int64, error)
	GetTotalPayoutsByEventID(eventID string) (float64, error)
	Update(payout *model.EventPayout) error
}

type payoutRepository struct {
	db *gorm.DB
}

func NewPayoutRepository(db *gorm.DB) PayoutRepository {
	return &payoutRepository{db: db}
}

func (r *payoutRepository) Create(payout *model.EventPayout) error {
	return r.db.Create(payout).Error
}

func (r *payoutRepository) Update(payout *model.EventPayout) error {
	return r.db.Save(payout).Error
}

func (r *payoutRepository) FindByID(id string) (*model.EventPayout, error) {
	var payout model.EventPayout
	err := r.db.Preload("Event").Where("id = ?", id).First(&payout).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &payout, nil
}

func (r *payoutRepository) ListByOrganizerID(organizerID string, page, limit int) ([]model.EventPayout, int64, error) {
	var payouts []model.EventPayout
	var total int64

	query := r.db.Model(&model.EventPayout{}).Where("organizer_id = ?", organizerID)
	if err := query.Count(&total).Error; err != nil {
		return nil, 0, err
	}

	offset := (page - 1) * limit
	err := query.Preload("Event").Order("requested_at DESC").Limit(limit).Offset(offset).Find(&payouts).Error
	if err != nil {
		return nil, 0, err
	}
	return payouts, total, nil
}

func (r *payoutRepository) ListAll(page, limit int, statusFilter string) ([]model.EventPayout, int64, error) {
	var payouts []model.EventPayout
	var total int64

	query := r.db.Model(&model.EventPayout{})
	if statusFilter != "" {
		query = query.Where("status = ?", statusFilter)
	}

	if err := query.Count(&total).Error; err != nil {
		return nil, 0, err
	}

	offset := (page - 1) * limit
	err := query.Preload("Event").Order("requested_at DESC").Limit(limit).Offset(offset).Find(&payouts).Error
	if err != nil {
		return nil, 0, err
	}
	return payouts, total, nil
}

func (r *payoutRepository) GetTotalPayoutsByEventID(eventID string) (float64, error) {
	var total float64
	// Sum both PENDING and APPROVED (exclude FAILED)
	err := r.db.Model(&model.EventPayout{}).
		Where("event_id = ? AND status IN ('PENDING', 'APPROVED')", eventID).
		Select("COALESCE(SUM(amount), 0)").
		Scan(&total).Error
	return total, err
}

