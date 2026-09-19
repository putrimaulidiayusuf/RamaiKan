package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/service"
)

type WarQueueHandler struct {
	warQueueSvc service.WarQueueService
}

func NewWarQueueHandler(warQueueSvc service.WarQueueService) *WarQueueHandler {
	return &WarQueueHandler{
		warQueueSvc: warQueueSvc,
	}
}

func (h *WarQueueHandler) respondError(c *gin.Context, status int, code, message string) {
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

type EnterWarQueueRequest struct {
	HoldID          string `json:"holdId" binding:"required"`
	ClientTimestamp int64  `json:"clientTimestamp"`
}

// EnterQueue registers user into fair checkout queue.
// POST /api/v1/tickets/war-queue/enter
func (h *WarQueueHandler) EnterQueue(c *gin.Context) {
	userID := c.GetString("userId")
	if userID == "" {
		h.respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "Silakan masuk terlebih dahulu.")
		return
	}

	var req EnterWarQueueRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "INVALID_REQUEST", "Parameter reservasi tidak lengkap.")
		return
	}

	res, err := h.warQueueSvc.EnterQueue(userID, req.HoldID, req.ClientTimestamp)
	if err != nil {
		h.respondError(c, http.StatusBadRequest, "QUEUE_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    res,
	})
}

// GetQueueStatus checks current position and session state.
// GET /api/v1/tickets/war-queue/status
func (h *WarQueueHandler) GetQueueStatus(c *gin.Context) {
	userID := c.GetString("userId")
	if userID == "" {
		h.respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "Silakan masuk terlebih dahulu.")
		return
	}

	holdID := c.Query("holdId")
	if holdID == "" {
		h.respondError(c, http.StatusBadRequest, "INVALID_REQUEST", "Parameter holdId wajib disertakan.")
		return
	}

	res, err := h.warQueueSvc.GetQueueStatus(userID, holdID)
	if err != nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    res,
	})
}

type LeaveWarQueueRequest struct {
	HoldID string `json:"holdId" binding:"required"`
}

// LeaveQueue releases current queue position.
// POST /api/v1/tickets/war-queue/leave
func (h *WarQueueHandler) LeaveQueue(c *gin.Context) {
	userID := c.GetString("userId")
	if userID == "" {
		h.respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "Silakan masuk terlebih dahulu.")
		return
	}

	var req LeaveWarQueueRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "INVALID_REQUEST", "Parameter holdId wajib disertakan.")
		return
	}

	if err := h.warQueueSvc.LeaveQueue(userID, req.HoldID); err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Berhasil keluar dari antrean",
	})
}
