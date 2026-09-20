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

type WalletResponse struct {
	ID        string    `json:"id"`
	UserID    string    `json:"userId"`
	Balance   float64   `json:"balance"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

type WalletTransactionResponse struct {
	ID          string    `json:"id"`
	WalletID    string    `json:"walletId"`
	Type        string    `json:"type"`
	Amount      float64   `json:"amount"`
	Status      string    `json:"status"`
	ReferenceID string    `json:"referenceId"`
	Description string    `json:"description"`
	CreatedAt   time.Time `json:"createdAt"`
}

func mapWallet(w *model.Wallet) WalletResponse {
	return WalletResponse{
		ID:        w.ID,
		UserID:    w.UserID,
		Balance:   w.Balance,
		CreatedAt: w.CreatedAt,
		UpdatedAt: w.UpdatedAt,
	}
}

func mapWalletTransaction(tx *model.WalletTransaction) WalletTransactionResponse {
	desc := ""
	if tx.Description != nil {
		desc = *tx.Description
	}
	return WalletTransactionResponse{
		ID:          tx.ID,
		WalletID:    tx.WalletID,
		Type:        tx.Type,
		Amount:      tx.Amount,
		Status:      tx.Status,
		ReferenceID: tx.ReferenceID,
		Description: desc,
		CreatedAt:   tx.CreatedAt,
	}
}

func mapWalletTransactions(txs []model.WalletTransaction) []WalletTransactionResponse {
	res := make([]WalletTransactionResponse, len(txs))
	for i, tx := range txs {
		res[i] = mapWalletTransaction(&tx)
	}
	return res
}

type WalletHandler struct {
	walletSvc service.WalletService
	cache     database.Cache
}

func NewWalletHandler(walletSvc service.WalletService, cache database.Cache) *WalletHandler {
	return &WalletHandler{
		walletSvc: walletSvc,
		cache:     cache,
	}
}

func (h *WalletHandler) respondError(c *gin.Context, status int, code, message string) {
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

// GET /wallet
func (h *WalletHandler) ViewWalletBalance(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	wallet, err := h.walletSvc.GetWallet(userID)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Failed to retrieve wallet.")
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    mapWallet(wallet),
	})
}

// POST /wallet/top-up
func (h *WalletHandler) TopUpBalance(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	// Enforce Idempotency-Key
	idemKey := c.GetHeader("Idempotency-Key")
	if idemKey == "" {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", "Idempotency-Key header is required.")
		return
	}

	// Check idempotency cache
	cacheKey := "idem:topup:" + idemKey
	if cachedVal, err := h.cache.Get(cacheKey); err == nil && cachedVal != "" {
		c.Data(http.StatusOK, "application/json", []byte(cachedVal))
		return
	}

	var req struct {
		Amount        float64 `json:"amount" binding:"required,gte=10000"`
		PaymentMethod string  `json:"paymentMethod" binding:"required,oneof=CREDIT_CARD VIRTUAL_ACCOUNT QRIS"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	tx, paymentURL, snapToken, err := h.walletSvc.InitiateTopUp(userID, req.Amount, req.PaymentMethod)
	if err != nil {
		if errors.Is(err, service.ErrWalletInactive) {
			h.respondError(c, http.StatusForbidden, "WALLET_INACTIVE", err.Error())
			return
		}
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	data := gin.H{
		"transactionId": tx.ID,
		"paymentUrl":    paymentURL,
		"amount":        tx.Amount,
	}
	if snapToken != "" {
		data["snapToken"] = snapToken
	}

	resp := gin.H{
		"success": true,
		"data":    data,
	}

	// Cache the response for 10 minutes
	if respBytes, err := json.Marshal(resp); err == nil {
		_ = h.cache.Set(cacheKey, string(respBytes), 10*time.Minute)
	}

	c.JSON(http.StatusOK, resp)
}

// GET /wallet/transactions
func (h *WalletHandler) ListTransactions(c *gin.Context) {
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

	txs, total, err := h.walletSvc.ListTransactions(userID, page, limit)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Failed to retrieve transactions.")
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
		"data":    mapWalletTransactions(txs),
		"pagination": gin.H{
			"page":       page,
			"limit":      limit,
			"totalItems": total,
			"totalPages": totalPages,
		},
	})
}

// POST /wallet/refund
func (h *WalletHandler) RefundWalletBalance(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	var req struct {
		Amount            float64 `json:"amount" binding:"required,gte=10000"`
		BankCode          string  `json:"bankCode" binding:"required"`
		BankAccountNumber string  `json:"bankAccountNumber" binding:"required"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	tx, err := h.walletSvc.RequestRefund(userID, req.Amount, req.BankCode, req.BankAccountNumber)
	if err != nil {
		if errors.Is(err, repository.ErrInsufficientBalance) {
			h.respondError(c, http.StatusUnprocessableEntity, "WALLET_INSUFFICIENT_BALANCE", "Insufficient wallet balance to execute this refund.")
			return
		}
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    mapWalletTransaction(tx),
	})
}

// POST /wallet/top-up/:txId/sync
func (h *WalletHandler) SyncTopUp(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	txID := c.Param("txId")

	tx, err := h.walletSvc.SyncTopUpStatus(userID, txID)
	if err != nil {
		h.respondError(c, http.StatusBadRequest, "SYNC_FAILED", err.Error())
		return
	}

	wallet, _ := h.walletSvc.GetWallet(userID)
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Top-up status synchronized with Midtrans",
		"data": gin.H{
			"transaction": mapWalletTransaction(tx),
			"wallet":      mapWallet(wallet),
		},
	})
}

