package handler

import (
	"encoding/json"
	"errors"
	"math"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/database"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/repository"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/service"
)

type VendorResponse struct {
	ID        string    `json:"id"`
	TenantID  string    `json:"tenantId"`
	Name      string    `json:"name"`
	OwnerID   *string   `json:"ownerId"`
	CreatedAt time.Time `json:"createdAt"`
}

type BoothTransactionResponse struct {
	ID        string    `json:"id"`
	BoothID   string    `json:"boothId"`
	WalletID  string    `json:"walletId"`
	Amount    float64   `json:"amount"`
	Type      string    `json:"type"`
	Status    string    `json:"status"`
	CreatedAt time.Time `json:"createdAt"`
}

func mapVendor(v *model.Vendor) VendorResponse {
	return VendorResponse{
		ID:        v.ID,
		TenantID:  v.TenantID,
		Name:      v.Name,
		OwnerID:   v.OwnerID,
		CreatedAt: v.CreatedAt,
	}
}

func mapBoothTransaction(tx *model.BoothTransaction) BoothTransactionResponse {
	return BoothTransactionResponse{
		ID:        tx.ID,
		BoothID:   tx.BoothID,
		WalletID:  tx.WalletID,
		Amount:    tx.Amount,
		Type:      tx.Type,
		Status:    tx.Status,
		CreatedAt: tx.CreatedAt,
	}
}

func mapBoothTransactions(txs []model.BoothTransaction) []BoothTransactionResponse {
	res := make([]BoothTransactionResponse, len(txs))
	for i, tx := range txs {
		res[i] = mapBoothTransaction(&tx)
	}
	return res
}

type VendorHandler struct {
	vendorSvc service.VendorService
	cache     database.Cache
}

func NewVendorHandler(vendorSvc service.VendorService, cache database.Cache) *VendorHandler {
	return &VendorHandler{
		vendorSvc: vendorSvc,
		cache:     cache,
	}
}

func (h *VendorHandler) respondError(c *gin.Context, status int, code, message string) {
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

// POST /organizer/vendors
func (h *VendorHandler) RegisterVendor(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	var req struct {
		Name       string `json:"name" binding:"required"`
		OwnerEmail string `json:"ownerEmail" binding:"required,email"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	vendor, err := h.vendorSvc.CreateVendor(userID, req.Name, req.OwnerEmail)
	if err != nil {
		if errors.Is(err, service.ErrUserNotFound) {
			h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", "User with this email not found.")
			return
		}
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data":    mapVendor(vendor),
	})
}

// ListOrganizerVendors handles GET /api/v1/organizer/vendors
func (h *VendorHandler) ListOrganizerVendors(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	vendors, err := h.vendorSvc.ListVendorsByOrganizer(userID)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    vendors,
	})
}

// POST /booth-transactions
func (h *VendorHandler) ProcessBoothPayment(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	// Enforce Idempotency-Key
	idemKey := c.GetHeader("Idempotency-Key")
	if idemKey == "" {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", "Idempotency-Key header is required.")
		return
	}

	// Check idempotency cache
	cacheKey := "idem:boothpay:" + idemKey
	if cachedVal, err := h.cache.Get(cacheKey); err == nil && cachedVal != "" {
		c.Data(http.StatusCreated, "application/json", []byte(cachedVal))
		return
	}

	var req struct {
		QRToken string  `json:"qrToken" binding:"required"`
		Amount  float64 `json:"amount" binding:"required,gte=100"`
		BoothID string  `json:"boothId" binding:"required,uuid"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	tx, err := h.vendorSvc.ProcessBoothPayment(userID, req.BoothID, req.QRToken, req.Amount)
	if err != nil {
		if errors.Is(err, repository.ErrInsufficientBalance) {
			h.respondError(c, http.StatusUnprocessableEntity, "WALLET_INSUFFICIENT_BALANCE", "Insufficient wallet balance for this booth purchase.")
			return
		}
		if errors.Is(err, service.ErrBoothNotFound) || errors.Is(err, service.ErrVendorNotFound) || errors.Is(err, repository.ErrWalletNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		if errors.Is(err, service.ErrTenantMismatch) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", err.Error())
			return
		}
		if errors.Is(err, service.ErrInvalidWalletQRToken) {
			h.respondError(c, http.StatusBadRequest, "INVALID_QR_TOKEN", err.Error())
			return
		}
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	resp := gin.H{
		"success": true,
		"data":    mapBoothTransaction(tx),
	}

	// Cache for 10 minutes
	if respBytes, err := json.Marshal(resp); err == nil {
		_ = h.cache.Set(cacheKey, string(respBytes), 10*time.Minute)
	}

	c.JSON(http.StatusCreated, resp)
}

// GET /vendors/sales
func (h *VendorHandler) ListBoothSales(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "10"))
	if page < 1 {
		page = 1
	}
	if limit < 1 {
		limit = 10
	}

	txs, total, err := h.vendorSvc.ListBoothSales(userID, page, limit)
	if err != nil {
		if errors.Is(err, service.ErrVendorNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Failed to retrieve booth sales.")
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
		"data":    mapBoothTransactions(txs),
		"pagination": gin.H{
			"page":       page,
			"limit":      limit,
			"totalItems": total,
			"totalPages": totalPages,
		},
	})
}

// POST /vendors/refunds
func (h *VendorHandler) RefundBoothTransaction(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	var req struct {
		TransactionID string `json:"transactionId" binding:"required,uuid"`
		Reason        string `json:"reason" binding:"required"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	tx, err := h.vendorSvc.RefundBoothTransaction(userID, req.TransactionID, req.Reason)
	if err != nil {
		if errors.Is(err, service.ErrBoothTxAlreadyRefunded) {
			h.respondError(c, http.StatusConflict, "CONFLICT", err.Error())
			return
		}
		if errors.Is(err, service.ErrTenantMismatch) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", err.Error())
			return
		}
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    mapBoothTransaction(tx),
	})
}
