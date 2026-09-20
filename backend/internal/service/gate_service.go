package service

import (
	"crypto/sha256"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/repository"
	"golang.org/x/crypto/bcrypt"
)

// Sentinel errors for gate operations
var (
	ErrGateNotFound      = errors.New("gate not found")
	ErrDeviceNotFound    = errors.New("gate device not found")
	ErrInvalidQRToken    = errors.New("the scanned QR token has expired or is invalid")
	ErrTicketAlreadyUsed = errors.New("ticket has already been validated and marked as USED")
	ErrTenantMismatch    = errors.New("access denied: tenant isolation violation")
	ErrGateNotOpenYet    = errors.New("gate belum dibuka untuk pemindaian tiket")
	ErrGateAlreadyClosed = errors.New("gate pemindaian telah ditutup")
	ErrEventMismatch     = errors.New("tiket bukan untuk event penugasan Anda")
	ErrDynamicBarcodeRequired = errors.New("event ini mewajibkan pemindaian barcode dinamis (30 detik)")
)

// Request/Response DTOs

type RegisterGateRequest struct {
	EventID          string  `json:"eventId" binding:"required,uuid"`
	Name             string  `json:"name" binding:"required"`
	Location         *string `json:"location"`
	AccessCode       *string `json:"accessCode"`
	CurrentStaffName *string `json:"currentStaffName"`
	StaffPhone       *string `json:"staffPhone"`
	ScanStartTime    *string `json:"scanStartTime"`
	ScanEndTime      *string `json:"scanEndTime"`
}

type UpdateGateRequest struct {
	Name             *string `json:"name"`
	Location         *string `json:"location"`
	AccessCode       *string `json:"accessCode"`
	CurrentStaffName *string `json:"currentStaffName"`
	StaffPhone       *string `json:"staffPhone"`
	ScanStartTime    *string `json:"scanStartTime"`
	ScanEndTime      *string `json:"scanEndTime"`
	Status           *string `json:"status" binding:"omitempty,oneof=ACTIVE INACTIVE"`
}

type CreateOrganizerStaffRequest struct {
	Name      string  `json:"name" binding:"required"`
	Email     string  `json:"email" binding:"required,email"`
	Password  string  `json:"password" binding:"required,min=6"`
	StaffCode string  `json:"staffCode" binding:"required"`
	Position  *string `json:"position"`
	GateID    *string `json:"gateId"`
}

type OnlineValidateRequest struct {
	DynamicQRToken string `json:"dynamicQrToken" binding:"required"`
	GateID         string `json:"gateId" binding:"required,uuid"`
	DeviceID       string `json:"deviceId" binding:"required"`
}

type GateValidationResponse struct {
	TicketCode     string    `json:"ticketCode"`
	IsValid        bool      `json:"isValid"`
	ValidationTime time.Time `json:"validationTime"`
	GateName       string    `json:"gateName"`
	DeviceName     string    `json:"deviceName"`
	ErrorReason    *string   `json:"errorReason,omitempty"`
}

type WhitelistEntry struct {
	TicketCode       string `json:"ticketCode"`
	SecureHash       string `json:"secureHash"`
	TicketCategoryID string `json:"ticketCategoryId"`
}

type WhitelistResponse struct {
	EventID       string           `json:"eventId"`
	SyncTimestamp time.Time        `json:"syncTimestamp"`
	Whitelist     []WhitelistEntry `json:"whitelist"`
}

type SyncLogEntry struct {
	LogID       string    `json:"logId" binding:"required,uuid"`
	TicketCode  string    `json:"ticketCode" binding:"required"`
	ValidatedAt time.Time `json:"validatedAt" binding:"required"`
	Status      string    `json:"status" binding:"required"`
	GateID      string    `json:"gateId" binding:"required,uuid"`
}

type SyncOfflineRequest struct {
	DeviceID string         `json:"deviceId" binding:"required"`
	SyncLogs []SyncLogEntry `json:"syncLogs" binding:"required,dive"`
}

type SyncAnomaly struct {
	TicketCode string `json:"ticketCode"`
	Reason     string `json:"reason"`
}

type SyncResponse struct {
	ProcessedCount  int           `json:"processedCount"`
	DuplicatesCount int           `json:"duplicatesCount"`
	Anomalies       []SyncAnomaly `json:"anomalies"`
}

type StaffAssignmentResponse struct {
	ServerTime    time.Time         `json:"serverTime"`
	GateStatus    string            `json:"gateStatus"` // "OPEN" or "CLOSED"
	Gate          *model.Gate       `json:"gate"`
	Event         *model.Event      `json:"event"`
	DefaultDevice *model.GateDevice `json:"defaultDevice"`
	StaffCode     *string           `json:"staffCode,omitempty"`
	Position      *string           `json:"position,omitempty"`
	StaffName     string            `json:"staffName,omitempty"`
	OrganizerName string            `json:"organizerName,omitempty"`
}

// Service interface

type GateService interface {
	RegisterGate(userID string, req *RegisterGateRequest) (*model.Gate, error)
	ListGatesByEventID(userID string, eventID string) ([]model.Gate, error)
	ListGatesByOrganizer(organizerUserID string) ([]model.Gate, error)
	DownloadWhitelist(userID string, deviceID string, eventID string) (*WhitelistResponse, error)
	ValidateTicketOnline(userID string, req *OnlineValidateRequest) (*GateValidationResponse, error)
	SyncOfflineLogs(userID string, req *SyncOfflineRequest) (*SyncResponse, error)
	GetStaffAssignment(userID string) (*StaffAssignmentResponse, error)
	GetMyGateLogs(userID string, limit int) ([]model.GateLog, error)
	CreateOrganizerStaff(organizerUserID string, req *CreateOrganizerStaffRequest) (*model.OrganizerStaff, error)
	ListOrganizerStaffs(organizerUserID string) ([]model.OrganizerStaff, error)
	DeleteOrganizerStaff(organizerUserID string, staffID string) error
	UpdateGate(organizerUserID string, gateID string, req *UpdateGateRequest) (*model.Gate, error)
	DeleteGate(organizerUserID string, gateID string) error
	GetGateReport(organizerUserID string, eventID string) (*repository.GateScanReportData, error)
	SetEntitlementService(entitlementSvc EntitlementService)
}

type gateService struct {
	gateRepo       repository.GateRepository
	ticketRepo     repository.TicketRepository
	userRepo       repository.UserRepository
	organizerRepo  repository.OrganizerRepository
	cfg            *config.Config
	entitlementSvc EntitlementService
}

func (s *gateService) SetEntitlementService(entitlementSvc EntitlementService) {
	s.entitlementSvc = entitlementSvc
}

func NewGateService(
	gateRepo repository.GateRepository,
	ticketRepo repository.TicketRepository,
	userRepo repository.UserRepository,
	organizerRepo repository.OrganizerRepository,
	cfg *config.Config,
) GateService {
	return &gateService{
		gateRepo:      gateRepo,
		ticketRepo:    ticketRepo,
		userRepo:      userRepo,
		organizerRepo: organizerRepo,
		cfg:           cfg,
	}
}

// RegisterGate creates a gate for an event. Organizer-only, tenant-isolated.
func (s *gateService) RegisterGate(userID string, req *RegisterGateRequest) (*model.Gate, error) {
	// 1. Verify the event exists
	event, err := s.gateRepo.FindEventByID(req.EventID)
	if err != nil {
		return nil, err
	}
	if event == nil {
		return nil, ErrEventNotFound
	}

	// 2. Tenant isolation: verify user belongs to same tenant as event
	user, err := s.userRepo.FindByID(userID)
	if err != nil {
		return nil, err
	}
	if user == nil || user.TenantID == nil || *user.TenantID != event.TenantID {
		return nil, ErrTenantMismatch
	}

	accessCode := ""
	if req.AccessCode != nil && *req.AccessCode != "" {
		accessCode = *req.AccessCode
	} else {
		prefix := strings.ToUpper(strings.ReplaceAll(req.Name, " ", ""))
		if len(prefix) > 10 {
			prefix = prefix[:10]
		}
		accessCode = fmt.Sprintf("GATE-%s-%s", prefix, strings.ToUpper(uuid.NewString()[:6]))
	}
	evPrefix := req.EventID
	if len(evPrefix) > 8 {
		evPrefix = evPrefix[:8]
	}
	barcodeToken := fmt.Sprintf("GATE_AUTH_%s_%s", evPrefix, uuid.NewString()[:8])

	gate := &model.Gate{
		ID:               uuid.NewString(),
		VenueID:          &event.VenueID,
		EventID:          &req.EventID,
		Name:             req.Name,
		Location:         req.Location,
		AccessCode:       accessCode,
		BarcodeToken:     &barcodeToken,
		CurrentStaffName: req.CurrentStaffName,
		StaffPhone:       req.StaffPhone,
		ScanStartTime:    req.ScanStartTime,
		ScanEndTime:      req.ScanEndTime,
		Status:           model.GateStatusActive,
	}

	if err := s.gateRepo.CreateGate(gate); err != nil {
		return nil, err
	}
	return gate, nil
}

// ListGatesByEventID returns all gates registered for an event with tenant verification.
func (s *gateService) ListGatesByEventID(userID string, eventID string) ([]model.Gate, error) {
	event, err := s.gateRepo.FindEventByID(eventID)
	if err != nil {
		return nil, err
	}
	if event == nil {
		return nil, ErrEventNotFound
	}

	user, err := s.userRepo.FindByID(userID)
	if err != nil {
		return nil, err
	}
	if user == nil || user.TenantID == nil || *user.TenantID != event.TenantID {
		return nil, ErrTenantMismatch
	}

	return s.gateRepo.FindGatesByEventID(eventID)
}

// ListGatesByOrganizer returns all gates registered under the organizer's tenant context.
func (s *gateService) ListGatesByOrganizer(userID string) ([]model.Gate, error) {
	user, err := s.userRepo.FindByID(userID)
	if err != nil {
		return nil, err
	}
	if user == nil || user.TenantID == nil {
		return []model.Gate{}, nil
	}

	return s.gateRepo.FindGatesByTenantID(*user.TenantID)
}

// DownloadWhitelist returns ticket validation data for offline scanner use.
func (s *gateService) DownloadWhitelist(userID string, deviceID string, eventID string) (*WhitelistResponse, error) {
	// 1. Verify device exists
	device, err := s.gateRepo.FindDeviceByID(deviceID)
	if err != nil {
		return nil, err
	}
	if device == nil {
		return nil, ErrDeviceNotFound
	}

	// 2. Verify event exists
	event, err := s.gateRepo.FindEventByID(eventID)
	if err != nil {
		return nil, err
	}
	if event == nil {
		return nil, ErrEventNotFound
	}

	// 3. Tenant isolation: verify user tenant matches event tenant
	user, err := s.userRepo.FindByID(userID)
	if err != nil {
		return nil, err
	}
	if user == nil || user.TenantID == nil || *user.TenantID != event.TenantID {
		return nil, ErrTenantMismatch
	}

	// 4. Verify device belongs to same venue as event
	if device.VenueID != event.VenueID {
		return nil, ErrDeviceNotFound
	}

	// 5. Fetch all unused tickets for this event
	tickets, err := s.gateRepo.FindTicketsForWhitelist(eventID)
	if err != nil {
		return nil, err
	}

	// 6. Build whitelist entries with secure hash for offline TOTP validation
	whitelist := make([]WhitelistEntry, 0, len(tickets))
	for _, t := range tickets {
		seed := fmt.Sprintf("%s:%s", t.ID, s.cfg.JWTSecret)
		hash := fmt.Sprintf("%x", sha256.Sum256([]byte(seed)))
		whitelist = append(whitelist, WhitelistEntry{
			TicketCode:       t.TicketCode,
			SecureHash:       hash,
			TicketCategoryID: t.TicketCategoryID,
		})
	}

	return &WhitelistResponse{
		EventID:       eventID,
		SyncTimestamp: time.Now(),
		Whitelist:     whitelist,
	}, nil
}

// ValidateTicketOnline performs real-time ticket validation at the gate.
func (s *gateService) ValidateTicketOnline(userID string, req *OnlineValidateRequest) (*GateValidationResponse, error) {
	now := time.Now()

	// 1. Verify gate exists
	gate, err := s.gateRepo.FindGateByID(req.GateID)
	if err != nil {
		return nil, err
	}
	if gate == nil {
		return nil, ErrGateNotFound
	}

	// 2. Verify device exists (with auto-provision fallback if device is missing or default)
	device, err := s.gateRepo.FindDeviceByID(req.DeviceID)
	if err != nil {
		return nil, err
	}
	if device == nil {
		if gate.VenueID != nil && *gate.VenueID != "" {
			device, _ = s.gateRepo.FindDefaultDeviceForVenue(*gate.VenueID)
		}
		if device == nil {
			venueID := "v-default"
			if gate.VenueID != nil && *gate.VenueID != "" {
				venueID = *gate.VenueID
			}
			newDevice := &model.GateDevice{
				ID:         uuid.NewString(),
				VenueID:    venueID,
				DeviceName: "Mobile Scanner - " + gate.Name,
				DeviceType: model.DeviceTypeQrScanner,
				Status:     model.DeviceStatusActive,
				CreatedAt:  now,
				UpdatedAt:  now,
			}
			_ = s.gateRepo.CreateDevice(newDevice)
			device = newDevice
		}
	}

	// 3. Tenant isolation via gate's venue
	user, err := s.userRepo.FindByID(userID)
	if err != nil {
		return nil, err
	}
	if gate.VenueID != nil {
		venue, err := s.gateRepo.FindVenueByID(*gate.VenueID)
		if err != nil {
			return nil, err
		}
		if venue == nil || user == nil || user.TenantID == nil || *user.TenantID != venue.TenantID {
			return nil, ErrTenantMismatch
		}
	}

	// 3b. Verify gate scanning operating window if configured
	currentHourMin := now.Format("15:04")
	if gate.ScanStartTime != nil && *gate.ScanStartTime != "" && len(*gate.ScanStartTime) == 5 && currentHourMin < *gate.ScanStartTime {
		reason := fmt.Sprintf("GATE_NOT_OPEN_YET (Scan dimulai pukul %s)", *gate.ScanStartTime)
		return &GateValidationResponse{
			TicketCode:     "",
			IsValid:        false,
			ValidationTime: now,
			GateName:       gate.Name,
			DeviceName:     device.DeviceName,
			ErrorReason:    &reason,
		}, ErrGateNotOpenYet
	}
	if gate.ScanEndTime != nil && *gate.ScanEndTime != "" && len(*gate.ScanEndTime) == 5 && currentHourMin > *gate.ScanEndTime {
		reason := fmt.Sprintf("GATE_ALREADY_CLOSED (Scan berakhir pukul %s)", *gate.ScanEndTime)
		return &GateValidationResponse{
			TicketCode:     "",
			IsValid:        false,
			ValidationTime: now,
			GateName:       gate.Name,
			DeviceName:     device.DeviceName,
			ErrorReason:    &reason,
		}, ErrGateAlreadyClosed
	}

	// 4. Lookup ticket by dynamic QR token or fallback to static ticket code
	ticket, err := s.ticketRepo.FindByToken(req.DynamicQRToken)
	if err != nil {
		return nil, err
	}

	isStaticScan := false
	if ticket == nil {
		// Fallback: try finding ticket by ticket_code (static barcode scan)
		ticket, err = s.ticketRepo.FindByCode(req.DynamicQRToken)
		if err != nil {
			return nil, err
		}
		if ticket != nil {
			isStaticScan = true
		}
	}

	if ticket == nil {
		reason := "INVALID_QR_TOKEN"
		return &GateValidationResponse{
			TicketCode:     "",
			IsValid:        false,
			ValidationTime: now,
			GateName:       gate.Name,
			DeviceName:     device.DeviceName,
			ErrorReason:    &reason,
		}, ErrInvalidQRToken
	}

	// 4a. Check barcode type constraint:
	// If the ticket/event requires dynamic barcode ONLY (ticket.BarcodeType == "DYNAMIC"),
	// and the visitor scanned with a static code, reject it.
	if isStaticScan && ticket.BarcodeType == "DYNAMIC" {
		reason := "DYNAMIC_BARCODE_REQUIRED: Event ini mewajibkan barcode dinamis (refresh 30 detik). Barcode statis ditolak!"
		s.logGateScan(ticket.ID, req.DeviceID, req.GateID, &userID, model.ActionReject, model.ResultFailed, now)
		return &GateValidationResponse{
			TicketCode:     ticket.TicketCode,
			IsValid:        false,
			ValidationTime: now,
			GateName:       gate.Name,
			DeviceName:     device.DeviceName,
			ErrorReason:    &reason,
		}, ErrDynamicBarcodeRequired
	}

	// 4b. Verify event scoping: staff cannot scan tickets for an event they are not assigned to
	if gate.EventID != nil && *gate.EventID != "" && ticket.EventID != "" && ticket.EventID != *gate.EventID {
		reason := "EVENT_MISMATCH: Tiket bukan untuk event penugasan Anda"
		s.logGateScan(ticket.ID, device.ID, req.GateID, &userID, model.ActionReject, model.ResultFailed, now)
		return &GateValidationResponse{
			TicketCode:     ticket.TicketCode,
			IsValid:        false,
			ValidationTime: now,
			GateName:       gate.Name,
			DeviceName:     device.DeviceName,
			ErrorReason:    &reason,
		}, ErrEventMismatch
	}

	// 5. Check token expiration for dynamic scan (with 30s grace period for clock skew / network latency)
	if !isStaticScan && ticket.ExpiresAt != nil && now.Add(-30*time.Second).After(*ticket.ExpiresAt) {
		reason := "INVALID_QR_TOKEN: Token barcode dinamis telah kedaluwarsa"
		s.logGateScan(ticket.ID, req.DeviceID, req.GateID, &userID, model.ActionReject, model.ResultFailed, now)
		return &GateValidationResponse{
			TicketCode:     ticket.TicketCode,
			IsValid:        false,
			ValidationTime: now,
			GateName:       gate.Name,
			DeviceName:     device.DeviceName,
			ErrorReason:    &reason,
		}, ErrInvalidQRToken
	}

	// 6. Check if ticket is already used
	if ticket.Status == model.TicketStatusUsed {
		reason := "TICKET_ALREADY_USED"
		s.logGateScan(ticket.ID, req.DeviceID, req.GateID, &userID, model.ActionReject, model.ResultFailed, now)
		return &GateValidationResponse{
			TicketCode:     ticket.TicketCode,
			IsValid:        false,
			ValidationTime: now,
			GateName:       gate.Name,
			DeviceName:     device.DeviceName,
			ErrorReason:    &reason,
		}, ErrTicketAlreadyUsed
	}

	// 7. Mark ticket as USED
	ticket.Status = model.TicketStatusUsed
	ticket.UsedAt = &now
	ticket.ScannedBy = &user.Name
	ticket.GateName = &gate.Name
	if err := s.ticketRepo.Update(ticket); err != nil {
		return nil, err
	}

	// 8. Log successful scan
	s.logGateScan(ticket.ID, req.DeviceID, req.GateID, &userID, model.ActionScanIn, model.ResultSuccess, now)

	// 9. Audit log
	desc := fmt.Sprintf("Ticket %s validated at gate %s by user %s", ticket.TicketCode, gate.Name, userID)
	s.gateRepo.CreateAuditLog(&model.AuditLog{
		ID:          uuid.NewString(),
		UserID:      &userID,
		Action:      "TICKET_VALIDATED",
		EntityType:  "ticket",
		EntityID:    &ticket.ID,
		Description: &desc,
	})

	return &GateValidationResponse{
		TicketCode:     ticket.TicketCode,
		IsValid:        true,
		ValidationTime: now,
		GateName:       gate.Name,
		DeviceName:     device.DeviceName,
	}, nil
}

// SyncOfflineLogs processes offline validation logs uploaded by a gate device.
func (s *gateService) SyncOfflineLogs(userID string, req *SyncOfflineRequest) (*SyncResponse, error) {
	now := time.Now()

	// 1. Verify device exists
	device, err := s.gateRepo.FindDeviceByID(req.DeviceID)
	if err != nil {
		return nil, err
	}
	if device == nil {
		return nil, ErrDeviceNotFound
	}

	// 2. Tenant isolation
	user, err := s.userRepo.FindByID(userID)
	if err != nil {
		return nil, err
	}
	venue, err := s.gateRepo.FindVenueByID(device.VenueID)
	if err != nil {
		return nil, err
	}
	if venue == nil || user == nil || user.TenantID == nil || *user.TenantID != venue.TenantID {
		return nil, ErrTenantMismatch
	}

	processedCount := 0
	duplicatesCount := 0
	var anomalies []SyncAnomaly

	for _, logEntry := range req.SyncLogs {
		// 3. Check if this log was already synced (idempotency by logId)
		existing, err := s.gateRepo.FindGateLogByID(logEntry.LogID)
		if err != nil {
			return nil, err
		}
		if existing != nil {
			duplicatesCount++
			continue
		}

		// 4. Find the ticket by code
		ticket, err := s.ticketRepo.FindByCode(logEntry.TicketCode)
		if err != nil {
			return nil, err
		}
		if ticket == nil {
			anomalies = append(anomalies, SyncAnomaly{
				TicketCode: logEntry.TicketCode,
				Reason:     "Ticket code not found in database.",
			})
			continue
		}

		if ticket.Status == model.TicketStatusUsed {
			// 5. DOUBLE SCAN ANOMALY
			gateLog := &model.GateLog{
				ID:           logEntry.LogID,
				TicketID:     ticket.ID,
				GateDeviceID: req.DeviceID,
				GateID:       logEntry.GateID,
				UserID:       &userID,
				Action:       model.ActionReject,
				Result:       model.ResultFailed,
				ScannedAt:    logEntry.ValidatedAt,
			}
			if err := s.gateRepo.CreateGateLog(gateLog); err != nil {
				return nil, err
			}

			syncLog := &model.OfflineSyncLog{
				ID:           uuid.NewString(),
				GateDeviceID: req.DeviceID,
				GateLogID:    logEntry.LogID,
				Status:       model.SyncStatusAnomalyDoubleScan,
				SyncedAt:     now,
			}
			if err := s.gateRepo.CreateOfflineSyncLog(syncLog); err != nil {
				return nil, err
			}

			desc := fmt.Sprintf("Double scan detected for ticket %s at gate %s during offline sync from device %s",
				logEntry.TicketCode, logEntry.GateID, req.DeviceID)
			s.gateRepo.CreateAuditLog(&model.AuditLog{
				ID:          uuid.NewString(),
				UserID:      &userID,
				Action:      "DOUBLE_SCAN_DETECTED",
				EntityType:  "ticket",
				EntityID:    &ticket.ID,
				Description: &desc,
			})

			anomalies = append(anomalies, SyncAnomaly{
				TicketCode: logEntry.TicketCode,
				Reason:     "Double scan detected across gates.",
			})
			processedCount++
			continue
		}

		// 6. Ticket is UNUSED — mark as USED
		ticket.Status = model.TicketStatusUsed
		ticket.UsedAt = &logEntry.ValidatedAt
		if err := s.ticketRepo.Update(ticket); err != nil {
			return nil, err
		}

		// 7. Create gate log
		gateLog := &model.GateLog{
			ID:           logEntry.LogID,
			TicketID:     ticket.ID,
			GateDeviceID: req.DeviceID,
			GateID:       logEntry.GateID,
			UserID:       &userID,
			Action:       model.ActionScanIn,
			Result:       model.ResultSuccess,
			ScannedAt:    logEntry.ValidatedAt,
		}
		if err := s.gateRepo.CreateGateLog(gateLog); err != nil {
			return nil, err
		}

		// 8. Offline sync log
		syncLog := &model.OfflineSyncLog{
			ID:           uuid.NewString(),
			GateDeviceID: req.DeviceID,
			GateLogID:    logEntry.LogID,
			Status:       model.SyncStatusSuccess,
			SyncedAt:     now,
		}
		if err := s.gateRepo.CreateOfflineSyncLog(syncLog); err != nil {
			return nil, err
		}

		processedCount++
	}

	return &SyncResponse{
		ProcessedCount:  processedCount,
		DuplicatesCount: duplicatesCount,
		Anomalies:       anomalies,
	}, nil
}

// logGateScan is a helper to create a gate_logs entry.
func (s *gateService) logGateScan(ticketID, deviceID, gateID string, userID *string, action, result string, scannedAt time.Time) {
	s.gateRepo.CreateGateLog(&model.GateLog{
		ID:           uuid.NewString(),
		TicketID:     ticketID,
		GateDeviceID: deviceID,
		GateID:       gateID,
		UserID:       userID,
		Action:       action,
		Result:       result,
		ScannedAt:    scannedAt,
	})
}

func (s *gateService) GetStaffAssignment(userID string) (*StaffAssignmentResponse, error) {
	now := time.Now()

	user, err := s.userRepo.FindByID(userID)
	if err != nil {
		return nil, err
	}
	if user == nil {
		return nil, errors.New("user not found")
	}

	staff, _ := s.userRepo.FindStaffByUserID(userID)

	var targetGate *model.Gate
	if staff != nil && staff.GateID != nil && *staff.GateID != "" {
		g, err := s.gateRepo.FindGateByID(*staff.GateID)
		if err == nil && g != nil {
			targetGate = g
		}
	}

	if targetGate == nil && user.TenantID != nil && *user.TenantID != "" {
		gates, err := s.gateRepo.FindGatesByTenantID(*user.TenantID)
		if err == nil && len(gates) > 0 {
			targetGate = &gates[0]
		}
	}

	if targetGate == nil {
		return &StaffAssignmentResponse{
			ServerTime: now,
			GateStatus: "CLOSED",
		}, nil
	}

	currentHourMin := now.Format("15:04")
	gateStatus := "OPEN"
	if targetGate.ScanStartTime != nil && *targetGate.ScanStartTime != "" && len(*targetGate.ScanStartTime) == 5 && currentHourMin < *targetGate.ScanStartTime {
		gateStatus = "CLOSED"
	}
	if targetGate.ScanEndTime != nil && *targetGate.ScanEndTime != "" && len(*targetGate.ScanEndTime) == 5 && currentHourMin > *targetGate.ScanEndTime {
		gateStatus = "CLOSED"
	}
	if targetGate.Status == model.GateStatusInactive {
		gateStatus = "CLOSED"
	}

	var event *model.Event
	if targetGate.EventID != nil && *targetGate.EventID != "" {
		evt, _ := s.gateRepo.FindEventByID(*targetGate.EventID)
		event = evt
	}

	var defaultDevice *model.GateDevice
	if targetGate.VenueID != nil && *targetGate.VenueID != "" {
		dev, _ := s.gateRepo.FindDefaultDeviceForVenue(*targetGate.VenueID)
		defaultDevice = dev
	}
	if defaultDevice == nil {
		venueID := "v-default"
		if targetGate.VenueID != nil && *targetGate.VenueID != "" {
			venueID = *targetGate.VenueID
		}
		newDev := &model.GateDevice{
			ID:         uuid.NewString(),
			VenueID:    venueID,
			DeviceName: "Mobile Scanner - " + targetGate.Name,
			DeviceType: model.DeviceTypeQrScanner,
			Status:     model.DeviceStatusActive,
			CreatedAt:  now,
			UpdatedAt:  now,
		}
		_ = s.gateRepo.CreateDevice(newDev)
		defaultDevice = newDev
	}

	var staffCode, position *string
	var organizerName string
	if staff != nil {
		staffCode = staff.StaffCode
		position = staff.Position
		if staff.OrganizerID != "" && s.organizerRepo != nil {
			org, _ := s.organizerRepo.FindContextByUserID(staff.OrganizerID)
			if org != nil {
				organizerName = org.CompanyName
			}
		}
	}

	return &StaffAssignmentResponse{
		ServerTime:    now,
		GateStatus:    gateStatus,
		Gate:          targetGate,
		Event:         event,
		DefaultDevice: defaultDevice,
		StaffCode:     staffCode,
		Position:      position,
		StaffName:     user.Name,
		OrganizerName: organizerName,
	}, nil
}

func (s *gateService) GetMyGateLogs(userID string, limit int) ([]model.GateLog, error) {
	return s.gateRepo.FindGateLogsByUserID(userID, limit)
}

func (s *gateService) CreateOrganizerStaff(organizerUserID string, req *CreateOrganizerStaffRequest) (*model.OrganizerStaff, error) {
	org, err := s.organizerRepo.FindContextByUserID(organizerUserID)
	if err != nil {
		return nil, err
	}
	if org == nil {
		return nil, errors.New("organizer profile not found")
	}

	// 0. Entitlement & Subscription Limit check
	if s.entitlementSvc != nil {
		if err := s.entitlementSvc.CheckOrganizerLimit(organizerUserID, "staffs", 1); err != nil {
			return nil, err
		}
	}

	// Check if email already exists
	existingUser, err := s.userRepo.FindByEmail(req.Email)
	if err != nil {
		return nil, err
	}
	if existingUser != nil {
		return nil, errors.New("email sudah terdaftar sebagai pengguna lain")
	}

	// Check if staff code is already in use by this organizer
	existingStaff, err := s.gateRepo.FindStaffByCode(org.ID, req.StaffCode)
	if err == nil && existingStaff != nil {
		return nil, errors.New("kode staff sudah digunakan oleh petugas lain di organizer Anda")
	}

	// Hash password
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		return nil, fmt.Errorf("failed to hash password: %w", err)
	}

	// Create User with RoleGateStaff
	newUser := &model.User{
		ID:       uuid.New().String(),
		TenantID: &org.TenantID,
		Name:     req.Name,
		Email:    req.Email,
		Password: string(hashedPassword),
		Role:     model.RoleGateStaff,
		Status:   model.StatusActive,
	}
	if err := s.userRepo.Create(newUser); err != nil {
		return nil, fmt.Errorf("failed to create staff user: %w", err)
	}

	// Create OrganizerStaff
	staff := &model.OrganizerStaff{
		ID:          uuid.New().String(),
		OrganizerID: org.ID,
		UserID:      newUser.ID,
		StaffCode:   &req.StaffCode,
		Position:    req.Position,
		GateID:      req.GateID,
		Status:      "ACTIVE",
	}
	if err := s.gateRepo.CreateOrganizerStaff(staff); err != nil {
		return nil, fmt.Errorf("failed to save organizer staff record: %w", err)
	}

	staff.User = newUser
	if req.GateID != nil && *req.GateID != "" {
		g, _ := s.gateRepo.FindGateByID(*req.GateID)
		staff.Gate = g
		if g != nil {
			g.CurrentStaffName = &req.Name
			_ = s.gateRepo.UpdateGate(g)
		}
	}

	// Audit Log for staff creation
	desc := fmt.Sprintf("Petugas gate %s (%s) dibuat oleh organizer %s dengan kode %s", req.Name, req.Email, org.CompanyName, req.StaffCode)
	_ = s.gateRepo.CreateAuditLog(&model.AuditLog{
		ID:          uuid.NewString(),
		UserID:      &organizerUserID,
		Action:      "STAFF_CREATED",
		EntityType:  "ORGANIZER_STAFF",
		EntityID:    &staff.ID,
		Description: &desc,
		CreatedAt:   time.Now(),
	})

	return staff, nil
}

func (s *gateService) ListOrganizerStaffs(organizerUserID string) ([]model.OrganizerStaff, error) {
	org, err := s.organizerRepo.FindContextByUserID(organizerUserID)
	if err != nil {
		return nil, err
	}
	if org == nil {
		return nil, errors.New("organizer profile not found")
	}

	return s.gateRepo.FindStaffsByOrganizerID(org.ID)
}

func (s *gateService) DeleteOrganizerStaff(organizerUserID string, staffID string) error {
	org, err := s.organizerRepo.FindContextByUserID(organizerUserID)
	if err != nil {
		return err
	}
	if org == nil {
		return errors.New("organizer profile not found")
	}

	staff, err := s.gateRepo.FindStaffByID(staffID)
	if err != nil {
		return err
	}
	if staff == nil || staff.OrganizerID != org.ID {
		return errors.New("petugas tidak ditemukan pada organizer Anda")
	}

	if err := s.gateRepo.DeleteStaff(staffID); err != nil {
		return err
	}

	user, _ := s.userRepo.FindByID(staff.UserID)
	if user != nil {
		user.Status = model.StatusInactive
		_ = s.userRepo.Update(user)
	}

	// Audit Log for staff deletion
	delDesc := fmt.Sprintf("Petugas gate ID %s dihapus oleh organizer %s", staffID, org.CompanyName)
	_ = s.gateRepo.CreateAuditLog(&model.AuditLog{
		ID:          uuid.NewString(),
		UserID:      &organizerUserID,
		Action:      "STAFF_DELETED",
		EntityType:  "ORGANIZER_STAFF",
		EntityID:    &staffID,
		Description: &delDesc,
		CreatedAt:   time.Now(),
	})

	return nil
}

func (s *gateService) DeleteGate(organizerUserID string, gateID string) error {
	gate, err := s.gateRepo.FindGateByID(gateID)
	if err != nil {
		return err
	}
	if gate == nil {
		return errors.New("gate not found")
	}

	if gate.EventID == nil {
		return errors.New("event not associated with gate")
	}

	event, err := s.gateRepo.FindEventByID(*gate.EventID)
	if err != nil {
		return err
	}
	if event == nil {
		return errors.New("event not found")
	}

	org, err := s.organizerRepo.FindContextByUserID(organizerUserID)
	if err != nil {
		return err
	}
	if org == nil || event.OrganizerID != org.ID {
		return errors.New("access denied")
	}

	return s.gateRepo.DeleteGate(gateID)
}

func (s *gateService) UpdateGate(organizerUserID string, gateID string, req *UpdateGateRequest) (*model.Gate, error) {
	gate, err := s.gateRepo.FindGateByID(gateID)
	if err != nil {
		return nil, err
	}
	if gate == nil {
		return nil, errors.New("gate not found")
	}

	if gate.EventID == nil {
		return nil, errors.New("event not associated with gate")
	}

	event, err := s.gateRepo.FindEventByID(*gate.EventID)
	if err != nil {
		return nil, err
	}
	if event == nil {
		return nil, errors.New("event not found")
	}

	org, err := s.organizerRepo.FindContextByUserID(organizerUserID)
	if err != nil {
		return nil, err
	}
	if org == nil || event.OrganizerID != org.ID {
		return nil, errors.New("access denied")
	}

	if req.Name != nil && *req.Name != "" {
		gate.Name = *req.Name
	}
	if req.Location != nil {
		gate.Location = req.Location
	}
	if req.AccessCode != nil && *req.AccessCode != "" {
		gate.AccessCode = *req.AccessCode
	}
	if req.CurrentStaffName != nil {
		gate.CurrentStaffName = req.CurrentStaffName
	}
	if req.StaffPhone != nil {
		gate.StaffPhone = req.StaffPhone
	}
	if req.ScanStartTime != nil {
		gate.ScanStartTime = req.ScanStartTime
	}
	if req.ScanEndTime != nil {
		gate.ScanEndTime = req.ScanEndTime
	}
	if req.Status != nil && *req.Status != "" {
		gate.Status = *req.Status
	}

	if err := s.gateRepo.UpdateGate(gate); err != nil {
		return nil, err
	}
	return gate, nil
}

func (s *gateService) GetGateReport(organizerUserID string, eventID string) (*repository.GateScanReportData, error) {
	org, err := s.organizerRepo.FindContextByUserID(organizerUserID)
	if err != nil {
		return nil, err
	}
	if org == nil {
		return nil, errors.New("organizer profile not found")
	}

	event, err := s.gateRepo.FindEventByID(eventID)
	if err != nil {
		return nil, err
	}
	if event == nil {
		return nil, errors.New("event not found")
	}
	if event.OrganizerID != org.ID {
		return nil, errors.New("access denied: event does not belong to your organizer")
	}

	return s.gateRepo.GetGateScanReport(eventID)
}

