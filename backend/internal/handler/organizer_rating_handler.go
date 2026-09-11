package handler

import (
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/service"
)

type OrganizerRatingHandler struct {
	ratingService service.OrganizerRatingService
}

func NewOrganizerRatingHandler(ratingService service.OrganizerRatingService) *OrganizerRatingHandler {
	return &OrganizerRatingHandler{
		ratingService: ratingService,
	}
}

type SubmitRatingRequest struct {
	EventID  string `json:"eventId" binding:"required"`
	Rating   int    `json:"rating" binding:"required,min=1,max=5"`
	Feedback string `json:"feedback" binding:"required"`
}

type TogglePinRequest struct {
	IsPinned bool `json:"isPinned"`
}

// ListOrganizers handles GET /api/v1/organizers
func (h *OrganizerRatingHandler) ListOrganizers(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 20
	}

	organizers, total, err := h.ratingService.ListOrganizers(c.Request.Context(), page, limit)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": gin.H{
				"code":    "INTERNAL_ERROR",
				"message": "Gagal memuat daftar penyelenggara: " + err.Error(),
			},
		})
		return
	}

	totalPages := int((total + int64(limit) - 1) / int64(limit))
	c.JSON(http.StatusOK, gin.H{
		"data": organizers,
		"pagination": gin.H{
			"page":       page,
			"limit":      limit,
			"totalItems": total,
			"totalPages": totalPages,
		},
	})
}

// GetOrganizerProfile handles GET /api/v1/organizers/:id
func (h *OrganizerRatingHandler) GetOrganizerProfile(c *gin.Context) {
	organizerID := c.Param("id")
	if organizerID == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": gin.H{
				"code":    "VALIDATION_ERROR",
				"message": "Organizer ID wajib diisi",
			},
		})
		return
	}

	profile, err := h.ratingService.GetOrganizerProfile(c.Request.Context(), organizerID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error": gin.H{
				"code":    "NOT_FOUND",
				"message": err.Error(),
			},
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data": profile,
	})
}

// SubmitRating handles POST /api/v1/organizers/:id/ratings
func (h *OrganizerRatingHandler) SubmitRating(c *gin.Context) {
	organizerID := c.Param("id")
	userIDVal, exists := c.Get("userId")
	if !exists || userIDVal == "" {
		c.JSON(http.StatusUnauthorized, gin.H{
			"error": gin.H{
				"code":    "UNAUTHORIZED",
				"message": "Autentikasi diperlukan",
			},
		})
		return
	}
	userID := userIDVal.(string)

	roleVal, _ := c.Get("role")
	role, _ := roleVal.(string)
	if role != model.RoleVisitor {
		c.JSON(http.StatusForbidden, gin.H{
			"error": gin.H{
				"code":    "FORBIDDEN",
				"message": "Hanya pengunjung (VISITOR) yang dapat memberikan ulasan",
			},
		})
		return
	}

	var req SubmitRatingRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": gin.H{
				"code":    "VALIDATION_ERROR",
				"message": "Format data rating tidak valid",
			},
		})
		return
	}

	tenantID := "a0000000-0000-0000-0000-000000000001"
	if tenantVal, ok := c.Get("tenantId"); ok && tenantVal.(string) != "" {
		tenantID = tenantVal.(string)
	}

	rating, err := h.ratingService.SubmitRating(
		c.Request.Context(),
		tenantID,
		userID,
		organizerID,
		req.EventID,
		req.Rating,
		req.Feedback,
	)
	if err != nil {
		statusCode := http.StatusBadRequest
		if err == service.ErrAlreadyRated {
			statusCode = http.StatusConflict
		}
		c.JSON(statusCode, gin.H{
			"error": gin.H{
				"code":    "RATING_ERROR",
				"message": err.Error(),
			},
		})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"data": rating,
	})
}

// CheckRatingEligibility handles GET /api/v1/organizers/:id/rating-eligibility
func (h *OrganizerRatingHandler) CheckRatingEligibility(c *gin.Context) {
	organizerID := c.Param("id")
	eventID := c.Query("eventId")
	if eventID == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": gin.H{
				"code":    "VALIDATION_ERROR",
				"message": "eventId parameter wajib diisi",
			},
		})
		return
	}

	userIDVal, exists := c.Get("userId")
	if !exists || userIDVal == "" {
		c.JSON(http.StatusUnauthorized, gin.H{
			"error": gin.H{
				"code":    "UNAUTHORIZED",
				"message": "Autentikasi diperlukan",
			},
		})
		return
	}
	userID := userIDVal.(string)

	eligibility, err := h.ratingService.CheckRatingEligibility(c.Request.Context(), userID, organizerID, eventID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": gin.H{
				"code":    "INTERNAL_ERROR",
				"message": err.Error(),
			},
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data": eligibility,
	})
}

// TogglePinReview handles PATCH /api/v1/organizer/ratings/:ratingId/pin
func (h *OrganizerRatingHandler) TogglePinReview(c *gin.Context) {
	ratingID := c.Param("ratingId")
	userObj, exists := c.Get("user")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{
			"error": gin.H{
				"code":    "UNAUTHORIZED",
				"message": "Autentikasi diperlukan",
			},
		})
		return
	}
	user := userObj.(*model.User)

	if user.Role != model.RoleOrganizer && user.Role != model.RoleSuperAdmin {
		c.JSON(http.StatusForbidden, gin.H{
			"error": gin.H{
				"code":    "FORBIDDEN",
				"message": "Hanya penyelenggara (ORGANIZER) yang dapat menyematkan (pin) ulasan",
			},
		})
		return
	}

	var req TogglePinRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": gin.H{
				"code":    "VALIDATION_ERROR",
				"message": "Format data pin tidak valid",
			},
		})
		return
	}

	err := h.ratingService.TogglePinReview(c.Request.Context(), user.ID, ratingID, req.IsPinned)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": gin.H{
				"code":    "PIN_ERROR",
				"message": err.Error(),
			},
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data": gin.H{
			"ratingId": ratingID,
			"isPinned": req.IsPinned,
		},
	})
}
