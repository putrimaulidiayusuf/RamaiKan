package service

import (
	"encoding/json"
	"fmt"
	"math"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/entitlement"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/repository"
	"gorm.io/gorm"
)

// Custom package capacity limits
const (
	MinCustomEvents    = 1
	MaxCustomEvents    = 100
	MinCustomTickets   = 100
	MaxCustomTickets   = 50000
	MinCustomStaff     = 1
	MaxCustomStaff     = 100
	MinCustomGates     = 1
	MaxCustomGates     = 50
	MinCustomVendors   = 0
	MaxCustomVendors   = 100
	MinCustomVenues    = 1
	MaxCustomVenues    = 50

	// Unit Rates per month (IDR)
	BaseCustomMonthlyPrice = 50000.0 // Base platform fee
	RatePerEvent           = 25000.0 // Per event quota
	RatePer100Tickets      = 15000.0 // Per 100 pax attendee capacity per event (Rp 150/ticket)
	RatePerStaff           = 10000.0 // Per Gate Staff account
	RatePerGate            = 15000.0 // Per Gate Scanner
	RatePerVendor          = 10000.0 // Per Vendor Connection Slot
	RatePerVenue           = 15000.0 // Per Venue Slot

	// Feature add-on rates per month (IDR)
	RateFeatureSeatMap     = 50000.0
	RateFeatureWaitingRoom = 100000.0
	RateFeatureCashless    = 50000.0
	RateFeatureAnalytics   = 75000.0
	RateFeatureAIChatbot   = 75000.0
)

type CustomPackageConfig struct {
	EventLimit          int      `json:"event_limit"`
	TicketLimitPerEvent int      `json:"ticket_limit_per_event"`
	GateStaffLimit      int      `json:"gate_staff_limit"`
	GateLimit           int      `json:"gate_limit"`
	VendorLimit         int      `json:"vendor_limit"`
	VenueLimit          int      `json:"venue_limit"`
	Features            []string `json:"features"`
}

type CustomPriceBreakdown struct {
	BasePrice         float64            `json:"basePrice"`
	EventsCost        float64            `json:"eventsCost"`
	TicketsCost       float64            `json:"ticketsCost"`
	StaffsCost        float64            `json:"staffsCost"`
	GatesCost         float64            `json:"gatesCost"`
	VendorsCost       float64            `json:"vendorsCost"`
	VenuesCost        float64            `json:"venuesCost"`
	FeaturesCost      float64            `json:"featuresCost"`
	FeaturesBreakdown map[string]float64 `json:"featuresBreakdown"`
	MonthlyPrice      float64            `json:"monthlyPrice"`
	DurationMonths    int                `json:"durationMonths"`
	DiscountRate      float64            `json:"discountRate"`
	DiscountAmount    float64            `json:"discountAmount"`
	GrossAmount       float64            `json:"grossAmount"`
}

type SubscriptionCheckoutRequest struct {
	UserID         string               `json:"userId,omitempty"`
	Type           string               `json:"type,omitempty"` // "preset" or "custom"
	PackageID      string               `json:"package_id,omitempty"`
	DurationMonths int                  `json:"duration" binding:"required"`
	CustomConfig   *CustomPackageConfig `json:"custom_config,omitempty"`
	Email          string               `json:"email,omitempty"`
	Name           string               `json:"name,omitempty"`
	Phone          string               `json:"phone,omitempty"`
	Organization   string               `json:"organization,omitempty"`
}

type SubscriptionCheckoutResponse struct {
	OrderID        string  `json:"orderId"`
	PlanCode       string  `json:"planCode"`
	PlanName       string  `json:"planName"`
	DurationMonths int     `json:"durationMonths"`
	MonthlyPrice   float64 `json:"monthlyPrice"`
	DiscountRate   float64 `json:"discountRate"`
	DiscountAmount float64 `json:"discountAmount"`
	GrossAmount    float64 `json:"grossAmount"`
	SnapToken      string  `json:"snapToken"`
	RedirectURL    string  `json:"redirectUrl"`
	Status         string  `json:"status"`
}

type SubscriptionService interface {
	GetPricingConfig() (*model.CustomPricingConfig, error)
	UpdatePricingConfig(updates *model.CustomPricingConfig) (*model.CustomPricingConfig, error)
	AddEventCategory(item model.EventCategoryItem) (*model.CustomPricingConfig, error)
	DeleteEventCategory(categoryID string) (*model.CustomPricingConfig, error)
	CalculateCustomPackagePrice(cfg *CustomPackageConfig, durationMonths int) (*CustomPriceBreakdown, error)
	CreateCheckout(req *SubscriptionCheckoutRequest) (*SubscriptionCheckoutResponse, error)
	SettleSubscription(orderID string, transactionID string, grossAmount float64) error
	SyncCheckoutStatus(orderID string) (*model.SubscriptionPayment, *model.Subscription, error)
	HandleMidtransNotification(payload *MidtransNotificationPayload) error
	GetSubscriptionStatus(orderID string) (*model.SubscriptionPayment, *model.Subscription, error)
}

type subscriptionService struct {
	db               *gorm.DB
	cfg              *config.Config
	midtransProvider PaymentProvider
	userRepo         repository.UserRepository
	planRepo         repository.PlanRepository
}

func NewSubscriptionService(
	db *gorm.DB,
	cfg *config.Config,
	midtransProvider PaymentProvider,
	userRepo repository.UserRepository,
	planRepo repository.PlanRepository,
) SubscriptionService {
	return &subscriptionService{
		db:               db,
		cfg:              cfg,
		midtransProvider: midtransProvider,
		userRepo:         userRepo,
		planRepo:         planRepo,
	}
}

func (s *subscriptionService) GetPricingConfig() (*model.CustomPricingConfig, error) {
	var cfg model.CustomPricingConfig
	err := s.db.First(&cfg).Error
	if err != nil {
		cfg = model.DefaultCustomPricingConfig()
		_ = s.db.Create(&cfg).Error
		return &cfg, nil
	}
	return &cfg, nil
}

func (s *subscriptionService) UpdatePricingConfig(updates *model.CustomPricingConfig) (*model.CustomPricingConfig, error) {
	if updates == nil {
		return nil, fmt.Errorf("data konfigurasi pricing tidak boleh kosong")
	}

	current, err := s.GetPricingConfig()
	if err != nil {
		return nil, err
	}

	// Apply updates
	current.BaseMonthlyPrice = updates.BaseMonthlyPrice
	current.RatePerEvent = updates.RatePerEvent
	current.RatePerTicketBatch = updates.RatePerTicketBatch
	if updates.TicketBatchSize > 0 {
		current.TicketBatchSize = updates.TicketBatchSize
	}
	current.RatePerStaff = updates.RatePerStaff
	current.RatePerGate = updates.RatePerGate
	current.RatePerVendor = updates.RatePerVendor
	current.RatePerVenue = updates.RatePerVenue

	current.RateSeatMap = updates.RateSeatMap
	current.RateWaitingRoom = updates.RateWaitingRoom
	current.RateCashless = updates.RateCashless
	current.RateAnalytics = updates.RateAnalytics
	current.RateAIChatbot = updates.RateAIChatbot

	if updates.MinEvents > 0 {
		current.MinEvents = updates.MinEvents
	}
	if updates.MaxEvents > 0 {
		current.MaxEvents = updates.MaxEvents
	}
	if updates.StepEvents > 0 {
		current.StepEvents = updates.StepEvents
	}

	if updates.MinTickets > 0 {
		current.MinTickets = updates.MinTickets
	}
	if updates.MaxTickets > 0 {
		current.MaxTickets = updates.MaxTickets
	}
	if updates.StepTickets > 0 {
		current.StepTickets = updates.StepTickets
	}

	if updates.MinStaff > 0 {
		current.MinStaff = updates.MinStaff
	}
	if updates.MaxStaff > 0 {
		current.MaxStaff = updates.MaxStaff
	}
	if updates.StepStaff > 0 {
		current.StepStaff = updates.StepStaff
	}

	if updates.MinGates > 0 {
		current.MinGates = updates.MinGates
	}
	if updates.MaxGates > 0 {
		current.MaxGates = updates.MaxGates
	}
	if updates.StepGates > 0 {
		current.StepGates = updates.StepGates
	}

	current.MinVendors = updates.MinVendors
	if updates.MaxVendors > 0 {
		current.MaxVendors = updates.MaxVendors
	}
	if updates.StepVendors > 0 {
		current.StepVendors = updates.StepVendors
	}

	if updates.MinVenues > 0 {
		current.MinVenues = updates.MinVenues
	}
	if updates.MaxVenues > 0 {
		current.MaxVenues = updates.MaxVenues
	}
	if updates.StepVenues > 0 {
		current.StepVenues = updates.StepVenues
	}

	if updates.Discount3Months >= 0 {
		current.Discount3Months = updates.Discount3Months
	}
	if updates.Discount6Months >= 0 {
		current.Discount6Months = updates.Discount6Months
	}
	if updates.Discount12Months >= 0 {
		current.Discount12Months = updates.Discount12Months
	}

	if updates.CategoriesJSON != "" {
		current.CategoriesJSON = updates.CategoriesJSON
	}

	current.UpdatedAt = time.Now()
	if err := s.db.Save(current).Error; err != nil {
		return nil, fmt.Errorf("gagal menyimpan konfigurasi pricing: %w", err)
	}

	return current, nil
}

func (s *subscriptionService) AddEventCategory(item model.EventCategoryItem) (*model.CustomPricingConfig, error) {
	if strings.TrimSpace(item.ID) == "" {
		item.ID = strings.ToUpper(strings.ReplaceAll(strings.TrimSpace(item.Name), " ", "_"))
	}
	if strings.TrimSpace(item.Name) == "" {
		return nil, fmt.Errorf("nama kategori wajib diisi")
	}

	cfg, err := s.GetPricingConfig()
	if err != nil {
		return nil, err
	}

	cats := cfg.GetCategories()
	for _, c := range cats {
		if strings.EqualFold(c.ID, item.ID) || strings.EqualFold(c.Name, item.Name) {
			return nil, fmt.Errorf("kategori '%s' sudah terdaftar", item.Name)
		}
	}

	cats = append(cats, item)
	bytes, _ := json.Marshal(cats)
	cfg.CategoriesJSON = string(bytes)
	cfg.UpdatedAt = time.Now()

	if err := s.db.Save(cfg).Error; err != nil {
		return nil, err
	}
	return cfg, nil
}

func (s *subscriptionService) DeleteEventCategory(categoryID string) (*model.CustomPricingConfig, error) {
	cleanID := strings.ToUpper(strings.TrimSpace(categoryID))
	if cleanID == "" {
		return nil, fmt.Errorf("category ID tidak valid")
	}

	cfg, err := s.GetPricingConfig()
	if err != nil {
		return nil, err
	}

	cats := cfg.GetCategories()
	var updated []model.EventCategoryItem
	for _, c := range cats {
		if !strings.EqualFold(c.ID, cleanID) {
			updated = append(updated, c)
		}
	}

	if len(updated) == 0 {
		return nil, fmt.Errorf("minimal harus tersisa 1 kategori event di sistem")
	}

	bytes, _ := json.Marshal(updated)
	cfg.CategoriesJSON = string(bytes)
	cfg.UpdatedAt = time.Now()

	if err := s.db.Save(cfg).Error; err != nil {
		return nil, err
	}
	return cfg, nil
}

func (s *subscriptionService) CalculateCustomPackagePrice(cfg *CustomPackageConfig, durationMonths int) (*CustomPriceBreakdown, error) {
	if cfg == nil {
		return nil, fmt.Errorf("konfigurasi custom package tidak boleh kosong")
	}

	// Fetch dynamic pricing config from DB
	priceCfg, _ := s.GetPricingConfig()
	if priceCfg == nil {
		d := model.DefaultCustomPricingConfig()
		priceCfg = &d
	}

	minEvents := priceCfg.MinEvents
	maxEvents := priceCfg.MaxEvents
	if minEvents <= 0 {
		minEvents = 1
	}
	if maxEvents <= 0 {
		maxEvents = 100
	}

	minTickets := priceCfg.MinTickets
	maxTickets := priceCfg.MaxTickets
	if minTickets <= 0 {
		minTickets = 100
	}
	if maxTickets <= 0 {
		maxTickets = 50000
	}

	batchSize := priceCfg.TicketBatchSize
	if batchSize <= 0 {
		batchSize = 100
	}

	// Validate & Clamp Capacity limits
	events := cfg.EventLimit
	if events < minEvents {
		events = minEvents
	} else if events > maxEvents {
		events = maxEvents
	}

	tickets := cfg.TicketLimitPerEvent
	if tickets < minTickets {
		tickets = minTickets
	} else if tickets > maxTickets {
		tickets = maxTickets
	}

	staff := cfg.GateStaffLimit
	if staff < priceCfg.MinStaff && priceCfg.MinStaff > 0 {
		staff = priceCfg.MinStaff
	} else if staff > priceCfg.MaxStaff && priceCfg.MaxStaff > 0 {
		staff = priceCfg.MaxStaff
	}

	gates := cfg.GateLimit
	if gates < priceCfg.MinGates && priceCfg.MinGates > 0 {
		gates = priceCfg.MinGates
	} else if gates > priceCfg.MaxGates && priceCfg.MaxGates > 0 {
		gates = priceCfg.MaxGates
	}

	vendors := cfg.VendorLimit
	if vendors < priceCfg.MinVendors {
		vendors = priceCfg.MinVendors
	} else if vendors > priceCfg.MaxVendors && priceCfg.MaxVendors > 0 {
		vendors = priceCfg.MaxVendors
	}

	venues := cfg.VenueLimit
	if venues < priceCfg.MinVenues && priceCfg.MinVenues > 0 {
		venues = priceCfg.MinVenues
	} else if venues > priceCfg.MaxVenues && priceCfg.MaxVenues > 0 {
		venues = priceCfg.MaxVenues
	}

	if durationMonths <= 0 {
		durationMonths = 1
	}
	validDurations := map[int]bool{1: true, 3: true, 6: true, 12: true}
	if !validDurations[durationMonths] {
		return nil, fmt.Errorf("durasi langganan harus 1, 3, 6, atau 12 bulan")
	}

	// Calculate Resource Costs using dynamic DB rates
	eventsCost := float64(events) * priceCfg.RatePerEvent
	ticketBatches := math.Ceil(float64(tickets) / float64(batchSize))
	ticketsCost := ticketBatches * priceCfg.RatePerTicketBatch
	staffsCost := float64(staff) * priceCfg.RatePerStaff
	gatesCost := float64(gates) * priceCfg.RatePerGate
	vendorsCost := float64(vendors) * priceCfg.RatePerVendor
	venuesCost := float64(venues) * priceCfg.RatePerVenue

	// Calculate Feature Add-ons Cost using dynamic DB rates
	featuresCost := 0.0
	featuresBreakdown := make(map[string]float64)

	for _, f := range cfg.Features {
		cleanF := strings.ToLower(strings.TrimSpace(f))
		switch cleanF {
		case "seat_map":
			featuresCost += priceCfg.RateSeatMap
			featuresBreakdown["seat_map"] = priceCfg.RateSeatMap
		case "waiting_room":
			featuresCost += priceCfg.RateWaitingRoom
			featuresBreakdown["waiting_room"] = priceCfg.RateWaitingRoom
		case "cashless":
			featuresCost += priceCfg.RateCashless
			featuresBreakdown["cashless"] = priceCfg.RateCashless
		case "analytics":
			featuresCost += priceCfg.RateAnalytics
			featuresBreakdown["analytics"] = priceCfg.RateAnalytics
		case "ai_chatbot":
			featuresCost += priceCfg.RateAIChatbot
			featuresBreakdown["ai_chatbot"] = priceCfg.RateAIChatbot
		case "dynamic_barcode":
			featuresBreakdown["dynamic_barcode"] = 0 // Included for free
		}
	}

	monthlyPrice := priceCfg.BaseMonthlyPrice + eventsCost + ticketsCost + staffsCost + gatesCost + vendorsCost + venuesCost + featuresCost

	// Calculate Duration Discount
	discountRate := 0.0
	switch durationMonths {
	case 3:
		discountRate = priceCfg.Discount3Months
	case 6:
		discountRate = priceCfg.Discount6Months
	case 12:
		discountRate = priceCfg.Discount12Months
	}

	normalTotal := monthlyPrice * float64(durationMonths)
	discountAmount := math.Round(normalTotal * discountRate)
	grossAmount := normalTotal - discountAmount

	return &CustomPriceBreakdown{
		BasePrice:         priceCfg.BaseMonthlyPrice,
		EventsCost:        eventsCost,
		TicketsCost:       ticketsCost,
		StaffsCost:        staffsCost,
		GatesCost:         gatesCost,
		VendorsCost:       vendorsCost,
		VenuesCost:        venuesCost,
		FeaturesCost:      featuresCost,
		FeaturesBreakdown: featuresBreakdown,
		MonthlyPrice:      monthlyPrice,
		DurationMonths:    durationMonths,
		DiscountRate:      discountRate,
		DiscountAmount:    discountAmount,
		GrossAmount:       grossAmount,
	}, nil
}

func (s *subscriptionService) resolvePlan(packageID string) (*model.Plan, *entitlement.PlanConfig, error) {
	cleanID := strings.ToUpper(strings.TrimSpace(packageID))

	// 1. Check DB Plans
	var dbPlan model.Plan
	err := s.db.Where("id = ? OR code = ?", packageID, cleanID).First(&dbPlan).Error
	if err == nil && dbPlan.ID != "" {
		return &dbPlan, nil, nil
	}

	// Try without prefix or with prefix
	stripped := strings.TrimPrefix(cleanID, "ORGANIZER_")
	stripped = strings.TrimPrefix(stripped, "OR-")
	prefixed := "ORGANIZER_" + stripped

	err = s.db.Where("code IN (?)", []string{cleanID, stripped, prefixed}).First(&dbPlan).Error
	if err == nil && dbPlan.ID != "" {
		return &dbPlan, nil, nil
	}

	// 2. Check Entitlement Code
	cfgPlan := entitlement.GetOrganizerPlan(cleanID)
	if cfgPlan.Name != "" {
		return nil, &cfgPlan, nil
	}

	return nil, nil, fmt.Errorf("paket langganan '%s' tidak ditemukan", packageID)
}

func (s *subscriptionService) CreateCheckout(req *SubscriptionCheckoutRequest) (*SubscriptionCheckoutResponse, error) {
	if req.DurationMonths <= 0 {
		req.DurationMonths = 1
	}
	validDurations := map[int]bool{1: true, 3: true, 6: true, 12: true}
	if !validDurations[req.DurationMonths] {
		return nil, fmt.Errorf("durasi langganan harus 1, 3, 6, atau 12 bulan")
	}

	isCustom := strings.ToLower(req.Type) == "custom" ||
		req.CustomConfig != nil ||
		strings.ToUpper(strings.TrimSpace(req.PackageID)) == "CUSTOM" ||
		strings.ToUpper(strings.TrimSpace(req.PackageID)) == "ORGANIZER_CUSTOM"

	var planCode string
	var planName string
	var monthlyPrice float64
	var discountRate float64
	var discountAmount float64
	var finalTotal float64
	var customConfigJSON string

	if isCustom {
		if req.CustomConfig == nil {
			// Defaults if not supplied
			req.CustomConfig = &CustomPackageConfig{
				EventLimit:          5,
				TicketLimitPerEvent: 1000,
				GateStaffLimit:      5,
				GateLimit:           2,
				VendorLimit:         5,
				VenueLimit:          2,
				Features:            []string{"dynamic_barcode", "seat_map", "cashless"},
			}
		}

		breakdown, err := s.CalculateCustomPackagePrice(req.CustomConfig, req.DurationMonths)
		if err != nil {
			return nil, err
		}

		planCode = "ORGANIZER_CUSTOM"
		planName = "Custom Package (Build Your Own Plan)"
		monthlyPrice = breakdown.MonthlyPrice
		discountRate = breakdown.DiscountRate
		discountAmount = breakdown.DiscountAmount
		finalTotal = breakdown.GrossAmount

		bytes, _ := json.Marshal(req.CustomConfig)
		customConfigJSON = string(bytes)
	} else {
		dbPlan, cfgPlan, err := s.resolvePlan(req.PackageID)
		if err != nil {
			return nil, err
		}

		if dbPlan != nil {
			planCode = dbPlan.Code
			planName = dbPlan.Name
			monthlyPrice = dbPlan.PriceMonthly
		} else if cfgPlan != nil {
			planCode = "ORGANIZER_" + cfgPlan.Tier
			planName = cfgPlan.Name
			monthlyPrice = float64(cfgPlan.MonthlyPrice)
		}

		// Calculate Duration Discount (1m: 0%, 3m: 5%, 6m: 15%, 12m: 30%)
		switch req.DurationMonths {
		case 3:
			discountRate = 0.05
		case 6:
			discountRate = 0.15
		case 12:
			discountRate = 0.30
		}

		normalTotal := monthlyPrice * float64(req.DurationMonths)
		discountAmount = math.Round(normalTotal * discountRate)
		finalTotal = normalTotal - discountAmount
	}

	grossAmountInt := int64(finalTotal)
	orderID := fmt.Sprintf("SUB-%d-%s", time.Now().Unix(), uuid.New().String()[:8])

	// Find user or create temporary organizer user if not authenticated
	var userID string
	if req.UserID != "" {
		userID = req.UserID
	} else if strings.TrimSpace(req.Email) != "" {
		user, _ := s.userRepo.FindByEmail(strings.TrimSpace(req.Email))
		if user != nil {
			userID = user.ID
		}
	}

	// Item name for Midtrans (Snap enforces max 50 characters per item name)
	itemName := fmt.Sprintf("Paket %s (%d Bulan)", planName, req.DurationMonths)
	if isCustom && req.CustomConfig != nil {
		itemName = fmt.Sprintf("Custom Plan %d Ev, %d Tiket (%d Bln)",
			req.CustomConfig.EventLimit, req.CustomConfig.TicketLimitPerEvent, req.DurationMonths)
	}
	if len(itemName) > 50 {
		itemName = itemName[:50]
	}

	// Create Midtrans Snap Transaction
	snapReq := &MidtransSnapRequest{
		TransactionDetails: MidtransTransactionDetails{
			OrderID:     orderID,
			GrossAmount: grossAmountInt,
		},
		ItemDetails: []MidtransSnapItem{
			{
				ID:       planCode,
				Price:    grossAmountInt,
				Quantity: 1,
				Name:     itemName,
			},
		},
		CustomerDetails: &MidtransCustomerDetails{
			FirstName: func() string {
				if req.Name != "" {
					return req.Name
				}
				if req.Organization != "" {
					return req.Organization
				}
				return "Organizer RamaiKan"
			}(),
			Email: strings.TrimSpace(req.Email),
			Phone: strings.TrimSpace(req.Phone),
		},
	}

	snapToken := ""
	redirectURL := ""

	if s.midtransProvider != nil {
		snapResp, err := s.midtransProvider.CreateSnapTransaction(snapReq)
		if err != nil {
			return nil, fmt.Errorf("gagal membuat transaksi Midtrans Snap: %w", err)
		}
		if snapResp != nil {
			snapToken = snapResp.Token
			redirectURL = snapResp.RedirectURL
		}
	}

	if snapToken == "" {
		return nil, fmt.Errorf("token pembayaran Midtrans Snap tidak tersedia")
	}

	// Find or prepare subscription draft without overwriting an already active subscription
	var sub model.Subscription
	var subID *string
	if userID != "" {
		if err := s.db.Where("user_id = ?", userID).Order("updated_at DESC").First(&sub).Error; err == nil {
			subID = &sub.ID
		}
	}
	if subID == nil {
		sub = model.Subscription{
			ID:                    uuid.New().String(),
			AccountType:           string(model.PlanAccountTypeOrganizer),
			Plan:                  planCode,
			BarcodeType:           "DYNAMIC",
			AllowCustomCategories: true,
			AllowedCategories:     "",
			Status:                model.SubscriptionStatusInactive,
		}
		if isCustom && customConfigJSON != "" {
			sub.CustomConfig = &customConfigJSON
		}
		if userID != "" {
			sub.UserID = &userID
		}
		if err := s.db.Create(&sub).Error; err == nil {
			subID = &sub.ID
		}
	}

	var userIDPtr *string
	if userID != "" {
		userIDPtr = &userID
	}
	var customCfgPtr *string
	if isCustom && customConfigJSON != "" {
		customCfgPtr = &customConfigJSON
	}

	// Persist subscription payment in dedicated subscription_payments table (no FK to ticket orders)
	subPayment := &model.SubscriptionPayment{
		ID:             uuid.New().String(),
		OrderID:        orderID,
		SubscriptionID: subID,
		UserID:         userIDPtr,
		PlanCode:       planCode,
		PlanName:       planName,
		DurationMonths: req.DurationMonths,
		CustomConfig:   customCfgPtr,
		CustomerName:   strings.TrimSpace(req.Name),
		CustomerEmail:  strings.TrimSpace(req.Email),
		CustomerPhone:  strings.TrimSpace(req.Phone),
		Organization:   strings.TrimSpace(req.Organization),
		PaymentMethod:  model.PaymentMethodVirtualAccount,
		Amount:         finalTotal,
		Status:         model.PaymentStatusPending,
		SnapToken:      &snapToken,
		RedirectURL:    &redirectURL,
	}

	if err := s.db.Create(subPayment).Error; err != nil {
		return nil, fmt.Errorf("gagal menyimpan data pembayaran subscription: %w", err)
	}

	return &SubscriptionCheckoutResponse{
		OrderID:        orderID,
		PlanCode:       planCode,
		PlanName:       planName,
		DurationMonths: req.DurationMonths,
		MonthlyPrice:   monthlyPrice,
		DiscountRate:   discountRate,
		DiscountAmount: discountAmount,
		GrossAmount:    finalTotal,
		SnapToken:      snapToken,
		RedirectURL:    redirectURL,
		Status:         model.PaymentStatusPending,
	}, nil
}

func (s *subscriptionService) SettleSubscription(orderID string, transactionID string, grossAmount float64) error {
	var payment model.SubscriptionPayment
	if err := s.db.Where("order_id = ?", orderID).First(&payment).Error; err != nil {
		return fmt.Errorf("pembayaran subscription tidak ditemukan untuk order ID %s", orderID)
	}

	if payment.Status != model.PaymentStatusSettled {
		now := time.Now()
		payment.Status = model.PaymentStatusSettled
		payment.PaidAt = &now
		if transactionID != "" {
			payment.TransactionID = &transactionID
		}
		if err := s.db.Save(&payment).Error; err != nil {
			return err
		}
	}

	durationMonths := payment.DurationMonths
	if durationMonths <= 0 {
		durationMonths = 1
	}

	now := time.Now()
	endDate := now.AddDate(0, durationMonths, 0)
	contractDuration := fmt.Sprintf("%d Bulan", durationMonths)

	var sub model.Subscription
	var found bool
	if payment.SubscriptionID != nil && *payment.SubscriptionID != "" {
		if err := s.db.Where("id = ?", *payment.SubscriptionID).First(&sub).Error; err == nil {
			found = true
		}
	}
	if !found && payment.UserID != nil && *payment.UserID != "" {
		if err := s.db.Where("user_id = ?", *payment.UserID).Order("updated_at DESC").First(&sub).Error; err == nil {
			found = true
		}
	}

	if found {
		sub.Plan = payment.PlanCode
		if payment.CustomConfig != nil && *payment.CustomConfig != "" {
			sub.CustomConfig = payment.CustomConfig
		} else {
			sub.CustomConfig = nil
		}
		sub.Status = model.SubscriptionStatusActive
		sub.StartDate = &now
		sub.EndDate = &endDate
		sub.ContractDuration = &contractDuration
		sub.AllowCustomCategories = true
		sub.AllowedCategories = ""
		sub.BarcodeType = "DYNAMIC"
		if err := s.db.Save(&sub).Error; err != nil {
			return err
		}
	} else {
		sub = model.Subscription{
			ID:                    uuid.New().String(),
			UserID:                payment.UserID,
			AccountType:           string(model.PlanAccountTypeOrganizer),
			Plan:                  payment.PlanCode,
			CustomConfig:          payment.CustomConfig,
			BarcodeType:           "DYNAMIC",
			AllowCustomCategories: true,
			AllowedCategories:     "",
			Status:                model.SubscriptionStatusActive,
			StartDate:             &now,
			EndDate:               &endDate,
			ContractDuration:      &contractDuration,
		}
		if err := s.db.Create(&sub).Error; err != nil {
			return err
		}
		payment.SubscriptionID = &sub.ID
		_ = s.db.Save(&payment).Error
	}

	return nil
}

func (s *subscriptionService) HandleMidtransNotification(payload *MidtransNotificationPayload) error {
	if payload == nil || payload.OrderID == "" {
		return fmt.Errorf("payload notifikasi Midtrans tidak valid")
	}

	var payment model.SubscriptionPayment
	if err := s.db.Where("order_id = ?", payload.OrderID).First(&payment).Error; err != nil {
		return fmt.Errorf("pembayaran subscription tidak ditemukan untuk order ID %s", payload.OrderID)
	}

	internalStatus := s.midtransProvider.MapStatus(payload.TransactionStatus, payload.FraudStatus)
	if payload.PaymentType != "" {
		payment.PaymentMethod = s.midtransProvider.MapPaymentMethod(payload.PaymentType)
	}
	if payload.TransactionID != "" {
		payment.TransactionID = &payload.TransactionID
	}

	if internalStatus == model.PaymentStatusSettled {
		_ = s.db.Save(&payment).Error
		grossAmt, _ := strconv.ParseFloat(payload.GrossAmount, 64)
		return s.SettleSubscription(payload.OrderID, payload.TransactionID, grossAmt)
	}

	payment.Status = internalStatus
	return s.db.Save(&payment).Error
}

func (s *subscriptionService) SyncCheckoutStatus(orderID string) (*model.SubscriptionPayment, *model.Subscription, error) {
	var payment model.SubscriptionPayment
	if err := s.db.Where("order_id = ?", orderID).First(&payment).Error; err != nil {
		return nil, nil, err
	}

	if payment.Status != model.PaymentStatusSettled && s.midtransProvider != nil {
		if payload, err := s.midtransProvider.GetTransactionStatus(orderID); err == nil && payload != nil {
			_ = s.HandleMidtransNotification(payload)
		}
	}

	return s.GetSubscriptionStatus(orderID)
}

func (s *subscriptionService) GetSubscriptionStatus(orderID string) (*model.SubscriptionPayment, *model.Subscription, error) {
	var payment model.SubscriptionPayment
	if err := s.db.Where("order_id = ?", orderID).First(&payment).Error; err != nil {
		return nil, nil, err
	}

	var sub model.Subscription
	var subPtr *model.Subscription
	if payment.SubscriptionID != nil && *payment.SubscriptionID != "" {
		if err := s.db.Where("id = ?", *payment.SubscriptionID).First(&sub).Error; err == nil {
			subPtr = &sub
		}
	}
	if subPtr == nil && payment.UserID != nil && *payment.UserID != "" {
		if err := s.db.Where("user_id = ?", *payment.UserID).Order("updated_at DESC").First(&sub).Error; err == nil {
			subPtr = &sub
		}
	}

	return &payment, subPtr, nil
}
