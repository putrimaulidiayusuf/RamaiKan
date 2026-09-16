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

// DELETE /organizer/vendors/:vendorId
func (h *VendorHandler) DeleteOrganizerVendor(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	vendorID := c.Param("vendorId")

	if err := h.vendorSvc.DeleteOrganizerVendor(userID, vendorID); err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Vendor berhasil dihapus dari daftar organizer.",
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

// POST /organizer/events/:id/vendor-invitations
func (h *VendorHandler) InviteVendorToEvent(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	eventID := c.Param("id")

	var req struct {
		VendorID string `json:"vendorId" binding:"required,uuid"`
		Notes    string `json:"notes"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	ev, err := h.vendorSvc.InviteVendorToEvent(userID, eventID, req.VendorID, req.Notes)
	if err != nil {
		if errors.Is(err, service.ErrTenantMismatch) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", err.Error())
			return
		}
		if errors.Is(err, service.ErrVendorNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data":    ev,
	})
}

// GET /organizer/events/:id/vendors
func (h *VendorHandler) ListEventVendorsForOrganizer(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	eventID := c.Param("id")
	status := c.Query("status")

	evs, err := h.vendorSvc.ListEventVendorsForOrganizer(userID, eventID, status)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    evs,
	})
}

// POST /organizer/events/:id/vendor-applications/:appId/review
func (h *VendorHandler) ReviewVendorApplication(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	eventID := c.Param("id")
	appID := c.Param("appId")

	var req struct {
		Approve bool `json:"approve"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	ev, err := h.vendorSvc.ReviewApplication(userID, eventID, appID, req.Approve)
	if err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    ev,
	})
}

// POST /organizer/events/:id/vendors/:vendorId/booths
func (h *VendorHandler) AssignBooth(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	eventID := c.Param("id")
	vendorID := c.Param("vendorId")

	var req struct {
		BoothName     string `json:"boothName" binding:"required"`
		BoothLocation string `json:"boothLocation"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	booth, err := h.vendorSvc.AssignBooth(userID, eventID, vendorID, req.BoothName, req.BoothLocation)
	if err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data":    booth,
	})
}

// GET /organizer/vendor-directory
func (h *VendorHandler) SearchVendorDirectory(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	query := c.Query("q")

	vendors, err := h.vendorSvc.SearchVendorsForOrganizer(userID, query)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    vendors,
	})
}

// GET /vendors/profile
func (h *VendorHandler) GetVendorProfile(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	profile, err := h.vendorSvc.GetVendorProfile(userID)
	if err != nil {
		h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Vendor profile not found.")
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    profile,
	})
}

// GET /vendors/overview
func (h *VendorHandler) GetVendorOverview(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	overview, err := h.vendorSvc.GetVendorOverview(userID)
	if err != nil {
		if errors.Is(err, service.ErrVendorNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    overview,
	})
}

// GET /vendors/available-events
func (h *VendorHandler) ListAvailableEvents(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	events, err := h.vendorSvc.ListAvailableEventsForVendor(userID)
	if err != nil {
		if errors.Is(err, service.ErrVendorNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    events,
	})
}

// POST /vendors/events/:id/apply
func (h *VendorHandler) ApplyToEvent(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	eventID := c.Param("id")

	var req struct {
		Notes string `json:"notes"`
	}
	_ = c.ShouldBindJSON(&req)

	ev, err := h.vendorSvc.ApplyToEvent(userID, eventID, req.Notes)
	if err != nil {
		if errors.Is(err, service.ErrVendorNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data":    ev,
	})
}

// GET /vendors/applications
func (h *VendorHandler) ListMyApplications(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	apps, err := h.vendorSvc.ListVendorApplications(userID)
	if err != nil {
		if errors.Is(err, service.ErrVendorNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    apps,
	})
}

// GET /vendors/invitations
func (h *VendorHandler) ListMyInvitations(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	invites, err := h.vendorSvc.ListVendorInvitations(userID)
	if err != nil {
		if errors.Is(err, service.ErrVendorNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    invites,
	})
}

// POST /vendors/invitations/:id/respond
func (h *VendorHandler) RespondToInvitation(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	invitationID := c.Param("id")

	var req struct {
		Accept bool `json:"accept"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	ev, err := h.vendorSvc.RespondToInvitation(userID, invitationID, req.Accept)
	if err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    ev,
	})
}

// GET /vendors/booths
func (h *VendorHandler) ListMyBooths(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	booths, err := h.vendorSvc.ListVendorAssignedBooths(userID)
	if err != nil {
		if errors.Is(err, service.ErrVendorNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    booths,
	})
}

// POST /vendors/booths - Create a new booth for the vendor
func (h *VendorHandler) CreateBooth(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	var req service.CreateBoothRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	booth, err := h.vendorSvc.CreateVendorBooth(userID, &req)
	if err != nil {
		if errors.Is(err, service.ErrVendorNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusBadRequest, "CREATE_BOOTH_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data":    booth,
	})
}

// PATCH /vendors/booths/:id - Update booth details
func (h *VendorHandler) UpdateBooth(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	boothID := c.Param("id")

	var req service.UpdateBoothRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	booth, err := h.vendorSvc.UpdateVendorBooth(userID, boothID, &req)
	if err != nil {
		if errors.Is(err, service.ErrVendorNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusBadRequest, "UPDATE_BOOTH_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    booth,
	})
}

// DELETE /vendors/booths/:id - Delete a vendor booth
func (h *VendorHandler) DeleteBooth(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	boothID := c.Param("id")

	if err := h.vendorSvc.DeleteVendorBooth(userID, boothID); err != nil {
		if errors.Is(err, service.ErrVendorNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusBadRequest, "DELETE_BOOTH_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Booth berhasil dihapus",
	})
}

// POST /vendors/gates - Create a new vendor booth gate
func (h *VendorHandler) CreateGate(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	var req service.CreateVendorGateRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	gate, err := h.vendorSvc.CreateVendorGate(userID, &req)
	if err != nil {
		if errors.Is(err, service.ErrVendorNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusBadRequest, "CREATE_GATE_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data":    gate,
	})
}

// GET /vendors/gates - List gates owned by vendor
func (h *VendorHandler) ListGates(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	gates, err := h.vendorSvc.ListVendorGates(userID)
	if err != nil {
		if errors.Is(err, service.ErrVendorNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    gates,
	})
}

// GET /vendors/gates/connected - List gates from connected events where vendor has booths
func (h *VendorHandler) ListConnectedEventGates(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	gates, err := h.vendorSvc.ListConnectedEventGates(userID)
	if err != nil {
		if errors.Is(err, service.ErrVendorNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    gates,
	})
}

// DELETE /vendors/gates/:id - Delete / de-register a vendor booth gate
func (h *VendorHandler) DeleteGate(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	gateID := c.Param("id")

	if err := h.vendorSvc.DeleteVendorGate(userID, gateID); err != nil {
		if errors.Is(err, service.ErrVendorNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusBadRequest, "DELETE_GATE_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Gate successfully deleted",
	})
}

// =========================================================
// Vendor Products & Stock Inventory Handlers
// =========================================================

// POST /vendors/products - Create a new booth product
func (h *VendorHandler) CreateProduct(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	var req service.CreateProductRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	product, err := h.vendorSvc.CreateProduct(userID, &req)
	if err != nil {
		if errors.Is(err, service.ErrVendorNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusBadRequest, "CREATE_PRODUCT_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data":    product,
	})
}

// GET /vendors/products - List products with optional category/status/boothId filter
func (h *VendorHandler) ListProducts(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	category := c.Query("category")
	status := c.Query("status")
	boothID := c.Query("boothId")

	products, err := h.vendorSvc.ListProducts(userID, category, status)
	if err != nil {
		if errors.Is(err, service.ErrVendorNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	if boothID == "master" {
		var filtered []model.Product
		for _, p := range products {
			if p.BoothID == nil {
				filtered = append(filtered, p)
			}
		}
		products = filtered
	} else if boothID != "" {
		var filtered []model.Product
		for _, p := range products {
			if p.BoothID != nil && *p.BoothID == boothID {
				filtered = append(filtered, p)
			}
		}
		products = filtered
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    products,
	})
}

// GET /vendors/products/:id - Get a product by ID
func (h *VendorHandler) GetProduct(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	productID := c.Param("id")

	product, err := h.vendorSvc.GetProduct(userID, productID)
	if err != nil {
		if errors.Is(err, service.ErrVendorNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusNotFound, "PRODUCT_NOT_FOUND", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    product,
	})
}

// PATCH /vendors/products/:id - Update product details or stock
func (h *VendorHandler) UpdateProduct(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	productID := c.Param("id")

	var req service.UpdateProductRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	product, err := h.vendorSvc.UpdateProduct(userID, productID, &req)
	if err != nil {
		if errors.Is(err, service.ErrVendorNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusBadRequest, "UPDATE_PRODUCT_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    product,
	})
}

// DELETE /vendors/products/:id - Delete a product
func (h *VendorHandler) DeleteProduct(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	productID := c.Param("id")

	if err := h.vendorSvc.DeleteProduct(userID, productID); err != nil {
		if errors.Is(err, service.ErrVendorNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusBadRequest, "DELETE_PRODUCT_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Product successfully deleted",
	})
}

// POST /vendors/products/:id/adjust-stock - Quick adjust/restock product
func (h *VendorHandler) AdjustStock(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	productID := c.Param("id")

	var req service.AdjustStockRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	product, err := h.vendorSvc.AdjustStock(userID, productID, &req)
	if err != nil {
		if errors.Is(err, service.ErrVendorNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusBadRequest, "ADJUST_STOCK_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    product,
	})
}

// POST /vendors/booths/:boothId/assign-product - Assign a master catalog product to a specific booth
func (h *VendorHandler) AssignProductToBooth(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	boothID := c.Param("boothId")

	var req service.AssignProductToBoothRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}
	if req.BoothID == "" {
		req.BoothID = boothID
	}

	product, err := h.vendorSvc.AssignProductToBooth(userID, &req)
	if err != nil {
		if errors.Is(err, service.ErrVendorNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", err.Error())
			return
		}
		h.respondError(c, http.StatusBadRequest, "ASSIGN_PRODUCT_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data":    product,
		"message": "Produk dari Master Katalog berhasil ditambahkan ke Booth!",
	})
}



