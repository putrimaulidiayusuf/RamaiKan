package handler

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/entitlement"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/repository"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/service"
)

type EntitlementHandler struct {
	entitlementSvc service.EntitlementService
	planRepo       repository.PlanRepository
}

func NewEntitlementHandler(entitlementSvc service.EntitlementService, planRepo repository.PlanRepository) *EntitlementHandler {
	return &EntitlementHandler{
		entitlementSvc: entitlementSvc,
		planRepo:       planRepo,
	}
}

func (h *EntitlementHandler) respondError(c *gin.Context, status int, code, message string) {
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

// ListPlans returns all available plans for Organizer and Vendor (Public).
// GET /api/v1/plans
func (h *EntitlementHandler) ListPlans(c *gin.Context) {
	if h.planRepo != nil {
		accountType := c.Query("accountType")
		dbPlans, err := h.planRepo.ListPlans(accountType, true)
		if err == nil && len(dbPlans) > 0 {
			c.JSON(http.StatusOK, gin.H{
				"success": true,
				"data":    dbPlans,
			})
			return
		}
	}

	plans := entitlement.GetAllPlans()
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    plans,
	})
}

// GetOrganizerUsage returns subscription usage and limits for the logged in organizer.
// GET /api/v1/organizer/subscription/usage
func (h *EntitlementHandler) GetOrganizerUsage(c *gin.Context) {
	userIDVal, exists := c.Get("userId")
	if !exists {
		h.respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user authentication context")
		return
	}
	userID := userIDVal.(string)

	usage, err := h.entitlementSvc.GetOrganizerUsage(userID)
	if err != nil {
		if errors.Is(err, service.ErrAccountNotFound) {
			h.respondError(c, http.StatusNotFound, "ACCOUNT_NOT_FOUND", "Organizer context not found")
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    usage,
	})
}

// GetVendorUsage returns subscription usage and limits for the logged in vendor.
// GET /api/v1/vendors/subscription/usage
func (h *EntitlementHandler) GetVendorUsage(c *gin.Context) {
	userIDVal, exists := c.Get("userId")
	if !exists {
		h.respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing user authentication context")
		return
	}
	userID := userIDVal.(string)

	usage, err := h.entitlementSvc.GetVendorUsage(userID)
	if err != nil {
		if errors.Is(err, service.ErrAccountNotFound) {
			h.respondError(c, http.StatusNotFound, "ACCOUNT_NOT_FOUND", "Vendor context not found")
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    usage,
	})
}
