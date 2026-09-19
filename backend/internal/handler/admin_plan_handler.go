package handler

import (
	"fmt"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/repository"
)

type AdminPlanHandler struct {
	planRepo repository.PlanRepository
}

func NewAdminPlanHandler(planRepo repository.PlanRepository) *AdminPlanHandler {
	return &AdminPlanHandler{planRepo: planRepo}
}

func (h *AdminPlanHandler) respondError(c *gin.Context, status int, code, message string) {
	reqID := c.GetHeader("X-Request-ID")
	if reqID == "" {
		reqID = uuid.New().String()
	}

	c.JSON(status, gin.H{
		"success": false,
		"error": gin.H{
			"code":    code,
			"message": message,
		},
		"requestId": reqID,
	})
}

// ListPlans returns all plans for Admin management (including inactive).
// GET /api/v1/admin/plans
func (h *AdminPlanHandler) ListPlans(c *gin.Context) {
	accountType := c.Query("accountType")
	onlyActive := c.Query("onlyActive") == "true"

	plans, err := h.planRepo.ListPlans(accountType, onlyActive)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    plans,
	})
}

// GetPlan returns details of a single plan.
// GET /api/v1/admin/plans/:id
func (h *AdminPlanHandler) GetPlan(c *gin.Context) {
	id := c.Param("id")
	plan, err := h.planRepo.GetPlanByID(id)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}
	if plan == nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Plan not found")
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    plan,
	})
}

type CreatePlanRequest struct {
	AccountType     string   `json:"accountType" binding:"required"` // ORGANIZER or VENDOR
	Code            string   `json:"code" binding:"required"`
	Name            string   `json:"name" binding:"required"`
	Tagline         string   `json:"tagline"`
	PriceMonthly    float64  `json:"priceMonthly"`
	DurationMonths  int      `json:"durationMonths"`
	DiscountPercent float64  `json:"discountPercent"`
	MaxEvents       int      `json:"maxEvents"`
	MaxPaxPerEvent  int      `json:"maxPaxPerEvent"`
	MaxStaff        int      `json:"maxStaff"`
	MaxVenues       int      `json:"maxVenues"`
	MaxGates        int      `json:"maxGates"`
	MaxVendors      int      `json:"maxVendors"`
	MaxBooths       int      `json:"maxBooths"`
	MaxProducts        int      `json:"maxProducts"`
	StorageGB             int      `json:"storageGb"`
	Features              []string `json:"features"`
	AllowedBarcodeType    string   `json:"allowedBarcodeType"`
	AllowCustomCategories *bool    `json:"allowCustomCategories"`
	AllowedCategories     []string `json:"allowedCategories"`
	Badge                 string   `json:"badge"`
	IsPopular             bool     `json:"isPopular"`
	DisplayOrder          int      `json:"displayOrder"`
	Status                string   `json:"status"`
}

// CreatePlan adds a new plan tier.
// POST /api/v1/admin/plans
func (h *AdminPlanHandler) CreatePlan(c *gin.Context) {
	var req CreatePlanRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	code := strings.ToUpper(strings.TrimSpace(req.Code))
	accountType := strings.ToUpper(strings.TrimSpace(req.AccountType))

	existing, _ := h.planRepo.GetPlanByCode(code)
	if existing != nil {
		h.respondError(c, http.StatusConflict, "CODE_EXISTS", fmt.Sprintf("Kode paket '%s' sudah digunakan oleh paket aktif lain. Silakan gunakan kode unik yang berbeda.", code))
		return
	}

	status := strings.ToUpper(req.Status)
	if status == "" {
		status = "ACTIVE"
	}

	durationMonths := req.DurationMonths
	if durationMonths <= 0 {
		durationMonths = 1
	}

	allowedBarcodeType := strings.ToUpper(strings.TrimSpace(req.AllowedBarcodeType))
	if allowedBarcodeType == "" {
		allowedBarcodeType = "ALL"
	}

	allowCustomCategories := true
	if req.AllowCustomCategories != nil {
		allowCustomCategories = *req.AllowCustomCategories
	}

	allowedCategories := ""
	if len(req.AllowedCategories) > 0 {
		allowedCategories = strings.Join(req.AllowedCategories, ",")
	} else if accountType == string(model.PlanAccountTypeOrganizer) {
		allowedCategories = "CONCERT,CULINARY,WORKSHOP,EXHIBITION,SPORTS"
	}

	featuresStr := strings.Join(req.Features, ",")

	plan := model.Plan{
		ID:                    uuid.New().String(),
		AccountType:           model.PlanAccountType(accountType),
		Code:                  code,
		Name:                  req.Name,
		Tagline:               req.Tagline,
		PriceMonthly:          req.PriceMonthly,
		DurationMonths:        durationMonths,
		DiscountPercent:       req.DiscountPercent,
		MaxEvents:             req.MaxEvents,
		MaxPaxPerEvent:        req.MaxPaxPerEvent,
		MaxStaff:              req.MaxStaff,
		MaxVenues:             req.MaxVenues,
		MaxGates:              req.MaxGates,
		MaxVendors:            req.MaxVendors,
		MaxBooths:             req.MaxBooths,
		MaxProducts:           req.MaxProducts,
		StorageGB:             req.StorageGB,
		Features:              featuresStr,
		AllowedBarcodeType:    allowedBarcodeType,
		AllowCustomCategories: allowCustomCategories,
		AllowedCategories:     allowedCategories,
		Badge:                 req.Badge,
		IsPopular:             req.IsPopular,
		DisplayOrder:          req.DisplayOrder,
		Status:                status,
	}

	if err := h.planRepo.CreatePlan(&plan); err != nil {
		if strings.Contains(err.Error(), "1062") || strings.Contains(err.Error(), "Duplicate") {
			h.respondError(c, http.StatusConflict, "CODE_EXISTS", fmt.Sprintf("Kode paket '%s' sudah terdaftar. Silakan gunakan kode unik yang berbeda.", code))
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	if plan.Code != "" {
		if allowedCategories != "" {
			_ = h.planRepo.SyncPlanAllowedCategories(plan.Code, allowedCategories)
		}
		if allowedBarcodeType != "" {
			_ = h.planRepo.SyncPlanBarcodeType(plan.Code, allowedBarcodeType)
		}
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data":    plan,
		"message": "Plan successfully created",
	})
}

// UpdatePlan updates plan attributes or limits.
// PATCH /api/v1/admin/plans/:id
func (h *AdminPlanHandler) UpdatePlan(c *gin.Context) {
	id := c.Param("id")
	plan, err := h.planRepo.GetPlanByID(id)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}
	if plan == nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Plan not found")
		return
	}

	var req map[string]interface{}
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	// Format features array if passed as slice
	if featuresRaw, ok := req["features"]; ok {
		if featuresSlice, ok := featuresRaw.([]interface{}); ok {
			var strList []string
			for _, item := range featuresSlice {
				if s, ok := item.(string); ok {
					strList = append(strList, s)
				}
			}
			req["features"] = strings.Join(strList, ",")
		}
	}

	if bt, ok := req["allowedBarcodeType"]; ok {
		newBt := strings.ToUpper(strings.TrimSpace(fmt.Sprint(bt)))
		req["allowed_barcode_type"] = newBt
		delete(req, "allowedBarcodeType")
		if plan.Code != "" {
			_ = h.planRepo.SyncPlanBarcodeType(plan.Code, newBt)
		}
	}

	if acc, ok := req["allowCustomCategories"]; ok {
		req["allow_custom_categories"] = acc
		delete(req, "allowCustomCategories")
	}

	if catsRaw, ok := req["allowedCategories"]; ok {
		var newCats string
		if catsSlice, ok := catsRaw.([]interface{}); ok {
			var strList []string
			for _, item := range catsSlice {
				if s, ok := item.(string); ok {
					strList = append(strList, strings.TrimSpace(s))
				}
			}
			newCats = strings.Join(strList, ",")
			req["allowed_categories"] = newCats
		} else if catsStr, ok := catsRaw.(string); ok {
			newCats = catsStr
			req["allowed_categories"] = catsStr
		}
		delete(req, "allowedCategories")
		if plan.Code != "" {
			_ = h.planRepo.SyncPlanAllowedCategories(plan.Code, newCats)
		}
	}

	if err := h.planRepo.UpdatePlan(id, req); err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	updated, _ := h.planRepo.GetPlanByID(id)
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    updated,
		"message": "Plan updated successfully",
	})
}

// UpdatePlanStatus toggles active status.
// PATCH /api/v1/admin/plans/:id/status
func (h *AdminPlanHandler) UpdatePlanStatus(c *gin.Context) {
	id := c.Param("id")
	var req struct {
		Status string `json:"status" binding:"required"` // ACTIVE or INACTIVE
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	status := strings.ToUpper(strings.TrimSpace(req.Status))
	if status != "ACTIVE" && status != "INACTIVE" {
		h.respondError(c, http.StatusBadRequest, "INVALID_STATUS", "Status must be ACTIVE or INACTIVE")
		return
	}

	if err := h.planRepo.UpdatePlan(id, map[string]interface{}{"status": status}); err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Plan status updated to " + status,
	})
}

// DeletePlan deletes a plan tier.
// DELETE /api/v1/admin/plans/:id
func (h *AdminPlanHandler) DeletePlan(c *gin.Context) {
	id := c.Param("id")
	if err := h.planRepo.DeletePlan(id); err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Plan deleted successfully",
	})
}
