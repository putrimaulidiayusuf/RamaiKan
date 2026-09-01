package repository

import (
	"errors"
	"time"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
)

// SeatRepository defines operations for the seats table.
type SeatRepository interface {
	BulkCreate(seats []model.Seat) error
	FindAllByEvent(eventID string) ([]model.Seat, error)
	FindByID(id string, eventID string) (*model.Seat, error)
	Update(seat *model.Seat) error
	FindActiveHoldsForSchedule(scheduleID string) ([]model.TicketHold, error)
	FindHoldByID(id string) (*model.TicketHold, error)
	FindHoldsByIDs(ids []string, userID string) ([]model.TicketHold, error)
	CreateHold(hold *model.TicketHold) error
	UpdateHold(hold *model.TicketHold) error
	UpdateHolds(holds []model.TicketHold) error
	HasActiveHoldOrBooking(scheduleID string, seatID string) (bool, error)
	GetActiveGAHoldsAndBookings(scheduleID string, categoryID string) (int64, error)
	FindAvailableSeatsByCategory(scheduleID string, categoryID string, limit int) ([]model.Seat, error)
	FindSiblingHolds(scheduleID, categoryID, userID string, expiresAt time.Time) ([]model.TicketHold, error)
}

type seatRepository struct {
	db *gorm.DB
}

// NewSeatRepository creates a new SeatRepository instance.
func NewSeatRepository(db *gorm.DB) SeatRepository {
	return &seatRepository{db: db}
}

func (r *seatRepository) BulkCreate(seats []model.Seat) error {
	if len(seats) == 0 {
		return nil
	}
	return r.db.CreateInBatches(&seats, 100).Error
}

func (r *seatRepository) FindAllByEvent(eventID string) ([]model.Seat, error) {
	var seats []model.Seat
	err := r.db.Preload("TicketCategory").Where("event_id = ?", eventID).Order("row_label ASC, seat_number ASC").Find(&seats).Error
	if err != nil {
		return nil, err
	}
	return seats, nil
}

func (r *seatRepository) FindByID(id string, eventID string) (*model.Seat, error) {
	var seat model.Seat
	err := r.db.Preload("TicketCategory").Where("id = ? AND event_id = ?", id, eventID).First(&seat).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &seat, nil
}

func (r *seatRepository) Update(seat *model.Seat) error {
	return r.db.Save(seat).Error
}

func (r *seatRepository) FindActiveHoldsForSchedule(scheduleID string) ([]model.TicketHold, error) {
	var holds []model.TicketHold
	now := time.Now()
	// Active holds are either CHECKED_OUT or HELD with expires_at > now
	err := r.db.Where("schedule_id = ? AND (status = ? OR (status = ? AND expires_at > ?))",
		scheduleID, model.HoldStatusCheckedOut, model.HoldStatusHeld, now).Find(&holds).Error
	if err != nil {
		return nil, err
	}
	return holds, nil
}

func (r *seatRepository) FindHoldByID(id string) (*model.TicketHold, error) {
	var hold model.TicketHold
	err := r.db.Where("id = ?", id).First(&hold).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &hold, nil
}

func (r *seatRepository) CreateHold(hold *model.TicketHold) error {
	return r.db.Create(hold).Error
}

func (r *seatRepository) UpdateHold(hold *model.TicketHold) error {
	return r.db.Save(hold).Error
}

func (r *seatRepository) HasActiveHoldOrBooking(scheduleID string, seatID string) (bool, error) {
	var count int64
	now := time.Now()
	err := r.db.Model(&model.TicketHold{}).Where(
		"schedule_id = ? AND seat_id = ? AND (status = ? OR (status = ? AND expires_at > ?))",
		scheduleID, seatID, model.HoldStatusCheckedOut, model.HoldStatusHeld, now,
	).Count(&count).Error
	if err != nil {
		return false, err
	}
	return count > 0, nil
}

func (r *seatRepository) GetActiveGAHoldsAndBookings(scheduleID string, categoryID string) (int64, error) {
	var count int64
	now := time.Now()
	err := r.db.Model(&model.TicketHold{}).Where(
		"schedule_id = ? AND ticket_category_id = ? AND (status = ? OR (status = ? AND expires_at > ?))",
		scheduleID, categoryID, model.HoldStatusCheckedOut, model.HoldStatusHeld, now,
	).Count(&count).Error
	return count, err
}

func (r *seatRepository) FindHoldsByIDs(ids []string, userID string) ([]model.TicketHold, error) {
	var holds []model.TicketHold
	err := r.db.Where("id IN ? AND user_id = ?", ids, userID).Find(&holds).Error
	return holds, err
}

func (r *seatRepository) UpdateHolds(holds []model.TicketHold) error {
	return r.db.Save(&holds).Error
}

func (r *seatRepository) FindAvailableSeatsByCategory(scheduleID string, categoryID string, limit int) ([]model.Seat, error) {
	var seats []model.Seat
	now := time.Now()
	subQuery := r.db.Model(&model.TicketHold{}).Select("seat_id").Where(
		"schedule_id = ? AND (status = ? OR (status = ? AND expires_at > ?)) AND seat_id IS NOT NULL",
		scheduleID, model.HoldStatusCheckedOut, model.HoldStatusHeld, now,
	)

	err := r.db.Preload("TicketCategory").Where(
		"ticket_category_id = ? AND status = 'AVAILABLE' AND id NOT IN (?)",
		categoryID, subQuery,
	).Order("row_label ASC, seat_number ASC").Limit(limit).Find(&seats).Error

	return seats, err
}

func (r *seatRepository) FindSiblingHolds(scheduleID, categoryID, userID string, expiresAt time.Time) ([]model.TicketHold, error) {
	var holds []model.TicketHold
	minExp := expiresAt.Add(-5 * time.Second)
	maxExp := expiresAt.Add(5 * time.Second)
	err := r.db.Where(
		"schedule_id = ? AND ticket_category_id = ? AND user_id = ? AND status = ? AND expires_at BETWEEN ? AND ?",
		scheduleID, categoryID, userID, model.HoldStatusHeld, minExp, maxExp,
	).Find(&holds).Error
	return holds, err
}

