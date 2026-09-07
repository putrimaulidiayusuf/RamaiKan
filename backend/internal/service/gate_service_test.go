package service

import (
	"errors"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/repository"
)

// MockGateRepository implements repository.GateRepository
type MockGateRepository struct {
	gates          map[string]*model.Gate
	devices        map[string]*model.GateDevice
	events         map[string]*model.Event
	venues         map[string]*model.Venue
	tickets        map[string][]model.Ticket
	gateLogs       map[string]*model.GateLog
	offlineSyncs   map[string]*model.OfflineSyncLog
	auditLogs      []*model.AuditLog
}

func NewMockGateRepository() *MockGateRepository {
	return &MockGateRepository{
		gates:        make(map[string]*model.Gate),
		devices:      make(map[string]*model.GateDevice),
		events:       make(map[string]*model.Event),
		venues:       make(map[string]*model.Venue),
		tickets:      make(map[string][]model.Ticket),
		gateLogs:     make(map[string]*model.GateLog),
		offlineSyncs: make(map[string]*model.OfflineSyncLog),
		auditLogs:    make([]*model.AuditLog, 0),
	}
}

func (m *MockGateRepository) CreateGate(gate *model.Gate) error {
	m.gates[gate.ID] = gate
	return nil
}

func (m *MockGateRepository) UpdateGate(gate *model.Gate) error {
	m.gates[gate.ID] = gate
	return nil
}

func (m *MockGateRepository) FindGateByID(id string) (*model.Gate, error) {
	return m.gates[id], nil
}

func (m *MockGateRepository) FindGatesByEventID(eventID string) ([]model.Gate, error) {
	var list []model.Gate
	for _, g := range m.gates {
		if g.EventID != nil && *g.EventID == eventID {
			list = append(list, *g)
		}
	}
	return list, nil
}

func (m *MockGateRepository) FindDeviceByID(id string) (*model.GateDevice, error) {
	return m.devices[id], nil
}

func (m *MockGateRepository) CreateDevice(device *model.GateDevice) error {
	m.devices[device.ID] = device
	return nil
}

func (m *MockGateRepository) FindEventByID(id string) (*model.Event, error) {
	return m.events[id], nil
}

func (m *MockGateRepository) FindVenueByID(id string) (*model.Venue, error) {
	return m.venues[id], nil
}

func (m *MockGateRepository) FindTicketsForWhitelist(eventID string) ([]model.Ticket, error) {
	return m.tickets[eventID], nil
}

func (m *MockGateRepository) CreateGateLog(gateLog *model.GateLog) error {
	m.gateLogs[gateLog.ID] = gateLog
	return nil
}

func (m *MockGateRepository) FindGateLogByID(id string) (*model.GateLog, error) {
	return m.gateLogs[id], nil
}

func (m *MockGateRepository) CreateOfflineSyncLog(syncLog *model.OfflineSyncLog) error {
	m.offlineSyncs[syncLog.GateLogID] = syncLog
	return nil
}

func (m *MockGateRepository) FindOfflineSyncLogByGateLogID(gateLogID string) (*model.OfflineSyncLog, error) {
	return m.offlineSyncs[gateLogID], nil
}

func (m *MockGateRepository) CreateAuditLog(auditLog *model.AuditLog) error {
	m.auditLogs = append(m.auditLogs, auditLog)
	return nil
}

func (m *MockGateRepository) FindGatesByTenantID(tenantID string) ([]model.Gate, error) {
	return nil, nil
}

func (m *MockGateRepository) FindGateLogsByUserID(userID string, limit int) ([]model.GateLog, error) {
	return nil, nil
}

func (m *MockGateRepository) FindDefaultDeviceForVenue(venueID string) (*model.GateDevice, error) {
	return nil, nil
}

func (m *MockGateRepository) CreateOrganizerStaff(staff *model.OrganizerStaff) error {
	return nil
}

func (m *MockGateRepository) FindStaffsByOrganizerID(organizerID string) ([]model.OrganizerStaff, error) {
	return nil, nil
}

func (m *MockGateRepository) FindStaffByID(id string) (*model.OrganizerStaff, error) {
	return nil, nil
}

func (m *MockGateRepository) FindStaffByCode(organizerID, staffCode string) (*model.OrganizerStaff, error) {
	return nil, nil
}

func (m *MockGateRepository) DeleteStaff(id string) error {
	return nil
}

func (m *MockGateRepository) DeleteGate(id string) error {
	return nil
}

func (m *MockGateRepository) GetGateScanReport(eventID string) (*repository.GateScanReportData, error) {
	return &repository.GateScanReportData{
		TotalScans: 0,
		ValidScans: 0,
	}, nil
}

func TestGateService_RegisterGate(t *testing.T) {
	cfg := &config.Config{JWTSecret: "test-secret"}
	gateRepo := NewMockGateRepository()
	ticketRepo := &MockTicketRepository{tickets: make(map[string]*model.Ticket)}
	userRepo := NewMockUserRepository()
	orgRepo := NewMockOrganizerRepository()

	svc := NewGateService(gateRepo, ticketRepo, userRepo, orgRepo, cfg)

	tenantID := "tenant-1"
	userID := "user-1"
	eventID := "event-1"
	venueID := "venue-1"

	// Setup user & event
	_ = userRepo.Create(&model.User{
		ID:       userID,
		TenantID: &tenantID,
		Role:     model.RoleOrganizer,
	})
	gateRepo.events[eventID] = &model.Event{
		ID:       eventID,
		TenantID: tenantID,
		VenueID:  venueID,
	}

	// 1. Successful gate registration
	req := &RegisterGateRequest{
		EventID: eventID,
		Name:    "Main Gate A",
	}
	gate, err := svc.RegisterGate(userID, req)
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}
	if gate.Name != "Main Gate A" {
		t.Errorf("Expected gate name 'Main Gate A', got %s", gate.Name)
	}

	// 2. Tenant mismatch error
	badTenant := "tenant-2"
	badUser := "user-2"
	_ = userRepo.Create(&model.User{
		ID:       badUser,
		TenantID: &badTenant,
		Role:     model.RoleOrganizer,
	})

	_, err = svc.RegisterGate(badUser, req)
	if !errors.Is(err, ErrTenantMismatch) {
		t.Errorf("Expected ErrTenantMismatch, got %v", err)
	}
}

func TestGateService_DownloadWhitelist(t *testing.T) {
	cfg := &config.Config{JWTSecret: "test-secret"}
	gateRepo := NewMockGateRepository()
	ticketRepo := &MockTicketRepository{tickets: make(map[string]*model.Ticket)}
	userRepo := NewMockUserRepository()
	orgRepo := NewMockOrganizerRepository()

	svc := NewGateService(gateRepo, ticketRepo, userRepo, orgRepo, cfg)

	tenantID := "tenant-1"
	userID := "user-1"
	eventID := "event-1"
	venueID := "venue-1"
	deviceID := "device-1"

	// Setup user, event, venue, device
	_ = userRepo.Create(&model.User{
		ID:       userID,
		TenantID: &tenantID,
	})
	gateRepo.events[eventID] = &model.Event{
		ID:       eventID,
		TenantID: tenantID,
		VenueID:  venueID,
	}
	gateRepo.devices[deviceID] = &model.GateDevice{
		ID:        deviceID,
		VenueID:   venueID,
		DeviceName: "Scanner A",
	}
	gateRepo.tickets[eventID] = []model.Ticket{
		{ID: "ticket-1", TicketCode: "TCK-1", TicketCategoryID: "cat-1", Status: model.TicketStatusUnused},
		{ID: "ticket-2", TicketCode: "TCK-2", TicketCategoryID: "cat-1", Status: model.TicketStatusUnused},
	}

	// 1. Success Whitelist download
	resp, err := svc.DownloadWhitelist(userID, deviceID, eventID)
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}
	if len(resp.Whitelist) != 2 {
		t.Errorf("Expected 2 whitelist entries, got %d", len(resp.Whitelist))
	}
	if resp.Whitelist[0].TicketCode != "TCK-1" {
		t.Errorf("Expected first ticket code to be TCK-1, got %s", resp.Whitelist[0].TicketCode)
	}
	if resp.Whitelist[0].SecureHash == "" {
		t.Errorf("Expected a non-empty secureHash")
	}
}

func TestGateService_ValidateTicketOnline(t *testing.T) {
	cfg := &config.Config{JWTSecret: "test-secret"}
	gateRepo := NewMockGateRepository()
	ticketRepo := &MockTicketRepository{tickets: make(map[string]*model.Ticket)}
	userRepo := NewMockUserRepository()
	orgRepo := NewMockOrganizerRepository()

	svc := NewGateService(gateRepo, ticketRepo, userRepo, orgRepo, cfg)

	tenantID := "tenant-1"
	userID := "user-1"
	eventID := "event-1"
	venueID := "venue-1"
	deviceID := "device-1"
	gateID := "gate-1"

	// Setup structures
	_ = userRepo.Create(&model.User{
		ID:       userID,
		TenantID: &tenantID,
	})
	gateRepo.events[eventID] = &model.Event{
		ID:       eventID,
		TenantID: tenantID,
		VenueID:  venueID,
	}
	gateRepo.venues[venueID] = &model.Venue{
		ID:       venueID,
		TenantID: tenantID,
	}
	gateRepo.devices[deviceID] = &model.GateDevice{
		ID:        deviceID,
		VenueID:   venueID,
		DeviceName: "Scanner A",
	}
	gateRepo.gates[gateID] = &model.Gate{
		ID:      gateID,
		VenueID: &venueID,
		EventID: &eventID,
		Name:    "Main Entrance",
	}

	// Setup rotating TOTP token in mock ticket repo
	token := "valid-token-123"
	futureExpiry := time.Now().Add(30 * time.Second)
	ticket := &model.Ticket{
		ID:               "t-1",
		TicketCode:       "TCK-123",
		TicketCategoryID: "cat-1",
		Status:           model.TicketStatusUnused,
		DynamicQRToken:   &token,
		ExpiresAt:        &futureExpiry,
	}
	ticketRepo.tickets[ticket.ID] = ticket

	// 1. Success Online Validation
	req := &OnlineValidateRequest{
		DynamicQRToken: token,
		GateID:         gateID,
		DeviceID:       deviceID,
	}
	resp, err := svc.ValidateTicketOnline(userID, req)
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}
	if !resp.IsValid {
		t.Errorf("Expected ticket to be valid")
	}
	if ticket.Status != model.TicketStatusUsed {
		t.Errorf("Expected ticket status to be updated to USED, got %s", ticket.Status)
	}

	// 2. Already used ticket validation
	resp, err = svc.ValidateTicketOnline(userID, req)
	if !errors.Is(err, ErrTicketAlreadyUsed) {
		t.Errorf("Expected ErrTicketAlreadyUsed, got %v", err)
	}
	if resp.IsValid {
		t.Errorf("Expected validation result to be invalid")
	}

	// 3. Scan window validation (ScanStartTime in future)
	futureStart := "23:59"
	gateRepo.gates[gateID].ScanStartTime = &futureStart
	resp, err = svc.ValidateTicketOnline(userID, req)
	if !errors.Is(err, ErrGateNotOpenYet) {
		t.Errorf("Expected ErrGateNotOpenYet, got %v", err)
	}
	if resp != nil && resp.IsValid {
		t.Errorf("Expected result to be invalid when gate not open yet")
	}

	// 4. Scan window validation (ScanEndTime in past)
	pastEnd := "00:01"
	gateRepo.gates[gateID].ScanStartTime = nil
	gateRepo.gates[gateID].ScanEndTime = &pastEnd
	resp, err = svc.ValidateTicketOnline(userID, req)
	if !errors.Is(err, ErrGateAlreadyClosed) {
		t.Errorf("Expected ErrGateAlreadyClosed, got %v", err)
	}
	if resp != nil && resp.IsValid {
		t.Errorf("Expected result to be invalid when gate already closed")
	}
}

func TestGateService_SyncOfflineLogs(t *testing.T) {
	cfg := &config.Config{JWTSecret: "test-secret"}
	gateRepo := NewMockGateRepository()
	ticketRepo := &MockTicketRepository{tickets: make(map[string]*model.Ticket)}
	userRepo := NewMockUserRepository()
	orgRepo := NewMockOrganizerRepository()

	svc := NewGateService(gateRepo, ticketRepo, userRepo, orgRepo, cfg)

	tenantID := "tenant-1"
	userID := "user-1"
	venueID := "venue-1"
	deviceID := "device-1"
	gateID := "gate-1"

	// Setup structures
	_ = userRepo.Create(&model.User{
		ID:       userID,
		TenantID: &tenantID,
	})
	gateRepo.venues[venueID] = &model.Venue{
		ID:       venueID,
		TenantID: tenantID,
	}
	gateRepo.devices[deviceID] = &model.GateDevice{
		ID:        deviceID,
		VenueID:   venueID,
		DeviceName: "Scanner A",
	}

	// Prep tickets in mock ticketing repo
	t1 := &model.Ticket{ID: "t-1", TicketCode: "TCK-O1", Status: model.TicketStatusUnused}
	t2 := &model.Ticket{ID: "t-2", TicketCode: "TCK-O2", Status: model.TicketStatusUsed} // already used
	ticketRepo.tickets[t1.ID] = t1
	ticketRepo.tickets[t2.ID] = t2

	// Sync request with success, double-scan, and non-existent ticket cases
	req := &SyncOfflineRequest{
		DeviceID: deviceID,
		SyncLogs: []SyncLogEntry{
			{
				LogID:       uuid.NewString(),
				TicketCode:  "TCK-O1",
				ValidatedAt: time.Now().Add(-5 * time.Minute),
				Status:      "SUCCESS",
				GateID:      gateID,
			},
			{
				LogID:       uuid.NewString(),
				TicketCode:  "TCK-O2", // already used -> double scan anomaly
				ValidatedAt: time.Now().Add(-4 * time.Minute),
				Status:      "SUCCESS",
				GateID:      gateID,
			},
			{
				LogID:       uuid.NewString(),
				TicketCode:  "TCK-UNKNOWN", // unknown -> anomaly
				ValidatedAt: time.Now().Add(-3 * time.Minute),
				Status:      "SUCCESS",
				GateID:      gateID,
			},
		},
	}

	resp, err := svc.SyncOfflineLogs(userID, req)
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}

	if resp.ProcessedCount != 2 {
		t.Errorf("Expected 2 processed entries, got %d", resp.ProcessedCount)
	}
	if len(resp.Anomalies) != 2 {
		t.Errorf("Expected 2 anomalies (one double-scan, one unknown), got %d", len(resp.Anomalies))
	}

	// Verify TCK-O1 status updated to USED
	if t1.Status != model.TicketStatusUsed {
		t.Errorf("Expected TCK-O1 to be marked USED")
	}
}

func TestGateService_EventMismatchAndDeviceAutoProvision(t *testing.T) {
	cfg := &config.Config{JWTSecret: "test-secret"}
	gateRepo := NewMockGateRepository()
	ticketRepo := &MockTicketRepository{tickets: make(map[string]*model.Ticket)}
	userRepo := NewMockUserRepository()
	orgRepo := NewMockOrganizerRepository()

	svc := NewGateService(gateRepo, ticketRepo, userRepo, orgRepo, cfg)

	tenantID := "tenant-1"
	userID := "staff-1"
	eventID := "event-rock"
	venueID := "venue-gbk"
	gateID := "gate-vip"

	_ = userRepo.Create(&model.User{
		ID:       userID,
		TenantID: &tenantID,
		Name:     "Gate Officer",
	})
	gateRepo.venues[venueID] = &model.Venue{ID: venueID, TenantID: tenantID}
	gateRepo.events[eventID] = &model.Event{ID: eventID, TenantID: tenantID, VenueID: venueID}
	gateRepo.gates[gateID] = &model.Gate{
		ID:       gateID,
		EventID:  &eventID,
		VenueID:  &venueID,
		Name:     "Gate VIP",
		Status:   model.GateStatusActive,
	}

	// 1. Ticket for event-other (should be rejected with ErrEventMismatch)
	qrOther := "qr-token-jazz-event"
	ticketRepo.tickets["t-jazz"] = &model.Ticket{
		ID:             "t-jazz",
		TicketCode:     "TIX-JAZZ-01",
		DynamicQRToken: &qrOther,
		EventID:        "event-jazz-different",
		Status:         model.TicketStatusUnused,
	}

	// Device ID is not yet registered (should trigger auto-provision fallback!)
	resp, err := svc.ValidateTicketOnline(userID, &OnlineValidateRequest{
		DynamicQRToken: qrOther,
		GateID:         gateID,
		DeviceID:       "device-default", // unprovisioned device
	})
	if !errors.Is(err, ErrEventMismatch) {
		t.Errorf("Expected ErrEventMismatch for foreign event ticket, got %v (resp: %+v)", err, resp)
	}

	// 2. Ticket for correct event (should succeed with auto-provisioned device)
	qrCorrect := "qr-token-rock-event"
	ticketRepo.tickets["t-rock"] = &model.Ticket{
		ID:             "t-rock",
		TicketCode:     "TIX-ROCK-01",
		DynamicQRToken: &qrCorrect,
		EventID:        eventID,
		Status:         model.TicketStatusUnused,
	}

	respCorrect, err := svc.ValidateTicketOnline(userID, &OnlineValidateRequest{
		DynamicQRToken: qrCorrect,
		GateID:         gateID,
		DeviceID:       "device-default",
	})
	if err != nil {
		t.Fatalf("Expected valid ticket to succeed with auto-provisioned device, got %v", err)
	}
	if !respCorrect.IsValid {
		t.Errorf("Expected ticket to be valid")
	}
	if respCorrect.GateName != "Gate VIP" {
		t.Errorf("Expected Gate VIP, got %s", respCorrect.GateName)
	}
}
