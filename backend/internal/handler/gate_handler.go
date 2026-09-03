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
		"data": gin.H{
			"id":      gate.ID,
			"eventId": gate.EventID,
			"name":    gate.Name,
		},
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
		if errors.Is(err, service.ErrTicketAlreadyUsed) {
			c.JSON(http.StatusConflict, gin.H{
				"success":   false,
				"error":     gin.H{"code": "TICKET_ALREADY_USED", "message": err.Error()},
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
