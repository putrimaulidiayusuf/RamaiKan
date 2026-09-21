package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/service"
)

type SubscriptionHandler struct {
	subscriptionSvc service.SubscriptionService
}

func NewSubscriptionHandler(subscriptionSvc service.SubscriptionService) *SubscriptionHandler {
	return &SubscriptionHandler{
		subscriptionSvc: subscriptionSvc,
	}
}

// POST /api/v1/subscription/checkout
func (h *SubscriptionHandler) CreateCheckout(c *gin.Context) {
	var req service.SubscriptionCheckoutRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"error": gin.H{
				"code":    "INVALID_REQUEST",
				"message": "Format permintaan checkout tidak valid: " + err.Error(),
			},
		})
		return
	}

	// Extract user ID from JWT context if logged in
	if userID, exists := c.Get("userID"); exists {
		if uidStr, ok := userID.(string); ok && uidStr != "" {
			req.UserID = uidStr
		}
	}

	resp, err := h.subscriptionSvc.CreateCheckout(&req)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"error": gin.H{
				"code":    "CHECKOUT_FAILED",
				"message": err.Error(),
			},
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    resp,
	})
}

// POST /api/v1/subscription/calculate-custom
func (h *SubscriptionHandler) CalculateCustomPrice(c *gin.Context) {
	var req struct {
		CustomConfig   service.CustomPackageConfig `json:"custom_config"`
		DurationMonths int                         `json:"duration"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"error": gin.H{
				"code":    "INVALID_REQUEST",
				"message": "Format parameter custom package tidak valid: " + err.Error(),
			},
		})
		return
	}

	if req.DurationMonths <= 0 {
		req.DurationMonths = 1
	}

	breakdown, err := h.subscriptionSvc.CalculateCustomPackagePrice(&req.CustomConfig, req.DurationMonths)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"error": gin.H{
				"code":    "CALCULATION_FAILED",
				"message": err.Error(),
			},
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    breakdown,
	})
}

// GET /api/v1/subscription/checkout/:orderId
func (h *SubscriptionHandler) GetCheckoutStatus(c *gin.Context) {
	orderID := c.Param("orderId")
	if orderID == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"error": gin.H{
				"code":    "INVALID_ORDER_ID",
				"message": "Order ID wajib disertakan",
			},
		})
		return
	}

	payment, sub, err := h.subscriptionSvc.GetSubscriptionStatus(orderID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"success": false,
			"error": gin.H{
				"code":    "ORDER_NOT_FOUND",
				"message": "Data order subscription tidak ditemukan",
			},
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"payment":      payment,
			"subscription": sub,
		},
	})
}
