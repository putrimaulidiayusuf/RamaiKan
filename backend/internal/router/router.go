package router

import (
	"github.com/gin-gonic/gin"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/handler"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/middleware"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/repository"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/service"
	"gorm.io/gorm"
)

// Setup initializes the Gin router with all routes.
func Setup(db *gorm.DB, cfg *config.Config) *gin.Engine {
	r := gin.Default()

	// Initialize repository and service layers
	userRepo := repository.NewUserRepository(db)
	authSvc := service.NewAuthService(userRepo, cfg)

	// Health check
	healthHandler := handler.NewHealthHandler(db)
	r.GET("/health", healthHandler.HealthCheck)

	// API v1 routes group
	v1 := r.Group("/api/v1")
	{
		// Authentication group
		authHandler := handler.NewAuthHandler(authSvc, userRepo)
		auth := v1.Group("/auth")
		{
			auth.POST("/register", authHandler.Register)
			auth.POST("/login", authHandler.Login)
			auth.POST("/refresh", authHandler.Refresh)

			// Protected routes
			auth.Use(middleware.AuthMiddleware(authSvc))
			{
				auth.POST("/logout", authHandler.Logout)
				auth.GET("/me", authHandler.Me)
			}
		}

		// Event Management Setup
		eventRepo := repository.NewEventRepository(db)
		organizerRepo := repository.NewOrganizerRepository(db)
		eventSvc := service.NewEventService(eventRepo, organizerRepo)
		eventHandler := handler.NewEventHandler(eventSvc)

		// /events routes group
		events := v1.Group("/events")
		events.Use(middleware.AuthMiddleware(authSvc))
		events.Use(middleware.RequireRoles(model.RoleOrganizer))
		events.Use(middleware.TenantIsolationMiddleware())
		{
			events.POST("", eventHandler.CreateEvent)
			events.GET("", eventHandler.ListEvents)
			events.GET("/:id", eventHandler.GetEvent)
			events.PUT("/:id", eventHandler.UpdateEvent)
			events.PATCH("/:id", eventHandler.UpdateEvent)
			events.DELETE("/:id", eventHandler.CancelEvent)
		}

		// /organizer/events routes group (OpenAPI spec exact paths)
		orgEvents := v1.Group("/organizer/events")
		orgEvents.Use(middleware.AuthMiddleware(authSvc))
		orgEvents.Use(middleware.RequireRoles(model.RoleOrganizer))
		orgEvents.Use(middleware.TenantIsolationMiddleware())
		{
			orgEvents.POST("", eventHandler.CreateEvent)
			orgEvents.GET("", eventHandler.ListEvents)
			orgEvents.GET("/:id", eventHandler.GetEvent)
			orgEvents.PATCH("/:id", eventHandler.UpdateEvent)
			orgEvents.DELETE("/:id", eventHandler.CancelEvent)
		}
	}

	return r
}

