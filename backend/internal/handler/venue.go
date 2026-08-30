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

// VenueHandler handles HTTP requests related to Venue operations.
type VenueHandler struct {
	venueSvc service.VenueService
}

// NewVenueHandler creates a new VenueHandler.
func NewVenueHandler(venueSvc service.VenueService) *VenueHandler {
	return &VenueHandler{venueSvc: venueSvc}
}

func (h *VenueHandler) respondError(c *gin.Context, status int, code, message string) {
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

// CreateVenue handles creating a new venue.
// POST /api/v1/organizer/venues
func (h *VenueHandler) CreateVenue(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	var req service.CreateVenueRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	venue, err := h.venueSvc.CreateVenue(userID, &req)
	if err != nil {
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", "User does not have an organizer profile.")
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data":    mapVenueDTO(venue),
	})
}

// ListVenues handles listing organizer's venues.
// GET /api/v1/organizer/venues
func (h *VenueHandler) ListVenues(c *gin.Context) {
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

	venues, total, err := h.venueSvc.ListVenues(userID, page, limit)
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
		"data":    mapVenueDTOs(venues),
		"pagination": gin.H{
			"totalItems": total,
			"page":       page,
			"limit":      limit,
			"totalPages": totalPages,
		},
	})
}

// GetVenue handles retrieving venue detail.
// GET /api/v1/organizer/venues/:id
func (h *VenueHandler) GetVenue(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	venueID := c.Param("id")

	venue, err := h.venueSvc.GetVenue(userID, venueID)
	if err != nil {
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", "User does not have an organizer profile.")
			return
		}
		if errors.Is(err, service.ErrVenueNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "The requested venue was not found or is outside your tenant.")
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    mapVenueDTO(venue),
	})
}

// UpdateVenue handles updating venue properties.
// PATCH /api/v1/organizer/venues/:id
func (h *VenueHandler) UpdateVenue(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	venueID := c.Param("id")

	var req service.UpdateVenueRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	venue, err := h.venueSvc.UpdateVenue(userID, venueID, &req)
	if err != nil {
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", "User does not have an organizer profile.")
			return
		}
		if errors.Is(err, service.ErrVenueNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "The requested venue was not found or is outside your tenant.")
			return
		}
		if errors.Is(err, service.ErrVenueHasActive) {
			h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    mapVenueDTO(venue),
	})
}

// DeleteVenue handles logical deactivation of a venue.
// DELETE /api/v1/organizer/venues/:id
func (h *VenueHandler) DeleteVenue(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	venueID := c.Param("id")

	err := h.venueSvc.DeleteVenue(userID, venueID)
	if err != nil {
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", "User does not have an organizer profile.")
			return
		}
		if errors.Is(err, service.ErrVenueNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "The requested venue was not found or is outside your tenant.")
			return
		}
		if errors.Is(err, service.ErrVenueHasActive) {
			h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
	})
}
