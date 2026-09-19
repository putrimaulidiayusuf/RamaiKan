package repository

import (
	"errors"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
)

type GateRepository interface {
	CreateGate(gate *model.Gate) error
	UpdateGate(gate *model.Gate) error
	FindGateByID(id string) (*model.Gate, error)
	FindGatesByEventID(eventID string) ([]model.Gate, error)
	FindDeviceByID(id string) (*model.GateDevice, error)
	CreateDevice(device *model.GateDevice) error
	FindEventByID(id string) (*model.Event, error)
	FindVenueByID(id string) (*model.Venue, error)
	FindTicketsForWhitelist(eventID string) ([]model.Ticket, error)
	CreateGateLog(gateLog *model.GateLog) error
	FindGateLogByID(id string) (*model.GateLog, error)
	CreateOfflineSyncLog(syncLog *model.OfflineSyncLog) error
	FindOfflineSyncLogByGateLogID(gateLogID string) (*model.OfflineSyncLog, error)
	CreateAuditLog(auditLog *model.AuditLog) error
	FindGatesByTenantID(tenantID string) ([]model.Gate, error)
	FindGateLogsByUserID(userID string, limit int) ([]model.GateLog, error)
	FindDefaultDeviceForVenue(venueID string) (*model.GateDevice, error)
	CreateOrganizerStaff(staff *model.OrganizerStaff) error
	FindStaffsByOrganizerID(organizerID string) ([]model.OrganizerStaff, error)
	FindStaffByID(id string) (*model.OrganizerStaff, error)
	FindStaffByCode(organizerID, staffCode string) (*model.OrganizerStaff, error)
	DeleteStaff(id string) error
	DeleteGate(id string) error
	GetGateScanReport(eventID string) (*GateScanReportData, error)
}

type GateStatSummary struct {
	GateID           string `json:"gateId"`
	GateName         string `json:"gateName"`
	TotalScans       int64  `json:"totalScans"`
	ValidScans       int64  `json:"validScans"`
	InvalidScans     int64  `json:"invalidScans"`
	AlreadyUsedScans int64  `json:"alreadyUsedScans"`
}

type StaffScanSummary struct {
	StaffID      string `json:"staffId"`
	StaffName    string `json:"staffName"`
	StaffCode    string `json:"staffCode"`
	TotalScans   int64  `json:"totalScans"`
	ValidScans   int64  `json:"validScans"`
	InvalidScans int64  `json:"invalidScans"`
}

type GateScanReportData struct {
	TotalScans       int64              `json:"totalScans"`
	ValidScans       int64              `json:"validScans"`
	InvalidScans     int64              `json:"invalidScans"`
	AlreadyUsedScans int64              `json:"alreadyUsedScans"`
	PerGate          []GateStatSummary  `json:"perGate"`
	PerStaff         []StaffScanSummary `json:"perStaff"`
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

func (r *gateRepository) UpdateGate(gate *model.Gate) error {
	return r.db.Save(gate).Error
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

func (r *gateRepository) CreateDevice(device *model.GateDevice) error {
	return r.db.Create(device).Error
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

func (r *gateRepository) FindGatesByTenantID(tenantID string) ([]model.Gate, error) {
	var gates []model.Gate
	err := r.db.Table("gates").
		Select("DISTINCT gates.*").
		Joins("LEFT JOIN events ON events.id = gates.event_id").
		Joins("LEFT JOIN venues ON venues.id = gates.venue_id").
		Where("events.tenant_id = ? OR venues.tenant_id = ?", tenantID, tenantID).
		Order("gates.created_at DESC").
		Find(&gates).Error
	return gates, err
}

func (r *gateRepository) FindGateLogsByUserID(userID string, limit int) ([]model.GateLog, error) {
	var logs []model.GateLog
	if limit <= 0 {
		limit = 50
	}
	err := r.db.Preload("Ticket").Preload("Gate").Where("user_id = ?", userID).Order("scanned_at DESC").Limit(limit).Find(&logs).Error
	return logs, err
}

func (r *gateRepository) FindDefaultDeviceForVenue(venueID string) (*model.GateDevice, error) {
	var device model.GateDevice
	err := r.db.Where("venue_id = ?", venueID).Order("created_at ASC").First(&device).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &device, nil
}

func (r *gateRepository) CreateOrganizerStaff(staff *model.OrganizerStaff) error {
	return r.db.Create(staff).Error
}

func (r *gateRepository) FindStaffsByOrganizerID(organizerID string) ([]model.OrganizerStaff, error) {
	var staffs []model.OrganizerStaff
	err := r.db.Preload("User").Preload("Gate").Where("organizer_id = ?", organizerID).Order("created_at DESC").Find(&staffs).Error
	return staffs, err
}

func (r *gateRepository) FindStaffByID(id string) (*model.OrganizerStaff, error) {
	var staff model.OrganizerStaff
	err := r.db.Preload("User").Preload("Gate").Where("id = ?", id).First(&staff).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &staff, nil
}

func (r *gateRepository) FindStaffByCode(organizerID, staffCode string) (*model.OrganizerStaff, error) {
	var staff model.OrganizerStaff
	err := r.db.Preload("User").Preload("Gate").Where("organizer_id = ? AND staff_code = ?", organizerID, staffCode).First(&staff).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &staff, nil
}

func (r *gateRepository) DeleteStaff(id string) error {
	return r.db.Where("id = ?", id).Delete(&model.OrganizerStaff{}).Error
}

func (r *gateRepository) DeleteGate(id string) error {
	_ = r.db.Where("gate_id = ?", id).Delete(&model.OrganizerStaff{}).Error
	_ = r.db.Model(&model.Booth{}).Where("gate_id = ?", id).Update("gate_id", nil).Error
	return r.db.Where("id = ?", id).Delete(&model.Gate{}).Error
}

func (r *gateRepository) GetGateScanReport(eventID string) (*GateScanReportData, error) {
	// Subquery for gates in this event
	gateSubQuery := r.db.Table("gates").Select("id").Where("event_id = ?", eventID)

	var totalScans int64
	var validScans int64
	var invalidScans int64
	var alreadyUsedScans int64

	_ = r.db.Model(&model.GateLog{}).Where("gate_id IN (?)", gateSubQuery).Count(&totalScans)
	_ = r.db.Model(&model.GateLog{}).Where("gate_id IN (?) AND result = ?", gateSubQuery, model.ResultSuccess).Count(&validScans)
	_ = r.db.Model(&model.GateLog{}).Where("gate_id IN (?) AND result = ?", gateSubQuery, model.ResultInvalid).Count(&invalidScans)
	_ = r.db.Model(&model.GateLog{}).Where("gate_id IN (?) AND result = ?", gateSubQuery, model.ResultFailed).Count(&alreadyUsedScans)

	var perGate []GateStatSummary
	_ = r.db.Table("gates").
		Select(`gates.id as gate_id, gates.name as gate_name,
			COUNT(gate_logs.id) as total_scans,
			COALESCE(SUM(CASE WHEN gate_logs.result = 'SUCCESS' THEN 1 ELSE 0 END), 0) as valid_scans,
			COALESCE(SUM(CASE WHEN gate_logs.result = 'INVALID' THEN 1 ELSE 0 END), 0) as invalid_scans,
			COALESCE(SUM(CASE WHEN gate_logs.result = 'FAILED' THEN 1 ELSE 0 END), 0) as already_used_scans`).
		Joins("LEFT JOIN gate_logs ON gate_logs.gate_id = gates.id").
		Where("gates.event_id = ?", eventID).
		Group("gates.id, gates.name").
		Scan(&perGate)

	var perStaff []StaffScanSummary
	_ = r.db.Table("organizer_staffs").
		Select(`organizer_staffs.id as staff_id, users.name as staff_name, COALESCE(organizer_staffs.staff_code, '') as staff_code,
			COUNT(gate_logs.id) as total_scans,
			COALESCE(SUM(CASE WHEN gate_logs.result = 'SUCCESS' THEN 1 ELSE 0 END), 0) as valid_scans,
			COALESCE(SUM(CASE WHEN gate_logs.result != 'SUCCESS' THEN 1 ELSE 0 END), 0) as invalid_scans`).
		Joins("JOIN users ON users.id = organizer_staffs.user_id").
		Joins("LEFT JOIN gate_logs ON gate_logs.user_id = users.id AND gate_logs.gate_id IN (SELECT id FROM gates WHERE event_id = ?)", eventID).
		Where("organizer_staffs.gate_id IN (SELECT id FROM gates WHERE event_id = ?)", eventID).
		Group("organizer_staffs.id, users.name, organizer_staffs.staff_code").
		Scan(&perStaff)

	return &GateScanReportData{
		TotalScans:       totalScans,
		ValidScans:       validScans,
		InvalidScans:     invalidScans,
		AlreadyUsedScans: alreadyUsedScans,
		PerGate:          perGate,
		PerStaff:         perStaff,
	}, nil
}

