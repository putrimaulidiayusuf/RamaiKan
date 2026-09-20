package handler

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/service"
)

// GateHandler handles HTTP requests for gate access control.
type GateHandler struct {
	gateSvc service.GateService
}

// NewGateHandler creates a new GateHandler.
func NewGateHandler(gateSvc service.GateService) *GateHandler {
	return &GateHandler{gateSvc: gateSvc}
}

func (h *GateHandler) respondError(c *gin.Context, status int, code, message string) {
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

// RegisterGate creates an entry gate for an event.
// POST /api/v1/organizer/gates
func (h *GateHandler) RegisterGate(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	var req service.RegisterGateRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	gate, err := h.gateSvc.RegisterGate(userID, &req)
	if err != nil {
		if errors.Is(err, service.ErrEventNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Event not found.")
			return
		}
		if errors.Is(err, service.ErrTenantMismatch) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", err.Error())
			return
		}
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data":    gate,
	})
}

// ListGates handles GET /api/v1/organizer/events/:id/gates
func (h *GateHandler) ListGates(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	eventID := c.Param("id")

	gates, err := h.gateSvc.ListGatesByEventID(userID, eventID)
	if err != nil {
		if errors.Is(err, service.ErrEventNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Event not found.")
			return
		}
		if errors.Is(err, service.ErrTenantMismatch) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    gates,
	})
}

// ListOrganizerGates handles GET /api/v1/organizer/gates (all gates across events of organizer)
func (h *GateHandler) ListOrganizerGates(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	gates, err := h.gateSvc.ListGatesByOrganizer(userID)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    gates,
	})
}

// DownloadWhitelist returns ticket validation metadata for offline scanners.
// GET /api/v1/gates/devices/:deviceId
func (h *GateHandler) DownloadWhitelist(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	deviceID := c.Param("deviceId")
	eventID := c.Query("eventId")
	if eventID == "" {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", "Query parameter 'eventId' is required.")
		return
	}

	whitelist, err := h.gateSvc.DownloadWhitelist(userID, deviceID, eventID)
	if err != nil {
		if errors.Is(err, service.ErrDeviceNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Gate device not found.")
			return
		}
		if errors.Is(err, service.ErrEventNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Event not found.")
			return
		}
		if errors.Is(err, service.ErrTenantMismatch) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Failed to download whitelist.")
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    whitelist,
	})
}

// ValidateTicketOnline validates a dynamic QR token at the gate in real-time.
// POST /api/v1/gates/validate
func (h *GateHandler) ValidateTicketOnline(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	var req service.OnlineValidateRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	result, err := h.gateSvc.ValidateTicketOnline(userID, &req)
	if err != nil {
		if errors.Is(err, service.ErrInvalidQRToken) {
			c.JSON(http.StatusBadRequest, gin.H{
				"success":   false,
				"error":     gin.H{"code": "INVALID_QR_TOKEN", "message": err.Error()},
				"requestId": uuid.New().String(),
			})
			return
		}
		if errors.Is(err, service.ErrDynamicBarcodeRequired) {
			c.JSON(http.StatusBadRequest, gin.H{
				"success":   false,
				"error":     gin.H{"code": "DYNAMIC_BARCODE_REQUIRED", "message": err.Error()},
				"requestId": uuid.New().String(),
			})
			return
		}
		if errors.Is(err, service.ErrTicketAlreadyUsed) {
			c.JSON(http.StatusConflict, gin.H{
				"success":   false,
				"error":     gin.H{"code": "TICKET_ALREADY_USED", "message": err.Error()},
				"requestId": uuid.New().String(),
			})
			return
		}
		if errors.Is(err, service.ErrEventMismatch) {
			c.JSON(http.StatusUnprocessableEntity, gin.H{
				"success": false,
				"error": gin.H{
					"code":    "TICKET_WRONG_EVENT",
					"message": "Ticket ini bukan untuk event yang sedang dipilih.",
				},
				"data": gin.H{
					"ticketCode":     req.DynamicQRToken,
					"isValid":        false,
					"statusCategory": "WRONG_EVENT",
					"errorReason":    "TICKET_WRONG_EVENT: Ticket ini bukan untuk event yang sedang dipilih.",
				},
				"requestId": uuid.New().String(),
			})
			return
		}
		if errors.Is(err, service.ErrGateNotFound) || errors.Is(err, service.ErrDeviceNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		if errors.Is(err, service.ErrTenantMismatch) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Validation failed.")
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    result,
	})
}

// SyncOfflineLogs processes offline validation logs uploaded by a gate device.
// POST /api/v1/gates/sync
func (h *GateHandler) SyncOfflineLogs(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	var req service.SyncOfflineRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	result, err := h.gateSvc.SyncOfflineLogs(userID, &req)
	if err != nil {
		if errors.Is(err, service.ErrDeviceNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Gate device not found.")
			return
		}
		if errors.Is(err, service.ErrTenantMismatch) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Sync failed.")
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    result,
	})
}

// GetStaffAssignment handles GET /api/v1/gates/assignment
func (h *GateHandler) GetStaffAssignment(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	res, err := h.gateSvc.GetStaffAssignment(userID)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    res,
	})
}

// GetMyGateLogs handles GET /api/v1/gates/logs
func (h *GateHandler) GetMyGateLogs(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	logs, err := h.gateSvc.GetMyGateLogs(userID, 50)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    logs,
	})
}

// CreateOrganizerStaff handles POST /api/v1/organizer/staffs
func (h *GateHandler) CreateOrganizerStaff(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	var req service.CreateOrganizerStaffRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	staff, err := h.gateSvc.CreateOrganizerStaff(userID, &req)
	if err != nil {
		var planLimitErr *service.PlanLimitReachedError
		if errors.As(err, &planLimitErr) {
			c.JSON(http.StatusForbidden, gin.H{
				"success": false,
				"error": gin.H{
					"code":    "PLAN_LIMIT_REACHED",
					"message": planLimitErr.Message,
					"details": gin.H{
						"resource":    planLimitErr.Resource,
						"current":     planLimitErr.Current,
						"limit":       planLimitErr.Limit,
						"currentPlan": planLimitErr.CurrentPlan,
						"targetPlan":  planLimitErr.TargetPlan,
					},
				},
				"requestId": uuid.New().String(),
			})
			return
		}
		if errors.Is(err, service.ErrSubscriptionExpired) {
			h.respondError(c, http.StatusPaymentRequired, "SUBSCRIPTION_EXPIRED", err.Error())
			return
		}
		if errors.Is(err, service.ErrSubscriptionSuspended) {
			h.respondError(c, http.StatusForbidden, "SUBSCRIPTION_SUSPENDED", err.Error())
			return
		}
		h.respondError(c, http.StatusBadRequest, "STAFF_CREATION_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data":    staff,
	})
}

// ListOrganizerStaffs handles GET /api/v1/organizer/staffs
func (h *GateHandler) ListOrganizerStaffs(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	staffs, err := h.gateSvc.ListOrganizerStaffs(userID)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    staffs,
	})
}

// DeleteOrganizerStaff handles DELETE /api/v1/organizer/staffs/:id
func (h *GateHandler) DeleteOrganizerStaff(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	staffID := c.Param("id")

	if err := h.gateSvc.DeleteOrganizerStaff(userID, staffID); err != nil {
		h.respondError(c, http.StatusBadRequest, "DELETE_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Petugas staff gate berhasil dihapus",
	})
}

// UpdateGate handles PATCH /api/v1/organizer/gates/:id
func (h *GateHandler) UpdateGate(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	gateID := c.Param("id")

	var req service.UpdateGateRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	gate, err := h.gateSvc.UpdateGate(userID, gateID, &req)
	if err != nil {
		h.respondError(c, http.StatusBadRequest, "UPDATE_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    gate,
	})
}

// DeleteGate handles DELETE /api/v1/organizer/gates/:id
func (h *GateHandler) DeleteGate(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	gateID := c.Param("id")

	if err := h.gateSvc.DeleteGate(userID, gateID); err != nil {
		h.respondError(c, http.StatusBadRequest, "DELETE_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Pintu gate berhasil dihapus",
	})
}

// GetGateReport handles GET /api/v1/organizer/events/:id/gate-reports
func (h *GateHandler) GetGateReport(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	eventID := c.Param("id")

	report, err := h.gateSvc.GetGateReport(userID, eventID)
	if err != nil {
		h.respondError(c, http.StatusBadRequest, "REPORT_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    report,
	})
}

