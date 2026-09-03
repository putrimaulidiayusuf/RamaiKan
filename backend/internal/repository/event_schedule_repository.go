package repository

import (
	"errors"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
)

type EventScheduleRepository interface {
	Create(schedule *model.EventSchedule) error
	Update(schedule *model.EventSchedule) error
	Delete(id string) error
	FindByID(id string) (*model.EventSchedule, error)
	FindAllByEventID(eventID string) ([]model.EventSchedule, error)
}

type eventScheduleRepository struct {
	db *gorm.DB
}

func NewEventScheduleRepository(db *gorm.DB) EventScheduleRepository {
	return &eventScheduleRepository{db: db}
}

func (r *eventScheduleRepository) Create(schedule *model.EventSchedule) error {
	return r.db.Create(schedule).Error
}

func (r *eventScheduleRepository) Update(schedule *model.EventSchedule) error {
	return r.db.Save(schedule).Error
}

func (r *eventScheduleRepository) Delete(id string) error {
	return r.db.Where("id = ?", id).Delete(&model.EventSchedule{}).Error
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
