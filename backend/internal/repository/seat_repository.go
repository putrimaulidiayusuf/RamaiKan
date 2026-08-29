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
