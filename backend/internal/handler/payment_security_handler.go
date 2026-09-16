package handler

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/service"
)

type PaymentSecurityHandler struct {
	paymentSecSvc service.PaymentSecurityService
}

func NewPaymentSecurityHandler(paymentSecSvc service.PaymentSecurityService) *PaymentSecurityHandler {
	return &PaymentSecurityHandler{paymentSecSvc: paymentSecSvc}
}

func (h *PaymentSecurityHandler) respondError(c *gin.Context, status int, code, message string) {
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

type VerifyCodePayload struct {
	Code string `json:"code" binding:"required"`
}

type SetCodePayload struct {
	CurrentCode *string `json:"currentCode"`
	NewCode     string  `json:"newCode" binding:"required"`
}

// GetPaymentConfig returns current payment settings overview and whether code is set.
// GET /api/v1/settings/payment
func (h *PaymentSecurityHandler) GetPaymentConfig(c *gin.Context) {
	userIDVal, exists := c.Get("userId")
	if !exists {
		h.respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing authentication context")
		return
	}
	userID := userIDVal.(string)

	cfg, err := h.paymentSecSvc.GetPaymentConfig(userID)
	if err != nil {
		if errors.Is(err, service.ErrUnauthorizedOwnerOnly) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    cfg,
	})
}

// VerifySecurityCode validates the 6-digit payment security code.
// POST /api/v1/settings/payment/verify-code
func (h *PaymentSecurityHandler) VerifySecurityCode(c *gin.Context) {
	userIDVal, exists := c.Get("userId")
	if !exists {
		h.respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing authentication context")
		return
	}
	userID := userIDVal.(string)

	var req VerifyCodePayload
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", "Kode keamanan harus diisi")
		return
	}

	valid, err := h.paymentSecSvc.VerifySecurityCode(userID, req.Code)
	if err != nil {
		if errors.Is(err, service.ErrSecurityCodeMismatch) {
			h.respondError(c, http.StatusUnauthorized, "SECURITY_CODE_MISMATCH", err.Error())
			return
		}
		if errors.Is(err, service.ErrSecurityCodeNotSet) {
			h.respondError(c, http.StatusBadRequest, "SECURITY_CODE_NOT_SET", err.Error())
			return
		}
		if errors.Is(err, service.ErrUnauthorizedOwnerOnly) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"verified": valid,
			"message":  "Kode keamanan pembayaran terverifikasi",
		},
	})
}

// SetSecurityCode sets or updates the 6-digit payment security code.
// POST /api/v1/settings/payment/set-code
func (h *PaymentSecurityHandler) SetSecurityCode(c *gin.Context) {
	userIDVal, exists := c.Get("userId")
	if !exists {
		h.respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing authentication context")
		return
	}
	userID := userIDVal.(string)

	var req SetCodePayload
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", "Kode baru harus diisi")
		return
	}

	err := h.paymentSecSvc.SetSecurityCode(userID, req.CurrentCode, req.NewCode)
	if err != nil {
		if errors.Is(err, service.ErrInvalidSecurityCodeFormat) {
			h.respondError(c, http.StatusBadRequest, "INVALID_FORMAT", err.Error())
			return
		}
		if errors.Is(err, service.ErrSecurityCodeMismatch) {
			h.respondError(c, http.StatusUnauthorized, "SECURITY_CODE_MISMATCH", err.Error())
			return
		}
		if errors.Is(err, service.ErrCurrentCodeRequired) {
			h.respondError(c, http.StatusBadRequest, "CURRENT_CODE_REQUIRED", err.Error())
			return
		}
		if errors.Is(err, service.ErrUnauthorizedOwnerOnly) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Kode keamanan pembayaran berhasil diperbarui",
	})
}

// UpdatePaymentConfig updates payout bank details.
// PATCH /api/v1/settings/payment
func (h *PaymentSecurityHandler) UpdatePaymentConfig(c *gin.Context) {
	userIDVal, exists := c.Get("userId")
	if !exists {
		h.respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "Missing authentication context")
		return
	}
	userID := userIDVal.(string)

	var req service.UpdatePaymentConfigRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	err := h.paymentSecSvc.UpdatePaymentConfig(userID, &req)
	if err != nil {
		if errors.Is(err, service.ErrUnauthorizedOwnerOnly) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Konfigurasi rekening pembayaran berhasil disimpan",
	})
}
