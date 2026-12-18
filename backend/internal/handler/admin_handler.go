package handler

import (
	crand "crypto/rand"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"math"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/service"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

var serverStartedAt = time.Now()

// AdminHandler handles SUPER_ADMIN platform management endpoints.
type AdminHandler struct {
	db *gorm.DB
}

// NewAdminHandler creates a new AdminHandler.
func NewAdminHandler(db *gorm.DB) *AdminHandler {
	return &AdminHandler{db: db}
}

func (h *AdminHandler) respondError(c *gin.Context, status int, code, message string) {
	reqID := c.GetHeader("X-Request-ID")
	if reqID == "" {
		reqID = uuid.New().String()
	}
	c.JSON(status, gin.H{
		"success":   false,
		"error":     gin.H{"code": code, "message": message},
		"requestId": reqID,
	})
}

func (h *AdminHandler) recordAuditLog(c *gin.Context, action, entityType string, entityID *string, description string) {
	var adminID *string
	if val, exists := c.Get("userId"); exists {
		if uid, ok := val.(string); ok && uid != "" {
			adminID = &uid
		}
	}

	logEntry := model.AuditLog{
		ID:          uuid.New().String(),
		UserID:      adminID,
		Action:      action,
		EntityType:  entityType,
		EntityID:    entityID,
		Description: &description,
		CreatedAt:   time.Now(),
	}
	_ = h.db.Create(&logEntry).Error
}

func parsePage(c *gin.Context) (page, limit int) {
	page, _ = strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ = strconv.Atoi(c.DefaultQuery("limit", "10"))
	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 10
	}
	return
}

func calcTotalPages(total int64, limit int) int {
	if limit <= 0 {
		return 1
	}
	tp := int(math.Ceil(float64(total) / float64(limit)))
	if tp == 0 {
		return 1
	}
	return tp
}

// GetDashboardOverview returns global real platform statistics from the database.
// GET /admin/dashboard/overview
func (h *AdminHandler) GetDashboardOverview(c *gin.Context) {
	var totalVisitors int64
	var totalUsers int64
	var totalOrganizers int64
	var activeOrganizers int64
	var totalVendors int64
	var activeVendors int64
	var totalVenues int64
	var activeVenues int64
	var totalEvents int64
	var activeEvents int64
	var pendingEventReviews int64
	var pendingPromotionRequests int64
	var totalSubscriptions int64
	var activeSubscriptions int64
	var expiredSubscriptions int64
	var expiringSoonSubscriptions int64
	var totalOrganizerSubscriptions int64
	var totalVendorSubscriptions int64

	// Real DB counts matching frontend modules and tables
	// 1. Visitors: active non-deleted users with role VISITOR
	h.db.Model(&model.User{}).Where("role = ? AND deleted_at IS NULL", model.RoleVisitor).Count(&totalVisitors)

	// 2. Total Users: non-deleted users managed in Kelola Pengguna (excluding internal operational roles)
	h.db.Model(&model.User{}).Where("role NOT IN (?, ?) AND deleted_at IS NULL", model.RoleGateStaff, model.RoleCashier).Count(&totalUsers)

	// 3. Organizers: total organizers matching ListOrganizers (user not deleted) and active organizers
	h.db.Table("organizers").Joins("JOIN users ON users.id = organizers.user_id AND users.deleted_at IS NULL").Count(&totalOrganizers)
	h.db.Table("organizers").Joins("JOIN users ON users.id = organizers.user_id AND users.deleted_at IS NULL").Where("organizers.status = 'ACTIVE'").Count(&activeOrganizers)

	// 4. Vendors: total vendors matching ListVendors (owner not deleted) and active vendors
	h.db.Table("vendors").Joins("JOIN users ON users.id = vendors.owner_id AND users.deleted_at IS NULL").Count(&totalVendors)
	h.db.Table("vendors").Joins("JOIN users ON users.id = vendors.owner_id AND users.deleted_at IS NULL").Where("vendors.status = 'ACTIVE'").Count(&activeVendors)

	// 5. Venues: total venues in Master Lokasi and active venues
	h.db.Model(&model.Venue{}).Count(&totalVenues)
	h.db.Model(&model.Venue{}).Where("status = 'ACTIVE'").Count(&activeVenues)

	// 6. Events: all non-deleted events, published, pending review, and requested promotions
	h.db.Table("events").Joins("JOIN organizers ON organizers.id = events.organizer_id").Joins("JOIN users ON users.id = organizers.user_id AND users.deleted_at IS NULL").Where("events.deleted_at IS NULL").Count(&totalEvents)
	h.db.Table("events").Joins("JOIN organizers ON organizers.id = events.organizer_id").Joins("JOIN users ON users.id = organizers.user_id AND users.deleted_at IS NULL").Where("events.status = ? AND events.deleted_at IS NULL", model.EventStatusPublished).Count(&activeEvents)
	h.db.Table("events").Joins("JOIN organizers ON organizers.id = events.organizer_id").Joins("JOIN users ON users.id = organizers.user_id AND users.deleted_at IS NULL").Where("(events.status = ? OR events.admin_review_checklist LIKE ?) AND events.deleted_at IS NULL", model.EventStatusPendingReview, "%PENDING%").Count(&pendingEventReviews)
	h.db.Table("events").Joins("JOIN organizers ON organizers.id = events.organizer_id").Joins("JOIN users ON users.id = organizers.user_id AND users.deleted_at IS NULL").Where("events.promotion_status = ? AND events.deleted_at IS NULL", model.PromotionStatusRequested).Count(&pendingPromotionRequests)

	// 7. Subscriptions: total, active, expired, expiring soon
	h.reconcileMissingSubscriptions()
	h.db.Table("subscriptions").Joins("JOIN users ON users.id = subscriptions.user_id AND users.deleted_at IS NULL").Count(&totalSubscriptions)
	h.db.Table("subscriptions").Joins("JOIN users ON users.id = subscriptions.user_id AND users.deleted_at IS NULL").Where("subscriptions.status = ?", model.SubscriptionStatusActive).Count(&activeSubscriptions)
	h.db.Table("subscriptions").Joins("JOIN users ON users.id = subscriptions.user_id AND users.deleted_at IS NULL").Where("subscriptions.status = ?", model.SubscriptionStatusExpired).Count(&expiredSubscriptions)

	now := time.Now()
	in7Days := now.Add(7 * 24 * time.Hour)
	h.db.Table("subscriptions").Joins("JOIN users ON users.id = subscriptions.user_id AND users.deleted_at IS NULL").
		Where("subscriptions.status = ? AND subscriptions.end_date IS NOT NULL AND subscriptions.end_date >= ? AND subscriptions.end_date <= ?", model.SubscriptionStatusActive, now, in7Days).
		Count(&expiringSoonSubscriptions)

	h.db.Table("subscriptions").Joins("JOIN users ON users.id = subscriptions.user_id AND users.deleted_at IS NULL").Where("subscriptions.account_type = ?", "ORGANIZER").Count(&totalOrganizerSubscriptions)
	h.db.Table("subscriptions").Joins("JOIN users ON users.id = subscriptions.user_id AND users.deleted_at IS NULL").Where("subscriptions.account_type = ?", "VENDOR").Count(&totalVendorSubscriptions)

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"totalVisitors":               totalVisitors,
			"totalUsers":                  totalUsers,
			"totalOrganizers":             totalOrganizers,
			"activeOrganizers":            activeOrganizers,
			"totalVendors":                totalVendors,
			"activeVendors":               activeVendors,
			"totalVenues":                 totalVenues,
			"activeVenues":                activeVenues,
			"totalEvents":                 totalEvents,
			"activeEvents":                activeEvents,
			"pendingEventReviews":         pendingEventReviews,
			"pendingPromotionRequests":    pendingPromotionRequests,
			"totalSubscriptions":          totalSubscriptions,
			"activeSubscriptions":         activeSubscriptions,
			"expiredSubscriptions":        expiredSubscriptions,
			"expiringSoonSubscriptions":   expiringSoonSubscriptions,
			"totalOrganizerSubscriptions": totalOrganizerSubscriptions,
			"totalVendorSubscriptions":    totalVendorSubscriptions,
		},
	})
}

// ListTenants returns a paginated list of all platform tenants.
// GET /admin/tenants
func (h *AdminHandler) ListTenants(c *gin.Context) {
	page, limit := parsePage(c)

	var tenants []model.Tenant
	var total int64

	q := h.db.Model(&model.Tenant{})
	if err := q.Count(&total).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	offset := (page - 1) * limit
	if err := q.Limit(limit).Offset(offset).Order("created_at DESC").Find(&tenants).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    tenants,
		"pagination": gin.H{
			"page":       page,
			"limit":      limit,
			"totalItems": total,
			"totalPages": calcTotalPages(total, limit),
		},
	})
}

// OrganizerWithSubscriptionDTO holds organizer info combined with user and latest subscription.
type OrganizerWithSubscriptionDTO struct {
	model.Organizer
	User         *model.User         `json:"user,omitempty"`
	Subscription *model.Subscription `json:"subscription,omitempty"`
}

// ListOrganizers returns a paginated list of all organizers with their user and subscription info.
// GET /admin/organizers
func (h *AdminHandler) ListOrganizers(c *gin.Context) {
	page, limit := parsePage(c)
	search := strings.TrimSpace(c.Query("search"))
	statusFilter := strings.TrimSpace(c.Query("status"))

	var organizers []model.Organizer
	var total int64

	q := h.db.Model(&model.Organizer{}).
		Joins("JOIN users ON users.id = organizers.user_id AND users.deleted_at IS NULL").
		Preload("User")

	if search != "" {
		searchPattern := "%" + search + "%"
		q = q.Where("organizers.company_name LIKE ? OR users.name LIKE ? OR users.email LIKE ? OR organizers.phone LIKE ?",
			searchPattern, searchPattern, searchPattern, searchPattern)
	}

	if statusFilter != "" && statusFilter != "ALL" {
		q = q.Where("organizers.status = ?", statusFilter)
	}

	if err := q.Count(&total).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	offset := (page - 1) * limit
	if err := q.Limit(limit).Offset(offset).Order("organizers.created_at DESC").Find(&organizers).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	// Fetch latest subscription for each organizer
	items := make([]OrganizerWithSubscriptionDTO, 0, len(organizers))
	for _, org := range organizers {
		var sub model.Subscription
		err := h.db.Where("account_type = ? AND user_id = ?", "ORGANIZER", org.UserID).
			Order("created_at DESC").First(&sub).Error

		var subPtr *model.Subscription
		if err == nil {
			subPtr = &sub
		}

		items = append(items, OrganizerWithSubscriptionDTO{
			Organizer:    org,
			User:         org.User,
			Subscription: subPtr,
		})
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    items,
		"pagination": gin.H{
			"page":       page,
			"limit":      limit,
			"totalItems": total,
			"totalPages": calcTotalPages(total, limit),
		},
	})
}

// resolvePlanAndModel resolves a raw plan string (e.g. "BASIC", "PRO", "ORGANIZER_BASIC", "OR-BASIC")
// against the database model.Plan table for the specified accountType ("ORGANIZER" or "VENDOR").
func (h *AdminHandler) resolvePlanAndModel(rawPlan string, accountType string) (string, *model.Plan) {
	clean := strings.ToUpper(strings.TrimSpace(rawPlan))
	accType := strings.ToUpper(strings.TrimSpace(accountType))
	if accType != "VENDOR" {
		accType = "ORGANIZER"
	}

	var planModel model.Plan

	// 1. Direct exact match by Code
	if clean != "" && h.db.Where("code = ?", clean).First(&planModel).Error == nil {
		return planModel.Code, &planModel
	}

	// 2. Prefixed match (e.g. "BASIC" -> "ORGANIZER_BASIC" or "VENDOR_BASIC")
	if clean != "" {
		prefixed := accType + "_" + clean
		if h.db.Where("code = ?", prefixed).First(&planModel).Error == nil {
			return planModel.Code, &planModel
		}

		abbr := "OR-" + clean
		if accType == "VENDOR" {
			abbr = "VR-" + clean
		}
		if h.db.Where("code = ?", abbr).First(&planModel).Error == nil {
			return planModel.Code, &planModel
		}
	}

	// 3. Match by name contains (e.g. "Basic" in Name)
	if clean != "" {
		if h.db.Where("account_type = ? AND (UPPER(name) LIKE ? OR UPPER(badge) LIKE ?)", accType, "%"+clean+"%", "%"+clean+"%").Order("display_order ASC").First(&planModel).Error == nil {
			return planModel.Code, &planModel
		}
	}

	// 4. Fallback to lowest display_order active plan for this account type (e.g. ORGANIZER_BASIC)
	if h.db.Where("account_type = ? AND status = 'ACTIVE'", accType).Order("display_order ASC").First(&planModel).Error == nil {
		return planModel.Code, &planModel
	}

	// 5. Final fallback string if DB lookup completely empty
	if clean != "" {
		return clean, nil
	}
	return accType + "_BASIC", nil
}

// CreateOrganizerRequest defines payload for Super Admin creating an Organizer account.
type CreateOrganizerRequest struct {
	Name                 string  `json:"name" binding:"required"`
	CompanyName          string  `json:"companyName" binding:"required"`
	IDCard               string  `json:"idCard"`
	Location             string  `json:"location"`
	Email                string  `json:"email" binding:"required,email"`
	Phone                string  `json:"phone"`
	Password             string  `json:"password" binding:"required,min=6"`
	SubscriptionPlan     string  `json:"subscriptionPlan"`
	SubscriptionDuration string  `json:"subscriptionDuration"`
	StartDate            *string `json:"startDate"`
	EndDate              *string `json:"endDate"`
	ContractFile         *string `json:"contractFile"`
}

// CreateOrganizer provisions a new Organizer account with SaaS subscription and contract.
// POST /admin/organizers
func (h *AdminHandler) CreateOrganizer(c *gin.Context) {
	var req CreateOrganizerRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	// Check if email already exists (exclude soft-deleted users)
	var existingCount int64
	h.db.Model(&model.User{}).Where("email = ? AND deleted_at IS NULL", req.Email).Count(&existingCount)
	if existingCount > 0 {
		h.respondError(c, http.StatusConflict, "EMAIL_EXISTS", "Alamat email sudah terdaftar di sistem.")
		return
	}

	// Purge any soft-deleted user with the same email to avoid unique constraint violation
	var oldDeletedUser model.User
	if h.db.Where("email = ? AND deleted_at IS NOT NULL", req.Email).First(&oldDeletedUser).Error == nil {
		_ = service.PermanentlyCascadeDeleteUser(h.db, oldDeletedUser.ID)
	}
	subdomainBase := strings.ToLower(strings.ReplaceAll(req.CompanyName, " ", ""))
	if len(subdomainBase) > 20 {
		subdomainBase = subdomainBase[:20]
	}
	subdomain := fmt.Sprintf("%s-%s", subdomainBase, uuid.New().String()[:6])

	tenant := model.Tenant{
		ID:        uuid.New().String(),
		Name:      req.CompanyName,
		Subdomain: subdomain,
		Status:    "ACTIVE",
		CreatedAt: time.Now(),
		UpdatedAt: time.Now(),
	}
	if err := h.db.Create(&tenant).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal membuat tenant: "+err.Error())
		return
	}

	// Hash password
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal memproses password.")
		return
	}

	// Determine initial subscription and account status
	now := time.Now()
	parsedEnd := parseFlexibleDate(req.EndDate)
	subStatus := model.SubscriptionStatusActive
	userStatus := model.StatusActive
	if parsedEnd != nil && parsedEnd.Before(now) {
		subStatus = model.SubscriptionStatusExpired
		userStatus = model.StatusInactive
	}

	// Create User
	userID := uuid.New().String()
	code := generateRandomAccessCode()
	user := model.User{
		ID:         userID,
		TenantID:   &tenant.ID,
		Name:       req.Name,
		Email:      req.Email,
		Password:   string(hashedPassword),
		Phone:      &req.Phone,
		Role:       model.RoleOrganizer,
		Provider:   "LOCAL",
		AccessCode: &code,
		Status:     userStatus,
		CreatedAt:  now,
		UpdatedAt:  now,
	}
	if err := h.db.Create(&user).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal membuat akun user: "+err.Error())
		return
	}

	// Create Organizer
	orgStatus := "ACTIVE"
	if userStatus == model.StatusInactive {
		orgStatus = "INACTIVE"
	}
	organizer := model.Organizer{
		ID:          uuid.New().String(),
		TenantID:    tenant.ID,
		UserID:      userID,
		CompanyName: req.CompanyName,
		IDCard:      &req.IDCard,
		Address:     &req.Location,
		Phone:       &req.Phone,
		Status:      orgStatus,
		CreatedAt:   now,
		UpdatedAt:   now,
	}
	if err := h.db.Create(&organizer).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal membuat profil organizer: "+err.Error())
		return
	}

	// Create SaaS Subscription
	planCode, planModel := h.resolvePlanAndModel(req.SubscriptionPlan, "ORGANIZER")
	barcodeType := "ALL"
	allowCustomCats := true
	allowedCats := "CONCERT,CULINARY,WORKSHOP,EXHIBITION,SPORTS"
	if planModel != nil {
		if planModel.AllowedBarcodeType != "" {
			barcodeType = planModel.AllowedBarcodeType
		}
		allowCustomCats = planModel.AllowCustomCategories
		if planModel.AllowedCategories != "" {
			allowedCats = planModel.AllowedCategories
		}
	}

	subscription := model.Subscription{
		ID:                    uuid.New().String(),
		TenantID:              &tenant.ID,
		UserID:                &userID,
		AccountType:           "ORGANIZER",
		Plan:                  planCode,
		BarcodeType:           barcodeType,
		AllowCustomCategories: allowCustomCats,
		AllowedCategories:     allowedCats,
		StartDate:             parseFlexibleDate(req.StartDate),
		EndDate:               parsedEnd,
		ContractDuration:      &req.SubscriptionDuration,
		ContractFile:          req.ContractFile,
		Status:                subStatus,
		CreatedAt:             now,
		UpdatedAt:             now,
	}
	if err := h.db.Create(&subscription).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal mencatat subscription: "+err.Error())
		return
	}

	// Audit Logs
	h.recordAuditLog(c, "ORGANIZER_CREATED", "ORGANIZER", &organizer.ID,
		fmt.Sprintf("Super Admin membuat akun Organizer %s (%s) dengan durasi subscription %s", req.Name, req.Email, req.SubscriptionDuration))

	if req.ContractFile != nil && *req.ContractFile != "" {
		h.recordAuditLog(c, "CONTRACT_UPLOADED", "CONTRACT", &subscription.ID,
			fmt.Sprintf("Dokumen kontrak diunggah untuk Organizer %s", req.CompanyName))
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data": gin.H{
			"user":         user,
			"organizer":    organizer,
			"tenant":       tenant,
			"subscription": subscription,
		},
		"message": "Akun Organizer dan Subscription berhasil dibuat!",
	})
}

// VendorWithSubscriptionDTO holds vendor info combined with owner and latest subscription.
type VendorWithSubscriptionDTO struct {
	model.Vendor
	Owner        *model.User         `json:"owner,omitempty"`
	Subscription *model.Subscription `json:"subscription,omitempty"`
}

// ListVendors returns a paginated list of all vendors with owner and subscription info.
// GET /admin/vendors
func (h *AdminHandler) ListVendors(c *gin.Context) {
	page, limit := parsePage(c)
	search := strings.TrimSpace(c.Query("search"))
	statusFilter := strings.TrimSpace(c.Query("status"))
	typeFilter := strings.TrimSpace(c.Query("type"))

	var vendors []model.Vendor
	var total int64

	q := h.db.Model(&model.Vendor{}).
		Joins("JOIN users ON users.id = vendors.owner_id AND users.deleted_at IS NULL").
		Preload("Owner")

	if search != "" {
		searchPattern := "%" + search + "%"
		q = q.Where("vendors.name LIKE ? OR users.name LIKE ? OR users.email LIKE ? OR vendors.phone LIKE ? OR vendors.email LIKE ?",
			searchPattern, searchPattern, searchPattern, searchPattern, searchPattern)
	}

	if statusFilter != "" && statusFilter != "ALL" {
		q = q.Where("vendors.status = ?", statusFilter)
	}

	if typeFilter != "" && typeFilter != "ALL" {
		q = q.Where("vendors.type = ?", typeFilter)
	}

	if err := q.Count(&total).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	offset := (page - 1) * limit
	if err := q.Limit(limit).Offset(offset).Order("vendors.created_at DESC").Find(&vendors).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	// Fetch latest subscription for each vendor
	items := make([]VendorWithSubscriptionDTO, 0, len(vendors))
	for _, v := range vendors {
		var sub model.Subscription
		var subPtr *model.Subscription
		if v.OwnerID != nil {
			err := h.db.Where("account_type = ? AND user_id = ?", "VENDOR", *v.OwnerID).
				Order("created_at DESC").First(&sub).Error
			if err == nil {
				subPtr = &sub
			}
		}

		items = append(items, VendorWithSubscriptionDTO{
			Vendor:       v,
			Owner:        v.Owner,
			Subscription: subPtr,
		})
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    items,
		"pagination": gin.H{
			"page":       page,
			"limit":      limit,
			"totalItems": total,
			"totalPages": calcTotalPages(total, limit),
		},
	})
}

// CreateVendorRequest defines payload for Super Admin creating a Vendor account.
type CreateVendorRequest struct {
	Name                 string     `json:"name" binding:"required"`
	OwnerName            string     `json:"ownerName" binding:"required"`
	Type                 string     `json:"type" binding:"required"` // FOOD, MERCHANDISE, OTHERS
	IDCard               string  `json:"idCard"`
	Location             string  `json:"location"`
	Email                string  `json:"email" binding:"required,email"`
	Phone                string  `json:"phone"`
	Password             string  `json:"password" binding:"required,min=6"`
	SubscriptionPlan     string  `json:"subscriptionPlan"`
	SubscriptionDuration string  `json:"subscriptionDuration"`
	StartDate            *string `json:"startDate"`
	EndDate              *string `json:"endDate"`
	ContractFile         *string `json:"contractFile"`
}

// CreateVendor provisions a new Vendor account with SaaS subscription and contract.
// POST /admin/vendors
func (h *AdminHandler) CreateVendor(c *gin.Context) {
	var req CreateVendorRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	// Check if email already exists (exclude soft-deleted users)
	var existingCount int64
	h.db.Model(&model.User{}).Where("email = ? AND deleted_at IS NULL", req.Email).Count(&existingCount)
	if existingCount > 0 {
		h.respondError(c, http.StatusConflict, "EMAIL_EXISTS", "Alamat email sudah terdaftar di sistem.")
		return
	}

	// Purge any soft-deleted user with the same email to avoid unique constraint violation
	var oldDeletedVendorUser model.User
	if h.db.Where("email = ? AND deleted_at IS NOT NULL", req.Email).First(&oldDeletedVendorUser).Error == nil {
		_ = service.PermanentlyCascadeDeleteUser(h.db, oldDeletedVendorUser.ID)
	}
	var masterTenant model.Tenant
	if err := h.db.Order("created_at ASC").First(&masterTenant).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Tenant platform belum tersedia.")
		return
	}

	var masterOrganizer model.Organizer
	if err := h.db.Order("created_at ASC").First(&masterOrganizer).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Organizer master platform belum tersedia.")
		return
	}

	// Hash password
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal memproses password.")
		return
	}

	// Determine initial subscription and account status
	now := time.Now()
	parsedEnd := parseFlexibleDate(req.EndDate)
	subStatus := model.SubscriptionStatusActive
	userStatus := model.StatusActive
	if parsedEnd != nil && parsedEnd.Before(now) {
		subStatus = model.SubscriptionStatusExpired
		userStatus = model.StatusInactive
	}

	// Create User
	userID := uuid.New().String()
	code := generateRandomAccessCode()
	user := model.User{
		ID:         userID,
		TenantID:   &masterTenant.ID,
		Name:       req.OwnerName,
		Email:      req.Email,
		Password:   string(hashedPassword),
		Phone:      &req.Phone,
		Role:       model.RoleVendor,
		Provider:   "LOCAL",
		AccessCode: &code,
		Status:     userStatus,
		CreatedAt:  now,
		UpdatedAt:  now,
	}
	if err := h.db.Create(&user).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal membuat akun user: "+err.Error())
		return
	}

	// Create Vendor
	vendorStatus := "ACTIVE"
	if userStatus == model.StatusInactive {
		vendorStatus = "INACTIVE"
	}
	vendor := model.Vendor{
		ID:          uuid.New().String(),
		TenantID:    masterTenant.ID,
		OrganizerID: masterOrganizer.ID,
		OwnerID:     &userID,
		Name:        req.Name,
		Type:        req.Type,
		IDCard:      &req.IDCard,
		Location:    &req.Location,
		Phone:       &req.Phone,
		Email:       &req.Email,
		Status:      vendorStatus,
		CreatedAt:   now,
		UpdatedAt:   now,
	}
	if err := h.db.Create(&vendor).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal membuat profil vendor: "+err.Error())
		return
	}

	// Create SaaS Subscription
	planCode, planModel := h.resolvePlanAndModel(req.SubscriptionPlan, "VENDOR")
	barcodeType := "ALL"
	allowCustomCats := true
	allowedCats := "FOOD,BEVERAGE,FASHION,MERCHANDISE,ELECTRONICS,SERVICES,OTHER"
	if planModel != nil {
		if planModel.AllowedBarcodeType != "" {
			barcodeType = planModel.AllowedBarcodeType
		}
		allowCustomCats = planModel.AllowCustomCategories
		if planModel.AllowedCategories != "" {
			allowedCats = planModel.AllowedCategories
		}
	}
	subscription := model.Subscription{
		ID:                    uuid.New().String(),
		TenantID:              &masterTenant.ID,
		UserID:                &userID,
		AccountType:           "VENDOR",
		Plan:                  planCode,
		BarcodeType:           barcodeType,
		AllowCustomCategories: allowCustomCats,
		AllowedCategories:     allowedCats,
		StartDate:             parseFlexibleDate(req.StartDate),
		EndDate:               parsedEnd,
		ContractDuration:      &req.SubscriptionDuration,
		ContractFile:          req.ContractFile,
		Status:                subStatus,
		CreatedAt:             now,
		UpdatedAt:             now,
	}
	if err := h.db.Create(&subscription).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal mencatat subscription: "+err.Error())
		return
	}

	// Audit Logs
	h.recordAuditLog(c, "VENDOR_CREATED", "VENDOR", &vendor.ID,
		fmt.Sprintf("Super Admin membuat akun Vendor %s (%s) dengan durasi subscription %s", req.Name, req.Email, req.SubscriptionDuration))

	if req.ContractFile != nil && *req.ContractFile != "" {
		h.recordAuditLog(c, "CONTRACT_UPLOADED", "CONTRACT", &subscription.ID,
			fmt.Sprintf("Dokumen kontrak diunggah untuk Vendor %s", req.Name))
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data": gin.H{
			"user":         user,
			"vendor":       vendor,
			"subscription": subscription,
		},
		"message": "Akun Vendor dan Subscription berhasil dibuat!",
	})
}

// ListVenues returns a paginated list of all venues for global platform visibility.
// GET /admin/venues
func (h *AdminHandler) ListVenues(c *gin.Context) {
	page, limit := parsePage(c)
	search := strings.TrimSpace(c.Query("search"))
	status := strings.TrimSpace(c.Query("status"))

	var venues []model.Venue
	var total int64

	q := h.db.Model(&model.Venue{}).Preload("Organizer").Preload("Organizer.User")

	if search != "" {
		searchPattern := "%" + search + "%"
		q = q.Where("venues.name LIKE ? OR venues.city LIKE ? OR venues.address LIKE ?",
			searchPattern, searchPattern, searchPattern)
	}

	if status != "" && status != "ALL" {
		q = q.Where("venues.status = ?", status)
	}

	if err := q.Count(&total).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	offset := (page - 1) * limit
	if err := q.Limit(limit).Offset(offset).Order("venues.created_at DESC").Find(&venues).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    venues,
		"pagination": gin.H{
			"page":       page,
			"limit":      limit,
			"totalItems": total,
			"totalPages": calcTotalPages(total, limit),
		},
	})
}

// CreateVenueAdminRequest defines payload for Super Admin creating a master venue.
type CreateVenueAdminRequest struct {
	OrganizerID     string   `json:"organizerId"`
	Name            string   `json:"name" binding:"required"`
	Address         string   `json:"address" binding:"required"`
	City            string   `json:"city" binding:"required"`
	Capacity        int      `json:"capacity" binding:"required,gt=0"`
	RentalStartDate *string  `json:"rentalStartDate"`
	RentalEndDate   *string  `json:"rentalEndDate"`
	OpeningTime     *string  `json:"openingTime"`
	ClosingTime     *string  `json:"closingTime"`
	Latitude        *float64 `json:"latitude"`
	Longitude       *float64 `json:"longitude"`
	Status          string   `json:"status"`
}

// UpdateVenueAdminRequest defines payload for Super Admin updating a master venue.
type UpdateVenueAdminRequest struct {
	OrganizerID     *string  `json:"organizerId"`
	Name            *string  `json:"name"`
	Address         *string  `json:"address"`
	City            *string  `json:"city"`
	Capacity        *int     `json:"capacity" binding:"omitempty,gt=0"`
	RentalStartDate *string  `json:"rentalStartDate"`
	RentalEndDate   *string  `json:"rentalEndDate"`
	OpeningTime     *string  `json:"openingTime"`
	ClosingTime     *string  `json:"closingTime"`
	Latitude        *float64 `json:"latitude"`
	Longitude       *float64 `json:"longitude"`
	Status          *string  `json:"status" binding:"omitempty,oneof=ACTIVE INACTIVE"`
}

// CreateVenue allows Super Admin to create a master venue.
// POST /admin/venues
func (h *AdminHandler) CreateVenue(c *gin.Context) {
	var req CreateVenueAdminRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", "Data input venue tidak valid: "+err.Error())
		return
	}

	req.Name = strings.TrimSpace(req.Name)
	req.Address = strings.TrimSpace(req.Address)
	req.City = strings.TrimSpace(req.City)
	if req.Name == "" || req.Address == "" || req.City == "" {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", "Nama venue, alamat, dan kota wajib diisi.")
		return
	}

	var org model.Organizer
	if req.OrganizerID != "" {
		if err := h.db.Where("id = ?", req.OrganizerID).First(&org).Error; err != nil {
			h.respondError(c, http.StatusBadRequest, "ORGANIZER_NOT_FOUND", "Organizer yang dipilih tidak ditemukan.")
			return
		}
	} else {
		// Try to link with first active organizer if available, otherwise save as Platform Master
		if err := h.db.Where("status = 'ACTIVE'").Order("created_at ASC").First(&org).Error; err != nil {
			_ = h.db.Order("created_at ASC").First(&org).Error
		}
	}

	status := "ACTIVE"
	if strings.ToUpper(strings.TrimSpace(req.Status)) == "INACTIVE" {
		status = "INACTIVE"
	}

	venueID := uuid.New().String()
	now := time.Now()
	venue := model.Venue{
		ID:          venueID,
		TenantID:    org.TenantID,
		OrganizerID: org.ID,
		Name:        req.Name,
		Address:     req.Address,
		City:            req.City,
		Capacity:        req.Capacity,
		RentalStartDate: req.RentalStartDate,
		RentalEndDate:   req.RentalEndDate,
		OpeningTime:     req.OpeningTime,
		ClosingTime:     req.ClosingTime,
		Latitude:        req.Latitude,
		Longitude:       req.Longitude,
		Status:          status,
		CreatedAt:       now,
		UpdatedAt:       now,
	}

	if err := h.db.Create(&venue).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal menyimpan venue baru: "+err.Error())
		return
	}

	_ = h.db.Preload("Organizer").Preload("Organizer.User").First(&venue, "id = ?", venueID)

	h.recordAuditLog(c, "VENUE_CREATED", "VENUE", &venueID,
		fmt.Sprintf("Super Admin menambahkan master venue baru: %s di kota %s (Kapasitas: %d)", venue.Name, venue.City, venue.Capacity))

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"message": fmt.Sprintf("Venue '%s' berhasil ditambahkan.", venue.Name),
		"data":    venue,
	})
}

// GetVenue returns a single venue detail for Super Admin.
// GET /admin/venues/:id
func (h *AdminHandler) GetVenue(c *gin.Context) {
	id := c.Param("id")

	var venue model.Venue
	if err := h.db.Preload("Organizer").Preload("Organizer.User").Where("id = ?", id).First(&venue).Error; err != nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Venue tidak ditemukan.")
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    venue,
	})
}

// UpdateVenue allows Super Admin to update venue details.
// PATCH /admin/venues/:id
func (h *AdminHandler) UpdateVenue(c *gin.Context) {
	id := c.Param("id")

	var req UpdateVenueAdminRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", "Data update venue tidak valid: "+err.Error())
		return
	}

	var venue model.Venue
	if err := h.db.Where("id = ?", id).First(&venue).Error; err != nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Venue tidak ditemukan.")
		return
	}

	if req.OrganizerID != nil && *req.OrganizerID != "" && *req.OrganizerID != venue.OrganizerID {
		var org model.Organizer
		if err := h.db.Where("id = ?", *req.OrganizerID).First(&org).Error; err != nil {
			h.respondError(c, http.StatusBadRequest, "ORGANIZER_NOT_FOUND", "Organizer yang dipilih tidak ditemukan.")
			return
		}
		venue.OrganizerID = org.ID
		venue.TenantID = org.TenantID
	}

	if req.Name != nil {
		trimmed := strings.TrimSpace(*req.Name)
		if trimmed != "" {
			venue.Name = trimmed
		}
	}
	if req.Address != nil {
		trimmed := strings.TrimSpace(*req.Address)
		if trimmed != "" {
			venue.Address = trimmed
		}
	}
	if req.City != nil {
		trimmed := strings.TrimSpace(*req.City)
		if trimmed != "" {
			venue.City = trimmed
		}
	}
	if req.Capacity != nil && *req.Capacity > 0 {
		venue.Capacity = *req.Capacity
	}
	if req.RentalStartDate != nil {
		venue.RentalStartDate = req.RentalStartDate
	}
	if req.RentalEndDate != nil {
		venue.RentalEndDate = req.RentalEndDate
	}
	if req.OpeningTime != nil {
		venue.OpeningTime = req.OpeningTime
	}
	if req.ClosingTime != nil {
		venue.ClosingTime = req.ClosingTime
	}
	if req.Latitude != nil {
		venue.Latitude = req.Latitude
	}
	if req.Longitude != nil {
		venue.Longitude = req.Longitude
	}
	if req.Status != nil {
		statusVal := strings.ToUpper(strings.TrimSpace(*req.Status))
		if statusVal == "ACTIVE" || statusVal == "INACTIVE" {
			venue.Status = statusVal
		}
	}

	venue.UpdatedAt = time.Now()
	if err := h.db.Save(&venue).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal memperbarui data venue: "+err.Error())
		return
	}

	_ = h.db.Preload("Organizer").Preload("Organizer.User").First(&venue, "id = ?", id)

	h.recordAuditLog(c, "VENUE_UPDATED", "VENUE", &id,
		fmt.Sprintf("Super Admin memperbarui data venue: %s (%s)", venue.Name, venue.City))

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": fmt.Sprintf("Venue '%s' berhasil diperbarui.", venue.Name),
		"data":    venue,
	})
}

// UpdateVenueStatus allows Super Admin to toggle or update a venue's status.
// PATCH /admin/venues/:id/status
func (h *AdminHandler) UpdateVenueStatus(c *gin.Context) {
	id := c.Param("id")

	var req struct {
		Status string `json:"status" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", "Field status diperlukan (ACTIVE atau INACTIVE).")
		return
	}

	req.Status = strings.ToUpper(strings.TrimSpace(req.Status))
	if req.Status != "ACTIVE" && req.Status != "INACTIVE" {
		h.respondError(c, http.StatusBadRequest, "INVALID_STATUS", "Status harus bernilai ACTIVE atau INACTIVE.")
		return
	}

	var venue model.Venue
	if err := h.db.Where("id = ?", id).First(&venue).Error; err != nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Venue tidak ditemukan.")
		return
	}

	venue.Status = req.Status
	venue.UpdatedAt = time.Now()
	if err := h.db.Save(&venue).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal memperbarui status venue: "+err.Error())
		return
	}

	h.recordAuditLog(c, "VENUE_STATUS_UPDATED", "VENUE", &id,
		fmt.Sprintf("Super Admin mengubah status venue %s (%s) menjadi %s", venue.Name, venue.City, req.Status))

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": fmt.Sprintf("Status venue '%s' berhasil diubah menjadi %s.", venue.Name, req.Status),
		"data":    venue,
	})
}

// DeleteVenue allows Super Admin to delete a venue.
// DELETE /admin/venues/:id
func (h *AdminHandler) DeleteVenue(c *gin.Context) {
	id := c.Param("id")

	var venue model.Venue
	if err := h.db.Where("id = ?", id).First(&venue).Error; err != nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Venue tidak ditemukan.")
		return
	}

	// Check if active events are currently scheduled at this venue
	var activeEventCount int64
	h.db.Model(&model.Event{}).Where("venue_id = ? AND status IN (?, ?)", id, model.EventStatusPublished, model.EventStatusDraft).Count(&activeEventCount)
	if activeEventCount > 0 {
		h.respondError(c, http.StatusBadRequest, "VENUE_IN_USE",
			fmt.Sprintf("Venue tidak dapat dihapus karena masih digunakan oleh %d event aktif. Batalkan atau ubah lokasi event terlebih dahulu.", activeEventCount))
		return
	}

	// Clean up historical references: unlink venue from past/cancelled events
	if err := h.db.Model(&model.Event{}).Where("venue_id = ?", id).Update("venue_id", nil).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal melepaskan referensi event: "+err.Error())
		return
	}

	// Clean up related devices, gates, and seat_maps before deleting venue
	h.db.Exec("DELETE FROM gate_devices WHERE venue_id = ?", id)
	h.db.Exec("DELETE FROM gates WHERE venue_id = ?", id)
	h.db.Exec("DELETE FROM seat_maps WHERE venue_id = ?", id)

	if err := h.db.Delete(&venue).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal menghapus venue: "+err.Error())
		return
	}

	h.recordAuditLog(c, "VENUE_DELETED", "VENUE", &id,
		fmt.Sprintf("Super Admin menghapus venue: %s (%s)", venue.Name, venue.City))

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": fmt.Sprintf("Venue '%s' berhasil dihapus.", venue.Name),
	})
}

// ListSubscriptions returns a paginated list of all platform subscriptions.
// GET /admin/subscriptions
func (h *AdminHandler) ListSubscriptions(c *gin.Context) {
	h.reconcileMissingSubscriptions()
	page, limit := parsePage(c)
	statusFilter := strings.TrimSpace(c.Query("status"))
	typeFilter := strings.TrimSpace(c.Query("accountType"))
	search := strings.TrimSpace(c.Query("search"))

	var subs []model.Subscription
	var total int64

	q := h.db.Model(&model.Subscription{}).
		Joins("JOIN users ON users.id = subscriptions.user_id AND users.deleted_at IS NULL").
		Preload("User").Preload("Tenant")

	if typeFilter != "" && typeFilter != "ALL" {
		q = q.Where("subscriptions.account_type = ?", typeFilter)
	}

	now := time.Now()
	if statusFilter != "" && statusFilter != "ALL" {
		if statusFilter == "EXPIRING_SOON" {
			in7Days := now.Add(7 * 24 * time.Hour)
			q = q.Where("subscriptions.status = ? AND subscriptions.end_date IS NOT NULL AND subscriptions.end_date >= ? AND subscriptions.end_date <= ?",
				model.SubscriptionStatusActive, now, in7Days)
		} else {
			q = q.Where("subscriptions.status = ?", statusFilter)
		}
	}

	if search != "" {
		searchPattern := "%" + search + "%"
		q = q.Where("users.name LIKE ? OR users.email LIKE ? OR subscriptions.plan LIKE ?", searchPattern, searchPattern, searchPattern)
	}

	if err := q.Count(&total).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	offset := (page - 1) * limit
	if err := q.Limit(limit).Offset(offset).Order("subscriptions.created_at DESC").Find(&subs).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    subs,
		"pagination": gin.H{
			"page":       page,
			"limit":      limit,
			"totalItems": total,
			"totalPages": calcTotalPages(total, limit),
		},
	})
}

// GetSubscription returns details of a single subscription.
// GET /admin/subscriptions/:id
func (h *AdminHandler) GetSubscription(c *gin.Context) {
	id := c.Param("id")
	var sub model.Subscription
	if err := h.db.Preload("User").Preload("Tenant").Where("id = ?", id).First(&sub).Error; err != nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Subscription tidak ditemukan.")
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    sub,
	})
}

// UpdateSubscriptionRequest defines fields for subscription renewal or modification.
type UpdateSubscriptionRequest struct {
	StartDate        *time.Time `json:"startDate"`
	EndDate          *time.Time `json:"endDate"`
	ContractDuration *string    `json:"contractDuration"`
	ContractFile     *string    `json:"contractFile"`
	Plan                  *string    `json:"plan"`
	BarcodeType           *string    `json:"barcodeType"`
	AllowCustomCategories *bool      `json:"allowCustomCategories"`
	Status                *string    `json:"status"` // ACTIVE, EXPIRED, INACTIVE
}

// UpdateSubscription updates or renews an existing subscription and handles account status sync.
// PATCH /admin/subscriptions/:id
func (h *AdminHandler) UpdateSubscription(c *gin.Context) {
	id := c.Param("id")
	var req UpdateSubscriptionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	var sub model.Subscription
	if err := h.db.Where("id = ?", id).First(&sub).Error; err != nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Subscription tidak ditemukan.")
		return
	}

	if req.StartDate != nil {
		sub.StartDate = req.StartDate
	}
	if req.EndDate != nil {
		sub.EndDate = req.EndDate
	}
	if req.ContractDuration != nil && *req.ContractDuration != "" {
		sub.ContractDuration = req.ContractDuration
	}
	if req.ContractFile != nil && *req.ContractFile != "" {
		sub.ContractFile = req.ContractFile
		h.recordAuditLog(c, "CONTRACT_UPLOADED", "CONTRACT", &sub.ID, "File kontrak baru diunggah pada perpanjangan subscription")
	}
	if req.Plan != nil && *req.Plan != "" {
		sub.Plan = *req.Plan
	}
	if req.BarcodeType != nil && *req.BarcodeType != "" {
		sub.BarcodeType = strings.ToUpper(strings.TrimSpace(*req.BarcodeType))
	}
	if req.AllowCustomCategories != nil {
		sub.AllowCustomCategories = *req.AllowCustomCategories
	}

	// Handle status renewal & account reconciliation
	newStatus := sub.Status
	if req.Status != nil && *req.Status != "" {
		newStatus = *req.Status
	} else if sub.EndDate != nil {
		if sub.EndDate.After(time.Now()) {
			newStatus = model.SubscriptionStatusActive
		} else {
			newStatus = model.SubscriptionStatusExpired
		}
	}
	sub.Status = newStatus

	if err := h.db.Save(&sub).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal memperbarui subscription: "+err.Error())
		return
	}

	// Sync User and Entity status
	if sub.UserID != nil {
		var userStatus string
		var entityStatus string
		if newStatus == model.SubscriptionStatusActive {
			userStatus = model.StatusActive
			entityStatus = "ACTIVE"
		} else {
			userStatus = model.StatusInactive
			entityStatus = "INACTIVE"
		}

		_ = h.db.Model(&model.User{}).Where("id = ?", *sub.UserID).Update("status", userStatus).Error

		switch sub.AccountType {
		case "ORGANIZER":
			_ = h.db.Model(&model.Organizer{}).Where("user_id = ?", *sub.UserID).Update("status", entityStatus).Error
		case "VENDOR":
			_ = h.db.Model(&model.Vendor{}).Where("owner_id = ?", *sub.UserID).Update("status", entityStatus).Error
		}
	}

	h.recordAuditLog(c, "SUBSCRIPTION_UPDATED", "SUBSCRIPTION", &sub.ID,
		fmt.Sprintf("Super Admin memperbarui subscription (%s) status menjadi %s", sub.ID, sub.Status))

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    sub,
		"message": "Subscription berhasil diperbarui!",
	})
}

// UploadContractFile handles uploading PDF or document contract files.
// POST /admin/contracts/upload
func (h *AdminHandler) UploadContractFile(c *gin.Context) {
	file, header, err := c.Request.FormFile("file")
	if err != nil {
		h.respondError(c, http.StatusBadRequest, "FILE_REQUIRED", "File kontrak wajib diunggah.")
		return
	}
	defer file.Close()

	ext := strings.ToLower(filepath.Ext(header.Filename))
	allowed := map[string]bool{
		".pdf":  true,
		".doc":  true,
		".docx": true,
		".png":  true,
		".jpg":  true,
		".jpeg": true,
	}
	if !allowed[ext] {
		h.respondError(c, http.StatusBadRequest, "INVALID_FILE_TYPE", "Format file tidak didukung. Harap unggah PDF, Word, atau gambar dokumen.")
		return
	}

	uploadDir := "./uploads/contracts"
	if err := os.MkdirAll(uploadDir, 0755); err != nil {
		h.respondError(c, http.StatusInternalServerError, "STORAGE_ERROR", "Gagal menyiapkan direktori penyimpanan.")
		return
	}

	cleanFileName := strings.ReplaceAll(filepath.Base(header.Filename), " ", "_")
	uniqueName := fmt.Sprintf("%s_%s", uuid.New().String()[:8], cleanFileName)
	dstPath := filepath.Join(uploadDir, uniqueName)

	out, err := os.Create(dstPath)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "STORAGE_ERROR", "Gagal menyimpan file: "+err.Error())
		return
	}
	defer out.Close()

	if _, err := io.Copy(out, file); err != nil {
		h.respondError(c, http.StatusInternalServerError, "STORAGE_ERROR", "Gagal menulis file: "+err.Error())
		return
	}

	fileURL := "/uploads/contracts/" + uniqueName
	h.recordAuditLog(c, "CONTRACT_UPLOADED", "CONTRACT", nil, fmt.Sprintf("File kontrak %s diunggah ke platform", header.Filename))

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"fileUrl":  fileURL,
			"fileName": header.Filename,
		},
		"message": "File kontrak berhasil diunggah.",
	})
}

// ListAuditLogs returns a paginated list of audit log entries.
// GET /admin/audit-logs
func (h *AdminHandler) ListAuditLogs(c *gin.Context) {
	page, limit := parsePage(c)
	actionFilter := strings.TrimSpace(c.Query("action"))

	var logs []model.AuditLog
	var total int64

	q := h.db.Model(&model.AuditLog{}).Preload("User")

	if actionFilter != "" && actionFilter != "ALL" {
		q = q.Where("action = ?", actionFilter)
	}

	if err := q.Count(&total).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	offset := (page - 1) * limit
	if err := q.Limit(limit).Offset(offset).Order("created_at DESC").Find(&logs).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    logs,
		"pagination": gin.H{
			"page":       page,
			"limit":      limit,
			"totalItems": total,
			"totalPages": calcTotalPages(total, limit),
		},
	})
}

// SystemHealth returns platform health metrics and service connectivity.
// GET /admin/system/health
func (h *AdminHandler) SystemHealth(c *gin.Context) {
	var tenantCount int64
	var userCount int64
	var eventCount int64
	var venueCount int64
	var ticketCount int64
	var orderCount int64
	var posOrderCount int64
	var pendingPayoutCount int64

	h.db.Model(&model.Tenant{}).Count(&tenantCount)
	h.db.Model(&model.User{}).Where("deleted_at IS NULL").Count(&userCount)
	h.db.Model(&model.Event{}).Where("deleted_at IS NULL").Count(&eventCount)
	h.db.Model(&model.Venue{}).Count(&venueCount)
	h.db.Model(&model.Ticket{}).Count(&ticketCount)
	h.db.Model(&model.Order{}).Count(&orderCount)
	h.db.Model(&model.PosOrder{}).Count(&posOrderCount)
	h.db.Model(&model.EventPayout{}).Where("status = ?", model.PayoutStatusPending).Count(&pendingPayoutCount)

	// Probe DB connectivity & latency
	sqlDB, err := h.db.DB()
	dbStatus := "HEALTHY"
	var dbLatencyMs int64
	var dbOpenConns, dbInUseConns, dbIdleConns, dbMaxOpenConns int
	if err != nil {
		dbStatus = "DEGRADED"
	} else {
		pingStart := time.Now()
		if pingErr := sqlDB.Ping(); pingErr != nil {
			dbStatus = "DEGRADED"
		}
		dbLatencyMs = time.Since(pingStart).Milliseconds()
		stats := sqlDB.Stats()
		dbOpenConns = stats.OpenConnections
		dbInUseConns = stats.InUse
		dbIdleConns = stats.Idle
		dbMaxOpenConns = stats.MaxOpenConnections
	}

	// Check uploads storage & measure disk usage
	storageStatus := "HEALTHY"
	if _, err := os.Stat("./uploads"); err != nil {
		if err := os.MkdirAll("./uploads/contracts", 0755); err != nil {
			storageStatus = "DEGRADED"
		}
	}
	var uploadsFiles int64
	var uploadsBytes int64
	if storageStatus == "HEALTHY" {
		_ = filepath.WalkDir("./uploads", func(path string, d fs.DirEntry, walkErr error) error {
			if walkErr != nil || d == nil || d.IsDir() {
				return nil
			}
			uploadsFiles++
			if info, infoErr := d.Info(); infoErr == nil {
				uploadsBytes += info.Size()
			}
			return nil
		})
	}

	overallStatus := "HEALTHY"
	if dbStatus != "HEALTHY" || storageStatus != "HEALTHY" {
		overallStatus = "DEGRADED"
	}

	var memStats runtime.MemStats
	runtime.ReadMemStats(&memStats)
	memoryAllocMB := math.Round((float64(memStats.Alloc)/1024/1024)*10) / 10
	uptimeDuration := time.Since(serverStartedAt).Round(time.Second).String()

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"status":         overallStatus,
			"api":            "HEALTHY",
			"database":       dbStatus,
			"storage":        storageStatus,
			"tenants":        tenantCount,
			"users":          userCount,
			"events":         eventCount,
			"venues":         venueCount,
			"tickets":        ticketCount,
			"orders":         orderCount,
			"posOrders":      posOrderCount,
			"payoutsPending": pendingPayoutCount,
			"dbLatencyMs":    dbLatencyMs,
			"dbOpenConns":    dbOpenConns,
			"dbInUseConns":   dbInUseConns,
			"dbIdleConns":    dbIdleConns,
			"dbMaxOpenConns": dbMaxOpenConns,
			"uploadsFiles":   uploadsFiles,
			"uploadsSizeKB":  uploadsBytes / 1024,
			"goVersion":      runtime.Version(),
			"goroutines":     runtime.NumGoroutine(),
			"memoryAllocMB":  memoryAllocMB,
			"uptime":         "Operational",
			"uptimeDuration": uptimeDuration,
			"checkedAt":      time.Now().Format(time.RFC3339),
		},
	})
}

// ListEventsForReview returns events awaiting superadmin review or all events with status filter.
// GET /admin/events
func (h *AdminHandler) ListEventsForReview(c *gin.Context) {
	statusFilter := c.DefaultQuery("status", model.EventStatusPendingReview)
	var events []model.Event
	q := h.db.Model(&model.Event{}).
		Select("events.*").
		Joins("JOIN organizers ON organizers.id = events.organizer_id").
		Joins("JOIN users ON users.id = organizers.user_id AND users.deleted_at IS NULL").
		Preload("Venue").Preload("Organizer").Preload("Organizer.User")
	if statusFilter == "PENDING_REVIEW" {
		q = q.Where("events.status = ? OR events.admin_review_checklist LIKE ?", model.EventStatusPendingReview, "%PENDING%")
	} else if statusFilter != "ALL" {
		q = q.Where("events.status = ?", statusFilter)
	}
	if err := q.Order("events.updated_at DESC").Find(&events).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	type EventReviewItem struct {
		model.Event
		TicketsCount   int64 `json:"ticketsCount"`
		SchedulesCount int64 `json:"schedulesCount"`
		GatesCount     int64 `json:"gatesCount"`
	}

	responseItems := make([]EventReviewItem, 0, len(events))
	for _, ev := range events {
		var tCount, sCount, gCount int64
		h.db.Model(&model.TicketCategory{}).Where("event_id = ?", ev.ID).Count(&tCount)
		h.db.Model(&model.EventSchedule{}).Where("event_id = ?", ev.ID).Count(&sCount)
		h.db.Model(&model.Gate{}).Where("event_id = ?", ev.ID).Count(&gCount)
		responseItems = append(responseItems, EventReviewItem{
			Event:          ev,
			TicketsCount:   tCount,
			SchedulesCount: sCount,
			GatesCount:     gCount,
		})
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    responseItems,
	})
}

// GetEventDetails returns full event details for Super Admin review.
// GET /admin/events/:id
func (h *AdminHandler) GetEventDetails(c *gin.Context) {
	id := c.Param("id")
	var event model.Event
	if err := h.db.Preload("Venue").Preload("Organizer").Preload("Organizer.User").Where("id = ?", id).First(&event).Error; err != nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Event tidak ditemukan.")
		return
	}

	var tickets []model.TicketCategory
	h.db.Where("event_id = ?", event.ID).Find(&tickets)

	var schedules []model.EventSchedule
	h.db.Where("event_id = ?", event.ID).Find(&schedules)

	var gates []model.Gate
	h.db.Where("event_id = ?", event.ID).Find(&gates)

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"event":     event,
			"tickets":   tickets,
			"schedules": schedules,
			"gates":     gates,
		},
	})
}

// AdminReviewRequest contains verification checklist for approving an event.
type AdminReviewRequest struct {
	Checklist []string `json:"checklist"`
	Notes     string   `json:"notes"`
}

// ApproveEvent approves the event and publishes it to the platform.
// POST /admin/events/:id/approve
func (h *AdminHandler) ApproveEvent(c *gin.Context) {
	id := c.Param("id")
	var req AdminReviewRequest
	_ = c.ShouldBindJSON(&req)

	var event model.Event
	if err := h.db.Where("id = ?", id).First(&event).Error; err != nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Event tidak ditemukan.")
		return
	}

	event.Status = model.EventStatusPublished
	checklistJSON, _ := json.Marshal(req.Checklist)
	if len(req.Checklist) == 0 {
		checklistJSON = []byte(`["VERIFIED_BY_ADMIN"]`)
	}
	checklistStr := string(checklistJSON)
	event.AdminReviewChecklist = &checklistStr

	if err := h.db.Model(&model.Event{}).Where("id = ?", id).Updates(map[string]interface{}{
		"status":                 model.EventStatusPublished,
		"admin_review_checklist": checklistStr,
	}).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	h.recordAuditLog(c, "EVENT_REVIEWED", "EVENT", &event.ID, fmt.Sprintf("Event '%s' disetujui dan dipublikasikan oleh Super Admin", event.Title))

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    event,
		"message": "Event berhasil disetujui dan dipublikasikan!",
	})
}

// RejectEventRequest contains rejection reason.
type RejectEventRequest struct {
	Reason string `json:"reason" binding:"required"`
}

// RejectEvent rejects the event and sets status back to DRAFT for organizer edits.
// POST /admin/events/:id/reject
func (h *AdminHandler) RejectEvent(c *gin.Context) {
	id := c.Param("id")
	var req RejectEventRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "REASON_REQUIRED", "Alasan penolakan event wajib diisi.")
		return
	}

	var event model.Event
	if err := h.db.Where("id = ?", id).First(&event).Error; err != nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Event tidak ditemukan.")
		return
	}

	event.Status = model.EventStatusDraft
	noteJSON, _ := json.Marshal(map[string]string{
		"status":   "REJECTED",
		"reason":   req.Reason,
		"rejected": time.Now().Format(time.RFC3339),
	})
	noteStr := string(noteJSON)
	event.AdminReviewChecklist = &noteStr

	if err := h.db.Model(&model.Event{}).Where("id = ?", id).Updates(map[string]interface{}{
		"status":                 model.EventStatusDraft,
		"admin_review_checklist": noteStr,
	}).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	h.recordAuditLog(c, "EVENT_REVIEWED", "EVENT", &event.ID, fmt.Sprintf("Event '%s' ditolak oleh Super Admin: %s", event.Title, req.Reason))

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    event,
		"message": "Event telah ditolak dan dikembalikan ke status Draft untuk diperbaiki oleh Organizer.",
	})
}

// ReviewAndPublishEvent verifies checklist and transitions event to PUBLISHED (legacy endpoint compatibility).
// POST /admin/events/:id/publish
func (h *AdminHandler) ReviewAndPublishEvent(c *gin.Context) {
	h.ApproveEvent(c)
}

// ListPromotions lists events with submitted promotional materials.
// GET /admin/promotions
func (h *AdminHandler) ListPromotions(c *gin.Context) {
	var events []model.Event
	if err := h.db.Model(&model.Event{}).
		Select("events.*").
		Joins("JOIN organizers ON organizers.id = events.organizer_id").
		Joins("JOIN users ON users.id = organizers.user_id AND users.deleted_at IS NULL").
		Preload("Venue").Preload("Organizer").Preload("Organizer.User").
		Where("events.promotion_status != ? AND events.status != ?", model.PromotionStatusNone, model.EventStatusCancelled).
		Order("events.updated_at DESC").Find(&events).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    events,
	})
}

// ApprovePromotion approves a promotion request for an event.
// POST /admin/promotions/:id/approve
func (h *AdminHandler) ApprovePromotion(c *gin.Context) {
	id := c.Param("id")
	var event model.Event
	if err := h.db.Where("id = ?", id).First(&event).Error; err != nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Event tidak ditemukan.")
		return
	}

	event.PromotionStatus = model.PromotionStatusApproved
	if err := h.db.Save(&event).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	h.recordAuditLog(c, "PROMOTION_REVIEWED", "PROMOTION", &event.ID, fmt.Sprintf("Pengajuan promosi event '%s' disetujui oleh Super Admin", event.Title))

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    event,
		"message": "Pengajuan promosi event berhasil disetujui!",
	})
}

// RejectPromotion rejects a promotion request for an event.
// POST /admin/promotions/:id/reject
func (h *AdminHandler) RejectPromotion(c *gin.Context) {
	id := c.Param("id")
	var req struct {
		Reason string `json:"reason"`
	}
	_ = c.ShouldBindJSON(&req)

	var event model.Event
	if err := h.db.Where("id = ?", id).First(&event).Error; err != nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Event tidak ditemukan.")
		return
	}

	event.PromotionStatus = model.PromotionStatusRejected
	if err := h.db.Save(&event).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	h.recordAuditLog(c, "PROMOTION_REVIEWED", "PROMOTION", &event.ID, fmt.Sprintf("Pengajuan promosi event '%s' ditolak oleh Super Admin", event.Title))

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    event,
		"message": "Pengajuan promosi event telah ditolak.",
	})
}

// =========================================================================
// SUPER ADMIN USER MANAGEMENT CRUD (VISITOR, ORGANIZER, GATE_STAFF, VENDOR, SUPER_ADMIN)
// =========================================================================

// parseFlexibleDate safely parses date strings with multiple standard formats.
func parseFlexibleDate(s *string) *time.Time {
	if s == nil || strings.TrimSpace(*s) == "" {
		return nil
	}
	str := strings.TrimSpace(*s)
	formats := []string{
		time.RFC3339,
		"2006-01-02T15:04:05.000Z07:00",
		"2006-01-02T15:04:05Z07:00",
		"2006-01-02T15:04:05.000Z",
		"2006-01-02T15:04:05Z",
		"2006-01-02 15:04:05",
		"2006-01-02T15:04:05",
		"2006-01-02",
	}
	for _, f := range formats {
		if t, err := time.Parse(f, str); err == nil {
			return &t
		}
	}
	return nil
}

// CreateUserRequest defines body for creating any user by Super Admin.
type CreateUserRequest struct {
	Name                 string  `json:"name" binding:"required"`
	Email                string  `json:"email" binding:"required,email"`
	Phone                *string `json:"phone"`
	Password             string  `json:"password" binding:"required,min=6"`
	Role                 string  `json:"role" binding:"required"`
	Status               *string `json:"status"`
	AccessCode           *string `json:"accessCode"`
	SubscriptionPlan     *string `json:"subscriptionPlan"`
	SubscriptionDuration *string `json:"subscriptionDuration"`
	BarcodeType          *string `json:"barcodeType"`
	AllowCustomCategories *bool    `json:"allowCustomCategories"`
	AllowedCategories    []string `json:"allowedCategories"`
	StartDate            *string  `json:"startDate"`
	EndDate              *string  `json:"endDate"`
	ContractFile         *string  `json:"contractFile"`
}

// UpdateUserRequest defines body for editing user details or status.
type UpdateUserRequest struct {
	Name                 *string `json:"name"`
	Email                *string `json:"email"`
	Phone                *string `json:"phone"`
	Password             *string `json:"password"`
	Role                 *string `json:"role"`
	Status               *string `json:"status"`
	AccessCode           *string `json:"accessCode"`
	SubscriptionPlan     *string `json:"subscriptionPlan"`
	SubscriptionDuration *string `json:"subscriptionDuration"`
	BarcodeType          *string `json:"barcodeType"`
	AllowCustomCategories *bool    `json:"allowCustomCategories"`
	AllowedCategories    []string `json:"allowedCategories"`
	StartDate            *string  `json:"startDate"`
	EndDate              *string  `json:"endDate"`
	ContractFile         *string  `json:"contractFile"`
}

// UserWithSubscriptionDTO holds user info combined with latest subscription.
type UserWithSubscriptionDTO struct {
	model.User
	Subscription *model.Subscription `json:"subscription,omitempty"`
}

// ListUsers lists all registered users with pagination, role filter, status filter, and keyword search.
// Super Admin excludes internal operational roles (GATE_STAFF and CASHIER).
// GET /admin/users
func (h *AdminHandler) ListUsers(c *gin.Context) {
	page, limit := parsePage(c)
	search := strings.TrimSpace(c.Query("search"))
	role := strings.TrimSpace(c.Query("role"))
	status := strings.TrimSpace(c.Query("status"))

	var users []model.User
	var total int64

	q := h.db.Model(&model.User{})

	// Exclude internal operational roles: GATE_STAFF belongs to Organizer, CASHIER belongs to Vendor
	q = q.Where("role NOT IN (?, ?)", model.RoleGateStaff, model.RoleCashier)

	if search != "" {
		likeTerm := "%" + search + "%"
		q = q.Where("name LIKE ? OR email LIKE ? OR phone LIKE ?", likeTerm, likeTerm, likeTerm)
	}

	if role != "" && role != "ALL" {
		q = q.Where("role = ?", role)
	}

	if status == "DELETED" || status == "TRASH" {
		q = q.Where("deleted_at IS NOT NULL")
	} else if status != "" && status != "ALL" {
		q = q.Where("status = ? AND deleted_at IS NULL", status)
	} else if c.Query("includeDeleted") != "true" {
		q = q.Where("deleted_at IS NULL")
	}

	if err := q.Count(&total).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	offset := (page - 1) * limit
	if err := q.Limit(limit).Offset(offset).Order("created_at DESC").Find(&users).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	items := make([]UserWithSubscriptionDTO, 0, len(users))
	for _, u := range users {
		var sub model.Subscription
		errSub := h.db.Where("user_id = ?", u.ID).Order("created_at DESC").First(&sub).Error
		var subPtr *model.Subscription
		if errSub == nil {
			subPtr = &sub
		}
		items = append(items, UserWithSubscriptionDTO{
			User:         u,
			Subscription: subPtr,
		})
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    items,
		"pagination": gin.H{
			"page":       page,
			"limit":      limit,
			"totalItems": total,
			"totalPages": calcTotalPages(total, limit),
		},
	})
}

// CreateUser provisions any new user account with role assignment.
// POST /admin/users
func (h *AdminHandler) CreateUser(c *gin.Context) {
	var req CreateUserRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	// Super Admin protection: Cannot create SUPER_ADMIN via UI/API
	if req.Role == model.RoleSuperAdmin {
		h.respondError(c, http.StatusForbidden, "FORBIDDEN_ADMIN_CREATE", "Akun Super Admin tidak dapat dibuat melalui antarmuka atau API. Pembuatan akun admin hanya dapat dilakukan langsung melalui basis data.")
		return
	}

	// Gate Staff & Cashier separation: Handled internally by Organizer and Vendor
	if req.Role == model.RoleGateStaff || req.Role == model.RoleCashier {
		h.respondError(c, http.StatusBadRequest, "INVALID_ROLE", "Role Gate Staff dan Cashier dikelola secara internal oleh masing-masing Organizer dan Vendor.")
		return
	}

	// Validate role
	validRoles := map[string]bool{
		model.RoleVisitor:   true,
		model.RoleOrganizer: true,
		model.RoleVendor:    true,
	}
	if !validRoles[req.Role] {
		h.respondError(c, http.StatusBadRequest, "INVALID_ROLE", "Role yang dipilih tidak valid. Admin hanya dapat membuat akun VISITOR, ORGANIZER, atau VENDOR.")
		return
	}

	// Check if email already registered (exclude soft-deleted users)
	var existingCount int64
	h.db.Model(&model.User{}).Where("email = ? AND deleted_at IS NULL", req.Email).Count(&existingCount)
	if existingCount > 0 {
		h.respondError(c, http.StatusConflict, "EMAIL_EXISTS", "Alamat email sudah terdaftar.")
		return
	}

	// Purge any soft-deleted user with the same email to avoid unique constraint violation
	var oldDeletedGenericUser model.User
	if h.db.Where("email = ? AND deleted_at IS NOT NULL", req.Email).First(&oldDeletedGenericUser).Error == nil {
		_ = service.PermanentlyCascadeDeleteUser(h.db, oldDeletedGenericUser.ID)
	}

	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal mengenkripsi kata sandi.")
		return
	}

	userStatus := model.StatusActive
	if req.Status != nil && *req.Status != "" {
		userStatus = *req.Status
	}

	// Handle access code: assign requested code or automatically generate a random one
	var accessCode *string
	if req.AccessCode != nil && strings.TrimSpace(*req.AccessCode) != "" {
		code := strings.ToUpper(strings.TrimSpace(*req.AccessCode))
		accessCode = &code
	} else {
		code := generateRandomAccessCode()
		accessCode = &code
	}

	// Clean phone
	var phone *string
	if req.Phone != nil && strings.TrimSpace(*req.Phone) != "" {
		p := strings.TrimSpace(*req.Phone)
		phone = &p
	}

	newUser := model.User{
		ID:         uuid.New().String(),
		Name:       strings.TrimSpace(req.Name),
		Email:      strings.TrimSpace(req.Email),
		Password:   string(hashedPassword),
		Phone:      phone,
		Role:       req.Role,
		Provider:   "LOCAL",
		AccessCode: accessCode,
		Status:     userStatus,
		CreatedAt:  time.Now(),
		UpdatedAt:  time.Now(),
	}

	// Auto-provision Tenant & Entity for ORGANIZER role
	var createdTenant *model.Tenant
	switch req.Role {
	case model.RoleOrganizer:
		subdomainBase := strings.ToLower(strings.ReplaceAll(req.Name, " ", ""))
		if len(subdomainBase) > 20 {
			subdomainBase = subdomainBase[:20]
		}
		subdomain := fmt.Sprintf("%s-%s", subdomainBase, uuid.New().String()[:6])
		tenant := model.Tenant{
			ID:        uuid.New().String(),
			Name:      req.Name + " Org",
			Subdomain: subdomain,
			Status:    "ACTIVE",
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		}
		_ = h.db.Create(&tenant).Error
		createdTenant = &tenant
		newUser.TenantID = &tenant.ID
	case model.RoleVendor:
		var masterTenant model.Tenant
		if err := h.db.Order("created_at ASC").First(&masterTenant).Error; err == nil && masterTenant.ID != "" {
			newUser.TenantID = &masterTenant.ID
		}
	}

	if err := h.db.Create(&newUser).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal membuat pengguna: "+err.Error())
		return
	}

	// Create linked Organizer or Vendor and initial Subscription
	now := time.Now()
	rawPlan := ""
	if req.SubscriptionPlan != nil {
		rawPlan = *req.SubscriptionPlan
	}
	plan, planModel := h.resolvePlanAndModel(rawPlan, req.Role)

	dur := "1 Month"
	if req.SubscriptionDuration != nil && *req.SubscriptionDuration != "" {
		dur = strings.TrimSpace(*req.SubscriptionDuration)
	}

	startDate := parseFlexibleDate(req.StartDate)
	if startDate == nil {
		startDate = &now
	}
	endDate := parseFlexibleDate(req.EndDate)
	if endDate == nil {
		var days int
		switch dur {
		case "1 Month", "1 Bulan":
			days = 30
		case "3 Months", "3 Bulan":
			days = 90
		case "6 Months", "6 Bulan":
			days = 180
		case "12 Months", "12 Bulan", "1 Year", "1 Tahun":
			days = 365
		default:
			days = 30
		}
		calcEnd := startDate.AddDate(0, 0, days)
		endDate = &calcEnd
	}

	subStatus := model.SubscriptionStatusActive
	if endDate != nil && endDate.Before(now) {
		subStatus = model.SubscriptionStatusExpired
	}

	barcodeType := "ALL"
	if planModel != nil && planModel.AllowedBarcodeType != "" {
		barcodeType = planModel.AllowedBarcodeType
	} else if req.BarcodeType != nil && strings.TrimSpace(*req.BarcodeType) != "" {
		barcodeType = strings.ToUpper(strings.TrimSpace(*req.BarcodeType))
	}

	allowCustomCategories := true
	if req.AllowCustomCategories != nil {
		allowCustomCategories = *req.AllowCustomCategories
	} else if planModel != nil {
		allowCustomCategories = planModel.AllowCustomCategories
	}

	allowedCategories := "CONCERT,CULINARY,WORKSHOP,EXHIBITION,SPORTS"
	if req.Role == model.RoleVendor {
		allowedCategories = "FOOD,BEVERAGE,FASHION,MERCHANDISE,ELECTRONICS,SERVICES,OTHER"
	}
	if planModel != nil && planModel.AllowedCategories != "" {
		allowedCategories = planModel.AllowedCategories
	} else if req.AllowedCategories != nil && len(req.AllowedCategories) > 0 {
		allowedCategories = strings.Join(req.AllowedCategories, ",")
	}

	if req.Role == model.RoleOrganizer && createdTenant != nil {
		organizer := model.Organizer{
			ID:          uuid.New().String(),
			TenantID:    createdTenant.ID,
			UserID:      newUser.ID,
			CompanyName: newUser.Name,
			Phone:       newUser.Phone,
			Status:      "ACTIVE",
			CreatedAt:   now,
			UpdatedAt:   now,
		}
		_ = h.db.Create(&organizer).Error

		_ = h.db.Create(&model.Subscription{
			ID:                    uuid.New().String(),
			TenantID:              &createdTenant.ID,
			UserID:                &newUser.ID,
			AccountType:           "ORGANIZER",
			Plan:                  plan,
			BarcodeType:           barcodeType,
			AllowCustomCategories: allowCustomCategories,
			AllowedCategories:     allowedCategories,
			ContractDuration:      &dur,
			StartDate:             startDate,
			EndDate:               endDate,
			ContractFile:          req.ContractFile,
			Status:                subStatus,
			CreatedAt:             now,
			UpdatedAt:             now,
		}).Error
	} else if req.Role == model.RoleVendor {
		var masterTenant model.Tenant
		_ = h.db.Order("created_at ASC").First(&masterTenant).Error
		var masterOrganizer model.Organizer
		_ = h.db.Order("created_at ASC").First(&masterOrganizer).Error
		var tid string
		if newUser.TenantID != nil && *newUser.TenantID != "" {
			tid = *newUser.TenantID
		} else if masterTenant.ID != "" {
			tid = masterTenant.ID
			newUser.TenantID = &masterTenant.ID
			_ = h.db.Model(&newUser).Update("tenant_id", masterTenant.ID).Error
		}

		if masterOrganizer.ID != "" && tid != "" {
			vendor := model.Vendor{
				ID:          uuid.New().String(),
				TenantID:    tid,
				OrganizerID: masterOrganizer.ID,
				OwnerID:     &newUser.ID,
				Name:        newUser.Name + " Store",
				Phone:       newUser.Phone,
				Email:       &newUser.Email,
				Type:        "FOOD",
				Status:      "ACTIVE",
				CreatedAt:   now,
				UpdatedAt:   now,
			}
			_ = h.db.Create(&vendor).Error
		}

		_ = h.db.Create(&model.Subscription{
			ID:                    uuid.New().String(),
			TenantID:              newUser.TenantID,
			UserID:                &newUser.ID,
			AccountType:           "VENDOR",
			Plan:                  plan,
			BarcodeType:           barcodeType,
			AllowCustomCategories: allowCustomCategories,
			AllowedCategories:     allowedCategories,
			ContractDuration:      &dur,
			StartDate:             startDate,
			EndDate:          endDate,
			ContractFile:     req.ContractFile,
			Status:           subStatus,
			CreatedAt:        now,
			UpdatedAt:        now,
		}).Error
	}

	h.recordAuditLog(c, "USER_CREATED", "USER", &newUser.ID,
		fmt.Sprintf("Super Admin membuat pengguna baru: %s (%s, role: %s)", newUser.Name, newUser.Email, newUser.Role))

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data":    newUser,
		"message": "Pengguna baru berhasil ditambahkan!",
	})
}

// GetUser returns single user details.
// GET /admin/users/:id
func (h *AdminHandler) GetUser(c *gin.Context) {
	id := c.Param("id")
	var user model.User
	if err := h.db.Where("id = ?", id).First(&user).Error; err != nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Pengguna tidak ditemukan.")
		return
	}

	var sub model.Subscription
	errSub := h.db.Where("user_id = ?", user.ID).Order("created_at DESC").First(&sub).Error
	var subPtr *model.Subscription
	if errSub == nil {
		subPtr = &sub
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": UserWithSubscriptionDTO{
			User:         user,
			Subscription: subPtr,
		},
	})
}

// UpdateUser modifies user details, role, status, or optional password.
// PATCH /admin/users/:id
func (h *AdminHandler) UpdateUser(c *gin.Context) {
	id := c.Param("id")
	var req UpdateUserRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	var user model.User
	if err := h.db.Where("id = ?", id).First(&user).Error; err != nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Pengguna tidak ditemukan.")
		return
	}

	// Super Admin protection: Admin accounts cannot be edited via UI/API
	if user.Role == model.RoleSuperAdmin {
		h.respondError(c, http.StatusForbidden, "FORBIDDEN_ADMIN_EDIT", "Akun Super Admin bersifat permanen dan tidak dapat diedit melalui antarmuka atau API. Perubahan hanya dapat dilakukan langsung melalui basis data.")
		return
	}

	// Role protection: Cannot promote any user to Super Admin via API
	if req.Role != nil && *req.Role == model.RoleSuperAdmin {
		h.respondError(c, http.StatusForbidden, "FORBIDDEN_ROLE_ASSIGN", "Role Super Admin tidak dapat diberikan melalui antarmuka atau API.")
		return
	}

	// Gate & Cashier separation: Cannot manage or switch to Gate/Cashier via platform admin
	if user.Role == model.RoleGateStaff || user.Role == model.RoleCashier {
		h.respondError(c, http.StatusForbidden, "FORBIDDEN_INTERNAL_ROLE", "Akun Gate Staff dan Cashier dikelola secara internal oleh masing-masing Organizer dan Vendor.")
		return
	}
	if req.Role != nil && (*req.Role == model.RoleGateStaff || *req.Role == model.RoleCashier) {
		h.respondError(c, http.StatusBadRequest, "INVALID_ROLE", "Role Gate Staff dan Cashier dikelola secara internal oleh masing-masing Organizer dan Vendor.")
		return
	}

	if req.Email != nil && *req.Email != user.Email {
		var existingCount int64
		h.db.Model(&model.User{}).Where("email = ? AND id != ?", *req.Email, id).Count(&existingCount)
		if existingCount > 0 {
			h.respondError(c, http.StatusConflict, "EMAIL_EXISTS", "Alamat email sudah digunakan oleh pengguna lain.")
			return
		}
		user.Email = *req.Email
	}

	if req.Name != nil && *req.Name != "" {
		user.Name = *req.Name
	}

	if req.Phone != nil {
		user.Phone = req.Phone
	}

	if req.Role != nil && *req.Role != "" {
		newRole := *req.Role
		if newRole != user.Role {
			// If transitioning to ORGANIZER, ensure Tenant & Organizer record exist
			switch newRole {
			case model.RoleOrganizer:
				if user.TenantID == nil || *user.TenantID == "" {
					subdomain := fmt.Sprintf("org-%s", uuid.New().String()[:6])
					tenant := model.Tenant{
						ID:        uuid.New().String(),
						Name:      user.Name + " Org",
						Subdomain: subdomain,
						Status:    "ACTIVE",
						CreatedAt: time.Now(),
						UpdatedAt: time.Now(),
					}
					_ = h.db.Create(&tenant).Error
					user.TenantID = &tenant.ID
				}
				var orgCount int64
				h.db.Model(&model.Organizer{}).Where("user_id = ?", user.ID).Count(&orgCount)
				if orgCount == 0 {
					tid := ""
					if user.TenantID != nil {
						tid = *user.TenantID
					}
					_ = h.db.Create(&model.Organizer{
						ID:          uuid.New().String(),
						TenantID:    tid,
						UserID:      user.ID,
						CompanyName: user.Name,
						Phone:       user.Phone,
						Status:      "ACTIVE",
						CreatedAt:   time.Now(),
						UpdatedAt:   time.Now(),
					}).Error
				}
			case model.RoleVendor:
				var venCount int64
				h.db.Model(&model.Vendor{}).Where("owner_id = ?", user.ID).Count(&venCount)
				if venCount == 0 {
					var masterTenant model.Tenant
					_ = h.db.Order("created_at ASC").First(&masterTenant).Error
					var masterOrganizer model.Organizer
					_ = h.db.Order("created_at ASC").First(&masterOrganizer).Error
					_ = h.db.Create(&model.Vendor{
						ID:          uuid.New().String(),
						TenantID:    masterTenant.ID,
						OrganizerID: masterOrganizer.ID,
						OwnerID:     &user.ID,
						Name:        user.Name + " Store",
						Phone:       user.Phone,
						Email:       &user.Email,
						Type:        "FOOD",
						Status:      "ACTIVE",
						CreatedAt:   time.Now(),
						UpdatedAt:   time.Now(),
					}).Error
				}
			}
		}
		user.Role = newRole
	}

	if req.AccessCode != nil {
		if strings.TrimSpace(*req.AccessCode) == "" {
			user.AccessCode = nil
		} else {
			code := strings.ToUpper(strings.TrimSpace(*req.AccessCode))
			user.AccessCode = &code
		}
	}

	if req.Status != nil && *req.Status != "" {
		user.Status = *req.Status
		entityStatus := "ACTIVE"
		subStatus := model.SubscriptionStatusActive
		if *req.Status != model.StatusActive {
			entityStatus = "INACTIVE"
			subStatus = model.SubscriptionStatusInactive
		}
		_ = h.db.Model(&model.Organizer{}).Where("user_id = ?", user.ID).Update("status", entityStatus).Error
		_ = h.db.Model(&model.Vendor{}).Where("owner_id = ?", user.ID).Update("status", entityStatus).Error
		_ = h.db.Model(&model.Subscription{}).Where("user_id = ?", user.ID).Update("status", subStatus).Error
	}

	if req.Password != nil {
		trimmedPw := strings.TrimSpace(*req.Password)
		if trimmedPw != "" {
			if len(trimmedPw) < 6 {
				h.respondError(c, http.StatusBadRequest, "INVALID_PASSWORD", "Kata sandi baru minimal 6 karakter.")
				return
			}
			hashed, err := bcrypt.GenerateFromPassword([]byte(trimmedPw), bcrypt.DefaultCost)
			if err != nil {
				h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal memproses kata sandi.")
				return
			}
			user.Password = string(hashed)
		}
	}

	user.UpdatedAt = time.Now()
	if err := h.db.Save(&user).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal menyimpan perubahan pengguna: "+err.Error())
		return
	}

	// Manage SaaS Subscription for Organizer or Vendor
	switch user.Role {
	case model.RoleOrganizer, model.RoleVendor:
		var sub model.Subscription
		errSub := h.db.Where("user_id = ?", user.ID).Order("created_at DESC").First(&sub).Error

		accountType := "ORGANIZER"
		if user.Role == model.RoleVendor {
			accountType = "VENDOR"
		}

		rawPlan := ""
		if req.SubscriptionPlan != nil && strings.TrimSpace(*req.SubscriptionPlan) != "" {
			rawPlan = strings.TrimSpace(*req.SubscriptionPlan)
		} else if errSub == nil && sub.Plan != "" {
			rawPlan = sub.Plan
		}
		plan, planModel := h.resolvePlanAndModel(rawPlan, accountType)

		dur := "1 Month"
		if req.SubscriptionDuration != nil && strings.TrimSpace(*req.SubscriptionDuration) != "" {
			dur = strings.TrimSpace(*req.SubscriptionDuration)
		} else if errSub == nil && sub.ContractDuration != nil && *sub.ContractDuration != "" {
			dur = *sub.ContractDuration
		}

		now := time.Now()
		startDate := parseFlexibleDate(req.StartDate)
		if startDate == nil {
			if errSub == nil && sub.StartDate != nil {
				startDate = sub.StartDate
			} else {
				startDate = &now
			}
		}

		endDate := parseFlexibleDate(req.EndDate)
		if endDate == nil {
			if errSub == nil && sub.EndDate != nil {
				endDate = sub.EndDate
			} else {
				var days int
				switch dur {
				case "1 Month", "1 Bulan":
					days = 30
				case "3 Months", "3 Bulan":
					days = 90
				case "6 Months", "6 Bulan":
					days = 180
				case "12 Months", "12 Bulan", "1 Year", "1 Tahun":
					days = 365
				default:
					days = 30
				}
				calcEnd := startDate.AddDate(0, 0, days)
				endDate = &calcEnd
			}
		}

		subStatus := model.SubscriptionStatusActive
		if user.Status != model.StatusActive {
			subStatus = model.SubscriptionStatusInactive
		} else if endDate != nil && endDate.Before(now) {
			subStatus = model.SubscriptionStatusExpired
		}

		barcodeType := "ALL"
		if planModel != nil && planModel.AllowedBarcodeType != "" {
			barcodeType = planModel.AllowedBarcodeType
		} else if req.BarcodeType != nil && strings.TrimSpace(*req.BarcodeType) != "" {
			barcodeType = strings.ToUpper(strings.TrimSpace(*req.BarcodeType))
		} else if errSub == nil && sub.BarcodeType != "" {
			barcodeType = sub.BarcodeType
		}

		allowCustomCategories := true
		if req.AllowCustomCategories != nil {
			allowCustomCategories = *req.AllowCustomCategories
		} else if planModel != nil {
			allowCustomCategories = planModel.AllowCustomCategories
		} else if errSub == nil {
			allowCustomCategories = sub.AllowCustomCategories
		}

		allowedCategories := ""
		if planModel != nil && planModel.AllowedCategories != "" {
			allowedCategories = planModel.AllowedCategories
		} else if req.AllowedCategories != nil && len(req.AllowedCategories) > 0 {
			allowedCategories = strings.Join(req.AllowedCategories, ",")
		} else if errSub == nil && sub.AllowedCategories != "" {
			allowedCategories = sub.AllowedCategories
		} else if accountType == "ORGANIZER" {
			allowedCategories = "CONCERT,CULINARY,WORKSHOP,EXHIBITION,SPORTS"
		}

		if errSub == nil {
			updates := map[string]interface{}{
				"account_type":            accountType,
				"plan":                    plan,
				"barcode_type":            barcodeType,
				"allow_custom_categories": allowCustomCategories,
				"allowed_categories":      allowedCategories,
				"contract_duration":       dur,
				"start_date":              startDate,
				"end_date":                endDate,
				"status":                  subStatus,
				"updated_at":              now,
			}
			if req.ContractFile != nil {
				updates["contract_file"] = req.ContractFile
			}
			_ = h.db.Model(&sub).Updates(updates).Error
		} else {
			tenantID := user.TenantID
			if tenantID == nil || *tenantID == "" {
				var masterTenant model.Tenant
				if h.db.Order("created_at ASC").First(&masterTenant).Error == nil {
					tenantID = &masterTenant.ID
				}
			}
			newSub := model.Subscription{
				ID:               uuid.New().String(),
				TenantID:         tenantID,
				UserID:           &user.ID,
				AccountType:      accountType,
				Plan:                  plan,
				BarcodeType:           barcodeType,
				AllowCustomCategories: allowCustomCategories,
				AllowedCategories:     allowedCategories,
				ContractDuration:      &dur,
				StartDate:        startDate,
				EndDate:          endDate,
				ContractFile:     req.ContractFile,
				Status:           subStatus,
				CreatedAt:        now,
				UpdatedAt:        now,
			}
			_ = h.db.Create(&newSub).Error
		}
	case model.RoleVisitor:
		// Inactivate active subscription if user role is VISITOR
		_ = h.db.Model(&model.Subscription{}).Where("user_id = ? AND status = ?", user.ID, model.SubscriptionStatusActive).
			Update("status", model.SubscriptionStatusInactive).Error
	}

	h.recordAuditLog(c, "USER_UPDATED", "USER", &user.ID,
		fmt.Sprintf("Super Admin memperbarui data pengguna: %s (%s)", user.Name, user.Email))

	var latestSub model.Subscription
	errSub := h.db.Where("user_id = ?", user.ID).Order("created_at DESC").First(&latestSub).Error
	var latestSubPtr *model.Subscription
	if errSub == nil {
		latestSubPtr = &latestSub
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": UserWithSubscriptionDTO{
			User:         user,
			Subscription: latestSubPtr,
		},
		"message": "Data pengguna berhasil diperbarui!",
	})
}

// DeleteUser removes a user account: default soft-delete (7-day restore window) or permanent purge.
// DELETE /admin/users/:id?permanent=true
func (h *AdminHandler) DeleteUser(c *gin.Context) {
	id := c.Param("id")
	currentUserID := c.GetString("userId")
	if currentUserID == "" {
		currentUserID = c.GetString("userID")
	}
	if id == currentUserID {
		h.respondError(c, http.StatusBadRequest, "FORBIDDEN_SELF_DELETE", "Anda tidak dapat menghapus akun Anda sendiri.")
		return
	}

	var user model.User
	if err := h.db.Where("id = ?", id).First(&user).Error; err != nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Pengguna tidak ditemukan.")
		return
	}

	// Super Admin protection: Admin accounts cannot be deleted via UI/API
	if user.Role == model.RoleSuperAdmin {
		h.respondError(c, http.StatusForbidden, "FORBIDDEN_ADMIN_DELETE", "Akun Super Admin bersifat permanen dan tidak dapat dihapus melalui antarmuka atau API. Penghapusan hanya dapat dilakukan langsung melalui basis data.")
		return
	}

	isPermanent := c.Query("permanent") == "true"

	if isPermanent {
		// Hard delete with comprehensive cascade cleanup
		if err := service.PermanentlyCascadeDeleteUser(h.db, id); err != nil {
			h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal menghapus pengguna secara permanen: "+err.Error())
			return
		}

		h.recordAuditLog(c, "USER_PERMANENTLY_DELETED", "USER", &id,
			fmt.Sprintf("Super Admin menghapus permanen pengguna: %s (%s)", user.Name, user.Email))

		c.JSON(http.StatusOK, gin.H{
			"success": true,
			"message": "Pengguna dan seluruh data terkait telah dihapus secara permanen dari basis data.",
		})
		return
	}

	// Soft delete (7 days retention window)
	now := time.Now()
	user.DeletedAt = &now
	user.Status = model.StatusInactive
	user.UpdatedAt = now

	if err := h.db.Save(&user).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal memindahkan pengguna ke tempat sampah: "+err.Error())
		return
	}

	// Deactivate linked organizer, vendor, and subscriptions
	_ = h.db.Model(&model.Organizer{}).Where("user_id = ?", id).Update("status", "INACTIVE").Error
	_ = h.db.Model(&model.Vendor{}).Where("owner_id = ?", id).Update("status", "INACTIVE").Error
	_ = h.db.Model(&model.Subscription{}).Where("user_id = ?", id).Update("status", model.SubscriptionStatusInactive).Error

	// Also cancel events, deactive venues, and clear promotion status for this user's organizers so they vanish from active views
	var userOrgIDs []string
	h.db.Model(&model.Organizer{}).Where("user_id = ?", id).Pluck("id", &userOrgIDs)
	if len(userOrgIDs) > 0 {
		_ = h.db.Model(&model.Event{}).Where("organizer_id IN (?)", userOrgIDs).Updates(map[string]interface{}{
			"status":           model.EventStatusCancelled,
			"promotion_status": model.PromotionStatusNone,
		}).Error
		_ = h.db.Model(&model.Venue{}).Where("organizer_id IN (?)", userOrgIDs).Update("status", "INACTIVE").Error
	}

	h.recordAuditLog(c, "USER_SOFT_DELETED", "USER", &id,
		fmt.Sprintf("Super Admin memindahkan pengguna ke Tempat Sampah (Masa tenggang 7 hari): %s (%s)", user.Name, user.Email))

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Pengguna berhasil dipindahkan ke Tempat Sampah. Anda dapat memulihkannya dalam waktu 7 hari sebelum dihapus permanen otomatis.",
	})
}

// RestoreUser restores a soft-deleted user account within the 7-day retention window.
// POST /admin/users/:id/restore
func (h *AdminHandler) RestoreUser(c *gin.Context) {
	id := c.Param("id")

	var user model.User
	if err := h.db.Where("id = ?", id).First(&user).Error; err != nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Pengguna tidak ditemukan.")
		return
	}

	if user.DeletedAt == nil {
		h.respondError(c, http.StatusBadRequest, "ALREADY_ACTIVE", "Akun pengguna ini tidak berada di tempat sampah.")
		return
	}

	now := time.Now()
	user.DeletedAt = nil
	user.Status = model.StatusActive
	user.UpdatedAt = now

	if err := h.db.Save(&user).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal memulihkan pengguna: "+err.Error())
		return
	}

	// Reactivate linked organizer, vendor, and subscriptions if contract is still valid
	_ = h.db.Model(&model.Organizer{}).Where("user_id = ?", id).Update("status", "ACTIVE").Error
	_ = h.db.Model(&model.Vendor{}).Where("owner_id = ?", id).Update("status", "ACTIVE").Error
	_ = h.db.Model(&model.Subscription{}).Where("user_id = ? AND (end_date IS NULL OR end_date > ?)", id, now).Update("status", model.SubscriptionStatusActive).Error

	// Reactivate events to DRAFT and venues to ACTIVE so organizer can manage them again
	var restoreOrgIDs []string
	h.db.Model(&model.Organizer{}).Where("user_id = ?", id).Pluck("id", &restoreOrgIDs)
	if len(restoreOrgIDs) > 0 {
		_ = h.db.Model(&model.Event{}).Where("organizer_id IN (?) AND status = ?", restoreOrgIDs, model.EventStatusCancelled).
			Update("status", model.EventStatusDraft).Error
		_ = h.db.Model(&model.Venue{}).Where("organizer_id IN (?)", restoreOrgIDs).Update("status", "ACTIVE").Error
	}

	h.recordAuditLog(c, "USER_RESTORED", "USER", &id,
		fmt.Sprintf("Super Admin memulihkan akun pengguna: %s (%s)", user.Name, user.Email))

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    user,
		"message": "Akun pengguna dan seluruh akses terkait berhasil dipulihkan!",
	})
}

// reconcileMissingSubscriptions ensures that every active Organizer and Vendor has a corresponding Subscription record.
func (h *AdminHandler) reconcileMissingSubscriptions() {
	var orgs []model.Organizer
	_ = h.db.Model(&model.Organizer{}).
		Joins("JOIN users ON users.id = organizers.user_id AND users.deleted_at IS NULL").
		Where("organizers.status = 'ACTIVE'").
		Find(&orgs).Error
	now := time.Now()
	for _, org := range orgs {
		var subCount int64
		h.db.Model(&model.Subscription{}).Where("account_type = ? AND user_id = ?", "ORGANIZER", org.UserID).Count(&subCount)
		if subCount == 0 {
			dur := "12 Months"
			endDate := now.AddDate(1, 0, 0)
			subStatus := model.SubscriptionStatusActive
			uid := org.UserID
			tid := org.TenantID
			_ = h.db.Create(&model.Subscription{
				ID:               uuid.New().String(),
				TenantID:         &tid,
				UserID:           &uid,
				AccountType:      "ORGANIZER",
				Plan:             "PRO",
				StartDate:        &now,
				EndDate:          &endDate,
				ContractDuration: &dur,
				Status:           subStatus,
				CreatedAt:        now,
				UpdatedAt:        now,
			}).Error
		}
	}

	var vendors []model.Vendor
	_ = h.db.Model(&model.Vendor{}).
		Joins("JOIN users ON users.id = vendors.owner_id AND users.deleted_at IS NULL").
		Where("vendors.status = 'ACTIVE' AND vendors.owner_id IS NOT NULL").
		Find(&vendors).Error
	for _, v := range vendors {
		if v.OwnerID == nil {
			continue
		}
		var subCount int64
		h.db.Model(&model.Subscription{}).Where("account_type = ? AND user_id = ?", "VENDOR", *v.OwnerID).Count(&subCount)
		if subCount == 0 {
			dur := "12 Months"
			endDate := now.AddDate(1, 0, 0)
			subStatus := model.SubscriptionStatusActive
			if v.Status != "ACTIVE" {
				subStatus = model.SubscriptionStatusInactive
			}
			uid := *v.OwnerID
			tid := v.TenantID
			_ = h.db.Create(&model.Subscription{
				ID:               uuid.New().String(),
				TenantID:         &tid,
				UserID:           &uid,
				AccountType:      "VENDOR",
				Plan:             "PRO",
				StartDate:        &now,
				EndDate:          &endDate,
				ContractDuration: &dur,
				Status:           subStatus,
				CreatedAt:        now,
				UpdatedAt:        now,
			}).Error
		}
	}
}

// generateRandomAccessCode generates a clean, cryptographically secure 6-character access code with prefix RK-
func generateRandomAccessCode() string {
	const charset = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789" // 32 chars, eliminates ambiguous 0, O, 1, I
	b := make([]byte, 6)
	var randomBytes [6]byte
	_, _ = crand.Read(randomBytes[:])
	for i := 0; i < 6; i++ {
		b[i] = charset[int(randomBytes[i])%len(charset)]
	}
	return fmt.Sprintf("RK-%s", string(b))
}

// AccessCodeUserDTO represents a user with access code details for admin overview.
type AccessCodeUserDTO struct {
	ID         string     `json:"id"`
	Name       string     `json:"name"`
	Email      string     `json:"email"`
	Phone      *string    `json:"phone"`
	Role       string     `json:"role"`
	Status     string     `json:"status"`
	AvatarURL  *string    `json:"avatarUrl"`
	AccessCode *string    `json:"accessCode"`
	CreatedAt  time.Time  `json:"createdAt"`
	UpdatedAt  time.Time  `json:"updatedAt"`
}

// SetAccessCodeRequest defines body for setting custom access code.
type SetAccessCodeRequest struct {
	AccessCode string `json:"accessCode" binding:"required"`
}

// ListAccessCodes returns users with access codes (Visitor, Organizer, Vendor).
// GET /admin/access-codes
func (h *AdminHandler) ListAccessCodes(c *gin.Context) {
	page, limit := parsePage(c)
	search := strings.TrimSpace(c.Query("search"))
	role := strings.TrimSpace(c.Query("role"))
	hasCode := strings.TrimSpace(c.Query("hasCode"))

	var users []model.User
	var total int64

	q := h.db.Model(&model.User{}).
		Where("role IN (?, ?, ?)", model.RoleVisitor, model.RoleOrganizer, model.RoleVendor).
		Where("deleted_at IS NULL")

	if search != "" {
		likeTerm := "%" + search + "%"
		q = q.Where("name LIKE ? OR email LIKE ? OR phone LIKE ? OR access_code LIKE ?", likeTerm, likeTerm, likeTerm, likeTerm)
	}

	if role != "" && role != "ALL" {
		q = q.Where("role = ?", role)
	}

	switch hasCode {
	case "YES":
		q = q.Where("access_code IS NOT NULL AND access_code != ''")
	case "NO":
		q = q.Where("access_code IS NULL OR access_code = ''")
	}

	if err := q.Count(&total).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	offset := (page - 1) * limit
	if err := q.Limit(limit).Offset(offset).Order("created_at DESC").Find(&users).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	dtos := make([]AccessCodeUserDTO, len(users))
	for i, u := range users {
		dtos[i] = AccessCodeUserDTO{
			ID:         u.ID,
			Name:       u.Name,
			Email:      u.Email,
			Phone:      u.Phone,
			Role:       u.Role,
			Status:     u.Status,
			AvatarURL:  u.AvatarURL,
			AccessCode: u.AccessCode,
			CreatedAt:  u.CreatedAt,
			UpdatedAt:  u.UpdatedAt,
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    dtos,
		"pagination": gin.H{
			"page":       page,
			"limit":      limit,
			"totalItems": total,
			"totalPages": calcTotalPages(total, limit),
		},
	})
}

// UpdateAccessCode sets or modifies custom access code for a user.
// PATCH /admin/access-codes/:userId
func (h *AdminHandler) UpdateAccessCode(c *gin.Context) {
	userId := c.Param("userId")
	var req SetAccessCodeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "INVALID_REQUEST", "Kode akses wajib diisi.")
		return
	}

	code := strings.ToUpper(strings.TrimSpace(req.AccessCode))
	if len(code) < 3 {
		h.respondError(c, http.StatusBadRequest, "INVALID_CODE_LENGTH", "Kode akses minimal harus 3 karakter.")
		return
	}

	var user model.User
	if err := h.db.Where("id = ? AND deleted_at IS NULL", userId).First(&user).Error; err != nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Pengguna tidak ditemukan.")
		return
	}

	if user.Role == model.RoleSuperAdmin {
		h.respondError(c, http.StatusForbidden, "FORBIDDEN", "Akun Super Admin tidak memerlukan kode akses pengaturan.")
		return
	}

	user.AccessCode = &code
	user.UpdatedAt = time.Now()
	if err := h.db.Save(&user).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal menyimpan kode akses: "+err.Error())
		return
	}

	h.recordAuditLog(c, "ACCESS_CODE_UPDATED", "USER", &user.ID,
		fmt.Sprintf("Super Admin memperbarui kode akses untuk %s (%s): %s", user.Name, user.Email, code))

	c.JSON(http.StatusOK, gin.H{
		"success":    true,
		"accessCode": code,
		"message":    "Kode akses pengaturan berhasil disimpan!",
		"data": AccessCodeUserDTO{
			ID:         user.ID,
			Name:       user.Name,
			Email:      user.Email,
			Phone:      user.Phone,
			Role:       user.Role,
			Status:     user.Status,
			AvatarURL:  user.AvatarURL,
			AccessCode: user.AccessCode,
			CreatedAt:  user.CreatedAt,
			UpdatedAt:  user.UpdatedAt,
		},
	})
}

// GenerateRandomAccessCode generates an automatic random code for a user.
// POST /admin/access-codes/:userId/random
func (h *AdminHandler) GenerateRandomAccessCode(c *gin.Context) {
	userId := c.Param("userId")

	var user model.User
	if err := h.db.Where("id = ? AND deleted_at IS NULL", userId).First(&user).Error; err != nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Pengguna tidak ditemukan.")
		return
	}

	if user.Role == model.RoleSuperAdmin {
		h.respondError(c, http.StatusForbidden, "FORBIDDEN", "Akun Super Admin tidak memerlukan kode akses pengaturan.")
		return
	}

	code := generateRandomAccessCode()
	user.AccessCode = &code
	user.UpdatedAt = time.Now()
	if err := h.db.Save(&user).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal menyimpan kode acak baru: "+err.Error())
		return
	}

	h.recordAuditLog(c, "ACCESS_CODE_GENERATED", "USER", &user.ID,
		fmt.Sprintf("Super Admin men-generate kode akses acak untuk %s (%s): %s", user.Name, user.Email, code))

	c.JSON(http.StatusOK, gin.H{
		"success":    true,
		"accessCode": code,
		"message":    "Kode akses acak berhasil dibuat otomatis!",
		"data": AccessCodeUserDTO{
			ID:         user.ID,
			Name:       user.Name,
			Email:      user.Email,
			Phone:      user.Phone,
			Role:       user.Role,
			Status:     user.Status,
			AvatarURL:  user.AvatarURL,
			AccessCode: user.AccessCode,
			CreatedAt:  user.CreatedAt,
			UpdatedAt:  user.UpdatedAt,
		},
	})
}

// DeleteAccessCode revokes the access code for a user.
// DELETE /admin/access-codes/:userId
func (h *AdminHandler) DeleteAccessCode(c *gin.Context) {
	userId := c.Param("userId")

	var user model.User
	if err := h.db.Where("id = ? AND deleted_at IS NULL", userId).First(&user).Error; err != nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Pengguna tidak ditemukan.")
		return
	}

	if err := h.db.Model(&model.User{}).Where("id = ?", user.ID).Update("access_code", nil).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal menghapus kode akses: "+err.Error())
		return
	}

	h.recordAuditLog(c, "ACCESS_CODE_DELETED", "USER", &user.ID,
		fmt.Sprintf("Super Admin menghapus kode akses untuk %s (%s)", user.Name, user.Email))

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Kode akses berhasil dihapus. Pengguna tidak dapat membuka halaman pengaturan sampai kode baru diberikan.",
	})
}

// BatchGenerateAccessCodes generates unique codes for all accounts missing one.
// POST /admin/access-codes/batch-random
func (h *AdminHandler) BatchGenerateAccessCodes(c *gin.Context) {
	var users []model.User
	err := h.db.Where("role IN (?, ?, ?)", model.RoleVisitor, model.RoleOrganizer, model.RoleVendor).
		Where("deleted_at IS NULL").
		Where("access_code IS NULL OR access_code = ''").
		Find(&users).Error
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	updatedCount := 0
	for _, u := range users {
		code := generateRandomAccessCode()
		_ = h.db.Model(&model.User{}).Where("id = ?", u.ID).Updates(map[string]interface{}{
			"access_code": code,
			"updated_at":  time.Now(),
		}).Error
		updatedCount++
	}

	c.JSON(http.StatusOK, gin.H{
		"success":      true,
		"updatedCount": updatedCount,
		"message":      fmt.Sprintf("Berhasil men-generate kode akses otomatis untuk %d pengguna.", updatedCount),
	})
}

// AdminRevenueItem represents a detailed income item in the Admin wallet.
type AdminRevenueItem struct {
	ID            string    `json:"id"`
	TransactionID string    `json:"transactionId"`
	AccountID     string    `json:"accountId"`
	AccountName   string    `json:"accountName"`
	AccountEmail  string    `json:"accountEmail"`
	Category      string    `json:"category"`   // "ORGANIZER" or "VENDOR"
	SourceType    string    `json:"sourceType"` // "ORGANIZER_FEE" or "VENDOR_FEE"
	Source        string    `json:"source"`     // e.g. "Fee 5% Tiket: Konser Coldplay" or "Fee Vendor: Booth Kopi Kenangan"
	Description   string    `json:"description"`
	Amount        float64   `json:"amount"`
	FeePercent    float64   `json:"feePercent"`
	GrossAmount   float64   `json:"grossAmount"`
	ReferenceID   string    `json:"referenceId"`
	Status        string    `json:"status"`
	CreatedAt     time.Time `json:"createdAt"`
}

// GetAdminWallet returns the Super Admin platform wallet and revenue breakdown.
// GET /admin/wallet
func (h *AdminHandler) GetAdminWallet(c *gin.Context) {
	var adminUser model.User
	if err := h.db.Where("role = ? AND deleted_at IS NULL", model.RoleSuperAdmin).Order("created_at ASC").First(&adminUser).Error; err != nil {
		// Fallback to currently logged in admin user
		if uid, ok := c.Get("userId"); ok {
			_ = h.db.Where("id = ?", uid.(string)).First(&adminUser).Error
		}
	}

	if adminUser.ID == "" {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Akun Super Admin tidak ditemukan.")
		return
	}

	var wallet model.Wallet
	if err := h.db.Where("user_id = ?", adminUser.ID).First(&wallet).Error; err != nil {
		wallet = model.Wallet{
			ID:        uuid.New().String(),
			UserID:    adminUser.ID,
			Balance:   0.00,
			Status:    model.WalletStatusActive,
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		}
		_ = h.db.Create(&wallet).Error
	}

	var totalRevenue float64
	var organizerRevenue float64
	var vendorRevenue float64

	// Calculate revenue totals
	_ = h.db.Model(&model.WalletTransaction{}).
		Where("wallet_id = ? AND status = 'COMPLETED' AND amount > 0", wallet.ID).
		Select("COALESCE(SUM(amount), 0)").
		Scan(&totalRevenue).Error

	_ = h.db.Model(&model.WalletTransaction{}).
		Where("wallet_id = ? AND status = 'COMPLETED' AND (reference_type = 'ORDER' OR description LIKE '%tiket%' OR description LIKE '%organizer%')", wallet.ID).
		Select("COALESCE(SUM(amount), 0)").
		Scan(&organizerRevenue).Error

	_ = h.db.Model(&model.WalletTransaction{}).
		Where("wallet_id = ? AND status = 'COMPLETED' AND (reference_type = 'BOOTH_TRANSACTION' OR description LIKE '%vendor%' OR description LIKE '%booth%')", wallet.ID).
		Select("COALESCE(SUM(amount), 0)").
		Scan(&vendorRevenue).Error

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"walletId":            wallet.ID,
			"adminUserId":         adminUser.ID,
			"balance":             wallet.Balance,
			"totalRevenue":        totalRevenue,
			"organizerRevenue":    organizerRevenue,
			"organizerFeeRevenue": organizerRevenue,
			"vendorRevenue":       vendorRevenue,
			"vendorFeeRevenue":    vendorRevenue,
			"updatedAt":           wallet.UpdatedAt,
		},
	})
}

// ListAdminRevenue returns paginated list of fee revenue transactions with category filter.
// GET /admin/wallet/revenue
func (h *AdminHandler) ListAdminRevenue(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	if page < 1 {
		page = 1
	}
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "10"))
	if limit < 1 || limit > 100 {
		limit = 10
	}
	category := strings.ToUpper(c.DefaultQuery("category", "ALL"))
	search := strings.TrimSpace(c.Query("search"))

	var adminUser model.User
	if err := h.db.Where("role = ? AND deleted_at IS NULL", model.RoleSuperAdmin).Order("created_at ASC").First(&adminUser).Error; err != nil {
		if uid, ok := c.Get("userId"); ok {
			_ = h.db.Where("id = ?", uid.(string)).First(&adminUser).Error
		}
	}

	var wallet model.Wallet
	if err := h.db.Where("user_id = ?", adminUser.ID).First(&wallet).Error; err != nil {
		c.JSON(http.StatusOK, gin.H{
			"success": true,
			"data":    []AdminRevenueItem{},
			"pagination": gin.H{
				"totalItems": 0, "totalPages": 0, "currentPage": page, "pageSize": limit,
			},
		})
		return
	}

	query := h.db.Model(&model.WalletTransaction{}).Where("wallet_id = ?", wallet.ID)

	switch category {
	case "ORGANIZER":
		query = query.Where("reference_type = 'ORDER' OR description LIKE '%tiket%' OR description LIKE '%organizer%'")
	case "VENDOR":
		query = query.Where("reference_type = 'BOOTH_TRANSACTION' OR description LIKE '%vendor%' OR description LIKE '%booth%'")
	}

	if search != "" {
		s := "%" + search + "%"
		query = query.Where("description LIKE ? OR reference_id LIKE ?", s, s)
	}

	var totalItems int64
	query.Count(&totalItems)

	var txs []model.WalletTransaction
	offset := (page - 1) * limit
	if err := query.Order("created_at DESC").Offset(offset).Limit(limit).Find(&txs).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	var items []AdminRevenueItem
	for _, tx := range txs {
		cat := "ORGANIZER"
		sourceText := "Biaya Penanganan Platform 5% Tiket"
		if tx.Description != nil && strings.Contains(strings.ToLower(*tx.Description), "vendor") {
			cat = "VENDOR"
			sourceText = "Bagi Hasil Platform Tenant Vendor"
		} else if tx.ReferenceType == model.RefTypeBoothTransaction {
			cat = "VENDOR"
			sourceText = "Bagi Hasil Transaksi Tenant Booth"
		}

		if tx.Description != nil && *tx.Description != "" {
			sourceText = *tx.Description
		}

		// Calculate estimated gross amount from 5% fee (gross = amount / 0.05 = amount * 20)
		gross := tx.Amount * 20
		if cat == "VENDOR" {
			gross = tx.Amount * 10 // e.g. 10% or similar for vendor
		}

		accName := "Penyelenggara Acara"
		accEmail := "organizer@ramaikan.com"
		accID := tx.ReferenceID

		// Try to lookup organizer or vendor user details
		if cat == "ORGANIZER" && tx.ReferenceID != "" {
			var ord model.Order
			if err := h.db.Where("id = ?", tx.ReferenceID).First(&ord).Error; err == nil && ord.EventID != "" {
				var ev model.Event
				if err := h.db.Where("id = ?", ord.EventID).First(&ev).Error; err == nil && ev.OrganizerID != "" {
					var org model.Organizer
					if err := h.db.Where("id = ?", ev.OrganizerID).First(&org).Error; err == nil {
						var u model.User
						if err := h.db.Where("id = ?", org.UserID).First(&u).Error; err == nil {
							accName = org.CompanyName
							accEmail = u.Email
							accID = u.ID
						}
					}
				}
			}
		} else if cat == "VENDOR" && tx.ReferenceID != "" {
			var ven model.Vendor
			if err := h.db.Where("id = ?", tx.ReferenceID).First(&ven).Error; err == nil && ven.OwnerID != nil {
				var u model.User
				if err := h.db.Where("id = ?", *ven.OwnerID).First(&u).Error; err == nil {
					accName = ven.Name
					accEmail = u.Email
					accID = u.ID
				}
			}
		}

		sourceTypeVal := "ORGANIZER_FEE"
		if cat == "VENDOR" {
			sourceTypeVal = "VENDOR_FEE"
		}

		items = append(items, AdminRevenueItem{
			ID:            tx.ID,
			TransactionID: tx.ID,
			AccountID:     accID,
			AccountName:   accName,
			AccountEmail:  accEmail,
			Category:      cat,
			SourceType:    sourceTypeVal,
			Source:        sourceText,
			Description:   sourceText,
			Amount:        tx.Amount,
			FeePercent:    5.0,
			GrossAmount:   gross,
			ReferenceID:   tx.ReferenceID,
			Status:        tx.Status,
			CreatedAt:     tx.CreatedAt,
		})
	}

	totalPages := int(math.Ceil(float64(totalItems) / float64(limit)))

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    items,
		"pagination": gin.H{
			"totalItems":  totalItems,
			"totalPages":  totalPages,
			"currentPage": page,
			"pageSize":    limit,
		},
	})
}

// ListPayouts handles GET /api/v1/admin/payouts
func (h *AdminHandler) ListPayouts(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "10"))
	statusFilter := c.Query("status")

	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 10
	}

	query := h.db.Model(&model.EventPayout{})
	if statusFilter != "" {
		query = query.Where("status = ?", statusFilter)
	}

	var totalItems int64
	if err := query.Count(&totalItems).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal menghitung jumlah payout.")
		return
	}

	offset := (page - 1) * limit
	var payouts []model.EventPayout
	if err := query.Preload("Event").Order("requested_at DESC").Limit(limit).Offset(offset).Find(&payouts).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal memuat data payout.")
		return
	}

	type PayoutListItem struct {
		ID                 string       `json:"id"`
		TenantID           string       `json:"tenantId"`
		OrganizerID        string       `json:"organizerId"`
		OrganizerName      string       `json:"organizerName"`
		EventID            string       `json:"eventId"`
		EventTitle         string       `json:"eventTitle"`
		Amount             float64      `json:"amount"`
		DestinationBank    string       `json:"destinationBank"`
		DestinationAccount string       `json:"destinationAccount"`
		Status             string       `json:"status"`
		Notes              *string      `json:"notes,omitempty"`
		RequestedAt        time.Time    `json:"requestedAt"`
		ProcessedAt        *time.Time   `json:"processedAt,omitempty"`
		CreatedAt          time.Time    `json:"createdAt"`
		Event              *model.Event `json:"event,omitempty"`
	}

	items := make([]PayoutListItem, 0, len(payouts))
	for _, p := range payouts {
		evTitle := "-"
		if p.Event != nil {
			evTitle = p.Event.Title
		}
		orgName := "Organizer"
		var org model.Organizer
		if err := h.db.Where("id = ?", p.OrganizerID).First(&org).Error; err == nil && org.CompanyName != "" {
			orgName = org.CompanyName
		}

		items = append(items, PayoutListItem{
			ID:                 p.ID,
			TenantID:           p.TenantID,
			OrganizerID:        p.OrganizerID,
			OrganizerName:      orgName,
			EventID:            p.EventID,
			EventTitle:         evTitle,
			Amount:             p.Amount,
			DestinationBank:    p.DestinationBank,
			DestinationAccount: p.DestinationAccount,
			Status:             p.Status,
			Notes:              p.Notes,
			RequestedAt:        p.RequestedAt,
			ProcessedAt:        p.ProcessedAt,
			CreatedAt:          p.CreatedAt,
			Event:              p.Event,
		})
	}

	totalPages := int(math.Ceil(float64(totalItems) / float64(limit)))

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    items,
		"pagination": gin.H{
			"totalItems":  totalItems,
			"totalPages":  totalPages,
			"currentPage": page,
			"pageSize":    limit,
		},
	})
}

// ApprovePayout handles POST /api/v1/admin/payouts/:id/approve
func (h *AdminHandler) ApprovePayout(c *gin.Context) {
	payoutID := c.Param("id")

	var payout model.EventPayout
	if err := h.db.Preload("Event").Where("id = ?", payoutID).First(&payout).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Pengajuan payout tidak ditemukan.")
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal mencari data payout.")
		return
	}

	if payout.Status == model.PayoutStatusApproved {
		h.respondError(c, http.StatusBadRequest, "ALREADY_APPROVED", "Payout ini sudah disetujui sebelumnya.")
		return
	}

	now := time.Now()
	payout.Status = model.PayoutStatusApproved
	payout.ProcessedAt = &now

	if err := h.db.Save(&payout).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal menyetujui payout: "+err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Pengajuan payout berhasil disetujui dan dicairkan.",
		"data":    payout,
	})
}

// RejectPayout handles POST /api/v1/admin/payouts/:id/reject
func (h *AdminHandler) RejectPayout(c *gin.Context) {
	payoutID := c.Param("id")

	var req struct {
		Reason string `json:"reason"`
	}
	_ = c.ShouldBindJSON(&req)

	var payout model.EventPayout
	if err := h.db.Preload("Event").Where("id = ?", payoutID).First(&payout).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Pengajuan payout tidak ditemukan.")
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal mencari data payout.")
		return
	}

	now := time.Now()
	payout.Status = model.PayoutStatusFailed
	payout.ProcessedAt = &now
	if req.Reason != "" {
		note := "Ditolak: " + req.Reason
		payout.Notes = &note
	}

	if err := h.db.Save(&payout).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal menolak payout: "+err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Pengajuan payout telah ditolak.",
		"data":    payout,
	})
}




