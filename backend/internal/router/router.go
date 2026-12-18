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
	vendorRepo := repository.NewVendorRepository(db)
	authSvc := service.NewAuthService(userRepo, cfg)
	oauthSvc := service.NewOAuthService(userRepo, cfg, authSvc)
	midtransProvider := service.NewMidtransProvider(cfg)
	cashierRepo := repository.NewCashierRepository(db)
	cashierSvc := service.NewCashierService(cashierRepo, userRepo, vendorRepo, authSvc, cfg)
	cashierSvc.SetMidtransProvider(midtransProvider)
	cashierHandler := handler.NewCashierHandler(cashierSvc)

	// Health check
	healthHandler := handler.NewHealthHandler(db)
	r.GET("/health", healthHandler.HealthCheck)

	// Static files serving for uploaded contracts and documents
	r.Static("/uploads", "./uploads")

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
			auth.POST("/cashier/login", cashierHandler.CashierLogin)
			auth.POST("/staff/login", authHandler.StaffLogin)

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

		// Gate & Event Management Setup
		gateRepo := repository.NewGateRepository(db)
		eventRepo := repository.NewEventRepository(db)
		organizerRepo := repository.NewOrganizerRepository(db)
		eventScheduleRepo := repository.NewEventScheduleRepository(db)
		ticketCategoryRepo := repository.NewTicketCategoryRepository(db)
		payoutRepo := repository.NewPayoutRepository(db)
		eventSvc := service.NewEventService(eventRepo, organizerRepo, eventScheduleRepo, ticketCategoryRepo, payoutRepo, gateRepo)
		eventHandler := handler.NewEventHandler(eventSvc)

		// Venue & Seat Management Setup
		venueRepo := repository.NewVenueRepository(db)
		seatMapRepo := repository.NewSeatMapRepository(db)
		seatRepo := repository.NewSeatRepository(db)

		venueSvc := service.NewVenueService(venueRepo, organizerRepo)
		seatSvc := service.NewSeatService(seatMapRepo, seatRepo, venueRepo, eventRepo, organizerRepo)

		venueHandler := handler.NewVenueHandler(venueSvc)
		seatHandler := handler.NewSeatHandler(seatSvc)

		// Public & Shared Venue Utilities
		v1.POST("/venues/resolve-gmaps", venueHandler.ResolveGmaps)

		// Ticketing & Payment Setup
		orderRepo := repository.NewOrderRepository(db)
		ticketRepo := repository.NewTicketRepository(db)
		paymentRepo := repository.NewPaymentRepository(db)

		warQueueSvc := service.NewWarQueueService(db, seatRepo)
		warQueueHandler := handler.NewWarQueueHandler(warQueueSvc)

		// Cashless / Wallet Setup
		walletRepo := repository.NewWalletRepository(db)
		walletSvc := service.NewWalletService(walletRepo)
		walletSvc.SetMidtransProvider(service.NewMidtransProvider(cfg))
		walletSvc.SetUserRepository(userRepo)
		cashierSvc.SetWalletRepository(walletRepo)
		vendorSvc := service.NewVendorService(vendorRepo, walletRepo, userRepo, organizerRepo, cfg)
		walletHandler := handler.NewWalletHandler(walletSvc, cache)
		vendorHandler := handler.NewVendorHandler(vendorSvc, cache)

		ticketingSvc := service.NewTicketingService(
			cache, seatRepo, ticketCategoryRepo, eventScheduleRepo,
			orderRepo, ticketRepo, paymentRepo, userRepo, cfg, walletSvc,
		)
		ticketingSvc.SetCashierService(cashierSvc)
		ticketingHandler := handler.NewTicketingHandler(ticketingSvc)

		// Gate Access Control — services & handler
		gateSvc := service.NewGateService(gateRepo, ticketRepo, userRepo, organizerRepo, cfg)
		gateHandler := handler.NewGateHandler(gateSvc)
		adminHandler := handler.NewAdminHandler(db)
		userHandler := handler.NewUserHandler(db)

		// Plans & Entitlement Engine — centralized plan limit enforcement
		planRepo := repository.NewPlanRepository(db)
		adminPlanHandler := handler.NewAdminPlanHandler(planRepo)
		entitlementSvc := service.NewEntitlementService(db)
		entitlementHandler := handler.NewEntitlementHandler(entitlementSvc, planRepo)
		eventSvc.SetEntitlementService(entitlementSvc)
		gateSvc.SetEntitlementService(entitlementSvc)
		vendorSvc.SetEntitlementService(entitlementSvc)
		cashierSvc.SetEntitlementService(entitlementSvc)

		// Payment Security — Owner-only payment settings with 6-digit PIN
		paymentSecSvc := service.NewPaymentSecurityService(db)
		paymentSecHandler := handler.NewPaymentSecurityHandler(paymentSecSvc)

		// Organizer Rating & Profiles Setup
		organizerRatingRepo := repository.NewOrganizerRatingRepository(db)
		organizerRatingSvc := service.NewOrganizerRatingService(organizerRatingRepo, eventRepo, organizerRepo)
		organizerRatingHandler := handler.NewOrganizerRatingHandler(organizerRatingSvc)

		// Favorite / Wishlist Setup
		favoriteRepo := repository.NewFavoriteRepository(db)
		favoriteSvc := service.NewFavoriteService(favoriteRepo, eventRepo)
		favoriteHandler := handler.NewFavoriteHandler(favoriteSvc)

		// Subscription Checkout Setup
		subscriptionSvc := service.NewSubscriptionService(db, cfg, service.NewMidtransProvider(cfg), userRepo, planRepo)
		subscriptionHandler := handler.NewSubscriptionHandler(subscriptionSvc)
		ticketingSvc.SetSubscriptionService(subscriptionSvc)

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

		// Public Payment Callback & Webhook (no JWT required)
		v1.POST("/payments/callback", ticketingHandler.PaymentCallback)
		v1.POST("/payments/midtrans/notification", ticketingHandler.MidtransNotification)

		// Public Plans Endpoint & Self-Service Subscription Checkout (for Landing Page & frontend)
		v1.GET("/plans", entitlementHandler.ListPlans)
		v1.GET("/subscription/pricing-config", subscriptionHandler.GetPricingConfig)
		v1.POST("/subscription/calculate-custom", subscriptionHandler.CalculateCustomPrice)
		v1.POST("/subscription/checkout", subscriptionHandler.CreateCheckout)
		v1.GET("/subscription/checkout/:orderId", subscriptionHandler.GetCheckoutStatus)
		v1.POST("/subscription/checkout/:orderId/sync", subscriptionHandler.SyncCheckoutStatus)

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

			// Ticket Holds & War Queue
			authed.POST("/ticket-holds", ticketingHandler.CreateHold)
			authed.GET("/ticket-holds/:holdId", ticketingHandler.GetHoldDetails)
			authed.DELETE("/ticket-holds/:holdId", ticketingHandler.ReleaseHold)
			authed.POST("/tickets/war-queue/enter", warQueueHandler.EnterQueue)
			authed.GET("/tickets/war-queue/status", warQueueHandler.GetQueueStatus)
			authed.POST("/tickets/war-queue/leave", warQueueHandler.LeaveQueue)

			// Orders
			authed.POST("/orders", ticketingHandler.CreateOrder)
			authed.GET("/orders/:orderId", ticketingHandler.GetOrder)

			// Tickets
			authed.GET("/tickets", ticketingHandler.ListMyTickets)
			authed.GET("/tickets/:ticketId", ticketingHandler.GetTicket)

			// Payments
			authed.POST("/payments", ticketingHandler.InitiatePayment)
			authed.GET("/payments/:paymentId", ticketingHandler.GetPayment)
			authed.POST("/payments/:paymentId/sync", ticketingHandler.SyncPaymentStatus)
			authed.POST("/payments/:paymentId/simulate-manual", ticketingHandler.SimulateManualPayment)

			// Wallet (any authenticated user)
			authed.GET("/wallet", walletHandler.ViewWalletBalance)
			authed.POST("/wallet/top-up", walletHandler.TopUpBalance)
			authed.POST("/wallet/top-up/:txId/sync", walletHandler.SyncTopUp)
			authed.GET("/wallet/transactions", walletHandler.ListTransactions)
			authed.POST("/wallet/refund", walletHandler.RefundWalletBalance)

			// Booth Transactions (vendor staff scans visitor QR)
			authed.POST("/booth-transactions", vendorHandler.ProcessBoothPayment)

			// User Settings & Profile (Visitor, Organizer, Vendor)
			authed.POST("/users/verify-access-code", userHandler.VerifyAccessCode)
			authed.POST("/users/verify-password", userHandler.VerifyPassword)
			authed.GET("/users/settings", userHandler.GetSettings)
			authed.PATCH("/users/settings", userHandler.UpdateSettings)
			authed.PATCH("/users/settings/password", userHandler.ChangePassword)

			// Payment Security Settings (Owner-only)
			authed.GET("/settings/payment", paymentSecHandler.GetPaymentConfig)
			authed.POST("/settings/payment/verify-code", paymentSecHandler.VerifySecurityCode)
			authed.POST("/settings/payment/set-code", paymentSecHandler.SetSecurityCode)
			authed.PATCH("/settings/payment", paymentSecHandler.UpdatePaymentConfig)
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
			orgEvents.DELETE("/:id", eventHandler.DeleteEvent)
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
			orgEvents.GET("/:id/gate-reports", gateHandler.GetGateReport)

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
			orgGroup.POST("/venues/resolve-gmaps", venueHandler.ResolveGmaps)

			// Seat Maps
			orgGroup.POST("/seat-maps", seatHandler.CreateSeatMap)
			orgGroup.GET("/venues/:id/seat-maps", seatHandler.ListSeatMaps)

			// Seats
			orgGroup.POST("/events/:id/seats", seatHandler.BulkCreateSeats)
			orgGroup.PATCH("/events/:id/seats/:seatId", seatHandler.UpdateSeatStatus)

			// Gates (organizer creates and views all gates for their events)
			orgGroup.GET("/gates", gateHandler.ListOrganizerGates)
			orgGroup.POST("/gates", gateHandler.RegisterGate)
			orgGroup.PATCH("/gates/:id", gateHandler.UpdateGate)
			orgGroup.DELETE("/gates/:id", gateHandler.DeleteGate)
			orgGroup.GET("/staffs", gateHandler.ListOrganizerStaffs)
			orgGroup.POST("/staffs", gateHandler.CreateOrganizerStaff)
			orgGroup.DELETE("/staffs/:id", gateHandler.DeleteOrganizerStaff)

			// Vendor Registration & Listing
			orgGroup.POST("/vendors", vendorHandler.RegisterVendor)
			orgGroup.GET("/vendors", vendorHandler.ListOrganizerVendors)
			orgGroup.DELETE("/vendors/:vendorId", vendorHandler.DeleteOrganizerVendor)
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

			// Entitlement Usage Dashboard
			orgGroup.GET("/subscription/usage", entitlementHandler.GetOrganizerUsage)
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
			vendorGroup.POST("/booths", vendorHandler.CreateBooth)
			vendorGroup.PATCH("/booths/:id", vendorHandler.UpdateBooth)
			vendorGroup.DELETE("/booths/:id", vendorHandler.DeleteBooth)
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

			// Vendor Cashier Management & POS Reporting
			vendorGroup.GET("/cashiers", cashierHandler.ListCashiers)
			vendorGroup.POST("/cashiers", cashierHandler.CreateCashier)
			vendorGroup.PATCH("/cashiers/:id/status", cashierHandler.SetCashierStatus)
			vendorGroup.POST("/cashiers/:id/reset-code", cashierHandler.ResetLoginCode)
			vendorGroup.DELETE("/cashiers/:id", cashierHandler.DeleteCashier)
			vendorGroup.POST("/cashiers/:id/assign", cashierHandler.AssignCashierToBooth)
			vendorGroup.POST("/cashiers/:id/unassign", cashierHandler.UnassignCashier)
			vendorGroup.GET("/sales/overview", cashierHandler.GetVendorSalesReport)

			// Entitlement Usage Dashboard (Vendor)
			vendorGroup.GET("/subscription/usage", entitlementHandler.GetVendorUsage)
		}

		// Gate Staff Routes (JWT + GATE_STAFF role only for scanning and syncing)
		gateGroup := v1.Group("/gates")
		gateGroup.Use(middleware.AuthMiddleware(authSvc))
		gateGroup.Use(middleware.RequireRoles(model.RoleGateStaff))
		{
			gateGroup.GET("/assignment", gateHandler.GetStaffAssignment)
			gateGroup.GET("/logs", gateHandler.GetMyGateLogs)
			gateGroup.POST("/validate", gateHandler.ValidateTicketOnline)
			gateGroup.GET("/devices/:deviceId", gateHandler.DownloadWhitelist)
			gateGroup.POST("/sync", gateHandler.SyncOfflineLogs)
		}

		// Cashier Operational POS Routes (JWT + CASHIER role)
		cashierGroup := v1.Group("/cashier")
		cashierGroup.Use(middleware.AuthMiddleware(authSvc))
		cashierGroup.Use(middleware.RequireRoles(model.RoleCashier))
		{
			cashierGroup.GET("/assignment", cashierHandler.GetCashierAssignment)
			cashierGroup.GET("/booth/products", cashierHandler.GetBoothProducts)
			cashierGroup.POST("/pos/orders", cashierHandler.CreatePosOrder)
			cashierGroup.GET("/pos/orders/:id", cashierHandler.GetPosOrder)
			cashierGroup.POST("/pos/orders/:id/sync", cashierHandler.SyncPosPayment)
			cashierGroup.GET("/transactions", cashierHandler.GetCashierTransactions)
			cashierGroup.GET("/stats", cashierHandler.GetCashierStats)
		}

		// Public & Visitor POS Payment Routes (Scan QR & Confirmation)
		posPublic := v1.Group("/pos")
		{
			posPublic.GET("/orders/:id", cashierHandler.GetPosOrder)
			posPublic.POST("/pay/:orderId/sync", cashierHandler.SyncPosPayment)
			posPublic.POST("/pay/:orderId/confirm", cashierHandler.ConfirmVisitorPayment)
		}
		// Super Admin Routes
		adminGroup := v1.Group("/admin")
		adminGroup.Use(middleware.AuthMiddleware(authSvc))
		adminGroup.Use(middleware.RequireRoles(model.RoleSuperAdmin))
		{
			// Dashboard Overview
			adminGroup.GET("/dashboard/overview", adminHandler.GetDashboardOverview)

			// Users Management (CRUD all roles: VISITOR, ORGANIZER, GATE_STAFF, VENDOR, SUPER_ADMIN)
			adminGroup.GET("/users", adminHandler.ListUsers)
			adminGroup.POST("/users", adminHandler.CreateUser)
			adminGroup.GET("/users/:id", adminHandler.GetUser)
			adminGroup.PATCH("/users/:id", adminHandler.UpdateUser)
			adminGroup.DELETE("/users/:id", adminHandler.DeleteUser)
			adminGroup.POST("/users/:id/restore", adminHandler.RestoreUser)

			// Tenants & Organizers
			adminGroup.GET("/tenants", adminHandler.ListTenants)
			adminGroup.GET("/organizers", adminHandler.ListOrganizers)
			adminGroup.POST("/organizers", adminHandler.CreateOrganizer)

			// Vendors
			adminGroup.GET("/vendors", adminHandler.ListVendors)
			adminGroup.POST("/vendors", adminHandler.CreateVendor)

			// Venues (Master Lokasi)
			adminGroup.GET("/venues", adminHandler.ListVenues)
			adminGroup.POST("/venues", adminHandler.CreateVenue)
			adminGroup.GET("/venues/:id", adminHandler.GetVenue)
			adminGroup.PATCH("/venues/:id", adminHandler.UpdateVenue)
			adminGroup.PATCH("/venues/:id/status", adminHandler.UpdateVenueStatus)
			adminGroup.DELETE("/venues/:id", adminHandler.DeleteVenue)
			adminGroup.POST("/venues/resolve-gmaps", venueHandler.ResolveGmaps)

			// SaaS Subscriptions & Contracts
			adminGroup.GET("/subscriptions", adminHandler.ListSubscriptions)
			adminGroup.GET("/subscriptions/:id", adminHandler.GetSubscription)
			adminGroup.PATCH("/subscriptions/:id", adminHandler.UpdateSubscription)
			adminGroup.POST("/contracts/upload", adminHandler.UploadContractFile)

			// Admin Plan & Limit Management (Dynamic CRUD)
			adminGroup.GET("/plans", adminPlanHandler.ListPlans)
			adminGroup.POST("/plans", adminPlanHandler.CreatePlan)
			adminGroup.GET("/plans/:id", adminPlanHandler.GetPlan)
			adminGroup.PATCH("/plans/:id", adminPlanHandler.UpdatePlan)
			adminGroup.PATCH("/plans/:id/status", adminPlanHandler.UpdatePlanStatus)
			adminGroup.DELETE("/plans/:id", adminPlanHandler.DeletePlan)

			// Admin Custom Package Pricing Matrix & Global Category Config
			adminGroup.GET("/pricing-config", subscriptionHandler.GetPricingConfig)
			adminGroup.PUT("/pricing-config", subscriptionHandler.UpdatePricingConfig)
			adminGroup.POST("/event-categories", subscriptionHandler.AddEventCategory)
			adminGroup.DELETE("/event-categories/:categoryId", subscriptionHandler.DeleteEventCategory)

			// Account Settings Access Codes (CRUD & Random generator per account)
			adminGroup.GET("/access-codes", adminHandler.ListAccessCodes)
			adminGroup.PATCH("/access-codes/:userId", adminHandler.UpdateAccessCode)
			adminGroup.POST("/access-codes/:userId/random", adminHandler.GenerateRandomAccessCode)
			adminGroup.DELETE("/access-codes/:userId", adminHandler.DeleteAccessCode)
			adminGroup.POST("/access-codes/batch-random", adminHandler.BatchGenerateAccessCodes)

			// Platform Wallet & Revenue Breakdown (Organizer vs Vendor)
			adminGroup.GET("/wallet", adminHandler.GetAdminWallet)
			adminGroup.GET("/wallet/revenue", adminHandler.ListAdminRevenue)

			// Payout Settlements (Organizer / Vendor Payout Management)
			adminGroup.GET("/payouts", adminHandler.ListPayouts)
			adminGroup.POST("/payouts/:id/approve", adminHandler.ApprovePayout)
			adminGroup.POST("/payouts/:id/reject", adminHandler.RejectPayout)

			// Event Reviews & Promotions
			adminGroup.GET("/events", adminHandler.ListEventsForReview)
			adminGroup.GET("/events/:id", adminHandler.GetEventDetails)
			adminGroup.POST("/events/:id/approve", adminHandler.ApproveEvent)
			adminGroup.POST("/events/:id/reject", adminHandler.RejectEvent)
			adminGroup.POST("/events/:id/publish", adminHandler.ReviewAndPublishEvent)

			adminGroup.GET("/promotions", adminHandler.ListPromotions)
			adminGroup.POST("/promotions/:id/approve", adminHandler.ApprovePromotion)
			adminGroup.POST("/promotions/:id/reject", adminHandler.RejectPromotion)

			// Audit Logs & System Health
			adminGroup.GET("/audit-logs", adminHandler.ListAuditLogs)
			adminGroup.GET("/system/health", adminHandler.SystemHealth)
		}

		// AI Chatbot & WhatsApp Customer Service routes (Public)
		chatbotSvc := service.NewChatbotService(cfg)
		chatbotHandler := handler.NewChatbotHandler(chatbotSvc)
		chatbot := v1.Group("/chatbot")
		{
			chatbot.POST("/ask", chatbotHandler.AskChatbot)
			chatbot.GET("/config", chatbotHandler.GetChatbotConfig)
		}
	}

	return r
}

