package service

import (
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
)



// MockOrganizerRepository implements repository.OrganizerRepository in-memory.
type MockOrganizerRepository struct {
	contexts map[string]*model.Organizer
}

func NewMockOrganizerRepository() *MockOrganizerRepository {
	return &MockOrganizerRepository{
		contexts: make(map[string]*model.Organizer),
	}
}

func (m *MockOrganizerRepository) FindContextByUserID(userID string) (*model.Organizer, error) {
	return m.contexts[userID], nil
}

// MockEventRepository implements repository.EventRepository in-memory.
type MockEventRepository struct {
	events map[string]*model.Event
	venues map[string]*model.Venue
}

func NewMockEventRepository() *MockEventRepository {
	return &MockEventRepository{
		events: make(map[string]*model.Event),
		venues: make(map[string]*model.Venue),
	}
}

func (m *MockEventRepository) Create(event *model.Event) error {
	m.events[event.ID] = event
	return nil
}

func (m *MockEventRepository) FindByID(id string, tenantID string) (*model.Event, error) {
	evt := m.events[id]
	if evt != nil && evt.TenantID == tenantID {
		return evt, nil
	}
	return nil, nil
}

func (m *MockEventRepository) FindAllByTenant(tenantID string, page, limit int) ([]model.Event, int64, error) {
	var results []model.Event
	for _, e := range m.events {
		if e.TenantID == tenantID {
			results = append(results, *e)
		}
	}
	return results, int64(len(results)), nil
}

func (m *MockEventRepository) FindAllByOrganizer(tenantID string, organizerID string, page, limit int) ([]model.Event, int64, error) {
	var results []model.Event
	for _, e := range m.events {
		if e.TenantID == tenantID && e.OrganizerID == organizerID {
			results = append(results, *e)
		}
	}
	return results, int64(len(results)), nil
}

func (m *MockEventRepository) FindPublicByID(id string) (*model.Event, error) {
	evt := m.events[id]
	if evt != nil && evt.Status == model.EventStatusPublished {
		return evt, nil
	}
	return nil, nil
}

func (m *MockEventRepository) FindAllPublic(page, limit int) ([]model.Event, int64, error) {
	var results []model.Event
	for _, e := range m.events {
		if e.Status == model.EventStatusPublished {
			results = append(results, *e)
		}
	}
	return results, int64(len(results)), nil
}

func (m *MockEventRepository) Update(event *model.Event) error {
	m.events[event.ID] = event
	return nil
}

func (m *MockEventRepository) Delete(id string, tenantID string) error {
	delete(m.events, id)
	return nil
}

func (m *MockEventRepository) CheckVenueExists(venueID string, tenantID string) (bool, error) {
	venue, ok := m.venues[venueID]
	if ok && (venue.TenantID == tenantID || venue.Status == "ACTIVE" || venue.TenantID == "") {
		return true, nil
	}
	return false, nil
}

func (m *MockEventRepository) GetSalesReport(eventID string) (totalSales float64, ticketsSold int, targetCapacity int, err error) {
	return 1000.0, 5, 100, nil
}

func (m *MockEventRepository) GetAttendees(eventID string, page, limit int) ([]model.Ticket, int64, error) {
	return []model.Ticket{}, 0, nil
}

func (m *MockEventRepository) GetAnalytics(eventID string) (ticketsSold int, checkInCount int, vendorGross float64, err error) {
	return 5, 2, 250.0, nil
}

type MockPayoutRepository struct {
	payouts map[string]*model.EventPayout
}

func NewMockPayoutRepository() *MockPayoutRepository {
	return &MockPayoutRepository{payouts: make(map[string]*model.EventPayout)}
}

func (m *MockPayoutRepository) Create(p *model.EventPayout) error {
	m.payouts[p.ID] = p
	return nil
}

func (m *MockPayoutRepository) FindByID(id string) (*model.EventPayout, error) {
	return m.payouts[id], nil
}

func (m *MockPayoutRepository) ListByOrganizerID(organizerID string, page, limit int) ([]model.EventPayout, int64, error) {
	var res []model.EventPayout
	for _, p := range m.payouts {
		if p.OrganizerID == organizerID {
			res = append(res, *p)
		}
	}
	return res, int64(len(res)), nil
}

func (m *MockPayoutRepository) GetTotalPayoutsByEventID(eventID string) (float64, error) {
	var sum float64
	for _, p := range m.payouts {
		if p.EventID == eventID && (p.Status == "PENDING" || p.Status == "APPROVED") {
			sum += p.Amount
		}
	}
	return sum, nil
}

func (m *MockPayoutRepository) ListAll(page, limit int, statusFilter string) ([]model.EventPayout, int64, error) {
	var res []model.EventPayout
	for _, p := range m.payouts {
		if statusFilter == "" || p.Status == statusFilter {
			res = append(res, *p)
		}
	}
	return res, int64(len(res)), nil
}

func (m *MockPayoutRepository) Update(p *model.EventPayout) error {
	m.payouts[p.ID] = p
	return nil
}

func TestEventService_CreateEvent(t *testing.T) {
	eventRepo := NewMockEventRepository()
	orgRepo := NewMockOrganizerRepository()
	schedRepo := &MockEventScheduleRepository{schedules: make(map[string]*model.EventSchedule)}
	catRepo := &MockTicketCategoryRepository{categories: make(map[string]*model.TicketCategory)}
	payoutRepo := NewMockPayoutRepository()
	gateRepo := NewMockGateRepository()
	eventSvc := NewEventService(eventRepo, orgRepo, schedRepo, catRepo, payoutRepo, gateRepo)

	userID := "user-org-1"
	tenantID := "tenant-xyz-9"
	orgID := "org-1"
	venueID := "venue-1"

	// Mock venue exists
	eventRepo.venues[venueID] = &model.Venue{ID: venueID, TenantID: tenantID}

	// Mock user associated with organizer
	orgRepo.contexts[userID] = &model.Organizer{
		ID:       orgID,
		TenantID: tenantID,
		UserID:   userID,
	}

	// 1. Success Creation
	req := &CreateEventRequest{
		Title:   "Music Concert 2026",
		VenueID: venueID,
		StartAt: time.Now().Add(24 * time.Hour),
		EndAt:   time.Now().Add(28 * time.Hour),
	}

	evt, err := eventSvc.CreateEvent(userID, req)
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}

	if evt.Title != req.Title {
		t.Errorf("Expected title %s, got %s", req.Title, evt.Title)
	}
	if evt.TenantID != tenantID || evt.OrganizerID != orgID {
		t.Error("Expected resolved tenant ID and organizer ID from context")
	}

	// 2. Failure: Invalid Dates (start after end)
	invalidDatesReq := &CreateEventRequest{
		Title:   "Invalid Event",
		VenueID: venueID,
		StartAt: time.Now().Add(5 * time.Hour),
		EndAt:   time.Now().Add(2 * time.Hour),
	}
	_, err = eventSvc.CreateEvent(userID, invalidDatesReq)
	if !errors.Is(err, ErrInvalidDates) {
		t.Errorf("Expected ErrInvalidDates, got %v", err)
	}

	// 3. Failure: Venue not found or belongs to another tenant
	otherVenueID := "venue-other"
	invalidVenueReq := &CreateEventRequest{
		Title:   "Invalid Venue Event",
		VenueID: otherVenueID,
		StartAt: time.Now().Add(24 * time.Hour),
		EndAt:   time.Now().Add(28 * time.Hour),
	}
	_, err = eventSvc.CreateEvent(userID, invalidVenueReq)
	if !errors.Is(err, ErrVenueNotFound) {
		t.Errorf("Expected ErrVenueNotFound, got %v", err)
	}
}

func TestEventService_TenantIsolation(t *testing.T) {
	eventRepo := NewMockEventRepository()
	orgRepo := NewMockOrganizerRepository()
	schedRepo := &MockEventScheduleRepository{schedules: make(map[string]*model.EventSchedule)}
	catRepo := &MockTicketCategoryRepository{categories: make(map[string]*model.TicketCategory)}
	payoutRepo := NewMockPayoutRepository()
	gateRepo := NewMockGateRepository()
	eventSvc := NewEventService(eventRepo, orgRepo, schedRepo, catRepo, payoutRepo, gateRepo)

	userID := "user-org-1"
	tenantID := "tenant-xyz-9"
	orgID := "org-1"
	eventID := "event-1"

	// Mock organizer context
	orgRepo.contexts[userID] = &model.Organizer{
		ID:       orgID,
		TenantID: tenantID,
		UserID:   userID,
	}

	// Add event belonging to other tenant
	otherEventID := "event-other"
	eventRepo.events[otherEventID] = &model.Event{
		ID:          otherEventID,
		TenantID:    "other-tenant-abc",
		OrganizerID: "other-org-2",
		Title:       "Other Tenant Event",
	}

	// Try fetching other tenant's event - expect EventNotFound
	_, err := eventSvc.GetEvent(userID, otherEventID)
	if !errors.Is(err, ErrEventNotFound) {
		t.Errorf("Expected ErrEventNotFound, got %v", err)
	}

	// Add event belonging to this tenant
	eventRepo.events[eventID] = &model.Event{
		ID:          eventID,
		TenantID:    tenantID,
		OrganizerID: orgID,
		Title:       "My Tenant Event",
	}

	// Try fetching our own event - expect success
	evt, err := eventSvc.GetEvent(userID, eventID)
	if err != nil {
		t.Fatalf("Expected success, got error: %v", err)
	}
	if evt.ID != eventID {
		t.Errorf("Expected event ID %s, got %s", eventID, evt.ID)
	}
}

func TestEventService_PublicRetrieval(t *testing.T) {
	eventRepo := NewMockEventRepository()
	orgRepo := NewMockOrganizerRepository()
	schedRepo := &MockEventScheduleRepository{schedules: make(map[string]*model.EventSchedule)}
	catRepo := &MockTicketCategoryRepository{categories: make(map[string]*model.TicketCategory)}
	payoutRepo := NewMockPayoutRepository()
	gateRepo := NewMockGateRepository()
	eventSvc := NewEventService(eventRepo, orgRepo, schedRepo, catRepo, payoutRepo, gateRepo)

	// Add one DRAFT event and one PUBLISHED event
	draftID := "event-draft"
	pubID := "event-published"

	eventRepo.events[draftID] = &model.Event{
		ID:     draftID,
		Title:  "Draft Event",
		Status: model.EventStatusDraft,
	}
	eventRepo.events[pubID] = &model.Event{
		ID:     pubID,
		Title:  "Published Event",
		Status: model.EventStatusPublished,
	}

	// Fetch public list - should only return 1 event (the published one)
	events, total, err := eventSvc.ListPublicEvents(1, 10)
	if err != nil {
		t.Fatalf("ListPublicEvents failed: %v", err)
	}
	if total != 1 {
		t.Errorf("Expected total 1 public event, got %d", total)
	}
	if len(events) != 1 || events[0].ID != pubID {
		t.Errorf("Expected only published event to be returned")
	}

	// Fetch public detail for published event - expect success
	evt, err := eventSvc.GetPublicEvent(pubID)
	if err != nil {
		t.Fatalf("GetPublicEvent failed: %v", err)
	}
	if evt.ID != pubID {
		t.Errorf("Expected event ID %s, got %s", pubID, evt.ID)
	}

	// Fetch public detail for draft event - expect ErrEventNotFound
	_, err = eventSvc.GetPublicEvent(draftID)
	if !errors.Is(err, ErrEventNotFound) {
		t.Errorf("Expected GetPublicEvent on draft event to return ErrEventNotFound, got %v", err)
	}
}

func TestEventService_MultiOrganizerIsolation(t *testing.T) {
	eventRepo := NewMockEventRepository()
	orgRepo := NewMockOrganizerRepository()
	schedRepo := &MockEventScheduleRepository{schedules: make(map[string]*model.EventSchedule)}
	catRepo := &MockTicketCategoryRepository{categories: make(map[string]*model.TicketCategory)}
	payoutRepo := NewMockPayoutRepository()
	gateRepo := NewMockGateRepository()
	eventSvc := NewEventService(eventRepo, orgRepo, schedRepo, catRepo, payoutRepo, gateRepo)

	tenantID := "shared-tenant-001"
	userA := "user-org-A"
	orgA := "org-A"
	userB := "user-org-B"
	orgB := "org-B"

	orgRepo.contexts[userA] = &model.Organizer{ID: orgA, TenantID: tenantID, UserID: userA}
	orgRepo.contexts[userB] = &model.Organizer{ID: orgB, TenantID: tenantID, UserID: userB}

	// Organizer A creates event A
	eventA := "event-A"
	eventRepo.events[eventA] = &model.Event{
		ID:          eventA,
		TenantID:    tenantID,
		OrganizerID: orgA,
		Title:       "Concert of Org A",
	}

	// Organizer B creates event B
	eventB := "event-B"
	eventRepo.events[eventB] = &model.Event{
		ID:          eventB,
		TenantID:    tenantID,
		OrganizerID: orgB,
		Title:       "Concert of Org B",
	}

	// Organizer A lists events: should only see event A (len 1)
	eventsA, totalA, err := eventSvc.ListEvents(userA, 1, 10)
	if err != nil {
		t.Fatalf("ListEvents for Org A failed: %v", err)
	}
	if totalA != 1 || len(eventsA) != 1 || eventsA[0].ID != eventA {
		t.Errorf("Expected Org A to see only event A, got total=%d, events=%+v", totalA, eventsA)
	}

	// Organizer A tries to get event B: should be ErrEventNotFound (forbidden/hidden)
	_, err = eventSvc.GetEvent(userA, eventB)
	if !errors.Is(err, ErrEventNotFound) {
		t.Errorf("Expected Org A fetching Event B to return ErrEventNotFound, got %v", err)
	}

	// Organizer A tries to get sales report of event B: should be ErrEventNotFound
	_, _, _, err = eventSvc.GetSalesReport(userA, eventB)
	if !errors.Is(err, ErrEventNotFound) {
		t.Errorf("Expected Org A fetching sales of Event B to return ErrEventNotFound, got %v", err)
	}

	// Organizer A tries to get attendees (tickets) of event B: should be ErrEventNotFound
	_, _, err = eventSvc.GetAttendees(userA, eventB, 1, 10)
	if !errors.Is(err, ErrEventNotFound) {
		t.Errorf("Expected Org A fetching attendees of Event B to return ErrEventNotFound, got %v", err)
	}

	// Organizer B tries to get event A: should be ErrEventNotFound
	_, err = eventSvc.GetEvent(userB, eventA)
	if !errors.Is(err, ErrEventNotFound) {
		t.Errorf("Expected Org B fetching Event A to return ErrEventNotFound, got %v", err)
	}
}

func TestEventService_RequestEventReview_Validation(t *testing.T) {
	eventRepo := NewMockEventRepository()
	orgRepo := NewMockOrganizerRepository()
	schedRepo := &MockEventScheduleRepository{schedules: make(map[string]*model.EventSchedule)}
	catRepo := &MockTicketCategoryRepository{categories: make(map[string]*model.TicketCategory)}
	payoutRepo := NewMockPayoutRepository()
	gateRepo := NewMockGateRepository()
	eventSvc := NewEventService(eventRepo, orgRepo, schedRepo, catRepo, payoutRepo, gateRepo)

	userID := "user-org-val"
	tenantID := "tenant-val"
	orgID := "org-val"
	eventID := "event-val"
	venueID := "venue-val"

	orgRepo.contexts[userID] = &model.Organizer{ID: orgID, TenantID: tenantID, UserID: userID}

	// 1. Missing Venue -> should fail
	eventRepo.events[eventID] = &model.Event{
		ID:          eventID,
		TenantID:    tenantID,
		OrganizerID: orgID,
		Title:       "Incomplete Event",
		Status:      model.EventStatusDraft,
	}
	_, err := eventSvc.RequestEventReview(userID, eventID)
	if err == nil || !strings.Contains(err.Error(), "venue acara belum dipilih") {
		t.Errorf("Expected venue validation error, got %v", err)
	}

	// Set venue, but missing banner
	eventRepo.events[eventID].VenueID = venueID
	_, err = eventSvc.RequestEventReview(userID, eventID)
	if err == nil || !strings.Contains(err.Error(), "banner/poster acara wajib diunggah") {
		t.Errorf("Expected banner validation error, got %v", err)
	}

	// Set banner, but missing description
	bannerUrl := "https://example.com/banner.jpg"
	eventRepo.events[eventID].BannerURL = &bannerUrl
	_, err = eventSvc.RequestEventReview(userID, eventID)
	if err == nil || !strings.Contains(err.Error(), "deskripsi acara belum diisi") {
		t.Errorf("Expected description validation error, got %v", err)
	}

	// Set description, but missing ticket categories
	desc := "Deskripsi lengkap acara"
	eventRepo.events[eventID].Description = &desc
	_, err = eventSvc.RequestEventReview(userID, eventID)
	if err == nil || !strings.Contains(err.Error(), "belum ada kategori tiket") {
		t.Errorf("Expected ticket category validation error, got %v", err)
	}

	// Add ticket category with capacity 0 -> should fail
	catRepo.categories["cat-1"] = &model.TicketCategory{
		ID:       "cat-1",
		EventID:  eventID,
		Name:     "VIP",
		Capacity: 0,
	}
	_, err = eventSvc.RequestEventReview(userID, eventID)
	if err == nil || !strings.Contains(err.Error(), "memiliki kuota 0") {
		t.Errorf("Expected ticket capacity > 0 validation error, got %v", err)
	}

	// Fix capacity to 100, but missing schedule
	catRepo.categories["cat-1"].Capacity = 100
	_, err = eventSvc.RequestEventReview(userID, eventID)
	if err == nil || !strings.Contains(err.Error(), "rundown jadwal panggung belum dikonfigurasi") {
		t.Errorf("Expected schedule validation error, got %v", err)
	}

	// Add schedule, but missing gates
	schedRepo.schedules["sched-1"] = &model.EventSchedule{
		ID:      "sched-1",
		EventID: eventID,
		Name:    "Main Show",
	}
	_, err = eventSvc.RequestEventReview(userID, eventID)
	if err == nil || !strings.Contains(err.Error(), "pintu akses masuk (scanner gate) belum didaftarkan") {
		t.Errorf("Expected gate validation error, got %v", err)
	}

	// Add gate, but missing compliance checklist
	gateRepo.gates["gate-1"] = &model.Gate{
		ID:      "gate-1",
		EventID: &eventID,
		Name:    "Gate 1",
	}
	_, err = eventSvc.RequestEventReview(userID, eventID)
	if err == nil || !strings.Contains(err.Error(), "dokumen kepatuhan dan legalitas regulasi acara belum dilengkapi") {
		t.Errorf("Expected compliance validation error, got %v", err)
	}

	// Set valid compliance checklist -> should succeed!
	compliance := `{"checklist":{"req1":true},"uploads":{"req1":{"value":"https://example.com/doc.pdf"}}}`
	eventRepo.events[eventID].ComplianceChecklist = &compliance

	reviewedEvt, err := eventSvc.RequestEventReview(userID, eventID)
	if err != nil {
		t.Fatalf("Expected review request to succeed, got %v", err)
	}
	if reviewedEvt.Status != model.EventStatusPendingReview {
		t.Errorf("Expected status %s, got %s", model.EventStatusPendingReview, reviewedEvt.Status)
	}
}

type mockCategoryEntitlementService struct {
	allowedCategories string
}

func (m *mockCategoryEntitlementService) GetOrganizerUsage(userID string) (*OrganizerUsageResponse, error) {
	return nil, nil
}
func (m *mockCategoryEntitlementService) GetVendorUsage(userID string) (*VendorUsageResponse, error) {
	return nil, nil
}
func (m *mockCategoryEntitlementService) CheckOrganizerLimit(userID string, resource string, additionalCount int) error {
	return nil
}
func (m *mockCategoryEntitlementService) CheckVendorLimit(userID string, resource string, additionalCount int) error {
	return nil
}
func (m *mockCategoryEntitlementService) CheckAttendeeLimit(userID string, requestedEventCapacity int) error {
	return nil
}
func (m *mockCategoryEntitlementService) CheckOrganizerBarcodeType(userID string, requestedBarcodeType string) error {
	return nil
}
func (m *mockCategoryEntitlementService) CheckOrganizerCanAddCategory(userID string) error {
	return nil
}
func (m *mockCategoryEntitlementService) CheckOrganizerAllowedCategory(userID string, requestedCategory string) error {
	req := strings.ToUpper(strings.TrimSpace(requestedCategory))
	if req == "" || m.allowedCategories == "" {
		return nil
	}
	parts := strings.Split(m.allowedCategories, ",")
	for _, p := range parts {
		pTrim := strings.ToUpper(strings.TrimSpace(p))
		if pTrim == req || strings.HasPrefix(req, pTrim) || strings.HasPrefix(pTrim, req) {
			return nil
		}
	}
	return errors.New("Kategori event tidak diizinkan untuk akun organizer Anda")
}

func TestEventCategoryRestriction(t *testing.T) {
	eventRepo := NewMockEventRepository()
	orgRepo := NewMockOrganizerRepository()
	schedRepo := &MockEventScheduleRepository{schedules: make(map[string]*model.EventSchedule)}
	catRepo := &MockTicketCategoryRepository{categories: make(map[string]*model.TicketCategory)}
	payoutRepo := NewMockPayoutRepository()
	gateRepo := NewMockGateRepository()

	eventSvc := NewEventService(eventRepo, orgRepo, schedRepo, catRepo, payoutRepo, gateRepo)
	mockEnt := &mockCategoryEntitlementService{allowedCategories: "CONCERT,WORKSHOP"}
	eventSvc.SetEntitlementService(mockEnt)

	userID := "user-category-test"
	tenantID := "tenant-category-test"
	orgRepo.contexts[userID] = &model.Organizer{
		ID:       "org-category-test",
		TenantID: tenantID,
		UserID:   userID,
	}

	eventRepo.venues["venue-cat-1"] = &model.Venue{
		ID:       "venue-cat-1",
		TenantID: tenantID,
		Name:     "Main Hall",
	}

	start := time.Now().Add(24 * time.Hour)
	end := time.Now().Add(48 * time.Hour)

	// 1. Creating event with allowed category "CONCERT" -> Should SUCCEED
	evt, err := eventSvc.CreateEvent(userID, &CreateEventRequest{
		Title:    "Music Fest 2026",
		VenueID:  "venue-cat-1",
		StartAt:  start,
		EndAt:    end,
		Category: "CONCERT",
	})
	if err != nil {
		t.Fatalf("Expected CreateEvent with CONCERT to succeed, got %v", err)
	}
	if evt == nil || evt.Category != "CONCERT" {
		t.Fatalf("Expected event with category CONCERT, got %v", evt)
	}

	// 2. Creating event with disallowed category "CULINARY" -> Should FAIL
	_, err = eventSvc.CreateEvent(userID, &CreateEventRequest{
		Title:    "Food Festival 2026",
		VenueID:  "venue-cat-1",
		StartAt:  start,
		EndAt:    end,
		Category: "CULINARY",
	})
	if err == nil || !strings.Contains(err.Error(), "Kategori event tidak diizinkan") {
		t.Fatalf("Expected error for CULINARY category, got %v", err)
	}

	// 3. Updating existing event to disallowed category "SPORTS" -> Should FAIL
	sportsCat := "SPORTS"
	_, err = eventSvc.UpdateEvent(userID, evt.ID, &UpdateEventRequest{
		Category: &sportsCat,
	})
	if err == nil || !strings.Contains(err.Error(), "Kategori event tidak diizinkan") {
		t.Fatalf("Expected error when updating to SPORTS category, got %v", err)
	}

	// 4. Updating existing event to allowed category "WORKSHOP" -> Should SUCCEED
	workshopCat := "WORKSHOP"
	updatedEvt, err := eventSvc.UpdateEvent(userID, evt.ID, &UpdateEventRequest{
		Category: &workshopCat,
	})
	if err != nil {
		t.Fatalf("Expected updating to WORKSHOP to succeed, got %v", err)
	}
	if updatedEvt.Category != "WORKSHOP" {
		t.Fatalf("Expected updated category WORKSHOP, got %s", updatedEvt.Category)
	}
}

func TestWorkshopOnlyCategoryRestriction(t *testing.T) {
	eventRepo := NewMockEventRepository()
	orgRepo := NewMockOrganizerRepository()
	schedRepo := &MockEventScheduleRepository{schedules: make(map[string]*model.EventSchedule)}
	catRepo := &MockTicketCategoryRepository{categories: make(map[string]*model.TicketCategory)}
	payoutRepo := NewMockPayoutRepository()
	gateRepo := NewMockGateRepository()

	eventSvc := NewEventService(eventRepo, orgRepo, schedRepo, catRepo, payoutRepo, gateRepo)
	// Only WORKSHOP is permitted (e.g. Paket Jelata)
	mockEnt := &mockCategoryEntitlementService{allowedCategories: "WORKSHOP"}
	eventSvc.SetEntitlementService(mockEnt)

	userID := "user-jelata-test"
	tenantID := "tenant-jelata-test"
	orgRepo.contexts[userID] = &model.Organizer{
		ID:       "org-jelata-test",
		TenantID: tenantID,
		UserID:   userID,
	}

	eventRepo.venues["venue-cat-1"] = &model.Venue{
		ID:       "venue-cat-1",
		TenantID: tenantID,
		Name:     "Main Hall",
	}

	start := time.Now().Add(24 * time.Hour)
	end := time.Now().Add(48 * time.Hour)

	// 1. CONCERT should be rejected
	_, err := eventSvc.CreateEvent(userID, &CreateEventRequest{
		Title:    "Music Fest 2026",
		VenueID:  "venue-cat-1",
		StartAt:  start,
		EndAt:    end,
		Category: "CONCERT",
	})
	if err == nil || !strings.Contains(err.Error(), "Kategori event tidak diizinkan") {
		t.Fatalf("Expected error for CONCERT category when only WORKSHOP is allowed, got %v", err)
	}

	// 2. CULINARY should be rejected
	_, err = eventSvc.CreateEvent(userID, &CreateEventRequest{
		Title:    "Food Market 2026",
		VenueID:  "venue-cat-1",
		StartAt:  start,
		EndAt:    end,
		Category: "CULINARY",
	})
	if err == nil || !strings.Contains(err.Error(), "Kategori event tidak diizinkan") {
		t.Fatalf("Expected error for CULINARY category when only WORKSHOP is allowed, got %v", err)
	}

	// 3. WORKSHOP should SUCCEED
	evt, err := eventSvc.CreateEvent(userID, &CreateEventRequest{
		Title:    "React Workshop 2026",
		VenueID:  "venue-cat-1",
		StartAt:  start,
		EndAt:    end,
		Category: "WORKSHOP",
	})
	if err != nil {
		t.Fatalf("Expected WORKSHOP event creation to succeed, got %v", err)
	}
	if evt.Category != "WORKSHOP" {
		t.Fatalf("Expected event category WORKSHOP, got %s", evt.Category)
	}
}



