package router

import (
	"github.com/gin-gonic/gin"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/database"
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

	// Apply CORS middleware globally
	r.Use(middleware.CORSMiddleware())

	// Initialize cache layer (in-memory; swap with Redis when available)
	cache := database.NewInMemoryCache()

	// Initialize repository and service layers
	userRepo := repository.NewUserRepository(db)
	authSvc := service.NewAuthService(userRepo, cfg)
	oauthSvc := service.NewOAuthService(userRepo, cfg, authSvc)

	// Health check
	healthHandler := handler.NewHealthHandler(db)
	r.GET("/health", healthHandler.HealthCheck)

	// API v1 routes group
	v1 := r.Group("/api/v1")
	{
		// Authentication group
		authHandler := handler.NewAuthHandler(authSvc, oauthSvc, userRepo, cfg)
		auth := v1.Group("/auth")
		{
			auth.POST("/register", authHandler.Register)
			auth.POST("/login", authHandler.Login)
			auth.POST("/refresh", authHandler.Refresh)

			// Real OAuth 2.0 routes (Google, Facebook, TikTok)
			auth.GET("/oauth/:provider", authHandler.InitiateOAuth)
			auth.GET("/oauth/:provider/callback", authHandler.OAuthCallback)
			auth.POST("/oauth/exchange", authHandler.OAuthExchange)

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
		eventScheduleRepo := repository.NewEventScheduleRepository(db)
		ticketCategoryRepo := repository.NewTicketCategoryRepository(db)
		payoutRepo := repository.NewPayoutRepository(db)
		eventSvc := service.NewEventService(eventRepo, organizerRepo, eventScheduleRepo, ticketCategoryRepo, payoutRepo)
		eventHandler := handler.NewEventHandler(eventSvc)

		// Venue & Seat Management Setup
		venueRepo := repository.NewVenueRepository(db)
		seatMapRepo := repository.NewSeatMapRepository(db)
		seatRepo := repository.NewSeatRepository(db)

		venueSvc := service.NewVenueService(venueRepo, organizerRepo)
		seatSvc := service.NewSeatService(seatMapRepo, seatRepo, venueRepo, eventRepo, organizerRepo)

		venueHandler := handler.NewVenueHandler(venueSvc)
		seatHandler := handler.NewSeatHandler(seatSvc)

		// Ticketing & Payment Setup
		orderRepo := repository.NewOrderRepository(db)
		ticketRepo := repository.NewTicketRepository(db)
		paymentRepo := repository.NewPaymentRepository(db)

		// Cashless / Wallet Setup
		walletRepo := repository.NewWalletRepository(db)
		vendorRepo := repository.NewVendorRepository(db)
		walletSvc := service.NewWalletService(walletRepo)
		vendorSvc := service.NewVendorService(vendorRepo, walletRepo, userRepo, organizerRepo, cfg)
		walletHandler := handler.NewWalletHandler(walletSvc, cache)
		vendorHandler := handler.NewVendorHandler(vendorSvc, cache)

		ticketingSvc := service.NewTicketingService(
			cache, seatRepo, ticketCategoryRepo, eventScheduleRepo,
			orderRepo, ticketRepo, paymentRepo, userRepo, cfg, walletSvc,
		)
		ticketingHandler := handler.NewTicketingHandler(ticketingSvc)

		// Gate Access Control — services & handler
		gateRepo := repository.NewGateRepository(db)
		gateSvc := service.NewGateService(gateRepo, ticketRepo, userRepo, cfg)
		gateHandler := handler.NewGateHandler(gateSvc)
		adminHandler := handler.NewAdminHandler(db)

		// Organizer Rating & Profiles Setup
		organizerRatingRepo := repository.NewOrganizerRatingRepository(db)
		organizerRatingSvc := service.NewOrganizerRatingService(organizerRatingRepo, eventRepo, organizerRepo)
		organizerRatingHandler := handler.NewOrganizerRatingHandler(organizerRatingSvc)

		// Favorite / Wishlist Setup
		favoriteRepo := repository.NewFavoriteRepository(db)
		favoriteSvc := service.NewFavoriteService(favoriteRepo, eventRepo)
		favoriteHandler := handler.NewFavoriteHandler(favoriteSvc)

		// Public Event Routes (unauthenticated)
		events := v1.Group("/events")
		{
			events.GET("", eventHandler.ListEvents)
			events.GET("/:id", eventHandler.GetEvent)
			events.GET("/:id/seat-map", seatHandler.GetEventSeatMap)
			events.GET("/:id/seats", seatHandler.ListEventSeats)
			events.GET("/:id/schedules", eventHandler.GetEventSchedules)
			events.GET("/:id/categories", eventHandler.GetEventCategories)
		}

		// Public Organizer Routes (unauthenticated)
		organizers := v1.Group("/organizers")
		{
			organizers.GET("", organizerRatingHandler.ListOrganizers)
			organizers.GET("/:id", organizerRatingHandler.GetOrganizerProfile)
		}

		// Public Payment Callback (webhook — no JWT)
		v1.POST("/payments/callback", ticketingHandler.PaymentCallback)

		// Authenticated Visitor Routes (JWT required, any role)
		authed := v1.Group("")
		authed.Use(middleware.AuthMiddleware(authSvc))
		{
			// Favorites / Wishlist (Visitor event bookmarking)
			authed.POST("/favorites/toggle", favoriteHandler.ToggleFavorite)
			authed.GET("/favorites", favoriteHandler.ListFavorites)
			authed.GET("/favorites/ids", favoriteHandler.ListFavoriteEventIDs)
			authed.DELETE("/favorites/:eventId", favoriteHandler.RemoveFavorite)

			// Organizer Ratings (Visitor submits rating)
			authed.POST("/organizers/:id/ratings", organizerRatingHandler.SubmitRating)
			authed.GET("/organizers/:id/rating-eligibility", organizerRatingHandler.CheckRatingEligibility)

			// Ticket Holds
			authed.POST("/ticket-holds", ticketingHandler.CreateHold)
			authed.DELETE("/ticket-holds/:holdId", ticketingHandler.ReleaseHold)

			// Orders
			authed.POST("/orders", ticketingHandler.CreateOrder)
			authed.GET("/orders/:orderId", ticketingHandler.GetOrder)

			// Tickets
			authed.GET("/tickets", ticketingHandler.ListMyTickets)
			authed.GET("/tickets/:ticketId", ticketingHandler.GetTicket)

			// Payments
			authed.POST("/payments", ticketingHandler.InitiatePayment)
			authed.GET("/payments/:paymentId", ticketingHandler.GetPayment)

			// Wallet (any authenticated user)
			authed.GET("/wallet", walletHandler.ViewWalletBalance)
			authed.POST("/wallet/top-up", walletHandler.TopUpBalance)
			authed.GET("/wallet/transactions", walletHandler.ListTransactions)
			authed.POST("/wallet/refund", walletHandler.RefundWalletBalance)

			// Booth Transactions (vendor staff scans visitor QR)
			authed.POST("/booth-transactions", vendorHandler.ProcessBoothPayment)
		}

		// Organizer Event Routes (authenticated + isolated)
		orgEvents := v1.Group("/organizer/events")
		orgEvents.Use(middleware.AuthMiddleware(authSvc))
		orgEvents.Use(middleware.RequireRoles(model.RoleOrganizer))
		orgEvents.Use(middleware.TenantIsolationMiddleware())
		{
			orgEvents.POST("", eventHandler.CreateEvent)
			orgEvents.GET("", eventHandler.ListOrganizerEvents)
			orgEvents.GET("/:id", eventHandler.GetOrganizerEvent)
			orgEvents.PATCH("/:id", eventHandler.UpdateEvent)
			orgEvents.GET("/:id/sales", eventHandler.GetEventSalesReport)
			orgEvents.GET("/:id/attendees", eventHandler.GetEventAttendees)
			orgEvents.GET("/:id/analytics", eventHandler.GetEventAnalytics)

			// Ticket Categories
			orgEvents.POST("/:id/categories", eventHandler.CreateTicketCategory)
			orgEvents.GET("/:id/categories", eventHandler.ListTicketCategories)
			orgEvents.PATCH("/:id/categories/:categoryId", eventHandler.UpdateTicketCategory)
			orgEvents.DELETE("/:id/categories/:categoryId", eventHandler.DeleteTicketCategory)

			// Event Schedules
			orgEvents.POST("/:id/schedules", eventHandler.CreateEventSchedule)
			orgEvents.GET("/:id/schedules", eventHandler.ListEventSchedules)
			orgEvents.PATCH("/:id/schedules/:scheduleId", eventHandler.UpdateEventSchedule)
			orgEvents.DELETE("/:id/schedules/:scheduleId", eventHandler.DeleteEventSchedule)

			// Gates per event
			orgEvents.GET("/:id/gates", gateHandler.ListGates)

			// Review Request & Promotion
			orgEvents.POST("/:id/request-review", eventHandler.RequestReview)
			orgEvents.POST("/:id/promote", eventHandler.SubmitPromotion)
		}

		// Organizer Management Routes (authenticated + isolated)
		orgGroup := v1.Group("/organizer")
		orgGroup.Use(middleware.AuthMiddleware(authSvc))
		orgGroup.Use(middleware.RequireRoles(model.RoleOrganizer))
		orgGroup.Use(middleware.TenantIsolationMiddleware())
		{
			// Venues
			orgGroup.POST("/venues", venueHandler.CreateVenue)
			orgGroup.GET("/venues", venueHandler.ListVenues)
			orgGroup.GET("/venues/:id", venueHandler.GetVenue)
			orgGroup.PATCH("/venues/:id", venueHandler.UpdateVenue)
			orgGroup.DELETE("/venues/:id", venueHandler.DeleteVenue)

			// Seat Maps
			orgGroup.POST("/seat-maps", seatHandler.CreateSeatMap)
			orgGroup.GET("/venues/:id/seat-maps", seatHandler.ListSeatMaps)

			// Seats
			orgGroup.POST("/events/:id/seats", seatHandler.BulkCreateSeats)
			orgGroup.PATCH("/events/:id/seats/:seatId", seatHandler.UpdateSeatStatus)

			// Gates (organizer creates gates for their events)
			orgGroup.POST("/gates", gateHandler.RegisterGate)

			// Vendor Registration & Listing
			orgGroup.POST("/vendors", vendorHandler.RegisterVendor)
			orgGroup.GET("/vendors", vendorHandler.ListOrganizerVendors)
			orgGroup.GET("/vendor-directory", vendorHandler.SearchVendorDirectory)
			orgGroup.POST("/events/:id/vendor-invitations", vendorHandler.InviteVendorToEvent)
			orgGroup.GET("/events/:id/vendors", vendorHandler.ListEventVendorsForOrganizer)
			orgGroup.POST("/events/:id/vendor-applications/:appId/review", vendorHandler.ReviewVendorApplication)
			orgGroup.POST("/events/:id/vendors/:vendorId/booths", vendorHandler.AssignBooth)

			// Payouts
			orgGroup.POST("/payouts", eventHandler.CreateEventPayout)
			orgGroup.GET("/payouts", eventHandler.ListEventPayouts)

			// Pinned Reviews
			orgGroup.PATCH("/ratings/:ratingId/pin", organizerRatingHandler.TogglePinReview)
		}

		// Vendor Routes (JWT + VENDOR role)
		vendorGroup := v1.Group("/vendors")
		vendorGroup.Use(middleware.AuthMiddleware(authSvc))
		vendorGroup.Use(middleware.RequireRoles(model.RoleVendor, model.RoleOrganizer))
		{
			vendorGroup.GET("/profile", vendorHandler.GetVendorProfile)
			vendorGroup.GET("/overview", vendorHandler.GetVendorOverview)
			vendorGroup.GET("/available-events", vendorHandler.ListAvailableEvents)
			vendorGroup.POST("/events/:id/apply", vendorHandler.ApplyToEvent)
			vendorGroup.GET("/applications", vendorHandler.ListMyApplications)
			vendorGroup.GET("/invitations", vendorHandler.ListMyInvitations)
			vendorGroup.POST("/invitations/:id/respond", vendorHandler.RespondToInvitation)
			vendorGroup.GET("/booths", vendorHandler.ListMyBooths)
			vendorGroup.GET("/sales", vendorHandler.ListBoothSales)
			vendorGroup.POST("/refunds", vendorHandler.RefundBoothTransaction)

			// Vendor Gate Access Management (Own Booth Gates & Connected Event Gates)
			vendorGroup.POST("/gates", vendorHandler.CreateGate)
			vendorGroup.GET("/gates", vendorHandler.ListGates)
			vendorGroup.GET("/gates/connected", vendorHandler.ListConnectedEventGates)
			vendorGroup.DELETE("/gates/:id", vendorHandler.DeleteGate)

			// Vendor Products & Stock Inventory Management
			vendorGroup.POST("/products", vendorHandler.CreateProduct)
			vendorGroup.GET("/products", vendorHandler.ListProducts)
			vendorGroup.GET("/products/:id", vendorHandler.GetProduct)
			vendorGroup.PATCH("/products/:id", vendorHandler.UpdateProduct)
			vendorGroup.DELETE("/products/:id", vendorHandler.DeleteProduct)
			vendorGroup.POST("/products/:id/adjust-stock", vendorHandler.AdjustStock)
			vendorGroup.POST("/booths/:boothId/assign-product", vendorHandler.AssignProductToBooth)
		}

		// Gate Staff Routes (JWT + GATE_STAFF role only for scanning and syncing)
		gateGroup := v1.Group("/gates")
		gateGroup.Use(middleware.AuthMiddleware(authSvc))
		gateGroup.Use(middleware.RequireRoles(model.RoleGateStaff))
		{
			gateGroup.POST("/validate", gateHandler.ValidateTicketOnline)
			gateGroup.GET("/devices/:deviceId", gateHandler.DownloadWhitelist)
			gateGroup.POST("/sync", gateHandler.SyncOfflineLogs)
		}
		// Super Admin Routes
		adminGroup := v1.Group("/admin")
		adminGroup.Use(middleware.AuthMiddleware(authSvc))
		adminGroup.Use(middleware.RequireRoles(model.RoleSuperAdmin))
		{
			adminGroup.GET("/tenants", adminHandler.ListTenants)
			adminGroup.GET("/organizers", adminHandler.ListOrganizers)
			adminGroup.GET("/subscriptions", adminHandler.ListSubscriptions)
			adminGroup.GET("/audit-logs", adminHandler.ListAuditLogs)
			adminGroup.GET("/system/health", adminHandler.SystemHealth)

			// Event Reviews & Promotions
			adminGroup.GET("/events", adminHandler.ListEventsForReview)
			adminGroup.POST("/events/:id/publish", adminHandler.ReviewAndPublishEvent)
			adminGroup.GET("/promotions", adminHandler.ListPromotions)
		}
	}

	return r
}

