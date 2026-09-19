package service

import (
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/entitlement"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
)

var (
	ErrSubscriptionSuspended = errors.New("SUBSCRIPTION_SUSPENDED: Status langganan akun Anda tidak aktif atau ditangguhkan")
	ErrAccountNotFound       = errors.New("ACCOUNT_NOT_FOUND: Akun bisnis tidak ditemukan")
)

// PlanLimitReachedError is returned when creating a resource would exceed the plan's quota.
type PlanLimitReachedError struct {
	Resource    string  `json:"resource"`
	Current     int     `json:"current"`
	Limit       int     `json:"limit"`
	CurrentPlan string  `json:"currentPlan"`
	TargetPlan  *string `json:"targetPlan,omitempty"`
	Message     string  `json:"message"`
}

func (e *PlanLimitReachedError) Error() string {
	return e.Message
}

type ResourceUsage struct {
	Current          int     `json:"current"`
	Limit            int     `json:"limit"`
	Unit             string  `json:"unit"`
	Percentage       float64 `json:"percentage"`
	ApproachingLimit bool    `json:"approachingLimit"` // >= 80%
	LimitReached     bool    `json:"limitReached"`     // >= 100%
}

type SubscriptionSummary struct {
	ID             string     `json:"id"`
	AccountType    string     `json:"accountType"`
	Plan                  string     `json:"plan"`
	BarcodeType           string     `json:"barcodeType"`
	AllowCustomCategories bool       `json:"allowCustomCategories"`
	AllowedCategories     string     `json:"allowedCategories"`
	AllowedCategoriesList []string   `json:"allowedCategoriesList"`
	Status                string     `json:"status"`
	StartDate      *time.Time `json:"startDate,omitempty"`
	EndDate        *time.Time `json:"endDate,omitempty"`
	DaysRemaining  int        `json:"daysRemaining"`
	IsActive       bool       `json:"isActive"`
}

type OrganizerUsageResponse struct {
	Subscription        SubscriptionSummary      `json:"subscription"`
	PlanConfig          entitlement.PlanConfig   `json:"planConfig"`
	Events              ResourceUsage            `json:"events"`
	Staffs              ResourceUsage            `json:"staffs"`
	AttendeeLimit       int                      `json:"attendeeLimit"`
	NextPlan            *entitlement.PlanConfig  `json:"nextPlan,omitempty"`
	WarningMessage      *string                  `json:"warningMessage,omitempty"`
}

type VendorUsageResponse struct {
	Subscription        SubscriptionSummary      `json:"subscription"`
	PlanConfig          entitlement.PlanConfig   `json:"planConfig"`
	Booths              ResourceUsage            `json:"booths"`
	Products            ResourceUsage            `json:"products"`
	Cashiers            ResourceUsage            `json:"cashiers"`
	NextPlan            *entitlement.PlanConfig  `json:"nextPlan,omitempty"`
	WarningMessage      *string                  `json:"warningMessage,omitempty"`
}

type EntitlementService interface {
	GetOrganizerUsage(userID string) (*OrganizerUsageResponse, error)
	GetVendorUsage(userID string) (*VendorUsageResponse, error)
	CheckOrganizerLimit(userID string, resource string, additionalCount int) error
	CheckVendorLimit(userID string, resource string, additionalCount int) error
	CheckAttendeeLimit(userID string, requestedEventCapacity int) error
	CheckOrganizerBarcodeType(userID string, requestedBarcodeType string) error
	CheckOrganizerCanAddCategory(userID string) error
	CheckOrganizerAllowedCategory(userID string, requestedCategory string) error
}

type entitlementService struct {
	db *gorm.DB
}

func NewEntitlementService(db *gorm.DB) EntitlementService {
	return &entitlementService{db: db}
}

func (s *entitlementService) resolveDynamicPlanConfig(accountType string, planIdentifier string) entitlement.PlanConfig {
	var dbPlan model.Plan
	// 1. Try finding by ID or exact Code
	err := s.db.Where("id = ? OR code = ?", planIdentifier, planIdentifier).First(&dbPlan).Error
	if err != nil {
		// 2. Try finding by Code variations (e.g. VENDOR_BASIC, VR-BASIC, BASIC)
		code := strings.ToUpper(strings.TrimSpace(planIdentifier))
		cleanType := strings.ToUpper(strings.TrimSpace(accountType))
		stripped := strings.TrimPrefix(code, cleanType+"_")
		stripped = strings.TrimPrefix(stripped, "VR-")
		stripped = strings.TrimPrefix(stripped, "OR-")

		prefixed := cleanType + "_" + stripped
		shortPrefixed := ""
		if cleanType == "VENDOR" {
			shortPrefixed = "VR-" + stripped
		} else if cleanType == "ORGANIZER" {
			shortPrefixed = "OR-" + stripped
		}

		err = s.db.Where("code IN (?)", []string{code, stripped, prefixed, shortPrefixed}).First(&dbPlan).Error
	}

	if err == nil && dbPlan.ID != "" {
		return entitlement.PlanConfig{
			PlanType:      string(dbPlan.AccountType),
			Tier:          dbPlan.Code,
			Name:          dbPlan.Name,
			Tagline:       dbPlan.Tagline,
			MonthlyPrice:  int64(dbPlan.PriceMonthly),
			Duration:      fmt.Sprintf("%d Bulan", dbPlan.DurationMonths),
			EventLimit:    dbPlan.MaxEvents,
			StaffLimit:    dbPlan.MaxStaff,
			AttendeeLimit: dbPlan.MaxPaxPerEvent,
			VenueLimit:         dbPlan.MaxVenues,
			GateLimit:          dbPlan.MaxGates,
			BoothLimit:         dbPlan.MaxBooths,
			ProductLimit:       dbPlan.MaxProducts,
			AllowedBarcodeType:    dbPlan.AllowedBarcodeType,
			AllowCustomCategories: dbPlan.AllowCustomCategories,
			Features:              strings.Split(dbPlan.Features, ","),
		}
	}

	// Fallback to static config if DB lookup fails
	if accountType == entitlement.PlanTypeVendor {
		return entitlement.GetVendorPlan(planIdentifier)
	}
	return entitlement.GetOrganizerPlan(planIdentifier)
}

// resolveSubscription finds the active subscription or provides a default active BASIC tier.
func (s *entitlementService) resolveSubscription(userID string, accountType string, tenantID *string) (*model.Subscription, entitlement.PlanConfig, error) {
	var sub model.Subscription

	query := s.db.Where("user_id = ? AND account_type = ?", userID, accountType)
	err := query.Order("created_at DESC").First(&sub).Error

	if err != nil && errors.Is(err, gorm.ErrRecordNotFound) && tenantID != nil && *tenantID != "" {
		err = s.db.Where("tenant_id = ? AND account_type = ?", *tenantID, accountType).Order("created_at DESC").First(&sub).Error
	}

	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			// Virtual fallback to ACTIVE BASIC for seamless compatibility with newly created accounts
			now := time.Now()
			future := now.AddDate(1, 0, 0)
			tier := entitlement.TierBasic
			planCfg := s.resolveDynamicPlanConfig(accountType, tier)

			return &model.Subscription{
				ID:          "virtual-basic-default",
				UserID:      &userID,
				TenantID:    tenantID,
				AccountType: accountType,
				Plan:        tier,
				Status:      model.SubscriptionStatusActive,
				StartDate:   &now,
				EndDate:     &future,
			}, planCfg, nil
		}
		return nil, entitlement.PlanConfig{}, err
	}

	// Determine plan config based on dynamic DB lookup
	planCfg := s.resolveDynamicPlanConfig(accountType, sub.Plan)

	// Check expiration
	now := time.Now()
	if sub.EndDate != nil && now.After(*sub.EndDate) {
		sub.Status = model.SubscriptionStatusExpired
		// Auto update status in db if it was ACTIVE
		s.db.Model(&model.Subscription{}).Where("id = ?", sub.ID).Update("status", model.SubscriptionStatusExpired)
	}

	return &sub, planCfg, nil
}

func calculateDaysRemaining(endDate *time.Time) int {
	if endDate == nil {
		return 30
	}
	remaining := time.Until(*endDate).Hours() / 24
	if remaining < 0 {
		return 0
	}
	return int(remaining)
}

func buildUsage(current int, limit int, unit string) ResourceUsage {
	pct := 0.0
	if limit > 0 {
		pct = (float64(current) / float64(limit)) * 100.0
		if pct > 100.0 {
			pct = 100.0
		}
	}
	return ResourceUsage{
		Current:          current,
		Limit:            limit,
		Unit:             unit,
		Percentage:       pct,
		ApproachingLimit: limit > 0 && current >= int(float64(limit)*0.8) && current < limit,
		LimitReached:     limit > 0 && current >= limit,
	}
}

// GetOrganizerUsage computes current limits and usage for an Organizer.
func (s *entitlementService) GetOrganizerUsage(userID string) (*OrganizerUsageResponse, error) {
	var org model.Organizer
	// Check if user is organizer owner
	if err := s.db.Where("user_id = ?", userID).First(&org).Error; err != nil {
		// Check if user is staff
		var staff model.OrganizerStaff
		if errStaff := s.db.Where("user_id = ?", userID).First(&staff).Error; errStaff == nil {
			s.db.Where("id = ?", staff.OrganizerID).First(&org)
		}
	}

	if org.ID == "" {
		return nil, ErrAccountNotFound
	}

	sub, planCfg, err := s.resolveSubscription(org.UserID, entitlement.PlanTypeOrganizer, &org.TenantID)
	if err != nil {
		return nil, err
	}

	// Count active / created events
	var eventCount int64
	s.db.Model(&model.Event{}).Where("organizer_id = ? AND status != 'CANCELLED'", org.ID).Count(&eventCount)

	// Count organizer staffs
	var staffCount int64
	s.db.Model(&model.OrganizerStaff{}).Where("organizer_id = ? AND status = 'ACTIVE'", org.ID).Count(&staffCount)

	eventsUsage := buildUsage(int(eventCount), planCfg.EventLimit, "Event")
	staffUsage := buildUsage(int(staffCount), planCfg.StaffLimit, "Staff")

	var nextPlan *entitlement.PlanConfig
	if nextTier := entitlement.GetNextTier(planCfg.Tier); nextTier != nil {
		np := entitlement.GetOrganizerPlan(*nextTier)
		nextPlan = &np
	}

	var warning *string
	if eventsUsage.LimitReached {
		msg := fmt.Sprintf("Batas event paket %s telah tercapai (%d/%d). Upgrade paket untuk menambah event baru.", planCfg.Name, eventsUsage.Current, eventsUsage.Limit)
		warning = &msg
	} else if eventsUsage.ApproachingLimit {
		msg := fmt.Sprintf("Anda telah menggunakan %d dari %d event pada paket %s.", eventsUsage.Current, eventsUsage.Limit, planCfg.Name)
		warning = &msg
	}

	daysRemaining := calculateDaysRemaining(sub.EndDate)
	isActive := sub.Status == model.SubscriptionStatusActive && (sub.EndDate == nil || time.Now().Before(*sub.EndDate))

	subBarcodeType := ""
	var planModel model.Plan
	cleanPlanCode := strings.TrimPrefix(strings.TrimPrefix(sub.Plan, "ORGANIZER_"), "OR-")
	cleanPlanCode = strings.TrimPrefix(strings.TrimPrefix(cleanPlanCode, "VENDOR_"), "VR-")
	_ = s.db.Where("code = ? OR code = ? OR code = ?", sub.Plan, cleanPlanCode, "ORGANIZER_"+cleanPlanCode).First(&planModel).Error

	if planModel.AllowedBarcodeType != "" {
		subBarcodeType = planModel.AllowedBarcodeType
	} else if planCfg.AllowedBarcodeType != "" {
		subBarcodeType = planCfg.AllowedBarcodeType
	} else if sub.BarcodeType != "" {
		subBarcodeType = sub.BarcodeType
	} else {
		subBarcodeType = "ALL"
	}

	subAllowedCategories := ""
	if planModel.AllowedCategories != "" {
		subAllowedCategories = planModel.AllowedCategories
	} else if strings.TrimSpace(sub.AllowedCategories) != "" {
		subAllowedCategories = strings.TrimSpace(sub.AllowedCategories)
	} else if planCfg.AllowedCategories != "" {
		subAllowedCategories = planCfg.AllowedCategories
	}

	isBasicPlan := strings.Contains(strings.ToUpper(sub.Plan), "BASIC") || strings.Contains(strings.ToUpper(planModel.Code), "BASIC") || planCfg.Tier == entitlement.TierBasic
	if isBasicPlan && (subAllowedCategories == "" || strings.Contains(subAllowedCategories, "CULINARY") || strings.Contains(subAllowedCategories, "EXHIBITION") || strings.Contains(subAllowedCategories, "SPORTS")) {
		subAllowedCategories = "CONCERT,WORKSHOP"
	}

	allowCustomCats := planCfg.AllowCustomCategories
	if !sub.AllowCustomCategories {
		allowCustomCats = false
	}

	return &OrganizerUsageResponse{
		Subscription: SubscriptionSummary{
			ID:                    sub.ID,
			AccountType:           sub.AccountType,
			Plan:                  sub.Plan,
			BarcodeType:           subBarcodeType,
			AllowCustomCategories: allowCustomCats,
			AllowedCategories:     subAllowedCategories,
			AllowedCategoriesList: func() []string {
				raw := strings.TrimSpace(subAllowedCategories)
				if raw == "" {
					return nil
				}
				parts := strings.Split(raw, ",")
				var res []string
				for _, p := range parts {
					t := strings.TrimSpace(p)
					if t != "" {
						res = append(res, t)
					}
				}
				return res
			}(),
			Status:                sub.Status,
			StartDate:             sub.StartDate,
			EndDate:               sub.EndDate,
			DaysRemaining:         daysRemaining,
			IsActive:              isActive,
		},
		PlanConfig:     planCfg,
		Events:         eventsUsage,
		Staffs:         staffUsage,
		AttendeeLimit:  planCfg.AttendeeLimit,
		NextPlan:       nextPlan,
		WarningMessage: warning,
	}, nil
}

// GetVendorUsage computes current limits and usage for a Vendor.
func (s *entitlementService) GetVendorUsage(userID string) (*VendorUsageResponse, error) {
	var vendor model.Vendor
	if err := s.db.Where("owner_id = ?", userID).First(&vendor).Error; err != nil {
		// Fallback check by ID
		if err2 := s.db.Where("id = ?", userID).First(&vendor).Error; err2 != nil {
			return nil, ErrAccountNotFound
		}
	}

	vendorOwnerID := userID
	if vendor.OwnerID != nil && *vendor.OwnerID != "" {
		vendorOwnerID = *vendor.OwnerID
	}

	sub, planCfg, err := s.resolveSubscription(vendorOwnerID, entitlement.PlanTypeVendor, &vendor.TenantID)
	if err != nil {
		return nil, err
	}

	// Count booths
	var boothCount int64
	s.db.Model(&model.Booth{}).Where("vendor_id = ?", vendor.ID).Count(&boothCount)

	// Count products
	var productCount int64
	s.db.Model(&model.Product{}).Where("vendor_id = ?", vendor.ID).Count(&productCount)

	// Count cashiers
	var cashierCount int64
	s.db.Model(&model.Cashier{}).Where("vendor_id = ?", vendor.ID).Count(&cashierCount)

	boothsUsage := buildUsage(int(boothCount), planCfg.BoothLimit, "Booth")
	productsUsage := buildUsage(int(productCount), planCfg.ProductLimit, "Produk")
	cashiersUsage := buildUsage(int(cashierCount), planCfg.StaffLimit, "Kasir")

	var nextPlan *entitlement.PlanConfig
	if nextTier := entitlement.GetNextTier(planCfg.Tier); nextTier != nil {
		np := entitlement.GetVendorPlan(*nextTier)
		nextPlan = &np
	}

	var warning *string
	if boothsUsage.LimitReached {
		msg := fmt.Sprintf("Batas booth paket %s telah tercapai (%d/%d). Upgrade paket untuk menambah booth.", planCfg.Name, boothsUsage.Current, boothsUsage.Limit)
		warning = &msg
	} else if productsUsage.LimitReached {
		msg := fmt.Sprintf("Batas produk paket %s telah tercapai (%d/%d). Upgrade paket untuk menambah produk.", planCfg.Name, productsUsage.Current, productsUsage.Limit)
		warning = &msg
	} else if boothsUsage.ApproachingLimit || productsUsage.ApproachingLimit {
		msg := fmt.Sprintf("Kapasitas paket %s Anda mendekati batas maksimal.", planCfg.Name)
		warning = &msg
	}

	daysRemaining := calculateDaysRemaining(sub.EndDate)
	isActive := sub.Status == model.SubscriptionStatusActive && (sub.EndDate == nil || time.Now().Before(*sub.EndDate))

	return &VendorUsageResponse{
		Subscription: SubscriptionSummary{
			ID:            sub.ID,
			AccountType:   sub.AccountType,
			Plan:          sub.Plan,
			Status:        sub.Status,
			StartDate:     sub.StartDate,
			EndDate:       sub.EndDate,
			DaysRemaining: daysRemaining,
			IsActive:      isActive,
		},
		PlanConfig:     planCfg,
		Booths:         boothsUsage,
		Products:       productsUsage,
		Cashiers:       cashiersUsage,
		NextPlan:       nextPlan,
		WarningMessage: warning,
	}, nil
}

// CheckOrganizerLimit verifies if an organizer can create a given resource.
func (s *entitlementService) CheckOrganizerLimit(userID string, resource string, additionalCount int) error {
	var org model.Organizer
	if err := s.db.Where("user_id = ?", userID).First(&org).Error; err != nil {
		var staff model.OrganizerStaff
		if errStaff := s.db.Where("user_id = ?", userID).First(&staff).Error; errStaff == nil {
			s.db.Where("id = ?", staff.OrganizerID).First(&org)
		}
	}

	if org.ID == "" {
		return ErrAccountNotFound
	}

	sub, planCfg, err := s.resolveSubscription(org.UserID, entitlement.PlanTypeOrganizer, &org.TenantID)
	if err != nil {
		return err
	}

	if sub.Status == model.SubscriptionStatusExpired {
		return ErrSubscriptionExpired
	}
	if sub.Status != model.SubscriptionStatusActive {
		return ErrSubscriptionSuspended
	}

	targetTier := entitlement.GetNextTier(planCfg.Tier)

	switch resource {
	case "events":
		var current int64
		s.db.Model(&model.Event{}).Where("organizer_id = ? AND status != 'CANCELLED'", org.ID).Count(&current)
		if planCfg.EventLimit > 0 && int(current)+additionalCount > planCfg.EventLimit {
			return &PlanLimitReachedError{
				Resource:    "events",
				Current:     int(current),
				Limit:       planCfg.EventLimit,
				CurrentPlan: planCfg.Tier,
				TargetPlan:  targetTier,
				Message:     fmt.Sprintf("Batas event paket %s telah tercapai (%d/%d). Upgrade paket untuk membuat event baru.", planCfg.Name, current, planCfg.EventLimit),
			}
		}
	case "staffs":
		var current int64
		s.db.Model(&model.OrganizerStaff{}).Where("organizer_id = ? AND status = 'ACTIVE'", org.ID).Count(&current)
		if planCfg.StaffLimit > 0 && int(current)+additionalCount > planCfg.StaffLimit {
			return &PlanLimitReachedError{
				Resource:    "staffs",
				Current:     int(current),
				Limit:       planCfg.StaffLimit,
				CurrentPlan: planCfg.Tier,
				TargetPlan:  targetTier,
				Message:     fmt.Sprintf("Batas staf gate paket %s telah tercapai (%d/%d). Upgrade paket untuk menambah staf.", planCfg.Name, current, planCfg.StaffLimit),
			}
		}
	}

	return nil
}

// CheckVendorLimit verifies if a vendor can create a given resource.
func (s *entitlementService) CheckVendorLimit(userID string, resource string, additionalCount int) error {
	var vendor model.Vendor
	if err := s.db.Where("owner_id = ?", userID).First(&vendor).Error; err != nil {
		if err2 := s.db.Where("id = ?", userID).First(&vendor).Error; err2 != nil {
			return ErrAccountNotFound
		}
	}

	vendorOwnerID := userID
	if vendor.OwnerID != nil && *vendor.OwnerID != "" {
		vendorOwnerID = *vendor.OwnerID
	}

	sub, planCfg, err := s.resolveSubscription(vendorOwnerID, entitlement.PlanTypeVendor, &vendor.TenantID)
	if err != nil {
		return err
	}

	if sub.Status == model.SubscriptionStatusExpired {
		return ErrSubscriptionExpired
	}
	if sub.Status != model.SubscriptionStatusActive {
		return ErrSubscriptionSuspended
	}

	targetTier := entitlement.GetNextTier(planCfg.Tier)

	switch resource {
	case "booths":
		var current int64
		s.db.Model(&model.Booth{}).Where("vendor_id = ?", vendor.ID).Count(&current)
		if planCfg.BoothLimit > 0 && int(current)+additionalCount > planCfg.BoothLimit {
			return &PlanLimitReachedError{
				Resource:    "booths",
				Current:     int(current),
				Limit:       planCfg.BoothLimit,
				CurrentPlan: planCfg.Tier,
				TargetPlan:  targetTier,
				Message:     fmt.Sprintf("Batas booth paket %s telah tercapai (%d/%d). Upgrade paket untuk menambah booth.", planCfg.Name, current, planCfg.BoothLimit),
			}
		}
	case "products":
		var current int64
		s.db.Model(&model.Product{}).Where("vendor_id = ?", vendor.ID).Count(&current)
		if planCfg.ProductLimit > 0 && int(current)+additionalCount > planCfg.ProductLimit {
			return &PlanLimitReachedError{
				Resource:    "products",
				Current:     int(current),
				Limit:       planCfg.ProductLimit,
				CurrentPlan: planCfg.Tier,
				TargetPlan:  targetTier,
				Message:     fmt.Sprintf("Batas produk paket %s telah tercapai (%d/%d). Upgrade paket untuk menambah produk baru.", planCfg.Name, current, planCfg.ProductLimit),
			}
		}
	case "cashiers":
		var current int64
		s.db.Model(&model.Cashier{}).Where("vendor_id = ?", vendor.ID).Count(&current)
		if planCfg.StaffLimit > 0 && int(current)+additionalCount > planCfg.StaffLimit {
			return &PlanLimitReachedError{
				Resource:    "cashiers",
				Current:     int(current),
				Limit:       planCfg.StaffLimit,
				CurrentPlan: planCfg.Tier,
				TargetPlan:  targetTier,
				Message:     fmt.Sprintf("Batas akun kasir paket %s telah tercapai (%d/%d). Upgrade paket untuk menambah kasir.", planCfg.Name, current, planCfg.StaffLimit),
			}
		}
	}

	return nil
}

// CheckAttendeeLimit verifies that an event's total ticket capacity does not exceed the plan's quota.
func (s *entitlementService) CheckAttendeeLimit(userID string, requestedEventCapacity int) error {
	var org model.Organizer
	if err := s.db.Where("user_id = ?", userID).First(&org).Error; err != nil {
		var staff model.OrganizerStaff
		if errStaff := s.db.Where("user_id = ?", userID).First(&staff).Error; errStaff == nil {
			s.db.Where("id = ?", staff.OrganizerID).First(&org)
		}
	}

	if org.ID == "" {
		return ErrAccountNotFound
	}

	_, planCfg, err := s.resolveSubscription(org.UserID, entitlement.PlanTypeOrganizer, &org.TenantID)
	if err != nil {
		return err
	}

	if planCfg.AttendeeLimit > 0 && requestedEventCapacity > planCfg.AttendeeLimit {
		targetTier := entitlement.GetNextTier(planCfg.Tier)
		return &PlanLimitReachedError{
			Resource:    "attendees",
			Current:     requestedEventCapacity,
			Limit:       planCfg.AttendeeLimit,
			CurrentPlan: planCfg.Tier,
			TargetPlan:  targetTier,
			Message:     fmt.Sprintf("Kapasitas tiket (%d peserta) melebihi batas paket %s (%d peserta/event). Upgrade paket untuk kapasitas lebih besar.", requestedEventCapacity, planCfg.Name, planCfg.AttendeeLimit),
		}
	}

	return nil
}

// CheckOrganizerBarcodeType verifies whether an organizer is allowed to use the requested barcode type.
func (s *entitlementService) CheckOrganizerBarcodeType(userID string, requestedBarcodeType string) error {
	requested := strings.ToUpper(strings.TrimSpace(requestedBarcodeType))
	if requested == "" {
		return nil
	}

	sub, _, err := s.resolveSubscription(userID, entitlement.PlanTypeOrganizer, nil)
	if err != nil {
		return nil
	}

	allowed := ""
	var planModel model.Plan
	if err := s.db.Where("code = ?", sub.Plan).First(&planModel).Error; err == nil && planModel.AllowedBarcodeType != "" {
		allowed = strings.ToUpper(strings.TrimSpace(planModel.AllowedBarcodeType))
	} else if sub.BarcodeType != "" {
		allowed = strings.ToUpper(strings.TrimSpace(sub.BarcodeType))
	} else {
		allowed = "ALL"
	}

	if allowed == "ALL" {
		return nil
	}

	if allowed == "STATIC" && (requested == "DYNAMIC" || requested == "BOTH") {
		return errors.New("Paket langganan Anda saat ini hanya mengizinkan Barcode Biasa (Statis). Tingkatkan paket ke Organizer Pro atau Enterprise untuk menggunakan fitur Barcode Dinamis 30 detik.")
	}

	if allowed == "DYNAMIC" && (requested == "STATIC" || requested == "BOTH") {
		return errors.New("Paket langganan Anda mewajibkan penggunaan Barcode Dinamis 30 detik.")
	}

	return nil
}

// CheckOrganizerCanAddCategory verifies whether the organizer is allowed to create custom ticket categories.
func (s *entitlementService) CheckOrganizerCanAddCategory(userID string) error {
	usage, err := s.GetOrganizerUsage(userID)
	if err != nil {
		return nil // do not block if usage fails to resolve
	}

	if !usage.Subscription.AllowCustomCategories || !usage.PlanConfig.AllowCustomCategories {
		return errors.New("CATEGORY_CUSTOMIZATION_LOCKED: Penambahan kategori tiket kustom dikunci oleh Admin pada paket langganan Anda. Anda hanya dapat menggunakan kategori bawaan yang telah disediakan.")
	}

	return nil
}

// CheckOrganizerAllowedCategory verifies whether the organizer is allowed to create or edit an event with the requested category.
func (s *entitlementService) CheckOrganizerAllowedCategory(userID string, requestedCategory string) error {
	requested := strings.ToUpper(strings.TrimSpace(requestedCategory))
	if requested == "" {
		return nil
	}

	sub, planCfg, err := s.resolveSubscription(userID, entitlement.PlanTypeOrganizer, nil)
	if err != nil {
		return nil // do not block if subscription cannot be resolved
	}

	var planModel model.Plan
	cleanPlanCode := strings.TrimPrefix(strings.TrimPrefix(sub.Plan, "ORGANIZER_"), "OR-")
	cleanPlanCode = strings.TrimPrefix(strings.TrimPrefix(cleanPlanCode, "VENDOR_"), "VR-")
	_ = s.db.Where("code = ? OR code = ? OR code = ?", sub.Plan, cleanPlanCode, "ORGANIZER_"+cleanPlanCode).First(&planModel).Error

	allowedCatsStr := ""
	if planModel.AllowedCategories != "" {
		allowedCatsStr = planModel.AllowedCategories
	} else if strings.TrimSpace(sub.AllowedCategories) != "" {
		allowedCatsStr = strings.TrimSpace(sub.AllowedCategories)
	} else if planCfg.AllowedCategories != "" {
		allowedCatsStr = planCfg.AllowedCategories
	}

	isBasicPlan := strings.Contains(strings.ToUpper(sub.Plan), "BASIC") || strings.Contains(strings.ToUpper(planModel.Code), "BASIC") || planCfg.Tier == entitlement.TierBasic
	if isBasicPlan && (allowedCatsStr == "" || strings.Contains(allowedCatsStr, "CULINARY") || strings.Contains(allowedCatsStr, "EXHIBITION") || strings.Contains(allowedCatsStr, "SPORTS")) {
		allowedCatsStr = "CONCERT,WORKSHOP"
	}

	if allowedCatsStr == "" {
		// Empty means all categories are permitted
		return nil
	}

	allowedList := strings.Split(allowedCatsStr, ",")
	for _, a := range allowedList {
		aTrim := strings.ToUpper(strings.TrimSpace(a))
		if aTrim == "" {
			continue
		}
		// Match exact or prefix (e.g. CONCERT matches CONCERT_MUSIC or vice versa)
		if aTrim == requested || strings.HasPrefix(requested, aTrim) || strings.HasPrefix(aTrim, requested) {
			return nil
		}
	}

	return fmt.Errorf("Kategori event '%s' tidak diizinkan untuk akun organizer Anda berdasarkan batasan izin oleh Admin. Kategori yang diizinkan: %s", requestedCategory, allowedCatsStr)
}

