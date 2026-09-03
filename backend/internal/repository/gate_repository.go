package repository

import (
	"errors"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
)

type GateRepository interface {
	CreateGate(gate *model.Gate) error
	FindGateByID(id string) (*model.Gate, error)
	FindGatesByEventID(eventID string) ([]model.Gate, error)
	FindDeviceByID(id string) (*model.GateDevice, error)
	FindEventByID(id string) (*model.Event, error)
	FindVenueByID(id string) (*model.Venue, error)
	FindTicketsForWhitelist(eventID string) ([]model.Ticket, error)
	CreateGateLog(gateLog *model.GateLog) error
	FindGateLogByID(id string) (*model.GateLog, error)
	CreateOfflineSyncLog(syncLog *model.OfflineSyncLog) error
	FindOfflineSyncLogByGateLogID(gateLogID string) (*model.OfflineSyncLog, error)
	CreateAuditLog(auditLog *model.AuditLog) error
}

type gateRepository struct {
	db *gorm.DB
}

func NewGateRepository(db *gorm.DB) GateRepository {
	return &gateRepository{db: db}
}

func (r *gateRepository) CreateGate(gate *model.Gate) error {
	return r.db.Create(gate).Error
}

func (r *gateRepository) FindGatesByEventID(eventID string) ([]model.Gate, error) {
	var gates []model.Gate
	err := r.db.Where("event_id = ?", eventID).Order("created_at ASC").Find(&gates).Error
	return gates, err
}

func (r *gateRepository) FindGateByID(id string) (*model.Gate, error) {
	var gate model.Gate
	err := r.db.Where("id = ?", id).First(&gate).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &gate, nil
}

func (r *gateRepository) FindDeviceByID(id string) (*model.GateDevice, error) {
	var device model.GateDevice
	err := r.db.Where("id = ?", id).First(&device).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &device, nil
}

func (r *gateRepository) FindEventByID(id string) (*model.Event, error) {
	var event model.Event
	err := r.db.Where("id = ?", id).First(&event).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &event, nil
}

func (r *gateRepository) FindVenueByID(id string) (*model.Venue, error) {
	var venue model.Venue
	err := r.db.Where("id = ?", id).First(&venue).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &venue, nil
}
func (r *gateRepository) FindTicketsForWhitelist(eventID string) ([]model.Ticket, error) {
	var tickets []model.Ticket
	// Join order to event
	err := r.db.Table("tickets").
		Select("tickets.*").
		Joins("JOIN orders ON orders.id = tickets.order_id").
		Where("orders.event_id = ? AND tickets.status = ?", eventID, model.TicketStatusUnused).
		Find(&tickets).Error
	return tickets, err
}

func (r *gateRepository) CreateGateLog(gateLog *model.GateLog) error {
	return r.db.Create(gateLog).Error
}

func (r *gateRepository) FindGateLogByID(id string) (*model.GateLog, error) {
	var log model.GateLog
	err := r.db.Where("id = ?", id).First(&log).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &log, nil
}

func (r *gateRepository) CreateOfflineSyncLog(syncLog *model.OfflineSyncLog) error {
	return r.db.Create(syncLog).Error
}

func (r *gateRepository) FindOfflineSyncLogByGateLogID(gateLogID string) (*model.OfflineSyncLog, error) {
	var syncLog model.OfflineSyncLog
	err := r.db.Where("gate_log_id = ?", gateLogID).First(&syncLog).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &syncLog, nil
}

func (r *gateRepository) CreateAuditLog(auditLog *model.AuditLog) error {
	return r.db.Create(auditLog).Error
}
