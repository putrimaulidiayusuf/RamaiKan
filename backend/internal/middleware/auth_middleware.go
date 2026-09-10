package middleware

import (
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/service"
)

// Standard error response helper.
func respondWithError(c *gin.Context, status int, code, message string) {
	reqID := c.GetHeader("X-Request-ID")
	if reqID == "" {
		reqID = uuid.New().String()
	}

	c.AbortWithStatusJSON(status, gin.H{
		"success": false,
		"error": gin.H{
			"code":    code,
			"message": message,
		},
		"requestId": reqID,
	})
}

// AuthMiddleware extracts JWT token from Authorization header and injects claims to context.
func AuthMiddleware(authSvc service.AuthService) gin.HandlerFunc {
	return func(c *gin.Context) {
		authHeader := c.GetHeader("Authorization")
		if authHeader == "" {
			respondWithError(c, http.StatusUnauthorized, "UNAUTHORIZED", "Authorization header is missing")
			return
		}

		parts := strings.Split(authHeader, " ")
		if len(parts) != 2 || strings.ToLower(parts[0]) != "bearer" {
			respondWithError(c, http.StatusUnauthorized, "UNAUTHORIZED", "Authorization header format must be Bearer <token>")
			return
		}

		claims, err := authSvc.VerifyToken(parts[1])
		if err != nil {
			if err == service.ErrExpiredToken {
				respondWithError(c, http.StatusUnauthorized, "UNAUTHORIZED", "JWT access token expired")
				return
			}
			respondWithError(c, http.StatusUnauthorized, "UNAUTHORIZED", "Invalid or malformed authentication token")
			return
		}

		// Inject user identity claims into Gin context
		c.Set("userId", claims.UserID)
		c.Set("userID", claims.UserID)
		c.Set("role", claims.Role)
		if claims.TenantID != nil {
			c.Set("tenantId", *claims.TenantID)
			c.Set("tenantID", *claims.TenantID)
		} else {
			c.Set("tenantId", "")
			c.Set("tenantID", "")
		}

		c.Next()
	}
}

// RequireRoles restricts route access to specific roles.
func RequireRoles(allowedRoles ...string) gin.HandlerFunc {
	return func(c *gin.Context) {
		roleVal, exists := c.Get("role")
		if !exists {
			respondWithError(c, http.StatusUnauthorized, "UNAUTHORIZED", "User identity not found in context")
			return
		}

		userRole := roleVal.(string)
		isAllowed := false
		for _, r := range allowedRoles {
			if userRole == r {
				isAllowed = true
				break
			}
		}

		if !isAllowed {
			respondWithError(c, http.StatusForbidden, "FORBIDDEN", "You do not have the required role to execute this request")
			return
		}

		c.Next()
	}
}

// TenantIsolationMiddleware ensures data tenant segregation.
// If the user is a SUPER_ADMIN, they can access any tenant.
// For others, they can only access data belonging to their own tenant.
func TenantIsolationMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		roleVal, existsRole := c.Get("role")
		tenantVal, existsTenant := c.Get("tenantId")

		if !existsRole {
			respondWithError(c, http.StatusUnauthorized, "UNAUTHORIZED", "User identity not found in context")
			return
		}

		role := roleVal.(string)
		if role == model.RoleSuperAdmin {
			// Super admin bypasses tenant checks
			c.Next()
			return
		}

		// For non-super-admins, a valid tenant_id is required
		if !existsTenant || tenantVal.(string) == "" {
			respondWithError(c, http.StatusForbidden, "FORBIDDEN", "Tenant context missing for this operation")
			return
		}

		c.Next()
	}
}

// IsTenantMatch checks if user can access the target tenant resource.
// True if user is SUPER_ADMIN or their tenantId matches the target tenantId.
func IsTenantMatch(c *gin.Context, targetTenantID string) bool {
	roleVal, _ := c.Get("role")
	if roleVal.(string) == model.RoleSuperAdmin {
		return true
	}

	tenantVal, _ := c.Get("tenantId")
	return tenantVal.(string) == targetTenantID
}
