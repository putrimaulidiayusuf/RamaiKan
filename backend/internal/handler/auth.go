package handler

import (
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/go-playground/validator/v10"
	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/repository"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/service"
)

// AuthHandler handles authentication-related HTTP endpoints.
type AuthHandler struct {
	authSvc  service.AuthService
	oauthSvc service.OAuthService
	userRepo repository.UserRepository
	cfg      *config.Config
}

// NewAuthHandler creates a new AuthHandler.
func NewAuthHandler(authSvc service.AuthService, oauthSvc service.OAuthService, userRepo repository.UserRepository, cfg *config.Config) *AuthHandler {
	return &AuthHandler{
		authSvc:  authSvc,
		oauthSvc: oauthSvc,
		userRepo: userRepo,
		cfg:      cfg,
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
			h.respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "Email atau password salah.")
			return
		}
		if errors.Is(err, service.ErrSubscriptionExpired) {
			h.respondError(c, http.StatusForbidden, "SUBSCRIPTION_EXPIRED", "Masa aktif paket langganan Anda telah berakhir atau akun nonaktif. Hubungi Admin RamaiKan.")
			return
		}
		h.respondError(c, http.StatusUnauthorized, "LOGIN_FAILED", err.Error())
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

type StaffLoginRequest struct {
	StaffCode string `json:"staffCode" binding:"required"`
}

// StaffLogin logs in a gate staff using their staff code / QR badge.
// POST /api/v1/auth/staff/login
func (h *AuthHandler) StaffLogin(c *gin.Context) {
	var req StaffLoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", "Kode petugas gate / staffCode wajib diisi.")
		return
	}

	resp, err := h.authSvc.StaffLogin(req.StaffCode)
	if err != nil {
		h.respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", err.Error())
		return
	}

	loginDTO := gin.H{
		"accessToken":  resp.AccessToken,
		"refreshToken": resp.RefreshToken,
		"user":         mapUser(resp.User),
		"staff":        resp.Staff,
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

// InitiateOAuth redirects the client to the provider's OAuth consent screen.
// GET /api/v1/auth/oauth/:provider
func (h *AuthHandler) InitiateOAuth(c *gin.Context) {
	provider := c.Param("provider")
	isJSONReq := c.Query("format") == "json" || strings.Contains(c.GetHeader("Accept"), "application/json")
	frontendURL := h.cfg.FrontendURL
	if frontendURL == "" {
		frontendURL = "http://localhost:5173"
	}

	authURL, state, err := h.oauthSvc.GetAuthURL(provider)
	if err != nil {
		if isJSONReq {
			if errors.Is(err, service.ErrOAuthNotConfigured) {
				h.respondError(c, http.StatusServiceUnavailable, "OAUTH_NOT_CONFIGURED", err.Error())
				return
			}
			if errors.Is(err, service.ErrOAuthProviderUnsupported) {
				h.respondError(c, http.StatusBadRequest, "UNSUPPORTED_PROVIDER", "OAuth provider '"+provider+"' is not supported.")
				return
			}
			h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
			return
		}

		// Direct browser navigation error -> redirect to frontend callback with error description
		targetRedirect := fmt.Sprintf("%s/auth/callback?error=%s", frontendURL, url.QueryEscape(err.Error()))
		c.Redirect(http.StatusTemporaryRedirect, targetRedirect)
		return
	}

	// Set state in short-lived HTTP-only cookie for CSRF validation
	c.SetCookie("oauth_state", state, 600, "/", "", false, true)

	if isJSONReq {
		c.JSON(http.StatusOK, gin.H{
			"success": true,
			"data": gin.H{
				"authUrl": authURL,
				"state":   state,
			},
		})
		return
	}

	// Redirect client to official OAuth authorization endpoint
	c.Redirect(http.StatusTemporaryRedirect, authURL)
}

// OAuthCallback handles the redirect callback from the OAuth provider.
// GET /api/v1/auth/oauth/:provider/callback
func (h *AuthHandler) OAuthCallback(c *gin.Context) {
	provider := c.Param("provider")
	frontendURL := h.cfg.FrontendURL
	if frontendURL == "" {
		frontendURL = "http://localhost:5173"
	}

	// Check if provider returned an error (e.g. user cancelled login)
	providerErr := c.Query("error")
	if providerErr != "" {
		errDesc := c.DefaultQuery("error_description", providerErr)
		targetRedirect := fmt.Sprintf("%s/auth/callback?error=%s", frontendURL, url.QueryEscape(errDesc))
		c.Redirect(http.StatusTemporaryRedirect, targetRedirect)
		return
	}

	code := c.Query("code")
	if code == "" {
		targetRedirect := fmt.Sprintf("%s/auth/callback?error=%s", frontendURL, url.QueryEscape("missing authorization code"))
		c.Redirect(http.StatusTemporaryRedirect, targetRedirect)
		return
	}

	state := c.Query("state")
	cookieState, _ := c.Cookie("oauth_state")
	if cookieState != "" && state != "" && cookieState != state {
		targetRedirect := fmt.Sprintf("%s/auth/callback?error=%s", frontendURL, url.QueryEscape("invalid CSRF state token"))
		c.Redirect(http.StatusTemporaryRedirect, targetRedirect)
		return
	}

	resp, err := h.oauthSvc.HandleCallback(provider, code, state)
	if err != nil {
		targetRedirect := fmt.Sprintf("%s/auth/callback?error=%s", frontendURL, url.QueryEscape(err.Error()))
		c.Redirect(http.StatusTemporaryRedirect, targetRedirect)
		return
	}

	// Redirect to frontend callback page with tokens
	targetRedirect := fmt.Sprintf(
		"%s/auth/callback?accessToken=%s&refreshToken=%s",
		frontendURL,
		url.QueryEscape(resp.AccessToken),
		url.QueryEscape(resp.RefreshToken),
	)
	c.Redirect(http.StatusTemporaryRedirect, targetRedirect)
}

type OAuthExchangeRequest struct {
	Provider string `json:"provider" binding:"required"`
	Code     string `json:"code" binding:"required"`
	State    string `json:"state"`
}

// OAuthExchange handles direct code exchange for SPA / popup flows.
// POST /api/v1/auth/oauth/exchange
func (h *AuthHandler) OAuthExchange(c *gin.Context) {
	var req OAuthExchangeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.handleValidationError(c, err)
		return
	}

	resp, err := h.oauthSvc.HandleCallback(req.Provider, req.Code, req.State)
	if err != nil {
		h.respondError(c, http.StatusBadRequest, "OAUTH_ERROR", err.Error())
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

