package service

import (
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

type SubscriptionCheckoutRequest struct {
	UserID         string `json:"userId,omitempty"`
	PackageID      string `json:"package_id" binding:"required"`
	DurationMonths int    `json:"duration" binding:"required"`
	Email          string `json:"email,omitempty"`
	Name           string `json:"name,omitempty"`
	Phone          string `json:"phone,omitempty"`
	Organization   string `json:"organization,omitempty"`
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

	dbPlan, cfgPlan, err := s.resolvePlan(req.PackageID)
	if err != nil {
		return nil, err
	}

	var planCode string
	var planName string
	var monthlyPrice float64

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
	discountRate := 0.0
	switch req.DurationMonths {
	case 3:
		discountRate = 0.05
	case 6:
		discountRate = 0.15
	case 12:
		discountRate = 0.30
	}

	normalTotal := monthlyPrice * float64(req.DurationMonths)
	discountAmount := math.Round(normalTotal * discountRate)
	finalTotal := normalTotal - discountAmount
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
				Name:     fmt.Sprintf("Paket %s (%d Bulan)", planName, req.DurationMonths),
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
