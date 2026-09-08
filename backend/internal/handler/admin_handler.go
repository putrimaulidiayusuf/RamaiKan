package handler

import (
	"encoding/json"
	"math"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
)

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

func parsePage(c *gin.Context) (page, limit int) {
	page, _ = strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ = strconv.Atoi(c.DefaultQuery("limit", "20"))
	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 20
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

// ListOrganizers returns a paginated list of all organizers.
// GET /admin/organizers
func (h *AdminHandler) ListOrganizers(c *gin.Context) {
	page, limit := parsePage(c)

	var organizers []model.Organizer
	var total int64

	q := h.db.Model(&model.Organizer{})
	if err := q.Count(&total).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	offset := (page - 1) * limit
	if err := q.Limit(limit).Offset(offset).Order("created_at DESC").Find(&organizers).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    organizers,
		"pagination": gin.H{
			"page":       page,
			"limit":      limit,
			"totalItems": total,
			"totalPages": calcTotalPages(total, limit),
		},
	})
}

// ListSubscriptions returns a paginated list of all tenant subscriptions.
// GET /admin/subscriptions
func (h *AdminHandler) ListSubscriptions(c *gin.Context) {
	page, limit := parsePage(c)

	var subs []model.Subscription
	var total int64

	q := h.db.Model(&model.Subscription{})
	if err := q.Count(&total).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	offset := (page - 1) * limit
	if err := q.Limit(limit).Offset(offset).Order("created_at DESC").Find(&subs).Error; err != nil {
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

// ListAuditLogs returns a paginated list of audit log entries.
// GET /admin/audit-logs
func (h *AdminHandler) ListAuditLogs(c *gin.Context) {
	page, limit := parsePage(c)

	var logs []model.AuditLog
	var total int64

	q := h.db.Model(&model.AuditLog{})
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

// SystemHealth returns basic platform health metrics.
// GET /admin/system/health
func (h *AdminHandler) SystemHealth(c *gin.Context) {
	var tenantCount int64
	var userCount int64
	var eventCount int64

	h.db.Model(&model.Tenant{}).Count(&tenantCount)
	h.db.Model(&model.User{}).Count(&userCount)
	h.db.Model(&model.Event{}).Count(&eventCount)

	// Probe DB connectivity
	sqlDB, err := h.db.DB()
	dbStatus := "ok"
	if err != nil || sqlDB.Ping() != nil {
		dbStatus = "degraded"
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"status":      "ok",
			"database":    dbStatus,
			"tenants":     tenantCount,
			"users":       userCount,
			"events":      eventCount,
		},
	})
}

// ListEventsForReview returns events awaiting superadmin review or all events with status filter.
// GET /admin/events
func (h *AdminHandler) ListEventsForReview(c *gin.Context) {
	statusFilter := c.DefaultQuery("status", model.EventStatusPendingReview)
	var events []model.Event
	q := h.db.Preload("Venue").Preload("Organizer")
	if statusFilter != "ALL" {
		q = q.Where("status = ?", statusFilter)
	}
	if err := q.Order("updated_at DESC").Find(&events).Error; err != nil {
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

type AdminReviewRequest struct {
	Checklist []string `json:"checklist" binding:"required"`
}

// ReviewAndPublishEvent verifies checklist and transitions event to PUBLISHED.
// POST /admin/events/:id/publish
func (h *AdminHandler) ReviewAndPublishEvent(c *gin.Context) {
	id := c.Param("id")
	var req AdminReviewRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "INVALID_REQUEST", "Checklist verifikasi wajib diisi.")
		return
	}

	if len(req.Checklist) < 4 {
		h.respondError(c, http.StatusBadRequest, "CHECKLIST_INCOMPLETE", "Semua 4 poin ceklist verifikasi wajib dicentang sebelum publikasi event.")
		return
	}

	var event model.Event
	if err := h.db.Where("id = ?", id).First(&event).Error; err != nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Event tidak ditemukan.")
		return
	}

	checklistJSON, _ := json.Marshal(req.Checklist)
	checklistStr := string(checklistJSON)
	event.Status = model.EventStatusPublished
	event.AdminReviewChecklist = &checklistStr

	if err := h.db.Save(&event).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    event,
		"message": "Event berhasil diverifikasi dan dipublikasikan ke publik!",
	})
}

// ListPromotions lists events with submitted promotional materials.
// GET /admin/promotions
func (h *AdminHandler) ListPromotions(c *gin.Context) {
	var events []model.Event
	if err := h.db.Preload("Venue").Where("promotion_status != ?", model.PromotionStatusNone).Order("updated_at DESC").Find(&events).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    events,
	})
}

