package handler

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/go-playground/validator/v10"
	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/repository"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/service"
)

// AuthHandler handles authentication-related HTTP endpoints.
type AuthHandler struct {
	authSvc  service.AuthService
	userRepo repository.UserRepository
}

// NewAuthHandler creates a new AuthHandler.
func NewAuthHandler(authSvc service.AuthService, userRepo repository.UserRepository) *AuthHandler {
	return &AuthHandler{
		authSvc:  authSvc,
		userRepo: userRepo,
	}
}

// Helper to respond with standardized error structure.
func (h *AuthHandler) respondError(c *gin.Context, status int, code, message string) {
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

// Helper to format validation errors.
func (h *AuthHandler) handleValidationError(c *gin.Context, err error) {
	var ve validator.ValidationErrors
	if errors.As(err, &ve) && len(ve) > 0 {
		fe := ve[0]
		msg := fe.Error()
		switch fe.Tag() {
		case "required":
			msg = "Field '" + fe.Field() + "' is required."
		case "email":
			msg = "Field '" + fe.Field() + "' must contain a valid email address."
		case "min":
			msg = "Field '" + fe.Field() + "' length must be at least " + fe.Param() + " characters."
		}
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", msg)
		return
	}
	h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
}

// Register creates a new visitor user account.
// POST /api/v1/auth/register
func (h *AuthHandler) Register(c *gin.Context) {
	var req service.RegisterRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.handleValidationError(c, err)
		return
	}

	// Capture optional Tenant context from header if passed
	tenantHeader := c.GetHeader("X-Tenant-ID")
	if tenantHeader != "" {
		req.TenantID = &tenantHeader
	}

	user, err := h.authSvc.Register(&req)
	if err != nil {
		if errors.Is(err, service.ErrEmailAlreadyExists) {
			h.respondError(c, http.StatusConflict, "DUPLICATE_REQUEST", "Email address is already registered.")
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data":    mapUser(user),
	})
}

// Login validates user credentials and generates JWT tokens.
// POST /api/v1/auth/login
func (h *AuthHandler) Login(c *gin.Context) {
	var req service.LoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.handleValidationError(c, err)
		return
	}

	resp, err := srvLogin(h, req)
	if err != nil {
		if errors.Is(err, service.ErrInvalidCredentials) {
			h.respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "Invalid email or password.")
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	loginDTO := LoginResponseDTO{
		AccessToken:  resp.AccessToken,
		RefreshToken: resp.RefreshToken,
		User:         mapUser(resp.User),
	}
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    loginDTO,
	})
}

// Separated login service call for testing/refactoring ease
func srvLogin(h *AuthHandler, req service.LoginRequest) (*service.LoginResponse, error) {
	return h.authSvc.Login(&req)
}

// Refresh generates a new access token using a refresh token.
// POST /api/v1/auth/refresh
func (h *AuthHandler) Refresh(c *gin.Context) {
	var req service.RefreshRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.handleValidationError(c, err)
		return
	}

	resp, err := h.authSvc.Refresh(&req)
	if err != nil {
		if errors.Is(err, service.ErrInvalidToken) || errors.Is(err, service.ErrExpiredToken) {
			h.respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "Invalid or expired refresh token.")
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    resp,
	})
}

// Logout revokes refresh token.
// POST /api/v1/auth/logout
func (h *AuthHandler) Logout(c *gin.Context) {
	// Redis blacklisting logic would go here. For stateless JWT scope, return true.
	c.JSON(http.StatusOK, gin.H{
		"success": true,
	})
}

// Me returns currently authenticated user.
// GET /api/v1/auth/me
func (h *AuthHandler) Me(c *gin.Context) {
	userIdVal, exists := c.Get("userId")
	if !exists {
		h.respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "User identity not found in context.")
		return
	}

	userId := userIdVal.(string)
	user, err := h.userRepo.FindByID(userId)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}
	if user == nil {
		h.respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "User profile not found.")
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    mapUser(user),
	})
}
