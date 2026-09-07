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
)

// Request/Response DTOs

type RegisterGateRequest struct {
	EventID       string  `json:"eventId" binding:"required,uuid"`
	Name          string  `json:"name" binding:"required"`
	Location      *string `json:"location"`
	AccessCode    *string `json:"accessCode"`
	ScanStartTime *string `json:"scanStartTime"`
	ScanEndTime   *string `json:"scanEndTime"`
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

// Service interface

type GateService interface {
	RegisterGate(userID string, req *RegisterGateRequest) (*model.Gate, error)
	ListGatesByEventID(userID string, eventID string) ([]model.Gate, error)
	DownloadWhitelist(userID string, deviceID string, eventID string) (*WhitelistResponse, error)
	ValidateTicketOnline(userID string, req *OnlineValidateRequest) (*GateValidationResponse, error)
	SyncOfflineLogs(userID string, req *SyncOfflineRequest) (*SyncResponse, error)
}

type gateService struct {
	gateRepo   repository.GateRepository
	ticketRepo repository.TicketRepository
	userRepo   repository.UserRepository
	cfg        *config.Config
}

func NewGateService(
	gateRepo repository.GateRepository,
	ticketRepo repository.TicketRepository,
	userRepo repository.UserRepository,
	cfg *config.Config,
) GateService {
	return &gateService{
		gateRepo:   gateRepo,
		ticketRepo: ticketRepo,
		userRepo:   userRepo,
		cfg:        cfg,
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
		ID:            uuid.NewString(),
		VenueID:       &event.VenueID,
		EventID:       &req.EventID,
		Name:          req.Name,
		Location:      req.Location,
		AccessCode:    accessCode,
		BarcodeToken:  &barcodeToken,
		ScanStartTime: req.ScanStartTime,
		ScanEndTime:   req.ScanEndTime,
		Status:        model.GateStatusActive,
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

	// 2. Verify device exists
	device, err := s.gateRepo.FindDeviceByID(req.DeviceID)
	if err != nil {
		return nil, err
	}
	if device == nil {
		return nil, ErrDeviceNotFound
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

	// 4. Lookup ticket by dynamic QR token
	ticket, err := s.ticketRepo.FindByToken(req.DynamicQRToken)
	if err != nil {
		return nil, err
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

	// 5. Check token expiration
	if ticket.ExpiresAt != nil && now.After(*ticket.ExpiresAt) {
		reason := "INVALID_QR_TOKEN"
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
