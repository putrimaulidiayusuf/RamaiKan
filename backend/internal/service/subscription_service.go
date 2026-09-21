package service

import (
	"encoding/json"
	"fmt"
	"math"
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
	CalculateCustomPackagePrice(cfg *CustomPackageConfig, durationMonths int) (*CustomPriceBreakdown, error)
	CreateCheckout(req *SubscriptionCheckoutRequest) (*SubscriptionCheckoutResponse, error)
	SettleSubscription(orderID string, transactionID string, grossAmount float64) error
	GetSubscriptionStatus(orderID string) (*model.Payment, *model.Subscription, error)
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

func (s *subscriptionService) CalculateCustomPackagePrice(cfg *CustomPackageConfig, durationMonths int) (*CustomPriceBreakdown, error) {
	if cfg == nil {
		return nil, fmt.Errorf("konfigurasi custom package tidak boleh kosong")
	}

	// Validate & Clamp Capacity limits
	events := cfg.EventLimit
	if events < MinCustomEvents {
		events = MinCustomEvents
	} else if events > MaxCustomEvents {
		events = MaxCustomEvents
	}

	tickets := cfg.TicketLimitPerEvent
	if tickets < MinCustomTickets {
		tickets = MinCustomTickets
	} else if tickets > MaxCustomTickets {
		tickets = MaxCustomTickets
	}

	staff := cfg.GateStaffLimit
	if staff < MinCustomStaff {
		staff = MinCustomStaff
	} else if staff > MaxCustomStaff {
		staff = MaxCustomStaff
	}

	gates := cfg.GateLimit
	if gates < MinCustomGates {
		gates = MinCustomGates
	} else if gates > MaxCustomGates {
		gates = MaxCustomGates
	}

	vendors := cfg.VendorLimit
	if vendors < MinCustomVendors {
		vendors = MinCustomVendors
	} else if vendors > MaxCustomVendors {
		vendors = MaxCustomVendors
	}

	venues := cfg.VenueLimit
	if venues < MinCustomVenues {
		venues = MinCustomVenues
	} else if venues > MaxCustomVenues {
		venues = MaxCustomVenues
	}

	if durationMonths <= 0 {
		durationMonths = 1
	}
	validDurations := map[int]bool{1: true, 3: true, 6: true, 12: true}
	if !validDurations[durationMonths] {
		return nil, fmt.Errorf("durasi langganan harus 1, 3, 6, atau 12 bulan")
	}

	// Calculate Resource Costs
	eventsCost := float64(events) * RatePerEvent
	ticketBatches := math.Ceil(float64(tickets) / 100.0)
	ticketsCost := ticketBatches * RatePer100Tickets
	staffsCost := float64(staff) * RatePerStaff
	gatesCost := float64(gates) * RatePerGate
	vendorsCost := float64(vendors) * RatePerVendor
	venuesCost := float64(venues) * RatePerVenue

	// Calculate Feature Add-ons Cost
	featuresCost := 0.0
	featuresBreakdown := make(map[string]float64)

	for _, f := range cfg.Features {
		cleanF := strings.ToLower(strings.TrimSpace(f))
		switch cleanF {
		case "seat_map":
			featuresCost += RateFeatureSeatMap
			featuresBreakdown["seat_map"] = RateFeatureSeatMap
		case "waiting_room":
			featuresCost += RateFeatureWaitingRoom
			featuresBreakdown["waiting_room"] = RateFeatureWaitingRoom
		case "cashless":
			featuresCost += RateFeatureCashless
			featuresBreakdown["cashless"] = RateFeatureCashless
		case "analytics":
			featuresCost += RateFeatureAnalytics
			featuresBreakdown["analytics"] = RateFeatureAnalytics
		case "ai_chatbot":
			featuresCost += RateFeatureAIChatbot
			featuresBreakdown["ai_chatbot"] = RateFeatureAIChatbot
		case "dynamic_barcode":
			featuresBreakdown["dynamic_barcode"] = 0 // Included for free
		}
	}

	monthlyPrice := BaseCustomMonthlyPrice + eventsCost + ticketsCost + staffsCost + gatesCost + vendorsCost + venuesCost + featuresCost

	// Calculate Duration Discount (1m: 0%, 3m: 5%, 6m: 15%, 12m: 30%)
	discountRate := 0.0
	switch durationMonths {
	case 3:
		discountRate = 0.05
	case 6:
		discountRate = 0.15
	case 12:
		discountRate = 0.30
	}

	normalTotal := monthlyPrice * float64(durationMonths)
	discountAmount := math.Round(normalTotal * discountRate)
	grossAmount := normalTotal - discountAmount

	return &CustomPriceBreakdown{
		BasePrice:         BaseCustomMonthlyPrice,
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

	// Item name for Midtrans
	itemName := fmt.Sprintf("Paket %s (%d Bulan)", planName, req.DurationMonths)
	if isCustom && req.CustomConfig != nil {
		itemName = fmt.Sprintf("Custom Plan: %d Event, %d Tiket/Event (%d Bulan)",
			req.CustomConfig.EventLimit, req.CustomConfig.TicketLimitPerEvent, req.DurationMonths)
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
		if err == nil && snapResp != nil {
			snapToken = snapResp.Token
			redirectURL = snapResp.RedirectURL
		}
	}

	if snapToken == "" {
		// Development fallback token if Midtrans provider is in mock mode
		snapToken = fmt.Sprintf("SNAP-SUB-%s", uuid.New().String())
		redirectURL = fmt.Sprintf("https://app.sandbox.midtrans.com/snap/v2/vtweb/%s", snapToken)
	}

	// Create pending Payment record in DB
	payment := &model.Payment{
		ID:            uuid.New().String(),
		OrderID:       orderID,
		PaymentMethod: model.PaymentMethodVirtualAccount,
		Amount:        finalTotal,
		Status:        model.PaymentStatusPending,
		SnapToken:     &snapToken,
		RedirectURL:   &redirectURL,
	}

	if err := s.db.Create(payment).Error; err != nil {
		return nil, fmt.Errorf("gagal menyimpan data pembayaran: %w", err)
	}

	// Create or prepare subscription draft with inactive status
	var sub model.Subscription
	var subFound bool
	if userID != "" {
		if err := s.db.Where("user_id = ?", userID).First(&sub).Error; err == nil {
			subFound = true
			sub.Plan = planCode
			if isCustom && customConfigJSON != "" {
				sub.CustomConfig = &customConfigJSON
			}
			sub.Status = model.SubscriptionStatusInactive
			_ = s.db.Save(&sub).Error
		}
	}
	if !subFound {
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
		_ = s.db.Create(&sub).Error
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
	var payment model.Payment
	if err := s.db.Where("order_id = ?", orderID).First(&payment).Error; err != nil {
		return fmt.Errorf("pembayaran subscription tidak ditemukan untuk order ID %s", orderID)
	}

	now := time.Now()
	payment.Status = model.PaymentStatusSettled
	payment.PaidAt = &now
	if transactionID != "" {
		payment.TransactionID = &transactionID
	}
	if err := s.db.Save(&payment).Error; err != nil {
		return err
	}

	// Determine duration from Order or default 1 month
	durationMonths := 1
	var sub model.Subscription
	err := s.db.Where("status = ? OR status = ?", model.SubscriptionStatusActive, model.SubscriptionStatusInactive).
		Order("updated_at DESC").First(&sub).Error

	if err == nil {
		endDate := now.AddDate(0, durationMonths, 0)
		sub.Status = model.SubscriptionStatusActive
		sub.StartDate = &now
		sub.EndDate = &endDate
		sub.AllowCustomCategories = true
		sub.AllowedCategories = ""
		sub.BarcodeType = "DYNAMIC"
		_ = s.db.Save(&sub).Error
	} else {
		endDate := now.AddDate(0, durationMonths, 0)
		sub = model.Subscription{
			ID:                    uuid.New().String(),
			AccountType:           string(model.PlanAccountTypeOrganizer),
			Plan:                  "ORGANIZER_BASIC",
			BarcodeType:           "DYNAMIC",
			AllowCustomCategories: true,
			AllowedCategories:     "",
			Status:                model.SubscriptionStatusActive,
			StartDate:             &now,
			EndDate:               &endDate,
		}
		_ = s.db.Create(&sub).Error
	}

	return nil
}

func (s *subscriptionService) GetSubscriptionStatus(orderID string) (*model.Payment, *model.Subscription, error) {
	var payment model.Payment
	if err := s.db.Where("order_id = ?", orderID).First(&payment).Error; err != nil {
		return nil, nil, err
	}

	var sub model.Subscription
	_ = s.db.Where("status = ?", model.SubscriptionStatusActive).Order("updated_at DESC").First(&sub).Error

	return &payment, &sub, nil
}
