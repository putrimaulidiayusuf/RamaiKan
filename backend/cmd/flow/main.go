package main

import (
    "log"
    "github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
    "github.com/putrimaulidiayusuf/ramaikan-backend/internal/database"
    "github.com/putrimaulidiayusuf/ramaikan-backend/internal/service"
)

func main() {
    // Load configuration
    cfg, err := config.Load()
    if err != nil {
        log.Fatalf("[FATAL] Failed to load configuration: %v", err)
    }

    // Connect to database
    db, err := database.Connect(cfg)
    if err != nil {
        log.Fatalf("[FATAL] Failed to connect to database: %v", err)
    }
    // Ensure DB connection closed on exit
    sqlDB, err := db.DB()
    if err != nil {
        log.Fatalf("[FATAL] Failed to get sql.DB: %v", err)
    }
    defer sqlDB.Close()

    // Create FlowService and run full synchronized flow
    flowSvc := service.NewFlowService(db, cfg)
    if err := flowSvc.RunFullSynchronizedFlow(); err != nil {
        log.Fatalf("[FATAL] Full synchronized flow execution failed: %v", err)
    }
    log.Println("[INFO] Cleanup and full synchronized multi-role flow completed successfully.")
}
