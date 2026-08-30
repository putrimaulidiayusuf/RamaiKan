package repository

import (
	"errors"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
)

type EventScheduleRepository interface {
	FindByID(id string) (*model.EventSchedule, error)
	FindAllByEventID(eventID string) ([]model.EventSchedule, error)
}

type eventScheduleRepository struct {
	db *gorm.DB
}

func NewEventScheduleRepository(db *gorm.DB) EventScheduleRepository {
	return &eventScheduleRepository{db: db}
}

func (r *eventScheduleRepository) FindByID(id string) (*model.EventSchedule, error) {
	var schedule model.EventSchedule
	err := r.db.Where("id = ?", id).First(&schedule).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &schedule, nil
}

func (r *eventScheduleRepository) FindAllByEventID(eventID string) ([]model.EventSchedule, error) {
	var schedules []model.EventSchedule
	err := r.db.Where("event_id = ?", eventID).Order("start_time ASC").Find(&schedules).Error
	if err != nil {
		return nil, err
	}
	return schedules, nil
}
