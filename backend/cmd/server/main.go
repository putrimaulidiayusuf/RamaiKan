package main

import (
	"log"
	"time"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/database"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/router"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/service"
)

func main() {
	// Load configuration
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("[FATAL] Failed to load configuration: %v", err)
	}

	log.Printf("[APP] Starting RamaiKan Backend (%s) on port %s", cfg.AppEnv, cfg.AppPort)

	// Connect to MariaDB
	db, err := database.Connect(cfg)
	if err != nil {
		log.Fatalf("[FATAL] Failed to connect to database: %v", err)
	}

	// Close database connection on exit
	sqlDB, err := db.DB()
	if err != nil {
		log.Fatalf("[FATAL] Failed to get underlying sql.DB: %v", err)
	}
	defer sqlDB.Close()

	// Start background subscription expiration worker (checks every 10 minutes)
	service.StartSubscriptionWorker(db, 10*time.Minute)

	// Setup router
	r := router.Setup(db, cfg)

	// Start HTTP server
	log.Printf("[APP] Server is running on http://localhost:%s", cfg.AppPort)
	if err := r.Run(":" + cfg.AppPort); err != nil {
		log.Fatalf("[FATAL] Failed to start server: %v", err)
	}
}
