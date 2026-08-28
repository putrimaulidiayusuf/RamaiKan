package middleware

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/service"
)

// Helper to create token for middleware testing.
func makeTestToken(userID, role string, tenantID *string, secret string, duration time.Duration) string {
	now := time.Now()
	claims := service.Claims{
		UserID:   userID,
		TenantID: tenantID,
		Role:     role,
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(now.Add(duration)),
			IssuedAt:  jwt.NewNumericDate(now),
		},
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	tokenStr, _ := token.SignedString([]byte(secret))
	return tokenStr
}

func TestAuthMiddleware(t *testing.T) {
	gin.SetMode(gin.TestMode)
	secret := "my-secret-key"
	cfg := &config.Config{JWTSecret: secret}
	authSvc := service.NewAuthService(nil, cfg)

	r := gin.New()
	r.Use(AuthMiddleware(authSvc))
	r.GET("/test-auth", func(c *gin.Context) {
		uid, _ := c.Get("userId")
		role, _ := c.Get("role")
		tenant, _ := c.Get("tenantId")
		c.JSON(http.StatusOK, gin.H{
			"userId":   uid,
			"role":     role,
			"tenantId": tenant,
		})
	})

	// 1. Success Authorized
	tenantID := "tenant-abc-123"
	token := makeTestToken("user-1", model.RoleVisitor, &tenantID, secret, time.Hour)
	req := httptest.NewRequest(http.MethodGet, "/test-auth", nil)
	req.Header.Set("Authorization", "Bearer "+token)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Errorf("Expected 200 OK, got %d", w.Code)
	}

	var respBody map[string]interface{}
	_ = json.Unmarshal(w.Body.Bytes(), &respBody)
	if respBody["userId"] != "user-1" || respBody["role"] != model.RoleVisitor || respBody["tenantId"] != tenantID {
		t.Errorf("Incorrect context values in response: %v", respBody)
	}

	// 2. Unauthorized - missing token
	req = httptest.NewRequest(http.MethodGet, "/test-auth", nil)
	w = httptest.NewRecorder()
	r.ServeHTTP(w, req)
	if w.Code != http.StatusUnauthorized {
		t.Errorf("Expected 401 Unauthorized, got %d", w.Code)
	}

	// 3. Unauthorized - expired token
	expiredToken := makeTestToken("user-1", model.RoleVisitor, &tenantID, secret, -time.Hour)
	req = httptest.NewRequest(http.MethodGet, "/test-auth", nil)
	req.Header.Set("Authorization", "Bearer "+expiredToken)
	w = httptest.NewRecorder()
	r.ServeHTTP(w, req)
	if w.Code != http.StatusUnauthorized {
		t.Errorf("Expected 401 Unauthorized, got %d", w.Code)
	}
}

func TestRequireRoles(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()

	// Setup dummy context injector
	r.Use(func(c *gin.Context) {
		roleHeader := c.GetHeader("Test-Role")
		if roleHeader != "" {
			c.Set("role", roleHeader)
		}
		c.Next()
	})

	r.GET("/admin-only", RequireRoles(model.RoleSuperAdmin, model.RoleOrganizer), func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"status": "ok"})
	})

	// 1. Allowed Role
	req := httptest.NewRequest(http.MethodGet, "/admin-only", nil)
	req.Header.Set("Test-Role", model.RoleOrganizer)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Errorf("Expected 200 OK, got %d", w.Code)
	}

	// 2. Forbidden Role
	req = httptest.NewRequest(http.MethodGet, "/admin-only", nil)
	req.Header.Set("Test-Role", model.RoleVisitor)
	w = httptest.NewRecorder()
	r.ServeHTTP(w, req)
	if w.Code != http.StatusForbidden {
		t.Errorf("Expected 403 Forbidden, got %d", w.Code)
	}
}

func TestTenantIsolationMiddleware(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()

	r.Use(func(c *gin.Context) {
		roleHeader := c.GetHeader("Test-Role")
		tenantHeader := c.GetHeader("Test-Tenant")
		if roleHeader != "" {
			c.Set("role", roleHeader)
		}
		if tenantHeader != "" {
			c.Set("tenantId", tenantHeader)
		}
		c.Next()
	})

	r.Use(TenantIsolationMiddleware())

	r.GET("/tenant-data", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"status": "ok"})
	})

	// 1. Success - Non-super-admin with tenantId
	req := httptest.NewRequest(http.MethodGet, "/tenant-data", nil)
	req.Header.Set("Test-Role", model.RoleOrganizer)
	req.Header.Set("Test-Tenant", "tenant-1")
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Errorf("Expected 200 OK, got %d", w.Code)
	}

	// 2. Success - Super-admin bypassing tenant context check
	req = httptest.NewRequest(http.MethodGet, "/tenant-data", nil)
	req.Header.Set("Test-Role", model.RoleSuperAdmin)
	w = httptest.NewRecorder()
	r.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Errorf("Expected 200 OK, got %d", w.Code)
	}

	// 3. Failure - Non-super-admin missing tenant context
	req = httptest.NewRequest(http.MethodGet, "/tenant-data", nil)
	req.Header.Set("Test-Role", model.RoleOrganizer)
	w = httptest.NewRecorder()
	r.ServeHTTP(w, req)
	if w.Code != http.StatusForbidden {
		t.Errorf("Expected 403 Forbidden, got %d", w.Code)
	}
}
