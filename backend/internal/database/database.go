package database

import (
	"fmt"
	"log"
	"time"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/driver/mysql"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

// Connect establishes a connection to the MariaDB database using GORM.
func Connect(cfg *config.Config) (*gorm.DB, error) {
	// Configure GORM logger based on environment
	var logLevel logger.LogLevel
	switch cfg.AppEnv {
	case "production":
		logLevel = logger.Warn
	case "test":
		logLevel = logger.Silent
	default:
		logLevel = logger.Info
	}

	db, err := gorm.Open(mysql.Open(cfg.DSN()), &gorm.Config{
		Logger: logger.Default.LogMode(logLevel),
	})
	if err != nil {
		return nil, fmt.Errorf("failed to connect to database: %w", err)
	}

	// Configure connection pool
	sqlDB, err := db.DB()
	if err != nil {
		return nil, fmt.Errorf("failed to get underlying sql.DB: %w", err)
	}

	sqlDB.SetMaxOpenConns(25)
	sqlDB.SetMaxIdleConns(10)
	sqlDB.SetConnMaxLifetime(5 * time.Minute)

	// Ping to verify connection
	if err := sqlDB.Ping(); err != nil {
		return nil, fmt.Errorf("failed to ping database: %w", err)
	}

	log.Printf("[DB] Connected to MariaDB: %s@%s:%s/%s",
		cfg.DBUser, cfg.DBHost, cfg.DBPort, cfg.DBName)

	// Ensure deleted_at column exists in users table for soft-delete & 7-day restore
	var colCount int64
	_ = db.Raw("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'deleted_at'").Scan(&colCount)
	if colCount == 0 {
		_ = db.Exec("ALTER TABLE `users` ADD COLUMN `deleted_at` DATETIME NULL AFTER `status`").Error
	}

	// Ensure access_code column exists in users table for settings page security
	var accessCodeColCount int64
	_ = db.Raw("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'access_code'").Scan(&accessCodeColCount)
	if accessCodeColCount == 0 {
		_ = db.Exec("ALTER TABLE `users` ADD COLUMN `access_code` VARCHAR(64) NULL AFTER `role`").Error
	}

	// Ensure CASHIER role is present in users table enum
	_ = db.Exec("ALTER TABLE `users` MODIFY COLUMN `role` ENUM('VISITOR','ORGANIZER','GATE_STAFF','VENDOR','CASHIER','SUPER_ADMIN') NOT NULL").Error

	// Safe auto-migration for Cashier & POS tables
	if err := db.AutoMigrate(
		&model.Cashier{},
		&model.CashierAssignment{},
		&model.PosOrder{},
		&model.PosOrderItem{},
	); err != nil {
		log.Printf("[DB] AutoMigrate warning (tables may already exist): %v", err)
	}

	// Reconcile role database integrity on startup
	ReconcileRoleIntegrity(db)

	return db, nil
}

// ReconcileRoleIntegrity ensures all users with ORGANIZER and VENDOR roles have proper database records.
func ReconcileRoleIntegrity(db *gorm.DB) {
	// 1. Ensure master tenant exists
	var masterTenant model.Tenant
	if err := db.Order("created_at ASC").First(&masterTenant).Error; err != nil {
		masterTenant = model.Tenant{
			ID:        "tenant-master-001",
			Name:      "RamaiKan Platform Master",
			Subdomain: "platform-master",
			Status:    "ACTIVE",
			CreatedAt: time.Now(),
			UpdatedAt: time.Now(),
		}
		_ = db.Create(&masterTenant).Error
	}

	// 2. Ensure every ORGANIZER has Tenant and Organizer record
	var orgUsers []model.User
	_ = db.Where("role = ? AND deleted_at IS NULL", model.RoleOrganizer).Find(&orgUsers).Error
	for _, u := range orgUsers {
		tid := ""
		if u.TenantID == nil || *u.TenantID == "" {
			subdomain := fmt.Sprintf("org-%s", u.ID[:8])
			t := model.Tenant{
				ID:        "tenant-" + u.ID,
				Name:      u.Name + " Org",
				Subdomain: subdomain,
				Status:    "ACTIVE",
				CreatedAt: time.Now(),
				UpdatedAt: time.Now(),
			}
			_ = db.Create(&t).Error
			tid = t.ID
			_ = db.Model(&model.User{}).Where("id = ?", u.ID).Update("tenant_id", tid).Error
		} else {
			tid = *u.TenantID
		}

		var count int64
		db.Model(&model.Organizer{}).Where("user_id = ?", u.ID).Count(&count)
		if count == 0 {
			_ = db.Create(&model.Organizer{
				ID:          "org-" + u.ID,
				TenantID:    tid,
				UserID:      u.ID,
				CompanyName: u.Name,
				Phone:       u.Phone,
				Status:      "ACTIVE",
				CreatedAt:   time.Now(),
				UpdatedAt:   time.Now(),
			}).Error
		}
	}

	// 3. Ensure every VENDOR has Vendor record
	var venUsers []model.User
	_ = db.Where("role = ? AND deleted_at IS NULL", model.RoleVendor).Find(&venUsers).Error
	var masterOrganizer model.Organizer
	_ = db.Order("created_at ASC").First(&masterOrganizer).Error
	for _, u := range venUsers {
		var count int64
		db.Model(&model.Vendor{}).Where("owner_id = ?", u.ID).Count(&count)
		if count == 0 {
			tid := masterTenant.ID
			if u.TenantID != nil && *u.TenantID != "" {
				tid = *u.TenantID
			}
			_ = db.Create(&model.Vendor{
				ID:          "ven-" + u.ID,
				TenantID:    tid,
				OrganizerID: masterOrganizer.ID,
				OwnerID:     &u.ID,
				Name:        u.Name + " Store",
				Phone:       u.Phone,
				Email:       &u.Email,
				Type:        "FOOD",
				Status:      "ACTIVE",
				CreatedAt:   time.Now(),
				UpdatedAt:   time.Now(),
			}).Error
		}
	}
}
