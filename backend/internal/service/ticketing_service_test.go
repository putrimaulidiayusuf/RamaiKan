package service

import (
	"crypto/hmac"
	"crypto/sha256"
	"crypto/sha512"
	"errors"
	"fmt"
	"testing"
	"time"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/database"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
)

// Mock repos

type MockTicketingSeatRepository struct {
	seats []model.Seat
	holds map[string]*model.TicketHold
}

func (m *MockTicketingSeatRepository) BulkCreate(seats []model.Seat) error {
	m.seats = append(m.seats, seats...)
	return nil
}

func (m *MockTicketingSeatRepository) FindAllByEvent(eventID string) ([]model.Seat, error) {
	var result []model.Seat
	for _, s := range m.seats {
		if s.EventID == eventID {
			result = append(result, s)
		}
	}
	return result, nil
}

func (m *MockTicketingSeatRepository) FindByID(id string, eventID string) (*model.Seat, error) {
	for i := range m.seats {
		if m.seats[i].ID == id && m.seats[i].EventID == eventID {
			return &m.seats[i], nil
		}
	}
	return nil, nil
}

func (m *MockTicketingSeatRepository) Update(seat *model.Seat) error {
	for i := range m.seats {
		if m.seats[i].ID == seat.ID {
			m.seats[i] = *seat
			return nil
		}
	}
	return nil
}

func (m *MockTicketingSeatRepository) FindActiveHoldsForSchedule(scheduleID string) ([]model.TicketHold, error) {
	var result []model.TicketHold
	now := time.Now()
	for _, h := range m.holds {
		if h.ScheduleID == scheduleID && (h.Status == model.HoldStatusCheckedOut || (h.Status == model.HoldStatusHeld && h.ExpiresAt.After(now))) {
			result = append(result, *h)
		}
	}
	return result, nil
}

func (m *MockTicketingSeatRepository) FindHoldByID(id string) (*model.TicketHold, error) {
	return m.holds[id], nil
}

func (m *MockTicketingSeatRepository) CreateHold(hold *model.TicketHold) error {
	m.holds[hold.ID] = hold
	return nil
}

func (m *MockTicketingSeatRepository) UpdateHold(hold *model.TicketHold) error {
	m.holds[hold.ID] = hold
	return nil
}

func (m *MockTicketingSeatRepository) HasActiveHoldOrBooking(scheduleID string, seatID string) (bool, error) {
	now := time.Now()
	for _, h := range m.holds {
		if h.ScheduleID == scheduleID && h.SeatID != nil && *h.SeatID == seatID {
			if h.Status == model.HoldStatusCheckedOut || (h.Status == model.HoldStatusHeld && h.ExpiresAt.After(now)) {
				return true, nil
			}
		}
	}
	return false, nil
}

func (m *MockTicketingSeatRepository) GetActiveGAHoldsAndBookings(scheduleID string, categoryID string) (int64, error) {
	var count int64
	now := time.Now()
	for _, h := range m.holds {
		if h.ScheduleID == scheduleID && h.TicketCategoryID == categoryID {
			if h.Status == model.HoldStatusCheckedOut || (h.Status == model.HoldStatusHeld && h.ExpiresAt.After(now)) {
				count++
			}
		}
	}
	return count, nil
}

func (m *MockTicketingSeatRepository) FindHoldsByIDs(ids []string, userID string) ([]model.TicketHold, error) {
	var res []model.TicketHold
	for _, id := range ids {
		if h, ok := m.holds[id]; ok && h.UserID == userID {
			res = append(res, *h)
		}
	}
	return res, nil
}

func (m *MockTicketingSeatRepository) UpdateHolds(holds []model.TicketHold) error {
	for i := range holds {
		m.holds[holds[i].ID] = &holds[i]
	}
	return nil
}

func (m *MockTicketingSeatRepository) FindAvailableSeatsByCategory(scheduleID string, categoryID string, limit int) ([]model.Seat, error) {
	return []model.Seat{}, nil
}

func (m *MockTicketingSeatRepository) FindSiblingHolds(scheduleID, categoryID, userID string, expiresAt time.Time) ([]model.TicketHold, error) {
	var res []model.TicketHold
	for _, h := range m.holds {
		if h.ScheduleID == scheduleID && h.TicketCategoryID == categoryID && h.UserID == userID && h.Status == model.HoldStatusHeld {
			res = append(res, *h)
		}
	}
	return res, nil
}

type MockTicketCategoryRepository struct {
	categories map[string]*model.TicketCategory
}

func (m *MockTicketCategoryRepository) Create(c *model.TicketCategory) error {
	m.categories[c.ID] = c
	return nil
}

func (m *MockTicketCategoryRepository) Update(c *model.TicketCategory) error {
	m.categories[c.ID] = c
	return nil
}

func (m *MockTicketCategoryRepository) Delete(id string) error {
	delete(m.categories, id)
	return nil
}

func (m *MockTicketCategoryRepository) FindByID(id string) (*model.TicketCategory, error) {
	return m.categories[id], nil
}

func (m *MockTicketCategoryRepository) FindByEventID(eventID string) ([]model.TicketCategory, error) {
	var res []model.TicketCategory
	for _, c := range m.categories {
		if c.EventID == eventID {
			res = append(res, *c)
		}
	}
	return res, nil
}

func (m *MockTicketCategoryRepository) HasTicketsSold(categoryID string) (bool, error) {
	return false, nil
}

type MockEventScheduleRepository struct {
	schedules map[string]*model.EventSchedule
}

func (m *MockEventScheduleRepository) Create(s *model.EventSchedule) error {
	m.schedules[s.ID] = s
	return nil
}

func (m *MockEventScheduleRepository) Update(s *model.EventSchedule) error {
	m.schedules[s.ID] = s
	return nil
}

func (m *MockEventScheduleRepository) Delete(id string) error {
	delete(m.schedules, id)
	return nil
}

func (m *MockEventScheduleRepository) FindByID(id string) (*model.EventSchedule, error) {
	return m.schedules[id], nil
}

func (m *MockEventScheduleRepository) FindAllByEventID(eventID string) ([]model.EventSchedule, error) {
	var list []model.EventSchedule
	for _, s := range m.schedules {
		if s.EventID == eventID {
			list = append(list, *s)
		}
	}
	return list, nil
}

type MockOrderRepository struct {
	orders map[string]*model.Order
	holds  *MockTicketingSeatRepository
}

func (m *MockOrderRepository) CreateWithHold(order *model.Order, items []model.OrderItem, hold *model.TicketHold) error {
	return m.CreateWithHolds(order, items, []model.TicketHold{*hold})
}

func (m *MockOrderRepository) CreateWithHolds(order *model.Order, items []model.OrderItem, holds []model.TicketHold) error {
	m.orders[order.ID] = order
	order.Items = items
	for i := range holds {
		holds[i].Status = model.HoldStatusCheckedOut
		m.holds.holds[holds[i].ID] = &holds[i]
	}
	return nil
}

func (m *MockOrderRepository) FindByID(id string, userID string) (*model.Order, error) {
	o, exists := m.orders[id]
	if exists && o.UserID == userID {
		return o, nil
	}
	return nil, nil
}

func (m *MockOrderRepository) FindByIDWithoutUser(id string) (*model.Order, error) {
	return m.orders[id], nil
}

func (m *MockOrderRepository) FindEventOrganizerUserID(eventID string) (string, string, error) {
	return "test-organizer-user-id", "Test Concert Event", nil
}

func (m *MockOrderRepository) FindAdminUserID() (string, error) {
	return "test-superadmin-user-id", nil
}

func (m *MockOrderRepository) FindPaidOrdersWithoutTickets(userID string) ([]model.Order, error) {
	return nil, nil
}

func (m *MockOrderRepository) GetEventBarcodeType(eventID string) string {
	return "STATIC"
}

func (m *MockOrderRepository) SyncTicketBarcodeTypes() error {
	return nil
}

type MockTicketRepository struct {
	tickets map[string]*model.Ticket
	orders  *MockOrderRepository
}

func (m *MockTicketRepository) Create(tickets []model.Ticket) error {
	for i := range tickets {
		m.tickets[tickets[i].ID] = &tickets[i]
	}
	return nil
}

func (m *MockTicketRepository) FindByID(id string, userID string) (*model.Ticket, error) {
	t, exists := m.tickets[id]
	if !exists {
		return nil, nil
	}
	// Check order ownership
	ord, err := m.orders.FindByID(t.OrderID, userID)
	if err != nil || ord == nil {
		return nil, nil
	}
	return t, nil
}

func (m *MockTicketRepository) FindAllByUserID(userID string, page, limit int) ([]model.Ticket, int64, error) {
	var result []model.Ticket
	for _, t := range m.tickets {
		ord, _ := m.orders.FindByID(t.OrderID, userID)
		if ord != nil {
			result = append(result, *t)
		}
	}
	return result, int64(len(result)), nil
}

func (m *MockTicketRepository) FindAllByOrderID(orderID string) ([]model.Ticket, error) {
	var result []model.Ticket
	for _, t := range m.tickets {
		if t.OrderID == orderID {
			result = append(result, *t)
		}
	}
	return result, nil
}

func (m *MockTicketRepository) Update(ticket *model.Ticket) error {
	m.tickets[ticket.ID] = ticket
	return nil
}

func (m *MockTicketRepository) FindByToken(token string) (*model.Ticket, error) {
	for _, t := range m.tickets {
		if t.DynamicQRToken != nil && *t.DynamicQRToken == token {
			return t, nil
		}
	}
	return nil, nil
}

func (m *MockTicketRepository) FindByCode(code string) (*model.Ticket, error) {
	for _, t := range m.tickets {
		if t.TicketCode == code {
			return t, nil
		}
	}
	return nil, nil
}

type MockPaymentRepository struct {
	payments  map[string]*model.Payment
	orders    *MockOrderRepository
	tickets   *MockTicketRepository
	callbacks map[string]*model.PaymentCallback
}

func (m *MockPaymentRepository) Create(payment *model.Payment) error {
	m.payments[payment.ID] = payment
	return nil
}

func (m *MockPaymentRepository) Update(payment *model.Payment) error {
	m.payments[payment.ID] = payment
	return nil
}

func (m *MockPaymentRepository) FindByID(id string) (*model.Payment, error) {
	return m.payments[id], nil
}

func (m *MockPaymentRepository) FindPendingPaymentsByUserID(userID string) ([]model.Payment, error) {
	var list []model.Payment
	for _, p := range m.payments {
		if p.Status == "PENDING" && m.orders != nil {
			if order, err := m.orders.FindByID(p.OrderID, userID); err == nil && order != nil && order.UserID == userID {
				list = append(list, *p)
			}
		}
	}
	return list, nil
}

func (m *MockPaymentRepository) FindByOrderID(orderID string) (*model.Payment, error) {
	for _, p := range m.payments {
		if p.OrderID == orderID {
			return p, nil
		}
	}
	return nil, nil
}

func (m *MockPaymentRepository) UpdatePaymentAndSettleOrder(payment *model.Payment, order *model.Order, tickets []model.Ticket) error {
	m.payments[payment.ID] = payment
	m.orders.orders[order.ID] = order
	if len(tickets) > 0 {
		_ = m.tickets.Create(tickets)
	}
	return nil
}

func (m *MockPaymentRepository) SaveCallback(callback *model.PaymentCallback) error {
	if m.callbacks == nil {
		m.callbacks = make(map[string]*model.PaymentCallback)
	}
	m.callbacks[callback.ID] = callback
	return nil
}

func (m *MockPaymentRepository) FindCallback(transactionID string, status string) (*model.PaymentCallback, error) {
	for _, cb := range m.callbacks {
		if cb.TransactionID == transactionID && cb.Status == status {
			return cb, nil
		}
	}
	return nil, nil
}

type MockTicketingUserRepository struct {
	users map[string]*model.User
}

func (m *MockTicketingUserRepository) Create(user *model.User) error {
	m.users[user.ID] = user
	return nil
}

func (m *MockTicketingUserRepository) FindByEmail(email string) (*model.User, error) {
	for _, u := range m.users {
		if u.Email == email {
			return u, nil
		}
	}
	return nil, nil
}

func (m *MockTicketingUserRepository) FindByID(id string) (*model.User, error) {
	return m.users[id], nil
}

func (m *MockTicketingUserRepository) Update(user *model.User) error {
	m.users[user.ID] = user
	return nil
}

func (m *MockTicketingUserRepository) FindStaffByUserID(userID string) (*model.OrganizerStaff, error) {
	return nil, nil
}

func (m *MockTicketingUserRepository) FindStaffByCode(staffCode string) (*model.OrganizerStaff, error) {
	return nil, nil
}

func (m *MockTicketingUserRepository) FindLatestSubscriptionByUserID(userID string) (*model.Subscription, error) {
	return nil, nil
}

func (m *MockTicketingUserRepository) UpdateSubscriptionStatus(subscriptionID string, status string) error {
	return nil
}
func (m *MockTicketingUserRepository) DeleteAllExcept(emails []string) error {
	// No-op implementation for tests
	return nil
}

func TestTicketingService_CreateHold(t *testing.T) {
	cache := database.NewInMemoryCache()
	seatRepo := &MockTicketingSeatRepository{holds: make(map[string]*model.TicketHold)}
	catRepo := &MockTicketCategoryRepository{categories: make(map[string]*model.TicketCategory)}
	schedRepo := &MockEventScheduleRepository{schedules: make(map[string]*model.EventSchedule)}
	orderRepo := &MockOrderRepository{orders: make(map[string]*model.Order), holds: seatRepo}
	ticketRepo := &MockTicketRepository{tickets: make(map[string]*model.Ticket), orders: orderRepo}
	payRepo := &MockPaymentRepository{payments: make(map[string]*model.Payment), orders: orderRepo, tickets: ticketRepo}
	userRepo := &MockTicketingUserRepository{users: make(map[string]*model.User)}
	cfg := &config.Config{JWTSecret: "test-secret"}

	svc := NewTicketingService(cache, seatRepo, catRepo, schedRepo, orderRepo, ticketRepo, payRepo, userRepo, cfg, nil)

	// Setup mock data
	schedRepo.schedules["sched-1"] = &model.EventSchedule{
		ID:      "sched-1",
		EventID: "event-1",
		Status:  "ACTIVE",
	}

	catRepo.categories["cat-1"] = &model.TicketCategory{
		ID:       "cat-1",
		EventID:  "event-1",
		Price:    150000,
		Capacity: 5,
	}

	userRepo.users["user-1"] = &model.User{ID: "user-1", Role: model.RoleVisitor}
	userRepo.users["user-x"] = &model.User{ID: "user-x", Role: model.RoleVisitor}
	userRepo.users["user-y"] = &model.User{ID: "user-y", Role: model.RoleVisitor}

	// Test case 1: Successful hold
	hold, err := svc.CreateHold("user-1", &CreateHoldRequest{
		ScheduleID:       "sched-1",
		TicketCategoryID: stringPtr("cat-1"),
	})
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}
	if hold.TicketCategoryID != "cat-1" {
		t.Errorf("Expected ticket category cat-1, got %s", hold.TicketCategoryID)
	}

	// Test case 2: Conflict hold (exceed GA capacity)
	// We fill the rest of the capacity
	for i := 0; i < 4; i++ {
		_, err := svc.CreateHold("user-x", &CreateHoldRequest{
			ScheduleID:       "sched-1",
			TicketCategoryID: stringPtr("cat-1"),
		})
		if err != nil {
			t.Fatalf("Expected no error filling capacity, got %v", err)
		}
	}

	// The 6th hold should fail
	_, err = svc.CreateHold("user-y", &CreateHoldRequest{
		ScheduleID:       "sched-1",
		TicketCategoryID: stringPtr("cat-1"),
	})
	if !errors.Is(err, ErrSeatAlreadyHeld) {
		t.Errorf("Expected ErrSeatAlreadyHeld, got %v", err)
	}
}

func TestTicketingService_CreateOrderAndPayment(t *testing.T) {
	cache := database.NewInMemoryCache()
	seatRepo := &MockTicketingSeatRepository{holds: make(map[string]*model.TicketHold)}
	catRepo := &MockTicketCategoryRepository{categories: make(map[string]*model.TicketCategory)}
	schedRepo := &MockEventScheduleRepository{schedules: make(map[string]*model.EventSchedule)}
	orderRepo := &MockOrderRepository{orders: make(map[string]*model.Order), holds: seatRepo}
	ticketRepo := &MockTicketRepository{tickets: make(map[string]*model.Ticket), orders: orderRepo}
	payRepo := &MockPaymentRepository{payments: make(map[string]*model.Payment), orders: orderRepo, tickets: ticketRepo}
	userRepo := &MockTicketingUserRepository{users: make(map[string]*model.User)}
	cfg := &config.Config{
		JWTSecret:         "test-secret",
		MidtransServerKey: "test-midtrans-server-key",
	}

	svc := NewTicketingService(cache, seatRepo, catRepo, schedRepo, orderRepo, ticketRepo, payRepo, userRepo, cfg, nil)

	// Setup mock data
	schedRepo.schedules["sched-1"] = &model.EventSchedule{
		ID:      "sched-1",
		EventID: "event-1",
		Status:  "ACTIVE",
	}

	catRepo.categories["cat-1"] = &model.TicketCategory{
		ID:       "cat-1",
		EventID:  "event-1",
		Price:    150000,
		Capacity: 5,
	}

	userRepo.users["user-1"] = &model.User{
		ID:    "user-1",
		Name:  "Test Visitor",
		Email: "visitor@example.com",
		Role:  model.RoleVisitor,
	}

	hold, _ := svc.CreateHold("user-1", &CreateHoldRequest{
		ScheduleID:       "sched-1",
		TicketCategoryID: stringPtr("cat-1"),
	})

	// Test order creation
	order, err := svc.CreateOrder("user-1", &CreateOrderRequest{
		HoldID:        hold.ID,
		PaymentMethod: "VIRTUAL_ACCOUNT",
	}, "idempotency-1")
	if err != nil {
		t.Fatalf("Expected order created, got error: %v", err)
	}
	if order.Subtotal != 150000 {
		t.Errorf("Expected order subtotal 150000, got %f", order.Subtotal)
	}
	if order.TaxAmount != 7500 {
		t.Errorf("Expected order 5%% admin fee 7500, got %f", order.TaxAmount)
	}
	if order.TotalAmount != 157500 {
		t.Errorf("Expected order total 157500, got %f", order.TotalAmount)
	}

	// Test Idempotency key (must return the exact same order)
	orderDuplicate, err := svc.CreateOrder("user-1", &CreateOrderRequest{
		HoldID:        hold.ID,
		PaymentMethod: "VIRTUAL_ACCOUNT",
	}, "idempotency-1")
	if err != nil {
		t.Fatalf("Expected cached order, got error: %v", err)
	}
	if orderDuplicate.ID != order.ID {
		t.Errorf("Expected identical order ID for duplicate request, got %s vs %s", orderDuplicate.ID, order.ID)
	}

	// Test Initiate Payment
	payment, err := svc.InitiatePayment("user-1", &InitiatePaymentRequest{
		OrderID: order.ID,
	}, "pay-idem-1")
	if err != nil {
		t.Fatalf("Expected payment initiated, got %v", err)
	}
	if payment.Amount != 157500 {
		t.Errorf("Expected payment amount 157500, got %f", payment.Amount)
	}

	// Test Payment Callback webhook (SETTLED)
	sigSeed := fmt.Sprintf("gateway-tx-123:%s:SETTLED", order.ID)
	mac := hmac.New(sha256.New, []byte(cfg.JWTSecret))
	mac.Write([]byte(sigSeed))
	signature := fmt.Sprintf("%x", mac.Sum(nil))

	callbackReq := &PaymentCallbackRequest{
		TransactionID: "gateway-tx-123",
		OrderID:       order.ID,
		Status:        "SETTLED",
		Amount:        150000,
		Signature:     signature,
	}

	err = svc.ProcessPaymentCallback(callbackReq, signature)
	if err != nil {
		t.Fatalf("Expected payment settled without error, got %v", err)
	}

	// Verify order status updated to PAID
	o, _ := orderRepo.FindByID(order.ID, "user-1")
	if o.Status != model.OrderStatusPaid {
		t.Errorf("Expected order status PAID, got %s", o.Status)
	}

	// Verify ticket was generated
	tickets, _, _ := ticketRepo.FindAllByUserID("user-1", 1, 10)
	if len(tickets) != 1 {
		t.Fatalf("Expected 1 generated ticket, got %d", len(tickets))
	}
	if tickets[0].TicketCategoryID != "cat-1" {
		t.Errorf("Expected ticket for cat-1, got %s", tickets[0].TicketCategoryID)
	}

	// -------------------------------------------------------------
	// Test Midtrans Webhook Notification
	// -------------------------------------------------------------
	// 1. Create a second order for Midtrans testing
	hold2, err := svc.CreateHold("user-1", &CreateHoldRequest{
		ScheduleID:       "sched-1",
		TicketCategoryID: stringPtr("cat-1"),
		Quantity:         1,
	})
	if err != nil {
		t.Fatalf("Failed to create hold2: %v", err)
	}

	order2, err := svc.CreateOrder("user-1", &CreateOrderRequest{
		HoldID:        hold2.ID,
		PaymentMethod: "VIRTUAL_ACCOUNT",
	}, "idem-midtrans-1")
	if err != nil {
		t.Fatalf("Failed to create order2: %v", err)
	}

	payment2, err := svc.InitiatePayment("user-1", &InitiatePaymentRequest{
		OrderID: order2.ID,
	}, "idem-pay-midtrans-1")
	if err != nil {
		t.Fatalf("Failed to initiate payment2: %v", err)
	}
	if payment2.SnapToken == nil || *payment2.SnapToken == "" {
		t.Errorf("Expected SnapToken to be present on initiated payment")
	}

	// Calculate Midtrans signature for order2: SHA512(order_id + status_code + gross_amount + server_key)
	statusCode := "200"
	grossAmount := fmt.Sprintf("%.2f", order2.TotalAmount)
	h512 := sha512.New()
	h512.Write([]byte(order2.ID + statusCode + grossAmount + cfg.MidtransServerKey))
	midtransSig := fmt.Sprintf("%x", h512.Sum(nil))

	midtransPayload := &MidtransNotificationPayload{
		TransactionID:     "midtrans-tx-001",
		OrderID:           order2.ID,
		StatusCode:        statusCode,
		GrossAmount:       grossAmount,
		TransactionStatus: "settlement",
		PaymentType:       "qris",
		SignatureKey:      midtransSig,
	}

	// Test Invalid Signature Rejection
	badPayload := *midtransPayload
	badPayload.SignatureKey = "invalid-sig"
	err = svc.ProcessMidtransNotification(&badPayload, []byte("{}"))
	if err == nil {
		t.Errorf("Expected invalid signature to be rejected")
	}

	// Test Valid Midtrans Settlement
	err = svc.ProcessMidtransNotification(midtransPayload, []byte(`{"order_id":"`+order2.ID+`"}`))
	if err != nil {
		t.Fatalf("Expected valid midtrans notification to succeed, got %v", err)
	}

	// Verify order2 is PAID
	o2, _ := orderRepo.FindByID(order2.ID, "user-1")
	if o2.Status != model.OrderStatusPaid {
		t.Errorf("Expected order2 status PAID, got %s", o2.Status)
	}

	// Verify payment2 is SETTLED and payment method mapped to QRIS
	p2, _ := payRepo.FindByID(payment2.ID)
	if p2.Status != model.PaymentStatusSettled {
		t.Errorf("Expected payment2 status SETTLED, got %s", p2.Status)
	}
	if p2.PaymentMethod != model.PaymentMethodQris {
		t.Errorf("Expected payment method QRIS, got %s", p2.PaymentMethod)
	}

	// Verify ticket count increased
	ticketsAfter, _, _ := ticketRepo.FindAllByUserID("user-1", 1, 10)
	if len(ticketsAfter) != 2 {
		t.Errorf("Expected 2 tickets after second order settled, got %d", len(ticketsAfter))
	}

	// Test Webhook Idempotency: Sending the same notification a second time
	err = svc.ProcessMidtransNotification(midtransPayload, []byte(`{"order_id":"`+order2.ID+`"}`))
	if err != nil {
		t.Fatalf("Expected duplicate notification to succeed idempotently, got %v", err)
	}

	// Ticket count must NOT increase on duplicate notification
	ticketsAfterDup, _, _ := ticketRepo.FindAllByUserID("user-1", 1, 10)
	if len(ticketsAfterDup) != 2 {
		t.Errorf("Duplicate webhook must not issue duplicate tickets! Expected 2, got %d", len(ticketsAfterDup))
	}
}

func stringPtr(s string) *string {
	return &s
}
