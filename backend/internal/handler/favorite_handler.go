package handler

import (
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/service"
)

type FavoriteHandler struct {
	favoriteService service.FavoriteService
}

func NewFavoriteHandler(favoriteService service.FavoriteService) *FavoriteHandler {
	return &FavoriteHandler{
		favoriteService: favoriteService,
	}
}

type ToggleFavoriteRequest struct {
	EventID string `json:"eventId" binding:"required"`
}

func (h *FavoriteHandler) respondError(c *gin.Context, status int, code, message string) {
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

func (h *FavoriteHandler) getUserIdentity(c *gin.Context) (userID string, tenantID string, ok bool) {
	uVal, exists := c.Get("userId")
	if !exists || uVal == nil {
		return "", "", false
	}
	userID = uVal.(string)
	if userID == "" {
		return "", "", false
	}

	tVal, _ := c.Get("tenantId")
	if tVal != nil {
		tenantID = tVal.(string)
	}
	return userID, tenantID, true
}

// ToggleFavorite handles POST /api/v1/favorites/toggle
func (h *FavoriteHandler) ToggleFavorite(c *gin.Context) {
	userID, tenantID, ok := h.getUserIdentity(c)
	if !ok {
		h.respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "Autentikasi diperlukan")
		return
	}

	var req ToggleFavoriteRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", "Event ID wajib diisi")
		return
	}

	isFavorited, err := h.favoriteService.ToggleFavorite(c.Request.Context(), tenantID, userID, req.EventID)
	if err != nil {
		statusCode := http.StatusInternalServerError
		if err == service.ErrEventNotFound {
			statusCode = http.StatusNotFound
		}
		h.respondError(c, statusCode, "FAVORITE_ERROR", err.Error())
		return
	}

	msg := "Acara berhasil ditambahkan ke Wishlist / Favorit"
	if !isFavorited {
		msg = "Acara berhasil dihapus dari Wishlist / Favorit"
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"eventId":     req.EventID,
			"isFavorited": isFavorited,
			"message":     msg,
		},
	})
}

// ListFavorites handles GET /api/v1/favorites
func (h *FavoriteHandler) ListFavorites(c *gin.Context) {
	userID, _, ok := h.getUserIdentity(c)
	if !ok {
		h.respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "Autentikasi diperlukan")
		return
	}

	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 20
	}

	favorites, total, err := h.favoriteService.ListFavorites(c.Request.Context(), userID, page, limit)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal memuat daftar favorit: "+err.Error())
		return
	}

	totalPages := int((total + int64(limit) - 1) / int64(limit))
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    favorites,
		"pagination": gin.H{
			"page":       page,
			"limit":      limit,
			"totalItems": total,
			"totalPages": totalPages,
		},
	})
}

// ListFavoriteEventIDs handles GET /api/v1/favorites/ids
func (h *FavoriteHandler) ListFavoriteEventIDs(c *gin.Context) {
	userID, _, ok := h.getUserIdentity(c)
	if !ok {
		h.respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "Autentikasi diperlukan")
		return
	}

	ids, err := h.favoriteService.GetFavoriteEventIDs(c.Request.Context(), userID)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal memuat ID favorit: "+err.Error())
		return
	}

	if ids == nil {
		ids = []string{}
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    ids,
	})
}

// RemoveFavorite handles DELETE /api/v1/favorites/:eventId
func (h *FavoriteHandler) RemoveFavorite(c *gin.Context) {
	userID, _, ok := h.getUserIdentity(c)
	if !ok {
		h.respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "Autentikasi diperlukan")
		return
	}

	eventID := c.Param("eventId")
	if eventID == "" {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", "eventId parameter wajib diisi")
		return
	}

	err := h.favoriteService.RemoveFavorite(c.Request.Context(), userID, eventID)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal menghapus favorit: "+err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"eventId":     eventID,
			"isFavorited": false,
			"message":     "Acara berhasil dihapus dari Wishlist / Favorit",
		},
	})
}
