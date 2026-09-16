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

func (h *EventHandler) respondPlanLimitError(c *gin.Context, planLimitErr *service.PlanLimitReachedError) {
	reqID := c.GetHeader("X-Request-ID")
	if reqID == "" {
		reqID = uuid.New().String()
	}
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
		"data":    mapEventDTOs(events),
		"pagination": gin.H{
			"totalItems": total,
			"page":       page,
			"limit":      limit,
			"totalPages": totalPages,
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
		"data":    mapEventDTO(event),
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
		var planLimitErr *service.PlanLimitReachedError
		if errors.As(err, &planLimitErr) {
			h.respondPlanLimitError(c, planLimitErr)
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
		"data":    mapEventDTO(event),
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
		"data":    mapEventDTOs(events),
		"pagination": gin.H{
			"totalItems": total,
			"page":       page,
			"limit":      limit,
			"totalPages": totalPages,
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
		"data":    mapEventDTO(event),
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
		"data":    mapEventDTO(event),
	})
}

// DeleteEvent handles deleting an event by the organizer.
// DELETE /api/v1/organizer/events/:id
func (h *EventHandler) DeleteEvent(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	eventID := c.Param("id")

	err := h.eventSvc.DeleteEvent(userID, eventID)
	if err != nil {
		if errors.Is(err, service.ErrEventNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Event tidak ditemukan atau bukan milik Anda.")
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal menghapus event: "+err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Event dan seluruh data terkait berhasil dihapus.",
	})
}

// GetEventSchedules handles retrieving schedules for a public event.
// GET /api/v1/events/:id/schedules
func (h *EventHandler) GetEventSchedules(c *gin.Context) {
	eventID := c.Param("id")

	schedules, err := h.eventSvc.GetEventSchedules(eventID)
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
		"data":    mapEventScheduleDTOs(schedules),
	})
}

// GetEventCategories handles retrieving public ticket categories for an event.
// GET /api/v1/events/:id/categories
func (h *EventHandler) GetEventCategories(c *gin.Context) {
	eventID := c.Param("id")

	categories, err := h.eventSvc.GetEventCategories(eventID)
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
		"data":    mapTicketCategoryDTOs(categories),
	})
}

// GetEventSalesReport retrieves the sales report for an organizer's event.
// GET /api/v1/organizer/events/:id/sales
func (h *EventHandler) GetEventSalesReport(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	eventID := c.Param("id")

	totalSales, ticketsSold, targetCapacity, err := h.eventSvc.GetSalesReport(userID, eventID)
	if err != nil {
		if errors.Is(err, service.ErrEventNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Event not found or access denied.")
			return
		}
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"totalSales":     totalSales,
			"ticketsSold":    ticketsSold,
			"targetCapacity": targetCapacity,
		},
	})
}

// GetEventAttendees retrieves a paginated attendees list for an event.
// GET /api/v1/organizer/events/:id/attendees
func (h *EventHandler) GetEventAttendees(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	eventID := c.Param("id")

	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	if page < 1 {
		page = 1
	}
	if limit < 1 {
		limit = 20
	}

	tickets, total, err := h.eventSvc.GetAttendees(userID, eventID, page, limit)
	if err != nil {
		if errors.Is(err, service.ErrEventNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Event not found or access denied.")
			return
		}
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	totalPages := 0
	if limit > 0 {
		totalPages = int(math.Ceil(float64(total) / float64(limit)))
	}
	if totalPages == 0 {
		totalPages = 1
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    mapAttendeeDTOs(tickets),
		"pagination": gin.H{
			"page":       page,
			"limit":      limit,
			"totalItems": total,
			"totalPages": totalPages,
		},
	})
}

// GetEventAnalytics retrieves real-time event analytics.
// GET /api/v1/organizer/events/:id/analytics
func (h *EventHandler) GetEventAnalytics(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	eventID := c.Param("id")

	ticketsSold, checkInCount, vendorGross, err := h.eventSvc.GetAnalytics(userID, eventID)
	if err != nil {
		if errors.Is(err, service.ErrEventNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Event not found or access denied.")
			return
		}
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	checkInPercentage := 0.0
	if ticketsSold > 0 {
		checkInPercentage = (float64(checkInCount) / float64(ticketsSold)) * 100.0
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"ticketsSold":        ticketsSold,
			"checkInPercentage":  checkInPercentage,
			"checkInCount":       checkInCount,
			"vendorGrossRevenue": vendorGross,
		},
	})
}

// CreateEventPayout handles a request to withdraw settled event ticketing sales.
// POST /api/v1/organizer/payouts
func (h *EventHandler) CreateEventPayout(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	var req service.CreatePayoutRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	payout, err := h.eventSvc.CreatePayout(userID, &req)
	if err != nil {
		if errors.Is(err, service.ErrEventNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Event not found or access denied.")
			return
		}
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", err.Error())
			return
		}
		if errors.Is(err, service.ErrInsufficientRevenue) {
			h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data":    payout,
	})
}

// ListEventPayouts handles GET /api/v1/organizer/payouts
func (h *EventHandler) ListEventPayouts(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	page, limit := parsePage(c)
	payouts, total, err := h.eventSvc.ListPayouts(userID, page, limit)
	if err != nil {
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	totalPages := calcTotalPages(total, limit)
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    payouts,
		"pagination": gin.H{
			"page":       page,
			"limit":      limit,
			"totalItems": total,
			"totalPages": totalPages,
		},
	})
}

// CreateTicketCategory handles POST /api/v1/organizer/events/:id/categories
func (h *EventHandler) CreateTicketCategory(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	eventID := c.Param("id")

	var req service.CreateTicketCategoryRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	cat, err := h.eventSvc.CreateTicketCategory(userID, eventID, &req)
	if err != nil {
		var planLimitErr *service.PlanLimitReachedError
		if errors.As(err, &planLimitErr) {
			h.respondPlanLimitError(c, planLimitErr)
			return
		}
		if errors.Is(err, service.ErrEventNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Event not found or access denied.")
			return
		}
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", err.Error())
			return
		}
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data":    mapTicketCategoryDTO(cat),
	})
}

// ListTicketCategories handles GET /api/v1/organizer/events/:id/categories
func (h *EventHandler) ListTicketCategories(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	eventID := c.Param("id")

	categories, err := h.eventSvc.ListTicketCategories(userID, eventID)
	if err != nil {
		if errors.Is(err, service.ErrEventNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Event not found or access denied.")
			return
		}
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    mapTicketCategoryDTOs(categories),
	})
}

// UpdateTicketCategory handles PATCH /api/v1/organizer/events/:id/categories/:categoryId
func (h *EventHandler) UpdateTicketCategory(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	eventID := c.Param("id")
	categoryID := c.Param("categoryId")

	var req service.UpdateTicketCategoryRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	cat, err := h.eventSvc.UpdateTicketCategory(userID, eventID, categoryID, &req)
	if err != nil {
		var planLimitErr *service.PlanLimitReachedError
		if errors.As(err, &planLimitErr) {
			h.respondPlanLimitError(c, planLimitErr)
			return
		}
		if errors.Is(err, service.ErrEventNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Event not found or access denied.")
			return
		}
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", err.Error())
			return
		}
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    mapTicketCategoryDTO(cat),
	})
}

// DeleteTicketCategory handles DELETE /api/v1/organizer/events/:id/categories/:categoryId
func (h *EventHandler) DeleteTicketCategory(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	eventID := c.Param("id")
	categoryID := c.Param("categoryId")

	err := h.eventSvc.DeleteTicketCategory(userID, eventID, categoryID)
	if err != nil {
		if errors.Is(err, service.ErrEventNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Event not found or access denied.")
			return
		}
		if errors.Is(err, service.ErrCategoryHasTickets) {
			h.respondError(c, http.StatusConflict, "CONFLICT", err.Error())
			return
		}
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"id":      categoryID,
			"deleted": true,
		},
	})
}

// CreateEventSchedule handles POST /api/v1/organizer/events/:id/schedules
func (h *EventHandler) CreateEventSchedule(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	eventID := c.Param("id")

	var req service.CreateEventScheduleRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	sched, err := h.eventSvc.CreateEventSchedule(userID, eventID, &req)
	if err != nil {
		if errors.Is(err, service.ErrEventNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Event not found or access denied.")
			return
		}
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", err.Error())
			return
		}
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data":    mapEventScheduleDTO(sched),
	})
}

// ListEventSchedules handles GET /api/v1/organizer/events/:id/schedules
func (h *EventHandler) ListEventSchedules(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	eventID := c.Param("id")

	schedules, err := h.eventSvc.ListEventSchedules(userID, eventID)
	if err != nil {
		if errors.Is(err, service.ErrEventNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Event not found or access denied.")
			return
		}
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    mapEventScheduleDTOs(schedules),
	})
}

// UpdateEventSchedule handles PATCH /api/v1/organizer/events/:id/schedules/:scheduleId
func (h *EventHandler) UpdateEventSchedule(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	eventID := c.Param("id")
	scheduleID := c.Param("scheduleId")

	var req service.UpdateEventScheduleRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	sched, err := h.eventSvc.UpdateEventSchedule(userID, eventID, scheduleID, &req)
	if err != nil {
		if errors.Is(err, service.ErrEventNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Event not found or access denied.")
			return
		}
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", err.Error())
			return
		}
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    mapEventScheduleDTO(sched),
	})
}

// DeleteEventSchedule handles DELETE /api/v1/organizer/events/:id/schedules/:scheduleId
func (h *EventHandler) DeleteEventSchedule(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	eventID := c.Param("id")
	scheduleID := c.Param("scheduleId")

	err := h.eventSvc.DeleteEventSchedule(userID, eventID, scheduleID)
	if err != nil {
		if errors.Is(err, service.ErrEventNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Event not found or access denied.")
			return
		}
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"id":      scheduleID,
			"deleted": true,
		},
	})
}

// RequestReview handles POST /api/v1/organizer/events/:id/request-review
func (h *EventHandler) RequestReview(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	eventID := c.Param("id")

	event, err := h.eventSvc.RequestEventReview(userID, eventID)
	if err != nil {
		if errors.Is(err, service.ErrEventNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Event not found or access denied.")
			return
		}
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    mapEventDTO(event),
		"message": "Pengajuan publikasi event berhasil dikirim ke Superadmin untuk direview.",
	})
}

// SubmitPromotion handles POST /api/v1/organizer/events/:id/promote
func (h *EventHandler) SubmitPromotion(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	eventID := c.Param("id")

	var req service.SubmitPromotionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	event, err := h.eventSvc.SubmitEventPromotion(userID, eventID, &req)
	if err != nil {
		if errors.Is(err, service.ErrEventNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Event not found or access denied.")
			return
		}
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    mapEventDTO(event),
		"message": "Materi promosi event (foto 3:4 dan deskripsi) berhasil diajukan ke Admin.",
	})
}

