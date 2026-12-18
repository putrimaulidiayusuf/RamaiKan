package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/service"
)

type CashierHandler struct {
	cashierSvc service.CashierService
}

func NewCashierHandler(cashierSvc service.CashierService) *CashierHandler {
	return &CashierHandler{cashierSvc: cashierSvc}
}

func (h *CashierHandler) respondError(c *gin.Context, status int, code, message string) {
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

// POST /api/v1/auth/cashier/login
func (h *CashierHandler) CashierLogin(c *gin.Context) {
	var req service.CashierLoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	resp, err := h.cashierSvc.CashierLogin(req.LoginCode)
	if err != nil {
		h.respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    resp,
	})
}

// POST /api/v1/vendors/cashiers
func (h *CashierHandler) CreateCashier(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	var req service.CreateCashierRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	cashier, err := h.cashierSvc.CreateCashier(userID, &req)
	if err != nil {
		h.respondError(c, http.StatusBadRequest, "CREATE_CASHIER_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data":    cashier,
		"message": "Akun kasir berhasil dibuat. Berikan Login Code kepada kasir untuk masuk di aplikasi Flutter POS.",
	})
}

// GET /api/v1/vendors/cashiers
func (h *CashierHandler) ListCashiers(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	cashiers, err := h.cashierSvc.ListCashiers(userID)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    cashiers,
	})
}

// PATCH /api/v1/vendors/cashiers/:id/status
func (h *CashierHandler) SetCashierStatus(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	cashierID := c.Param("id")

	var req struct {
		Active bool `json:"active"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	if err := h.cashierSvc.SetCashierStatus(userID, cashierID, req.Active); err != nil {
		h.respondError(c, http.StatusBadRequest, "UPDATE_STATUS_FAILED", err.Error())
		return
	}

	statusText := "diaktifkan"
	if !req.Active {
		statusText = "dinonaktifkan"
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Status kasir berhasil " + statusText,
	})
}

// POST /api/v1/vendors/cashiers/:id/reset-code
func (h *CashierHandler) ResetLoginCode(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	cashierID := c.Param("id")

	newCode, err := h.cashierSvc.ResetLoginCode(userID, cashierID)
	if err != nil {
		h.respondError(c, http.StatusBadRequest, "RESET_CODE_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success":   true,
		"loginCode": newCode,
		"message":   "Login Code baru kasir berhasil digenerate.",
	})
}

// DELETE /api/v1/vendors/cashiers/:id
func (h *CashierHandler) DeleteCashier(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	cashierID := c.Param("id")

	if err := h.cashierSvc.DeleteCashier(userID, cashierID); err != nil {
		h.respondError(c, http.StatusBadRequest, "DELETE_CASHIER_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Kasir berhasil dihapus",
	})
}

// POST /api/v1/vendors/cashiers/:id/assign
func (h *CashierHandler) AssignCashierToBooth(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	cashierID := c.Param("id")

	var req struct {
		BoothID string `json:"boothId" binding:"required,uuid"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	assignment, err := h.cashierSvc.AssignCashierToBooth(userID, cashierID, req.BoothID)
	if err != nil {
		h.respondError(c, http.StatusBadRequest, "ASSIGNMENT_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    assignment,
		"message": "Kasir berhasil ditugaskan ke booth.",
	})
}

// POST /api/v1/vendors/cashiers/:id/unassign
func (h *CashierHandler) UnassignCashier(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	cashierID := c.Param("id")

	if err := h.cashierSvc.UnassignCashier(userID, cashierID); err != nil {
		h.respondError(c, http.StatusBadRequest, "UNASSIGN_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Penugasan kasir berhasil diakhiri.",
	})
}

// GET /api/v1/vendors/sales/overview
func (h *CashierHandler) GetVendorSalesReport(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	report, err := h.cashierSvc.GetVendorSalesReport(userID)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "REPORT_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    report,
	})
}

// ==========================================
// Cashier Mobile Endpoints (Role: CASHIER)
// ==========================================

// GET /api/v1/cashier/assignment
func (h *CashierHandler) GetCashierAssignment(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	res, err := h.cashierSvc.GetCashierAssignment(userID)
	if err != nil {
		h.respondError(c, http.StatusBadRequest, "ASSIGNMENT_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    res,
	})
}

// GET /api/v1/cashier/booth/products
func (h *CashierHandler) GetBoothProducts(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	products, err := h.cashierSvc.GetBoothProducts(userID)
	if err != nil {
		h.respondError(c, http.StatusBadRequest, "FETCH_PRODUCTS_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    products,
	})
}

// POST /api/v1/cashier/pos/orders
func (h *CashierHandler) CreatePosOrder(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	var req service.CreatePosOrderRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	// Capture header idempotency key if body didn't pass it
	if idemHeader := c.GetHeader("Idempotency-Key"); idemHeader != "" && req.IdempotencyKey == nil {
		req.IdempotencyKey = &idemHeader
	}

	orderResp, err := h.cashierSvc.CreatePosOrder(userID, &req)
	if err != nil {
		h.respondError(c, http.StatusBadRequest, "ORDER_CREATION_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data":    orderResp,
	})
}

// GET /api/v1/cashier/pos/orders/:id
func (h *CashierHandler) GetPosOrder(c *gin.Context) {
	orderID := c.Param("id")

	order, err := h.cashierSvc.GetPosOrder(orderID)
	if err != nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    order,
	})
}

// POST /api/v1/cashier/pos/orders/:id/sync
// POST /api/v1/pos/pay/:orderId/sync
func (h *CashierHandler) SyncPosPayment(c *gin.Context) {
	orderID := c.Param("id")
	if orderID == "" {
		orderID = c.Param("orderId")
	}

	order, err := h.cashierSvc.SyncPosPaymentStatus(orderID)
	if err != nil {
		h.respondError(c, http.StatusBadRequest, "SYNC_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    order,
	})
}

// POST /api/v1/pos/pay/:orderId/confirm
// Visitor payment confirmation (Cash / EDC / Transfer / Demo fallback)
func (h *CashierHandler) ConfirmVisitorPayment(c *gin.Context) {
	orderID := c.Param("orderId")

	order, err := h.cashierSvc.ConfirmVisitorPayment(orderID)
	if err != nil {
		h.respondError(c, http.StatusBadRequest, "CONFIRM_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    order,
		"message": "Pembayaran berhasil dikonfirmasi! Transaksi selesai.",
	})
}

// GET /api/v1/cashier/transactions
func (h *CashierHandler) GetCashierTransactions(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	filterDate := c.Query("filter") // "today", "yesterday", or all

	txs, err := h.cashierSvc.GetCashierTransactions(userID, filterDate)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    txs,
	})
}

// GET /api/v1/cashier/stats
func (h *CashierHandler) GetCashierStats(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	stats, err := h.cashierSvc.GetCashierStats(userID)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    stats,
	})
}
