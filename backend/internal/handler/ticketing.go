package handler

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/service"
)

// TicketingHandler handles HTTP requests for ticket holds, orders, tickets, and payments.
type TicketingHandler struct {
	ticketingSvc service.TicketingService
}

// NewTicketingHandler creates a new TicketingHandler.
func NewTicketingHandler(ticketingSvc service.TicketingService) *TicketingHandler {
	return &TicketingHandler{ticketingSvc: ticketingSvc}
}

func (h *TicketingHandler) respondError(c *gin.Context, status int, code, message string) {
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

// CreateHold reserves a seat temporarily.
// POST /api/v1/ticket-holds
func (h *TicketingHandler) CreateHold(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	var req service.CreateHoldRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	hold, err := h.ticketingSvc.CreateHold(userID, &req)
	if err != nil {
		if errors.Is(err, service.ErrSeatAlreadyHeld) {
			h.respondError(c, http.StatusConflict, "SEAT_ALREADY_HELD", err.Error())
			return
		}
		if err.Error() == "ticket purchase is exclusively reserved for visitors" {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", err.Error())
			return
		}
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data":    mapTicketHoldDTO(hold),
	})
}

// GetHoldDetails retrieves full summary and financial breakdown for a reservation hold.
// GET /api/v1/ticket-holds/:holdId
func (h *TicketingHandler) GetHoldDetails(c *gin.Context) {
	userIDVal, exists := c.Get("userId")
	if !exists {
		h.respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "Sesi tidak valid.")
		return
	}
	userID := userIDVal.(string)
	holdID := c.Param("holdId")

	details, err := h.ticketingSvc.GetHoldDetails(userID, holdID)
	if err != nil {
		if errors.Is(err, service.ErrHoldNotFound) {
			h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Reservasi tiket tidak ditemukan atau telah berakhir.")
			return
		}
		h.respondError(c, http.StatusBadRequest, "HOLD_INVALID", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    details,
	})
}


// ReleaseHold explicitly releases a temporary hold.
// DELETE /api/v1/ticket-holds/:holdId
func (h *TicketingHandler) ReleaseHold(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	holdID := c.Param("holdId")

	err := h.ticketingSvc.ReleaseHold(userID, holdID)
	if err != nil {
		if errors.Is(err, service.ErrHoldNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
	})
}

// CreateOrder creates an order from an active hold.
// POST /api/v1/orders
func (h *TicketingHandler) CreateOrder(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	idempotencyKey := c.GetHeader("Idempotency-Key")
	if idempotencyKey == "" {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", "Idempotency-Key header is required.")
		return
	}

	var req service.CreateOrderRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	order, err := h.ticketingSvc.CreateOrder(userID, &req, idempotencyKey)
	if err != nil {
		if errors.Is(err, service.ErrHoldNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		if errors.Is(err, service.ErrHoldExpired) {
			h.respondError(c, http.StatusConflict, "ORDER_EXPIRED", err.Error())
			return
		}
		if errors.Is(err, service.ErrDuplicateRequest) {
			h.respondError(c, http.StatusConflict, "DUPLICATE_REQUEST", err.Error())
			return
		}
		if err.Error() == "ticket purchase is exclusively reserved for visitors" {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", err.Error())
			return
		}
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data":    mapOrderDTO(order),
	})
}

// GetOrder retrieves order details.
// GET /api/v1/orders/:orderId
func (h *TicketingHandler) GetOrder(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	orderID := c.Param("orderId")

	order, err := h.ticketingSvc.GetOrder(userID, orderID)
	if err != nil {
		if errors.Is(err, service.ErrOrderNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Failed to retrieve order.")
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    mapOrderDTO(order),
	})
}

// ListMyTickets lists all tickets for the authenticated visitor.
// GET /api/v1/tickets
func (h *TicketingHandler) ListMyTickets(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "10"))
	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 10
	}

	tickets, total, err := h.ticketingSvc.ListTickets(userID, page, limit)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Failed to retrieve tickets.")
		return
	}

	totalPages := int(total) / limit
	if int(total)%limit != 0 {
		totalPages++
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    mapTicketDTOs(tickets),
		"pagination": gin.H{
			"page":       page,
			"limit":      limit,
			"totalItems": total,
			"totalPages": totalPages,
		},
	})
}

// GetTicket retrieves a single ticket with a secure Dynamic QR Token.
// GET /api/v1/tickets/:ticketId
func (h *TicketingHandler) GetTicket(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	ticketID := c.Param("ticketId")

	ticket, err := h.ticketingSvc.GetTicket(userID, ticketID)
	if err != nil {
		if errors.Is(err, service.ErrTicketNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Failed to retrieve ticket.")
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    mapTicketDTO(ticket),
	})
}

// InitiatePayment creates a payment record for an order.
// POST /api/v1/payments
func (h *TicketingHandler) InitiatePayment(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	idempotencyKey := c.GetHeader("Idempotency-Key")
	if idempotencyKey == "" {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", "Idempotency-Key header is required.")
		return
	}

	var req service.InitiatePaymentRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	payment, err := h.ticketingSvc.InitiatePayment(userID, &req, idempotencyKey)
	if err != nil {
		if errors.Is(err, service.ErrOrderNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		if errors.Is(err, service.ErrDuplicateRequest) {
			h.respondError(c, http.StatusConflict, "DUPLICATE_REQUEST", err.Error())
			return
		}
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data":    mapPaymentDTO(payment),
	})
}

// MidtransNotification handles official Midtrans webhook notifications.
// POST /api/v1/payments/midtrans/notification
func (h *TicketingHandler) MidtransNotification(c *gin.Context) {
	rawBody, err := io.ReadAll(c.Request.Body)
	if err != nil {
		h.respondError(c, http.StatusBadRequest, "INVALID_BODY", "Failed to read notification body.")
		return
	}

	var payload service.MidtransNotificationPayload
	if err := json.Unmarshal(rawBody, &payload); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid JSON payload.")
		return
	}

	if err := h.ticketingSvc.ProcessMidtransNotification(&payload, rawBody); err != nil {
		if strings.Contains(err.Error(), "signature") {
			h.respondError(c, http.StatusUnauthorized, "INVALID_SIGNATURE", err.Error())
			return
		}
		if errors.Is(err, service.ErrPaymentAlreadyPaid) {
			c.JSON(http.StatusOK, gin.H{"success": true, "message": "Payment already settled"})
			return
		}
		h.respondError(c, http.StatusBadRequest, "NOTIFICATION_PROCESSING_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Notification successfully processed",
	})
}

// PaymentCallback handles payment gateway webhooks (both Midtrans and legacy simulation).
// POST /api/v1/payments/callback
func (h *TicketingHandler) PaymentCallback(c *gin.Context) {
	rawBody, err := io.ReadAll(c.Request.Body)
	if err != nil {
		h.respondError(c, http.StatusBadRequest, "INVALID_BODY", "Failed to read request body.")
		return
	}

	// Check if this is a Midtrans webhook notification (contains signature_key)
	var midtransPayload service.MidtransNotificationPayload
	if err := json.Unmarshal(rawBody, &midtransPayload); err == nil && midtransPayload.SignatureKey != "" {
		if err := h.ticketingSvc.ProcessMidtransNotification(&midtransPayload, rawBody); err != nil {
			if strings.Contains(err.Error(), "signature") {
				h.respondError(c, http.StatusUnauthorized, "INVALID_SIGNATURE", err.Error())
				return
			}
			if errors.Is(err, service.ErrPaymentAlreadyPaid) {
				c.JSON(http.StatusOK, gin.H{"success": true})
				return
			}
			h.respondError(c, http.StatusBadRequest, "NOTIFICATION_PROCESSING_FAILED", err.Error())
			return
		}
		c.JSON(http.StatusOK, gin.H{"success": true})
		return
	}

	// Legacy / simulation callback format
	signatureHeader := c.GetHeader("X-Payment-Signature")
	if signatureHeader == "" {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", "X-Payment-Signature header is required.")
		return
	}

	var req service.PaymentCallbackRequest
	if err := json.Unmarshal(rawBody, &req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	err = h.ticketingSvc.ProcessPaymentCallback(&req, signatureHeader)
	if err != nil {
		if errors.Is(err, service.ErrPaymentAlreadyPaid) {
			// Already settled — respond 200 OK to avoid gateway retries
			c.JSON(http.StatusOK, gin.H{"success": true})
			return
		}
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
	})
}

// GetPayment retrieves details of a payment by ID.
// GET /api/v1/payments/:paymentId
func (h *TicketingHandler) GetPayment(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	paymentID := c.Param("paymentId")

	payment, err := h.ticketingSvc.GetPayment(userID, paymentID)
	if err != nil {
		if errors.Is(err, service.ErrPaymentNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Failed to retrieve payment status.")
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    mapPaymentDTO(payment),
	})
}

// SyncPaymentStatus verifies live transaction status directly with Midtrans and settles the order.
// POST /api/v1/payments/:paymentId/sync
func (h *TicketingHandler) SyncPaymentStatus(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	paymentID := c.Param("paymentId")

	payment, err := h.ticketingSvc.SyncPaymentStatus(userID, paymentID)
	if err != nil {
		if errors.Is(err, service.ErrPaymentNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Failed to sync payment status with Midtrans: "+err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Payment status synchronized with Midtrans",
		"data":    mapPaymentDTO(payment),
	})
}

// SimulateManualPayment simulates a completed direct manual payment without Midtrans.
// POST /api/v1/payments/:paymentId/simulate-manual
func (h *TicketingHandler) SimulateManualPayment(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	paymentID := c.Param("paymentId")

	payment, err := h.ticketingSvc.SimulateManualPayment(userID, paymentID)
	if err != nil {
		if errors.Is(err, service.ErrPaymentNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal memproses simulasi pembayaran manual: "+err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Pembayaran manual berhasil disimulasikan lunas",
		"data":    mapPaymentDTO(payment),
	})
}


