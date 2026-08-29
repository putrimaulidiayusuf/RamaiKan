package handler

import (
	"errors"
	"math"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/service"
)

// EventHandler handles HTTP requests related to Event operations.
type EventHandler struct {
	eventSvc service.EventService
}

// NewEventHandler creates a new EventHandler.
func NewEventHandler(eventSvc service.EventService) *EventHandler {
	return &EventHandler{eventSvc: eventSvc}
}

// Helper to respond with standard error structure.
func (h *EventHandler) respondError(c *gin.Context, status int, code, message string) {
	reqID := c.GetHeader("X-Request-ID")
	if reqID == "" {
		reqID = "req-" + uuid.New().String()[:8]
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

// ListEvents handles fetching a paginated list of published public events.
// GET /api/v1/events
func (h *EventHandler) ListEvents(c *gin.Context) {
	page := 1
	limit := 10

	if pageStr := c.Query("page"); pageStr != "" {
		if p, err := strconv.Atoi(pageStr); err == nil && p > 0 {
			page = p
		}
	}
	if limitStr := c.Query("limit"); limitStr != "" {
		if l, err := strconv.Atoi(limitStr); err == nil && l > 0 {
			limit = l
		}
	}

	events, total, err := h.eventSvc.ListPublicEvents(page, limit)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	totalPages := int(math.Ceil(float64(total) / float64(limit)))
	if totalPages == 0 {
		totalPages = 1
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    events,
		"pagination": gin.H{
			"total": total,
			"page":  page,
			"limit": limit,
			"pages": totalPages,
		},
	})
}

// GetEvent handles retrieving a specific public event detail.
// GET /api/v1/events/:id
func (h *EventHandler) GetEvent(c *gin.Context) {
	eventID := c.Param("id")

	event, err := h.eventSvc.GetPublicEvent(eventID)
	if err != nil {
		if errors.Is(err, service.ErrEventNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "The requested event was not found.")
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    event,
	})
}

// CreateEvent handles creating a new event for an organizer.
// POST /api/v1/organizer/events
func (h *EventHandler) CreateEvent(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	var req service.CreateEventRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	event, err := h.eventSvc.CreateEvent(userID, &req)
	if err != nil {
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", "User does not have an organizer profile.")
			return
		}
		if errors.Is(err, service.ErrInvalidDates) {
			h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", "Event start time must be before end time.")
			return
		}
		if errors.Is(err, service.ErrVenueNotFound) {
			h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", "The specified venue was not found in your tenant context.")
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data":    event,
	})
}

// ListOrganizerEvents handles fetching a paginated list of events for the logged-in organizer.
// GET /api/v1/organizer/events
func (h *EventHandler) ListOrganizerEvents(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	page := 1
	limit := 10

	if pageStr := c.Query("page"); pageStr != "" {
		if p, err := strconv.Atoi(pageStr); err == nil && p > 0 {
			page = p
		}
	}
	if limitStr := c.Query("limit"); limitStr != "" {
		if l, err := strconv.Atoi(limitStr); err == nil && l > 0 {
			limit = l
		}
	}

	events, total, err := h.eventSvc.ListEvents(userID, page, limit)
	if err != nil {
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", "User does not have an organizer profile.")
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	totalPages := int(math.Ceil(float64(total) / float64(limit)))
	if totalPages == 0 {
		totalPages = 1
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    events,
		"pagination": gin.H{
			"total": total,
			"page":  page,
			"limit": limit,
			"pages": totalPages,
		},
	})
}

// GetOrganizerEvent handles retrieving a specific organizer event detail.
// GET /api/v1/organizer/events/:id
func (h *EventHandler) GetOrganizerEvent(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	eventID := c.Param("id")

	event, err := h.eventSvc.GetEvent(userID, eventID)
	if err != nil {
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", "User does not have an organizer profile.")
			return
		}
		if errors.Is(err, service.ErrEventNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "The requested event was not found or is outside your tenant.")
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    event,
	})
}

// UpdateEvent handles modifying details of an event (partial update).
// PATCH /api/v1/organizer/events/:id
func (h *EventHandler) UpdateEvent(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	eventID := c.Param("id")

	var req service.UpdateEventRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	event, err := h.eventSvc.UpdateEvent(userID, eventID, &req)
	if err != nil {
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", "User does not have an organizer profile.")
			return
		}
		if errors.Is(err, service.ErrEventNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "The requested event was not found or is outside your tenant.")
			return
		}
		if errors.Is(err, service.ErrInvalidDates) {
			h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", "Event start time must be before end time.")
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    event,
	})
}
