package handler

import (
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
