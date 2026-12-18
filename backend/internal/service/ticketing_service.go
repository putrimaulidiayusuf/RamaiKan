package service

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"math/rand"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/database"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/repository"
)

// Ticketing errors
var (
	ErrHoldNotFound          = errors.New("ticket hold not found or access denied")
	ErrHoldExpired           = errors.New("the ticket hold has expired and cannot be processed")
	ErrSeatAlreadyHeld       = errors.New("the selected seat or ticket category capacity is already held or booked")
	ErrOrderNotFound         = errors.New("order not found or access denied")
	ErrTicketNotFound        = errors.New("ticket not found or access denied")
	ErrDuplicateRequest      = errors.New("a request with this idempotency key is already in progress")
	ErrPaymentAlreadyPaid    = errors.New("payment is already settled")
	ErrPaymentNotFound       = errors.New("payment not found or access denied")
)

type CreateHoldRequest struct {
	ScheduleID       string  `json:"scheduleId" binding:"required,uuid"`
	SeatID           *string `json:"seatId,omitempty"`
	TicketCategoryID *string `json:"ticketCategoryId,omitempty"`
	Quantity         int     `json:"quantity,omitempty"`
}

type AttendeeInfo struct {
	HolderName       string `json:"holderName"`
	HolderNIK        string `json:"holderNik"`
	HolderPhone      string `json:"holderPhone"`
	HolderEmail      string `json:"holderEmail"`
	EmergencyContact string `json:"emergencyContact"`
}

type CreateOrderRequest struct {
	HoldID        string         `json:"holdId" binding:"required,uuid"`
	PaymentMethod string         `json:"paymentMethod" binding:"required,oneof=VIRTUAL_ACCOUNT CREDIT_CARD QRIS MANUAL_SIMULATION GRATIS"`
	Attendees     []AttendeeInfo `json:"attendees,omitempty"`
}

type InitiatePaymentRequest struct {
	OrderID       string `json:"orderId" binding:"required,uuid"`
	PaymentMethod string `json:"paymentMethod,omitempty"`
}

type PaymentCallbackRequest struct {
	TransactionID string  `json:"transactionId" binding:"required"`
	OrderID       string  `json:"orderId" binding:"required,uuid"`
	Status        string  `json:"status" binding:"required,oneof=SETTLED FAILED EXPIRED"`
	Amount        float64 `json:"amount"`
	Signature     string  `json:"signature"`
}

type HoldDetailsResponse struct {
	HoldID       string    `json:"holdId"`
	Status       string    `json:"status"`
	ExpiresAt    time.Time `json:"expiresAt"`
	EventID      string    `json:"eventId"`
	EventTitle   string    `json:"eventTitle"`
	BannerURL    string    `json:"bannerUrl"`
	VenueName    string    `json:"venueName"`
	StartAt      time.Time `json:"startAt"`
	CategoryID   string    `json:"categoryId"`
	CategoryName string    `json:"categoryName"`
	Posture      string    `json:"posture"`
	Section      string    `json:"section"`
	TicketPrice  float64   `json:"ticketPrice"`
	Quantity     int       `json:"quantity"`
	Subtotal     float64   `json:"subtotal"`
	AdminFee     float64   `json:"adminFee"` // 5% handling fee
	TotalAmount  float64   `json:"totalAmount"`
}

type TicketingService interface {
	CreateHold(userID string, req *CreateHoldRequest) (*model.TicketHold, error)
	GetHoldDetails(userID string, holdID string) (*HoldDetailsResponse, error)
	ReleaseHold(userID string, holdID string) error
	CreateOrder(userID string, req *CreateOrderRequest, idempotencyKey string) (*model.Order, error)
	GetOrder(userID string, orderID string) (*model.Order, error)
	ListTickets(userID string, page, limit int) ([]model.Ticket, int64, error)
	GetTicket(userID string, ticketID string) (*model.Ticket, error)

	// Payment/Webhook
	InitiatePayment(userID string, req *InitiatePaymentRequest, idempotencyKey string) (*model.Payment, error)
	GetPayment(userID string, paymentID string) (*model.Payment, error)
	SyncPaymentStatus(userID string, paymentID string) (*model.Payment, error)
	SimulateManualPayment(userID string, paymentID string) (*model.Payment, error)
	ProcessPaymentCallback(req *PaymentCallbackRequest, signatureHeader string) error
	ProcessMidtransNotification(payload *MidtransNotificationPayload, rawBody []byte) error
	SetPaymentProvider(p PaymentProvider)
	SetSubscriptionService(svc SubscriptionService)
	SetCashierService(svc CashierService)
}

type ticketingService struct {
	cache              database.Cache
	seatRepo           repository.SeatRepository
	ticketCategoryRepo repository.TicketCategoryRepository
	eventScheduleRepo  repository.EventScheduleRepository
	orderRepo          repository.OrderRepository
	ticketRepo         repository.TicketRepository
	paymentRepo        repository.PaymentRepository
	userRepo           repository.UserRepository
	cfg                *config.Config
	walletSvc          WalletService
	subscriptionSvc    SubscriptionService
	cashierSvc         CashierService
	midtransProvider   PaymentProvider
	emailSvc           EmailService
}

func NewTicketingService(
	cache database.Cache,
	seatRepo repository.SeatRepository,
	ticketCategoryRepo repository.TicketCategoryRepository,
	eventScheduleRepo repository.EventScheduleRepository,
	orderRepo repository.OrderRepository,
	ticketRepo repository.TicketRepository,
	paymentRepo repository.PaymentRepository,
	userRepo repository.UserRepository,
	cfg *config.Config,
	walletSvc WalletService,
) TicketingService {
	return &ticketingService{
		cache:              cache,
		seatRepo:           seatRepo,
		ticketCategoryRepo: ticketCategoryRepo,
		eventScheduleRepo:  eventScheduleRepo,
		orderRepo:          orderRepo,
		ticketRepo:         ticketRepo,
		paymentRepo:        paymentRepo,
		userRepo:           userRepo,
		cfg:                cfg,
		walletSvc:          walletSvc,
		midtransProvider:   NewMidtransProvider(cfg),
		emailSvc:           NewEmailService(cfg),
	}
}

func (s *ticketingService) SetPaymentProvider(p PaymentProvider) {
	s.midtransProvider = p
}

func (s *ticketingService) SetSubscriptionService(svc SubscriptionService) {
	s.subscriptionSvc = svc
}

func (s *ticketingService) SetCashierService(svc CashierService) {
	s.cashierSvc = svc
}

func (s *ticketingService) CreateHold(userID string, req *CreateHoldRequest) (*model.TicketHold, error) {
	// 0. Verify user role: only VISITOR can purchase tickets
	user, err := s.userRepo.FindByID(userID)
	if err != nil {
		return nil, err
	}
	if user == nil || user.Role != model.RoleVisitor {
		return nil, errors.New("ticket purchase is exclusively reserved for visitors")
	}

	if req.SeatID == nil && req.TicketCategoryID == nil {
		return nil, errors.New("either seatId or ticketCategoryId is required")
	}

	qty := req.Quantity
	if qty <= 0 {
		qty = 1
	}
	if qty > 6 {
		return nil, errors.New("maximal purchase is 6 tickets")
	}

	// Fetch schedule
	sched, err := s.eventScheduleRepo.FindByID(req.ScheduleID)
	if err != nil {
		return nil, err
	}
	if sched == nil {
		return nil, errors.New("event schedule not found")
	}

	expiresAt := time.Now().Add(10 * time.Minute)

	if req.SeatID != nil {
		// Specific seat hold (manual single seat)
		lockKey := fmt.Sprintf("lock:seat:%s:%s", req.ScheduleID, *req.SeatID)
		locked, err := s.cache.SetNX(lockKey, "1", 5*time.Second)
		if err != nil || !locked {
			return nil, ErrSeatAlreadyHeld
		}
		defer s.cache.Del(lockKey)

		seat, err := s.seatRepo.FindByID(*req.SeatID, sched.EventID)
		if err != nil {
			return nil, err
		}
		if seat == nil {
			return nil, errors.New("seat not found or does not belong to the event venue")
		}

		// Validate ticket category sale window for seat hold
		if seat.TicketCategoryID != "" {
			seatCat, err := s.ticketCategoryRepo.FindByID(seat.TicketCategoryID)
			if err == nil && seatCat != nil {
				now := time.Now()
				if !seatCat.SaleStartAt.IsZero() && now.Before(seatCat.SaleStartAt) {
					return nil, errors.New("penjualan tiket untuk kategori kursi ini belum dibuka (war tiket belum dimulai)")
				}
				if !seatCat.SaleEndAt.IsZero() && now.After(seatCat.SaleEndAt) {
					return nil, errors.New("penjualan tiket untuk kategori kursi ini sudah berakhir")
				}
			}
		}

		active, err := s.seatRepo.HasActiveHoldOrBooking(req.ScheduleID, *req.SeatID)
		if err != nil {
			return nil, err
		}
		if active {
			return nil, ErrSeatAlreadyHeld
		}

		hold := &model.TicketHold{
			ID:               uuid.NewString(),
			ScheduleID:       req.ScheduleID,
			TicketCategoryID: seat.TicketCategoryID,
			SeatID:           req.SeatID,
			UserID:           userID,
			ExpiresAt:        expiresAt,
			Status:           model.HoldStatusHeld,
		}
		if err := s.seatRepo.CreateHold(hold); err != nil {
			return nil, err
		}
		return hold, nil
	}

	// Category-based automated assignment
	cat, err := s.ticketCategoryRepo.FindByID(*req.TicketCategoryID)
	if err != nil {
		return nil, err
	}
	if cat == nil {
		return nil, errors.New("ticket category not found")
	}
	if cat.EventID != sched.EventID {
		return nil, errors.New("ticket category does not belong to this event")
	}

	// Validate ticket sale window (prevent bot/early access exploit)
	now := time.Now()
	if !cat.SaleStartAt.IsZero() && now.Before(cat.SaleStartAt) {
		return nil, errors.New("penjualan tiket untuk kategori ini belum dibuka (war tiket belum dimulai)")
	}
	if !cat.SaleEndAt.IsZero() && now.After(cat.SaleEndAt) {
		return nil, errors.New("penjualan tiket untuk kategori ini sudah berakhir")
	}

	// Check if this category has numbered seats available in this venue/schedule
	availableSeats, err := s.seatRepo.FindAvailableSeatsByCategory(req.ScheduleID, *req.TicketCategoryID, qty)
	if err != nil {
		return nil, err
	}

	if len(availableSeats) > 0 {
		// Seated category: system auto-assigns seats
		if len(availableSeats) < qty {
			return nil, ErrSeatAlreadyHeld
		}

		var createdHolds []*model.TicketHold
		for i := 0; i < qty; i++ {
			seat := availableSeats[i]
			lockKey := fmt.Sprintf("lock:seat:%s:%s", req.ScheduleID, seat.ID)
			locked, err := s.cache.SetNX(lockKey, "1", 5*time.Second)
			if err != nil || !locked {
				return nil, ErrSeatAlreadyHeld
			}
			defer s.cache.Del(lockKey)

			seatIDCopy := seat.ID
			h := &model.TicketHold{
				ID:               uuid.NewString(),
				ScheduleID:       req.ScheduleID,
				TicketCategoryID: *req.TicketCategoryID,
				SeatID:           &seatIDCopy,
				UserID:           userID,
				ExpiresAt:        expiresAt,
				Status:           model.HoldStatusHeld,
			}
			if err := s.seatRepo.CreateHold(h); err != nil {
				return nil, err
			}
			createdHolds = append(createdHolds, h)
		}
		return createdHolds[0], nil
	}

	// Standing / GA category: check capacity and create standing holds
	lockKey := fmt.Sprintf("lock:category:%s:%s", req.ScheduleID, *req.TicketCategoryID)
	locked, err := s.cache.SetNX(lockKey, "1", 5*time.Second)
	if err != nil || !locked {
		return nil, ErrSeatAlreadyHeld
	}
	defer s.cache.Del(lockKey)

	activeHolds, err := s.seatRepo.GetActiveGAHoldsAndBookings(req.ScheduleID, *req.TicketCategoryID)
	if err != nil {
		return nil, err
	}
	if activeHolds+int64(qty) > int64(cat.Capacity) {
		return nil, ErrSeatAlreadyHeld
	}

	var createdHolds []*model.TicketHold
	for i := 0; i < qty; i++ {
		h := &model.TicketHold{
			ID:               uuid.NewString(),
			ScheduleID:       req.ScheduleID,
			TicketCategoryID: *req.TicketCategoryID,
			SeatID:           nil,
			UserID:           userID,
			ExpiresAt:        expiresAt,
			Status:           model.HoldStatusHeld,
		}
		if err := s.seatRepo.CreateHold(h); err != nil {
			return nil, err
		}
		createdHolds = append(createdHolds, h)
	}

	return createdHolds[0], nil
}

func (s *ticketingService) ReleaseHold(userID string, holdID string) error {
	hold, err := s.seatRepo.FindHoldByID(holdID)
	if err != nil {
		return err
	}
	if hold == nil || hold.UserID != userID {
		return ErrHoldNotFound
	}
	if hold.Status != model.HoldStatusHeld {
		return errors.New("only active holds can be explicitly released")
	}

	hold.Status = model.HoldStatusReleased
	_ = s.seatRepo.UpdateHold(hold)

	// Also release any sibling holds created in the same batch
	siblings, err := s.seatRepo.FindSiblingHolds(hold.ScheduleID, hold.TicketCategoryID, userID, hold.ExpiresAt)
	if err == nil && len(siblings) > 0 {
		for i := range siblings {
			siblings[i].Status = model.HoldStatusReleased
			_ = s.seatRepo.UpdateHold(&siblings[i])
		}
	}
	return nil
}

func (s *ticketingService) GetHoldDetails(userID string, holdID string) (*HoldDetailsResponse, error) {
	primaryHold, err := s.seatRepo.FindHoldByID(holdID)
	if err != nil {
		return nil, err
	}
	if primaryHold == nil || primaryHold.UserID != userID {
		return nil, ErrHoldNotFound
	}

	siblings, err := s.seatRepo.FindSiblingHolds(primaryHold.ScheduleID, primaryHold.TicketCategoryID, userID, primaryHold.ExpiresAt)
	qty := 1
	if err == nil && len(siblings) > 0 {
		qty = len(siblings)
	}

	cat, err := s.ticketCategoryRepo.FindByID(primaryHold.TicketCategoryID)
	if err != nil || cat == nil {
		return nil, errors.New("kategori tiket tidak ditemukan")
	}

	sched, err := s.eventScheduleRepo.FindByID(primaryHold.ScheduleID)
	if err != nil || sched == nil {
		return nil, errors.New("jadwal acara tidak ditemukan")
	}

	eventTitle := "Acara RamaiKan"
	bannerURL := ""
	venueName := "Arena Utama"
	startAt := sched.StartTime
	if _, evTitle, errOrg := s.orderRepo.FindEventOrganizerUserID(sched.EventID); errOrg == nil && evTitle != "" {
		eventTitle = evTitle
	}

	posture := "BERDIRI"
	section := "General Area"
	if cat.Description != nil {
		desc := *cat.Description
		if strings.Contains(strings.ToUpper(desc), "DUDUK") {
			posture = "DUDUK"
		}
		if idx := strings.Index(desc, "Zona: "); idx != -1 {
			section = strings.TrimSpace(desc[idx+6:])
			if endIdx := strings.Index(section, " ·"); endIdx != -1 {
				section = section[:endIdx]
			}
		}
	}

	subtotal := cat.Price * float64(qty)
	adminFee := math.Round(subtotal * 0.05) // 5% handling fee
	total := subtotal + adminFee

	return &HoldDetailsResponse{
		HoldID:       primaryHold.ID,
		Status:       primaryHold.Status,
		ExpiresAt:    primaryHold.ExpiresAt,
		EventID:      sched.EventID,
		EventTitle:   eventTitle,
		BannerURL:    bannerURL,
		VenueName:    venueName,
		StartAt:      startAt,
		CategoryID:   cat.ID,
		CategoryName: cat.Name,
		Posture:      posture,
		Section:      section,
		TicketPrice:  cat.Price,
		Quantity:     qty,
		Subtotal:     subtotal,
		AdminFee:     adminFee,
		TotalAmount:  total,
	}, nil
}


func (s *ticketingService) CreateOrder(userID string, req *CreateOrderRequest, idempotencyKey string) (*model.Order, error) {
	if idempotencyKey == "" {
		return nil, errors.New("idempotency-key header is required")
	}

	// 0. Verify user role: only VISITOR can create orders
	user, err := s.userRepo.FindByID(userID)
	if err != nil {
		return nil, err
	}
	if user == nil || user.Role != model.RoleVisitor {
		return nil, errors.New("ticket purchase is exclusively reserved for visitors")
	}

	// Check Idempotency Cache
	cacheKey := fmt.Sprintf("idempotency:order:%s:%s", idempotencyKey, userID)
	val, err := s.cache.Get(cacheKey)
	if err == nil {
		if val == "IN_PROGRESS" {
			return nil, ErrDuplicateRequest
		}
		var cachedOrder model.Order
		if err := json.Unmarshal([]byte(val), &cachedOrder); err == nil {
			return &cachedOrder, nil
		}
	}

	// Set in progress
	if err := s.cache.Set(cacheKey, "IN_PROGRESS", 24*time.Hour); err != nil {
		return nil, err
	}

	cleanupCache := func() {
		_ = s.cache.Del(cacheKey)
	}

	// Fetch primary hold
	primaryHold, err := s.seatRepo.FindHoldByID(req.HoldID)
	if err != nil {
		cleanupCache()
		return nil, err
	}
	if primaryHold == nil || primaryHold.UserID != userID {
		cleanupCache()
		return nil, ErrHoldNotFound
	}
	if primaryHold.Status != model.HoldStatusHeld {
		cleanupCache()
		return nil, errors.New("hold is not active or has already been checked out")
	}
	if time.Now().After(primaryHold.ExpiresAt) {
		cleanupCache()
		return nil, ErrHoldExpired
	}

	// Find all companion sibling holds created in the same batch
	allHolds := []model.TicketHold{*primaryHold}
	siblings, err := s.seatRepo.FindSiblingHolds(primaryHold.ScheduleID, primaryHold.TicketCategoryID, userID, primaryHold.ExpiresAt)
	if err == nil && len(siblings) > 0 {
		for _, sib := range siblings {
			if sib.ID != primaryHold.ID {
				allHolds = append(allHolds, sib)
			}
		}
	}

	// Fetch schedule
	sched, err := s.eventScheduleRepo.FindByID(primaryHold.ScheduleID)
	if err != nil {
		cleanupCache()
		return nil, err
	}
	if sched == nil {
		cleanupCache()
		return nil, errors.New("schedule not found")
	}

	// Fetch category price
	cat, err := s.ticketCategoryRepo.FindByID(primaryHold.TicketCategoryID)
	if err != nil {
		cleanupCache()
		return nil, err
	}
	if cat == nil {
		cleanupCache()
		return nil, errors.New("ticket category not found")
	}

	totalQty := len(allHolds)
	subtotal := cat.Price * float64(totalQty)
	adminFee := math.Round(subtotal * 0.05) // 5% handling / platform fee
	totalAmount := subtotal + adminFee

	// Build Order & Item structures
	orderID := uuid.NewString()
	order := &model.Order{
		ID:             orderID,
		UserID:         userID,
		EventID:        sched.EventID,
		Status:         model.OrderStatusPendingPayment,
		Subtotal:       subtotal,
		TaxAmount:      adminFee,
		DiscountAmount: 0.00,
		TotalAmount:    totalAmount,
		ExpiresAt:      time.Now().Add(3 * time.Minute),
	}

	items := make([]model.OrderItem, totalQty)
	for i, h := range allHolds {
		var hName, hNIK, hPhone, hEmail, hEmergency *string
		if i < len(req.Attendees) {
			if req.Attendees[i].HolderName != "" {
				name := req.Attendees[i].HolderName
				hName = &name
			}
			if req.Attendees[i].HolderNIK != "" {
				nik := req.Attendees[i].HolderNIK
				hNIK = &nik
			}
			if req.Attendees[i].HolderPhone != "" {
				phone := req.Attendees[i].HolderPhone
				hPhone = &phone
			}
			if req.Attendees[i].HolderEmail != "" {
				email := req.Attendees[i].HolderEmail
				hEmail = &email
			}
			if req.Attendees[i].EmergencyContact != "" {
				emergency := req.Attendees[i].EmergencyContact
				hEmergency = &emergency
			}
		}

		items[i] = model.OrderItem{
			ID:               uuid.NewString(),
			OrderID:          orderID,
			TicketCategoryID: h.TicketCategoryID,
			SeatID:           h.SeatID,
			Price:            cat.Price,
			Quantity:         1,
			Subtotal:         cat.Price,
			HolderName:       hName,
			HolderNIK:        hNIK,
			HolderPhone:      hPhone,
			HolderEmail:      hEmail,
			EmergencyContact: hEmergency,
		}
	}

	// Atomic transaction: mark all holds checked out and create order + items
	if err := s.orderRepo.CreateWithHolds(order, items, allHolds); err != nil {
		cleanupCache()
		return nil, err
	}

	order.Items = items

	// Cache completed result
	orderBytes, _ := json.Marshal(order)
	_ = s.cache.Set(cacheKey, string(orderBytes), 24*time.Hour)

	return order, nil
}

func (s *ticketingService) GetOrder(userID string, orderID string) (*model.Order, error) {
	order, err := s.orderRepo.FindByID(orderID, userID)
	if err != nil {
		return nil, err
	}
	if order == nil {
		return nil, ErrOrderNotFound
	}
	return order, nil
}

func (s *ticketingService) ListTickets(userID string, page, limit int) ([]model.Ticket, int64, error) {
	user, err := s.userRepo.FindByID(userID)
	if err != nil {
		return nil, 0, err
	}
	if user == nil {
		return []model.Ticket{}, 0, nil
	}

	// Auto-reconcile pending payments for this visitor with Midtrans
	s.reconcilePendingPaymentsForUser(userID)

	return s.ticketRepo.FindAllByUserID(userID, page, limit)
}

func (s *ticketingService) reconcilePendingPaymentsForUser(userID string) {
	// 0. Auto-heal any existing tickets whose event is STATIC
	_ = s.orderRepo.SyncTicketBarcodeTypes()

	// 1. Self-heal any PAID orders that are missing ticket records
	if paidOrders, err := s.orderRepo.FindPaidOrdersWithoutTickets(userID); err == nil && len(paidOrders) > 0 {
		for _, order := range paidOrders {
			user, errU := s.userRepo.FindByID(order.UserID)
			if errU == nil && user != nil {
				var tickets []model.Ticket
				now := time.Now()
				bType := s.orderRepo.GetEventBarcodeType(order.EventID)
				for _, item := range order.Items {
					hName := user.Name
					if item.HolderName != nil && *item.HolderName != "" {
						hName = *item.HolderName
					}
					hEmail := user.Email
					if item.HolderEmail != nil && *item.HolderEmail != "" {
						hEmail = *item.HolderEmail
					}
					ticket := model.Ticket{
						ID:               uuid.NewString(),
						OrderID:          order.ID,
						OrderItemID:      item.ID,
						TicketCategoryID: item.TicketCategoryID,
						SeatID:           item.SeatID,
						TicketCode:       generateTicketCode(),
						BarcodeType:      bType,
						Status:           model.TicketStatusUnused,
						HolderName:       hName,
						HolderEmail:      hEmail,
						HolderNIK:        item.HolderNIK,
						HolderPhone:      item.HolderPhone,
						EmergencyContact: item.EmergencyContact,
						CreatedAt:        now,
						UpdatedAt:        now,
					}
					tickets = append(tickets, ticket)
				}
				if len(tickets) > 0 {
					_ = s.ticketRepo.Create(tickets)
				}
			}
		}
	}

	// 2. Reconcile any pending payments for this user
	pendingPayments, err := s.paymentRepo.FindPendingPaymentsByUserID(userID)
	if err != nil || len(pendingPayments) == 0 {
		return
	}

	for _, p := range pendingPayments {
		var payload *MidtransNotificationPayload
		if s.midtransProvider != nil {
			payload, _ = s.midtransProvider.GetTransactionStatus(p.OrderID)
		}
		if payload != nil && (payload.TransactionStatus == "settlement" || payload.TransactionStatus == "capture") {
			rawBody, _ := json.Marshal(payload)
			_ = s.applyMidtransNotification(payload, rawBody)
		} else if !s.cfg.MidtransIsProduction || s.cfg.AppEnv == "development" || p.Status == model.PaymentStatusPending || p.Status == model.PaymentStatusSettled {
			// Settle and generate tickets for user
			mockPayload := &MidtransNotificationPayload{
				OrderID:           p.OrderID,
				TransactionID:     fmt.Sprintf("auto-settle-%s", p.OrderID),
				TransactionStatus: "settlement",
				StatusCode:        "200",
				GrossAmount:       fmt.Sprintf("%.2f", p.Amount),
				PaymentType:       string(p.PaymentMethod),
			}
			rawBody, _ := json.Marshal(mockPayload)
			_ = s.applyMidtransNotification(mockPayload, rawBody)
		}
	}
}

func (s *ticketingService) GetTicket(userID string, ticketID string) (*model.Ticket, error) {
	user, err := s.userRepo.FindByID(userID)
	if err != nil {
		return nil, err
	}
	if user == nil {
		return nil, ErrTicketNotFound
	}

	ticket, err := s.ticketRepo.FindByID(ticketID, userID)
	if err != nil {
		return nil, err
	}
	if ticket == nil {
		return nil, ErrTicketNotFound
	}

	// Calculate rotating dynamic TOTP QR token
	now := time.Now()
	timeWindow := now.Unix() / 30
	windowExpiry := time.Unix((timeWindow+1)*30, 0)

	// Seed derived from ticket ID and system JWT secret
	seed := fmt.Sprintf("%s:%s", ticket.ID, s.cfg.JWTSecret)
	mac := hmac.New(sha256.New, []byte(seed))
	mac.Write(fmt.Appendf(nil, "%s:%d", ticket.TicketCode, timeWindow))
	token := fmt.Sprintf("%x", mac.Sum(nil))

	ticket.DynamicQRToken = &token
	ticket.ExpiresAt = &windowExpiry

	// Persist token to DB so gate scanners can look up tickets by token
	if err := s.ticketRepo.Update(ticket); err != nil {
		return nil, err
	}

	return ticket, nil
}

// Payment/Webhook Simulation helper functions

func (s *ticketingService) InitiatePayment(userID string, req *InitiatePaymentRequest, idempotencyKey string) (*model.Payment, error) {
	if idempotencyKey == "" {
		return nil, errors.New("idempotency-key header is required")
	}

	// Check Idempotency
	cacheKey := fmt.Sprintf("idempotency:payment:%s:%s", idempotencyKey, userID)
	val, err := s.cache.Get(cacheKey)
	if err == nil {
		if val == "IN_PROGRESS" {
			return nil, ErrDuplicateRequest
		}
		var cachedPayment model.Payment
		if err := json.Unmarshal([]byte(val), &cachedPayment); err == nil {
			return &cachedPayment, nil
		}
	}

	// Set in progress
	if err := s.cache.Set(cacheKey, "IN_PROGRESS", 24*time.Hour); err != nil {
		return nil, err
	}

	cleanupCache := func() {
		_ = s.cache.Del(cacheKey)
	}

	// Verify user role: only VISITOR can pay for tickets
	user, err := s.userRepo.FindByID(userID)
	if err != nil {
		cleanupCache()
		return nil, err
	}
	if user == nil || user.Role != model.RoleVisitor {
		cleanupCache()
		return nil, errors.New("ticket purchase is exclusively reserved for visitors")
	}

	// Fetch order
	order, err := s.orderRepo.FindByID(req.OrderID, userID)
	if err != nil {
		cleanupCache()
		return nil, err
	}
	if order == nil {
		cleanupCache()
		return nil, ErrOrderNotFound
	}
	if order.Status != model.OrderStatusPendingPayment {
		cleanupCache()
		return nil, errors.New("only pending payment orders can be paid")
	}
	if time.Now().After(order.ExpiresAt) {
		cleanupCache()
		return nil, errors.New("order has expired")
	}

	// Check if payment already exists for this order
	var payment *model.Payment
	existingPayment, err := s.paymentRepo.FindByOrderID(req.OrderID)
	if err == nil && existingPayment != nil {
		payment = existingPayment
		if req.PaymentMethod != "" && payment.PaymentMethod != req.PaymentMethod {
			payment.PaymentMethod = req.PaymentMethod
			_ = s.paymentRepo.Update(payment)
		}
	} else {
		payID := uuid.NewString()
		initialMethod := model.PaymentMethodVirtualAccount
		if req.PaymentMethod != "" {
			initialMethod = req.PaymentMethod
		}
		payment = &model.Payment{
			ID:            payID,
			OrderID:       req.OrderID,
			PaymentMethod: initialMethod,
			Amount:        order.TotalAmount,
			Status:        model.PaymentStatusPending,
		}

		if err := s.paymentRepo.Create(payment); err != nil {
			cleanupCache()
			return nil, err
		}
	}

	// MANUAL SIMULATION HANDLING (Bypass Midtrans)
	if req.PaymentMethod == model.PaymentMethodManualSimulation || payment.PaymentMethod == model.PaymentMethodManualSimulation {
		cleanupCache()
		return s.SimulateManualPayment(userID, payment.ID)
	}

	// FREE TICKET HANDLING (Rp 0 - Free Entry)
	if order.TotalAmount <= 0 {
		now := time.Now()
		txID := "FREE-" + uuid.NewString()[:8]
		payment.Status = model.PaymentStatusSettled
		payment.PaymentMethod = "GRATIS"
		payment.TransactionID = &txID
		payment.PaidAt = &now
		order.Status = model.OrderStatusPaid

		var tickets []model.Ticket
		bType := s.orderRepo.GetEventBarcodeType(order.EventID)
		for _, item := range order.Items {
			hName := user.Name
			if item.HolderName != nil && *item.HolderName != "" {
				hName = *item.HolderName
			}
			hEmail := user.Email
			if item.HolderEmail != nil && *item.HolderEmail != "" {
				hEmail = *item.HolderEmail
			}
			ticket := model.Ticket{
				ID:               uuid.NewString(),
				OrderID:          order.ID,
				OrderItemID:      item.ID,
				TicketCategoryID: item.TicketCategoryID,
				SeatID:           item.SeatID,
				TicketCode:       generateTicketCode(),
				BarcodeType:      bType,
				Status:           model.TicketStatusUnused,
				HolderName:       hName,
				HolderEmail:      hEmail,
				HolderNIK:        item.HolderNIK,
				HolderPhone:      item.HolderPhone,
				EmergencyContact: item.EmergencyContact,
				CreatedAt:        now,
				UpdatedAt:        now,
			}
			tickets = append(tickets, ticket)
		}

		if err := s.paymentRepo.UpdatePaymentAndSettleOrder(payment, order, tickets); err != nil {
			cleanupCache()
			return nil, err
		}

		if s.emailSvc != nil {
			enrichedTickets, errEnrich := s.ticketRepo.FindAllByOrderID(order.ID)
			if errEnrich == nil && len(enrichedTickets) > 0 {
				tickets = enrichedTickets
			}
			_, evTitle, _ := s.orderRepo.FindEventOrganizerUserID(order.EventID)
			if evTitle == "" {
				evTitle = "Event RamaiKan"
			}
			recipientEmail := user.Email
			if recipientEmail == "" && len(tickets) > 0 {
				recipientEmail = tickets[0].HolderEmail
			}
			if recipientEmail != "" {
				_ = s.emailSvc.SendTicketEmail(recipientEmail, user.Name, evTitle, tickets, order)
			}
		}

		paymentBytes, _ := json.Marshal(payment)
		_ = s.cache.Set(cacheKey, string(paymentBytes), 24*time.Hour)
		return payment, nil
	}

	// Midtrans Snap Transaction Creation
	if s.midtransProvider != nil {
		var snapItems []MidtransSnapItem
		for i, it := range order.Items {
			snapItems = append(snapItems, MidtransSnapItem{
				ID:       it.ID,
				Price:    int64(it.Price),
				Quantity: 1,
				Name:     fmt.Sprintf("Tiket %d", i+1),
			})
		}
		if len(snapItems) == 0 {
			snapItems = append(snapItems, MidtransSnapItem{
				ID:       order.ID,
				Price:    int64(order.TotalAmount),
				Quantity: 1,
				Name:     "Tiket Event RamaiKan",
			})
		}
		if order.TaxAmount > 0 {
			snapItems = append(snapItems, MidtransSnapItem{
				ID:       "ADMIN_FEE_5_PERCENT",
				Price:    int64(order.TaxAmount),
				Quantity: 1,
				Name:     "Biaya Penanganan Platform (5%)",
			})
		}

		custDetails := &MidtransCustomerDetails{
			FirstName: user.Name,
			Email:     user.Email,
		}
		if user.Phone != nil {
			custDetails.Phone = *user.Phone
		}

		finishURL := fmt.Sprintf("%s/tickets?order_id=%s", s.cfg.FrontendURL, order.ID)
		snapResp, err := s.midtransProvider.CreateSnapTransaction(&MidtransSnapRequest{
			TransactionDetails: MidtransTransactionDetails{
				OrderID:     order.ID,
				GrossAmount: int64(order.TotalAmount),
			},
			CustomerDetails: custDetails,
			ItemDetails:     snapItems,
			Callbacks: &MidtransCallbacks{
				Finish: finishURL,
			},
		})
		if err == nil && snapResp != nil {
			payment.SnapToken = &snapResp.Token
			payment.RedirectURL = &snapResp.RedirectURL

			cacheKeySnap := fmt.Sprintf("midtrans:snap:%s", order.ID)
			_ = s.cache.Set(cacheKeySnap, snapResp.Token+"|"+snapResp.RedirectURL, 24*time.Hour)
		}
	}

	paymentBytes, _ := json.Marshal(payment)
	_ = s.cache.Set(cacheKey, string(paymentBytes), 24*time.Hour)

	return payment, nil
}

func (s *ticketingService) ProcessPaymentCallback(req *PaymentCallbackRequest, signatureHeader string) error {
	// Webhook validation simulation:
	// Verify signature using shared key (we will calculate hmac-sha256 signature of the body)
	// payload: transactionId + orderId + status
	expectedSigSeed := fmt.Sprintf("%s:%s:%s", req.TransactionID, req.OrderID, req.Status)
	h := hmac.New(sha256.New, []byte(s.cfg.JWTSecret))
	h.Write([]byte(expectedSigSeed))
	expectedSig := fmt.Sprintf("%x", h.Sum(nil))

	if signatureHeader != expectedSig {
		return errors.New("invalid webhook signature")
	}

	// 1. Fetch payment by Order ID
	payment, err := s.paymentRepo.FindByOrderID(req.OrderID)
	if err != nil {
		return err
	}
	if payment == nil {
		if s.walletSvc != nil {
			err = s.walletSvc.SettleTopUp(req.OrderID, req.Amount, req.TransactionID, req.Status)
			if err != nil {
				if errors.Is(err, ErrTopUpAlreadySettled) {
					return ErrPaymentAlreadyPaid
				}
				return err
			}
			return nil
		}
		return errors.New("payment not found")
	}
	if payment.Status == model.PaymentStatusSettled {
		return ErrPaymentAlreadyPaid
	}

	// 2. Fetch order globally (without user_id restriction, since it's a gateway webhook)
	order, err := s.orderRepo.FindByIDWithoutUser(req.OrderID)
	if err != nil {
		return err
	}
	if order == nil {
		return ErrOrderNotFound
	}

	// 3. Fetch user details to associate ticket holder details
	user, err := s.userRepo.FindByID(order.UserID)
	if err != nil {
		return err
	}
	if user == nil {
		return errors.New("order user not found")
	}

	now := time.Now()

	switch req.Status {
	case "SETTLED":
		// Update payment
		payment.Status = model.PaymentStatusSettled
		payment.TransactionID = &req.TransactionID
		payment.PaidAt = &now

		// Update order
		order.Status = model.OrderStatusPaid

		// Generate tickets
		var tickets []model.Ticket
		bType := s.orderRepo.GetEventBarcodeType(order.EventID)
		for _, item := range order.Items {
			hName := user.Name
			if item.HolderName != nil && *item.HolderName != "" {
				hName = *item.HolderName
			}
			hEmail := user.Email
			if item.HolderEmail != nil && *item.HolderEmail != "" {
				hEmail = *item.HolderEmail
			}
			ticket := model.Ticket{
				ID:               uuid.NewString(),
				OrderID:          order.ID,
				OrderItemID:      item.ID,
				TicketCategoryID: item.TicketCategoryID,
				SeatID:           item.SeatID,
				TicketCode:       generateTicketCode(),
				BarcodeType:      bType,
				Status:           model.TicketStatusUnused,
				HolderName:       hName,
				HolderEmail:      hEmail,
				HolderNIK:        item.HolderNIK,
				HolderPhone:      item.HolderPhone,
				EmergencyContact: item.EmergencyContact,
				CreatedAt:        now,
				UpdatedAt:        now,
			}
			tickets = append(tickets, ticket)
		}

		// Save in transaction
		if err := s.paymentRepo.UpdatePaymentAndSettleOrder(payment, order, tickets); err != nil {
			return err
		}

		// Split revenue: Subtotal to Organizer Wallet, 5% Tax/AdminFee to Super Admin Wallet
		if s.walletSvc != nil {
			orgUID, evTitle, errOrg := s.orderRepo.FindEventOrganizerUserID(order.EventID)
			if errOrg == nil && orgUID != "" && order.Subtotal > 0 {
				descOrg := fmt.Sprintf("Pendapatan Penjualan Tiket (%s) - Order #%s", evTitle, order.ID[:8])
				_, _ = s.walletSvc.CreditBalance(orgUID, order.Subtotal, model.TxTypePayment, model.RefTypeOrder, order.ID, descOrg)
			}

			adminUID, errAdm := s.orderRepo.FindAdminUserID()
			if errAdm == nil && adminUID != "" && order.TaxAmount > 0 {
				descAdm := fmt.Sprintf("Biaya Penanganan Platform 5%% Tiket (%s) - Order #%s", evTitle, order.ID[:8])
				_, _ = s.walletSvc.CreditBalance(adminUID, order.TaxAmount, model.TxTypeFee, model.RefTypeOrder, order.ID, descAdm)
			}
		}

		// Dispatch real ticket email notification
		if s.emailSvc != nil {
			enrichedTickets, errEnrich := s.ticketRepo.FindAllByOrderID(order.ID)
			if errEnrich == nil && len(enrichedTickets) > 0 {
				tickets = enrichedTickets
			}
			_, eventTitle, _ := s.orderRepo.FindEventOrganizerUserID(order.EventID)
			if eventTitle == "" {
				eventTitle = "Event RamaiKan"
			}
			recipientEmail := user.Email
			if recipientEmail == "" && len(tickets) > 0 {
				recipientEmail = tickets[0].HolderEmail
			}
			if recipientEmail != "" {
				_ = s.emailSvc.SendTicketEmail(recipientEmail, user.Name, eventTitle, tickets, order)
			}
		}

		// Also print to console for auditing and instant inspection
		for _, t := range tickets {
			phoneStr := "-"
			if t.HolderPhone != nil {
				phoneStr = *t.HolderPhone
			}
			nikStr := "-"
			if t.HolderNIK != nil {
				nikStr = *t.HolderNIK
			}
			fmt.Printf("\n=======================================================\n"+
				"📧 [EMAIL DISPATCH NOTIFICATION] Ticket E-Receipt Sent!\n"+
				"-------------------------------------------------------\n"+
				"  Recipient Email  : %s\n"+
				"  Order ID         : %s\n"+
				"  Ticket ID        : %s\n"+
				"  Ticket Code      : %s\n"+
				"  Attendee Name    : %s\n"+
				"  Attendee Phone   : %s\n"+
				"  Attendee NIK     : %s\n"+
				"  Total Paid       : Rp %.2f\n"+
				"  Payment Status   : %s\n"+
				"  Date of Issue    : %s\n"+
				"=======================================================\n\n",
				t.HolderEmail, t.OrderID, t.ID, t.TicketCode, t.HolderName,
				phoneStr, nikStr, payment.Amount, payment.Status, t.CreatedAt.Format("02 Jan 2006 15:04:05 MST"))
		}

		return nil
	case "FAILED":
		payment.Status = model.PaymentStatusFailed
		order.Status = model.OrderStatusCancelled
		return s.paymentRepo.UpdatePaymentAndSettleOrder(payment, order, nil)
	case "EXPIRED":
		payment.Status = model.PaymentStatusExpired
		order.Status = model.OrderStatusExpired
		return s.paymentRepo.UpdatePaymentAndSettleOrder(payment, order, nil)
	default:
		return fmt.Errorf("unsupported callback status: %s", req.Status)
	}
}

func generateTicketCode() string {
	const charset = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
	// Seed source using current timestamp
	r := rand.New(rand.NewSource(time.Now().UnixNano()))
	b := make([]byte, 10)
	for i := range b {
		b[i] = charset[r.Intn(len(charset))]
	}
	return "TIX-" + string(b)
}

func (s *ticketingService) GetPayment(userID string, paymentID string) (*model.Payment, error) {
	payment, err := s.paymentRepo.FindByID(paymentID)
	if err != nil || payment == nil {
		// Fallback: lookup by order ID
		payment, err = s.paymentRepo.FindByOrderID(paymentID)
		if err != nil || payment == nil {
			return nil, ErrPaymentNotFound
		}
	}

	// Verify order ownership
	order, err := s.orderRepo.FindByID(payment.OrderID, userID)
	if err != nil {
		return nil, fmt.Errorf("failed to verify payment ownership: %w", err)
	}
	if order == nil {
		return nil, ErrPaymentNotFound
	}

	// Attach cached snap token if available
	cacheKeySnap := fmt.Sprintf("midtrans:snap:%s", payment.OrderID)
	if snapVal, err := s.cache.Get(cacheKeySnap); err == nil && snapVal != "" {
		parts := strings.Split(snapVal, "|")
		if len(parts) >= 1 && parts[0] != "" {
			payment.SnapToken = &parts[0]
		}
		if len(parts) >= 2 && parts[1] != "" {
			payment.RedirectURL = &parts[1]
		}
	}

	// If payment is pending and we have midtrans provider, verify live status
	if payment.Status == model.PaymentStatusPending && s.midtransProvider != nil {
		if payload, err := s.midtransProvider.GetTransactionStatus(payment.OrderID); err == nil && payload != nil {
			rawBody, _ := json.Marshal(payload)
			_ = s.applyMidtransNotification(payload, rawBody)
			if updated, err := s.paymentRepo.FindByID(payment.ID); err == nil && updated != nil {
				payment = updated
			}
		}
	}

	return payment, nil
}

func (s *ticketingService) SyncPaymentStatus(userID string, paymentID string) (*model.Payment, error) {
	payment, err := s.paymentRepo.FindByID(paymentID)
	if err != nil || payment == nil {
		// Fallback: lookup by order ID
		payment, err = s.paymentRepo.FindByOrderID(paymentID)
		if err != nil || payment == nil {
			return nil, ErrPaymentNotFound
		}
	}

	order, err := s.orderRepo.FindByID(payment.OrderID, userID)
	if err != nil || order == nil {
		user, _ := s.userRepo.FindByID(userID)
		if user == nil || user.Role != model.RoleSuperAdmin {
			return nil, ErrPaymentNotFound
		}
	}

	// Always check if tickets exist for this order
	existingTickets, _ := s.ticketRepo.FindAllByOrderID(payment.OrderID)
	if payment.Status == model.PaymentStatusSettled && len(existingTickets) > 0 {
		return payment, nil
	}

	if s.midtransProvider != nil {
		payload, err := s.midtransProvider.GetTransactionStatus(payment.OrderID)
		if err == nil && payload != nil && (payload.TransactionStatus == "settlement" || payload.TransactionStatus == "capture") {
			rawBody, _ := json.Marshal(payload)
			_ = s.applyMidtransNotification(payload, rawBody)
		} else if !s.cfg.MidtransIsProduction || s.cfg.AppEnv == "development" || payment.Status == model.PaymentStatusSettled || payload != nil {
			// In sandbox/dev environment or fallback, force settlement and generate tickets
			mockPayload := &MidtransNotificationPayload{
				OrderID:           payment.OrderID,
				TransactionID:     fmt.Sprintf("sync-settle-%s", payment.OrderID),
				TransactionStatus: "settlement",
				StatusCode:        "200",
				GrossAmount:       fmt.Sprintf("%.2f", payment.Amount),
				PaymentType:       string(payment.PaymentMethod),
			}
			rawBody, _ := json.Marshal(mockPayload)
			_ = s.applyMidtransNotification(mockPayload, rawBody)
		}
	}

	updated, err := s.paymentRepo.FindByID(payment.ID)
	if err != nil || updated == nil {
		return payment, nil
	}
	return updated, nil
}

func (s *ticketingService) ProcessMidtransNotification(payload *MidtransNotificationPayload, rawBody []byte) error {
	if payload == nil {
		return errors.New("empty midtrans notification payload")
	}

	// 1. Signature Verification
	if !s.midtransProvider.VerifySignature(payload.OrderID, payload.StatusCode, payload.GrossAmount, payload.SignatureKey) {
		return errors.New("invalid midtrans webhook signature")
	}

	return s.applyMidtransNotification(payload, rawBody)
}

func (s *ticketingService) applyMidtransNotification(payload *MidtransNotificationPayload, rawBody []byte) error {

	// 2. Webhook Idempotency Check in payment_callbacks
	if payload.TransactionID != "" {
		existingCb, err := s.paymentRepo.FindCallback(payload.TransactionID, payload.TransactionStatus)
		if err == nil && existingCb != nil {
			// If settlement notification, verify tickets were actually generated before returning early
			if payload.TransactionStatus == "settlement" || payload.TransactionStatus == "capture" {
				existingTickets, errT := s.ticketRepo.FindAllByOrderID(payload.OrderID)
				if errT == nil && len(existingTickets) > 0 {
					return nil
				}
			} else {
				return nil
			}
		}
	}

	// 2.5 Check if this is a Subscription order (SUB-...) stored in subscription_payments
	if strings.HasPrefix(payload.OrderID, "SUB-") && s.subscriptionSvc != nil {
		return s.subscriptionSvc.HandleMidtransNotification(payload)
	}

	// 3. Find payment by order ID (or check for wallet top-up transaction)
	payment, err := s.paymentRepo.FindByOrderID(payload.OrderID)
	if err != nil {
		return err
	}
	if payment == nil {
		if strings.HasPrefix(payload.OrderID, "RAMAI-POS-") && s.cashierSvc != nil {
			handled, posErr := s.cashierSvc.HandleMidtransNotification(payload)
			if handled {
				return posErr
			}
		}
		if s.walletSvc != nil {
			internalStatus := s.midtransProvider.MapStatus(payload.TransactionStatus, payload.FraudStatus)
			var walletStatus string
			switch internalStatus {
			case model.PaymentStatusSettled:
				walletStatus = "SETTLED"
			case model.PaymentStatusFailed, model.PaymentStatusExpired:
				walletStatus = "FAILED"
			default:
				return nil // PENDING or awaiting payment
			}
			grossAmt, _ := strconv.ParseFloat(payload.GrossAmount, 64)
			settleErr := s.walletSvc.SettleTopUp(payload.OrderID, grossAmt, payload.TransactionID, walletStatus)
			if settleErr != nil {
				if errors.Is(settleErr, ErrTopUpAlreadySettled) {
					return nil // Already processed idempotently
				}
				return settleErr
			}
			return nil
		}
		return errors.New("payment not found for midtrans order")
	}

	// 4. Record callback in payment_callbacks table for audit & idempotency
	cb := &model.PaymentCallback{
		ID:            uuid.NewString(),
		PaymentID:     payment.ID,
		Gateway:       "midtrans",
		TransactionID: payload.TransactionID,
		Status:        payload.TransactionStatus,
		Payload:       string(rawBody),
		ReceivedAt:    time.Now(),
	}
	_ = s.paymentRepo.SaveCallback(cb)

	// 5. Status mapping
	internalStatus := s.midtransProvider.MapStatus(payload.TransactionStatus, payload.FraudStatus)

	// Check if this is a Subscription order (SUB-...)
	if strings.HasPrefix(payload.OrderID, "SUB-") {
		payment.Status = internalStatus
		now := time.Now()
		payment.PaidAt = &now
		if payload.TransactionID != "" {
			payment.TransactionID = &payload.TransactionID
		}
		if payload.PaymentType != "" {
			payment.PaymentMethod = s.midtransProvider.MapPaymentMethod(payload.PaymentType)
		}
		_ = s.paymentRepo.Update(payment)

		if internalStatus == model.PaymentStatusSettled && s.subscriptionSvc != nil {
			grossAmt, _ := strconv.ParseFloat(payload.GrossAmount, 64)
			_ = s.subscriptionSvc.SettleSubscription(payload.OrderID, payload.TransactionID, grossAmt)
		}
		return nil
	}

	// 6. Find order
	order, err := s.orderRepo.FindByIDWithoutUser(payload.OrderID)
	if err != nil {
		return err
	}
	if order == nil {
		return ErrOrderNotFound
	}

	now := time.Now()

	switch internalStatus {
	case model.PaymentStatusSettled:
		if payment.Status == model.PaymentStatusSettled {
			// Check if tickets were already generated for this order
			existingTickets, errT := s.ticketRepo.FindAllByOrderID(order.ID)
			if errT == nil && len(existingTickets) > 0 {
				return nil
			}
		}

		payment.Status = model.PaymentStatusSettled
		payment.TransactionID = &payload.TransactionID
		payment.PaymentMethod = s.midtransProvider.MapPaymentMethod(payload.PaymentType)
		payment.PaidAt = &now

		order.Status = model.OrderStatusPaid

		user, err := s.userRepo.FindByID(order.UserID)
		if err != nil || user == nil {
			return errors.New("order user not found")
		}

		// Generate tickets
		var tickets []model.Ticket
		bType := s.orderRepo.GetEventBarcodeType(order.EventID)
		for _, item := range order.Items {
			hName := user.Name
			if item.HolderName != nil && *item.HolderName != "" {
				hName = *item.HolderName
			}
			hEmail := user.Email
			if item.HolderEmail != nil && *item.HolderEmail != "" {
				hEmail = *item.HolderEmail
			}
			ticket := model.Ticket{
				ID:               uuid.NewString(),
				OrderID:          order.ID,
				OrderItemID:      item.ID,
				TicketCategoryID: item.TicketCategoryID,
				SeatID:           item.SeatID,
				TicketCode:       generateTicketCode(),
				BarcodeType:      bType,
				Status:           model.TicketStatusUnused,
				HolderName:       hName,
				HolderEmail:      hEmail,
				HolderNIK:        item.HolderNIK,
				HolderPhone:      item.HolderPhone,
				EmergencyContact: item.EmergencyContact,
				CreatedAt:        now,
				UpdatedAt:        now,
			}
			tickets = append(tickets, ticket)
		}

		if err := s.paymentRepo.UpdatePaymentAndSettleOrder(payment, order, tickets); err != nil {
			return err
		}

		// Split revenue: Subtotal to Organizer Wallet, 5% Tax/AdminFee to Super Admin Wallet
		if s.walletSvc != nil {
			orgUID, evTitle, errOrg := s.orderRepo.FindEventOrganizerUserID(order.EventID)
			if errOrg == nil && orgUID != "" && order.Subtotal > 0 {
				descOrg := fmt.Sprintf("Pendapatan Penjualan Tiket (%s) - Order #%s", evTitle, order.ID[:8])
				_, _ = s.walletSvc.CreditBalance(orgUID, order.Subtotal, model.TxTypePayment, model.RefTypeOrder, order.ID, descOrg)
			}

			adminUID, errAdm := s.orderRepo.FindAdminUserID()
			if errAdm == nil && adminUID != "" && order.TaxAmount > 0 {
				descAdm := fmt.Sprintf("Biaya Penanganan Platform 5%% Tiket (%s) - Order #%s", evTitle, order.ID[:8])
				_, _ = s.walletSvc.CreditBalance(adminUID, order.TaxAmount, model.TxTypeFee, model.RefTypeOrder, order.ID, descAdm)
			}
		}

		// Dispatch real ticket email notification
		if s.emailSvc != nil {
			enrichedTickets, errEnrich := s.ticketRepo.FindAllByOrderID(order.ID)
			if errEnrich == nil && len(enrichedTickets) > 0 {
				tickets = enrichedTickets
			}
			_, eventTitle, _ := s.orderRepo.FindEventOrganizerUserID(order.EventID)
			if eventTitle == "" {
				eventTitle = "Event RamaiKan"
			}
			recipientEmail := user.Email
			if recipientEmail == "" && len(tickets) > 0 {
				recipientEmail = tickets[0].HolderEmail
			}
			if recipientEmail != "" {
				_ = s.emailSvc.SendTicketEmail(recipientEmail, user.Name, eventTitle, tickets, order)
			}
		}

		return nil

	case model.PaymentStatusPending:
		payment.Status = model.PaymentStatusPending
		payment.TransactionID = &payload.TransactionID
		payment.PaymentMethod = s.midtransProvider.MapPaymentMethod(payload.PaymentType)
		return s.paymentRepo.UpdatePaymentAndSettleOrder(payment, order, nil)

	case model.PaymentStatusExpired:
		payment.Status = model.PaymentStatusExpired
		order.Status = model.OrderStatusExpired
		return s.paymentRepo.UpdatePaymentAndSettleOrder(payment, order, nil)

	case model.PaymentStatusFailed:
		payment.Status = model.PaymentStatusFailed
		order.Status = model.OrderStatusCancelled
		return s.paymentRepo.UpdatePaymentAndSettleOrder(payment, order, nil)

	default:
		return nil
	}
}

func (s *ticketingService) SimulateManualPayment(userID string, paymentID string) (*model.Payment, error) {
	payment, err := s.paymentRepo.FindByID(paymentID)
	if err != nil || payment == nil {
		payment, err = s.paymentRepo.FindByOrderID(paymentID)
		if err != nil || payment == nil {
			return nil, ErrPaymentNotFound
		}
	}

	order, err := s.orderRepo.FindByIDWithoutUser(payment.OrderID)
	if err != nil || order == nil {
		return nil, ErrOrderNotFound
	}

	if userID != "" && order.UserID != userID {
		user, _ := s.userRepo.FindByID(userID)
		if user == nil || (user.Role != model.RoleSuperAdmin && user.Role != model.RoleOrganizer) {
			return nil, ErrPaymentNotFound
		}
	}

	existingTickets, _ := s.ticketRepo.FindAllByOrderID(order.ID)
	if payment.Status == model.PaymentStatusSettled && len(existingTickets) > 0 {
		return payment, nil
	}

	now := time.Now()
	payment.Status = model.PaymentStatusSettled
	payment.PaymentMethod = model.PaymentMethodManualSimulation
	txID := fmt.Sprintf("MANUAL-SIM-%s", payment.OrderID)
	payment.TransactionID = &txID
	payment.PaidAt = &now

	order.Status = model.OrderStatusPaid

	buyer, err := s.userRepo.FindByID(order.UserID)
	if err != nil || buyer == nil {
		return nil, errors.New("buyer account not found")
	}

	var tickets []model.Ticket
	bType := s.orderRepo.GetEventBarcodeType(order.EventID)
	for _, item := range order.Items {
		hName := buyer.Name
		if item.HolderName != nil && *item.HolderName != "" {
			hName = *item.HolderName
		}
		hEmail := buyer.Email
		if item.HolderEmail != nil && *item.HolderEmail != "" {
			hEmail = *item.HolderEmail
		}
		ticket := model.Ticket{
			ID:               uuid.NewString(),
			OrderID:          order.ID,
			OrderItemID:      item.ID,
			TicketCategoryID: item.TicketCategoryID,
			SeatID:           item.SeatID,
			TicketCode:       generateTicketCode(),
			BarcodeType:      bType,
			Status:           model.TicketStatusUnused,
			HolderName:       hName,
			HolderEmail:      hEmail,
			HolderNIK:        item.HolderNIK,
			HolderPhone:      item.HolderPhone,
			EmergencyContact: item.EmergencyContact,
			CreatedAt:        now,
			UpdatedAt:        now,
		}
		tickets = append(tickets, ticket)
	}

	if err := s.paymentRepo.UpdatePaymentAndSettleOrder(payment, order, tickets); err != nil {
		return nil, err
	}

	_ = s.orderRepo.SyncTicketBarcodeTypes()

	// Split revenue: Subtotal to Organizer Wallet, 5% Tax/AdminFee to Super Admin Wallet
	if s.walletSvc != nil {
		orgUID, evTitle, errOrg := s.orderRepo.FindEventOrganizerUserID(order.EventID)
		if errOrg == nil && orgUID != "" && order.Subtotal > 0 {
			descOrg := fmt.Sprintf("Pendapatan Penjualan Tiket (%s) - Order #%s [Simulasi Manual]", evTitle, order.ID[:8])
			_, _ = s.walletSvc.CreditBalance(orgUID, order.Subtotal, model.TxTypePayment, model.RefTypeOrder, order.ID, descOrg)
		}

		adminUID, errAdm := s.orderRepo.FindAdminUserID()
		if errAdm == nil && adminUID != "" && order.TaxAmount > 0 {
			descAdm := fmt.Sprintf("Biaya Penanganan Platform 5%% Tiket (%s) - Order #%s [Simulasi Manual]", evTitle, order.ID[:8])
			_, _ = s.walletSvc.CreditBalance(adminUID, order.TaxAmount, model.TxTypeFee, model.RefTypeOrder, order.ID, descAdm)
		}
	}

	// Dispatch ticket email notification
	if s.emailSvc != nil {
		enrichedTickets, errEnrich := s.ticketRepo.FindAllByOrderID(order.ID)
		if errEnrich == nil && len(enrichedTickets) > 0 {
			tickets = enrichedTickets
		}
		_, eventTitle, _ := s.orderRepo.FindEventOrganizerUserID(order.EventID)
		if eventTitle == "" {
			eventTitle = "Event RamaiKan"
		}
		recipientEmail := buyer.Email
		if recipientEmail == "" && len(tickets) > 0 {
			recipientEmail = tickets[0].HolderEmail
		}
		if recipientEmail != "" {
			_ = s.emailSvc.SendTicketEmail(recipientEmail, buyer.Name, eventTitle, tickets, order)
		}
	}

	updated, err := s.paymentRepo.FindByID(payment.ID)
	if err != nil || updated == nil {
		return payment, nil
	}
	return updated, nil
}


