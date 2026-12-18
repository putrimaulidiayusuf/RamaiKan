package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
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

// GET /api/v1/subscription/pricing-config
// GET /api/v1/admin/pricing-config
func (h *SubscriptionHandler) GetPricingConfig(c *gin.Context) {
	cfg, err := h.subscriptionSvc.GetPricingConfig()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"error": gin.H{
				"code":    "CONFIG_FETCH_FAILED",
				"message": "Gagal mengambil data konfigurasi pricing: " + err.Error(),
			},
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"config":     cfg,
			"categories": cfg.GetCategories(),
		},
	})
}

// PUT /api/v1/admin/pricing-config
func (h *SubscriptionHandler) UpdatePricingConfig(c *gin.Context) {
	var req model.CustomPricingConfig
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"error": gin.H{
				"code":    "INVALID_REQUEST",
				"message": "Data konfigurasi pricing tidak valid: " + err.Error(),
			},
		})
		return
	}

	updated, err := h.subscriptionSvc.UpdatePricingConfig(&req)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"error": gin.H{
				"code":    "CONFIG_UPDATE_FAILED",
				"message": err.Error(),
			},
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Konfigurasi tarif dan batas kapasitas custom plan berhasil diperbarui",
		"data": gin.H{
			"config":     updated,
			"categories": updated.GetCategories(),
		},
	})
}

// POST /api/v1/admin/event-categories
func (h *SubscriptionHandler) AddEventCategory(c *gin.Context) {
	var req model.EventCategoryItem
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"error": gin.H{
				"code":    "INVALID_REQUEST",
				"message": "Data kategori event tidak valid: " + err.Error(),
			},
		})
		return
	}

	cfg, err := h.subscriptionSvc.AddEventCategory(req)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"error": gin.H{
				"code":    "CATEGORY_ADD_FAILED",
				"message": err.Error(),
			},
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Kategori event baru berhasil ditambahkan",
		"data": gin.H{
			"config":     cfg,
			"categories": cfg.GetCategories(),
		},
	})
}

// DELETE /api/v1/admin/event-categories/:categoryId
func (h *SubscriptionHandler) DeleteEventCategory(c *gin.Context) {
	categoryID := c.Param("categoryId")
	if categoryID == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"error": gin.H{
				"code":    "INVALID_CATEGORY_ID",
				"message": "Category ID wajib disertakan",
			},
		})
		return
	}

	cfg, err := h.subscriptionSvc.DeleteEventCategory(categoryID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"error": gin.H{
				"code":    "CATEGORY_DELETE_FAILED",
				"message": err.Error(),
			},
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Kategori event berhasil dihapus",
		"data": gin.H{
			"config":     cfg,
			"categories": cfg.GetCategories(),
		},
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

	payment, sub, err := h.subscriptionSvc.SyncCheckoutStatus(orderID)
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

// POST /api/v1/subscription/checkout/:orderId/sync
func (h *SubscriptionHandler) SyncCheckoutStatus(c *gin.Context) {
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

	payment, sub, err := h.subscriptionSvc.SyncCheckoutStatus(orderID)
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
