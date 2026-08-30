package handler

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/service"
)

// SeatHandler handles HTTP requests related to Seat Map and Seats.
type SeatHandler struct {
	seatSvc service.SeatService
}

// NewSeatHandler creates a new SeatHandler.
func NewSeatHandler(seatSvc service.SeatService) *SeatHandler {
	return &SeatHandler{seatSvc: seatSvc}
}

func (h *SeatHandler) respondError(c *gin.Context, status int, code, message string) {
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

// GetEventSeatMap retrieves the seat map layout for an event.
// GET /api/v1/events/:id/seat-map
func (h *SeatHandler) GetEventSeatMap(c *gin.Context) {
	eventID := c.Param("id")

	seatMap, err := h.seatSvc.GetEventSeatMap(eventID)
	if err != nil {
		if errors.Is(err, service.ErrEventNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Event not found.")
			return
		}
		if errors.Is(err, service.ErrSeatMapNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Seat map not configured for this event.")
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    mapSeatMapDTO(seatMap, eventID),
	})
}

// ListEventSeats retrieves all seats and their current status for a specific event schedule.
// GET /api/v1/events/:id/seats
func (h *SeatHandler) ListEventSeats(c *gin.Context) {
	eventID := c.Param("id")
	scheduleID := c.Query("scheduleId")

	if scheduleID == "" {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", "Query parameter 'scheduleId' is required")
		return
	}

	seats, err := h.seatSvc.ListEventSeats(eventID, scheduleID)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    mapSeatDTOs(seats),
	})
}

// CreateSeatMap creates a new seat map template for a venue.
// POST /api/v1/organizer/seat-maps
func (h *SeatHandler) CreateSeatMap(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	var req service.CreateSeatMapRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	seatMap, err := h.seatSvc.CreateSeatMap(userID, &req)
	if err != nil {
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", "User does not have an organizer profile.")
			return
		}
		if errors.Is(err, service.ErrVenueNotFound) {
			h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", "The specified venue was not found or is outside your tenant.")
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data":    mapSeatMapDTO(seatMap, ""),
	})
}

// ListSeatMaps lists all seat map templates for a venue.
// GET /api/v1/organizer/venues/:id/seat-maps
func (h *SeatHandler) ListSeatMaps(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	venueID := c.Param("id")

	seatMaps, err := h.seatSvc.ListSeatMaps(userID, venueID)
	if err != nil {
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", "User does not have an organizer profile.")
			return
		}
		if errors.Is(err, service.ErrVenueNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "The specified venue was not found or is outside your tenant.")
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    mapSeatMapDTOs(seatMaps, ""),
	})
}

// BulkCreateSeats instantiates seats for an event.
// POST /api/v1/organizer/events/:id/seats
func (h *SeatHandler) BulkCreateSeats(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	eventID := c.Param("id")

	var req service.BulkCreateSeatsRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	seats, err := h.seatSvc.BulkCreateSeats(userID, eventID, &req)
	if err != nil {
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", "User does not have an organizer profile.")
			return
		}
		if errors.Is(err, service.ErrEventNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "The specified event was not found or is outside your tenant.")
			return
		}
		if errors.Is(err, service.ErrSeatMapNotFound) {
			h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", "The specified seat map template was not found.")
			return
		}
		if errors.Is(err, service.ErrInvalidSeatGrid) || errors.Is(err, service.ErrDuplicateSeat) {
			h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data":    mapSeatDTOs(seats),
	})
}

// UpdateSeatStatusRequest holds payload for seat block/unblock.
type UpdateSeatStatusRequest struct {
	Status string `json:"status" binding:"required,oneof=AVAILABLE BLOCKED"`
}

// UpdateSeatStatus updates status of a specific seat instance.
// PATCH /api/v1/organizer/events/:id/seats/:seatId
func (h *SeatHandler) UpdateSeatStatus(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	eventID := c.Param("id")
	seatID := c.Param("seatId")

	var req UpdateSeatStatusRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	seat, err := h.seatSvc.UpdateSeatStatus(userID, eventID, seatID, req.Status)
	if err != nil {
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", "User does not have an organizer profile.")
			return
		}
		if errors.Is(err, service.ErrEventNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "The specified event was not found or is outside your tenant.")
			return
		}
		if errors.Is(err, service.ErrSeatNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "The specified seat was not found.")
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    mapSeatDTO(seat),
	})
}
