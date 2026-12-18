package database

import (
	crand "crypto/rand"
	"fmt"
	"log"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"golang.org/x/crypto/bcrypt"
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
	sqlDB.SetConnMaxLifetime(3 * time.Minute)
	sqlDB.SetConnMaxIdleTime(1 * time.Minute)

	// Ensure MariaDB packet size accommodates large uploads and blueprint seat maps
	_ = db.Exec("SET GLOBAL max_allowed_packet = 67108864").Error
	_ = db.Exec("SET SESSION max_allowed_packet = 67108864").Error

	// Ping to verify connection
	if err := sqlDB.Ping(); err != nil {
		return nil, fmt.Errorf("failed to ping database: %w", err)
	}

	log.Printf("[DB] Connected to MariaDB: %s@%s:%s/%s (max_allowed_packet: 64MB)",
		cfg.DBUser, cfg.DBHost, cfg.DBPort, cfg.DBName)

	// Ensure deleted_at column exists in users table for soft-delete & 7-day restore
	var colCount int64
	_ = db.Raw("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'deleted_at'").Scan(&colCount)
	if colCount == 0 {
		_ = db.Exec("ALTER TABLE `users` ADD COLUMN `deleted_at` DATETIME NULL AFTER `status`").Error
	}

	// Ensure deleted_at column exists in events table
	var eventDelColCount int64
	_ = db.Raw("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'events' AND COLUMN_NAME = 'deleted_at'").Scan(&eventDelColCount)
	if eventDelColCount == 0 {
		_ = db.Exec("ALTER TABLE `events` ADD COLUMN `deleted_at` DATETIME NULL AFTER `updated_at`").Error
	}

	// Ensure gate_id column exists in booths table
	var boothGateColCount int64
	_ = db.Raw("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'booths' AND COLUMN_NAME = 'gate_id'").Scan(&boothGateColCount)
	if boothGateColCount == 0 {
		_ = db.Exec("ALTER TABLE `booths` ADD COLUMN `gate_id` VARCHAR(36) NULL AFTER `booth_location`").Error
	}

	// Ensure access_code column exists in users table for settings page security
	var accessCodeColCount int64
	_ = db.Raw("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'access_code'").Scan(&accessCodeColCount)
	if accessCodeColCount == 0 {
		_ = db.Exec("ALTER TABLE `users` ADD COLUMN `access_code` VARCHAR(64) NULL AFTER `role`").Error
	}

	// Ensure CASHIER role is present in users table enum
	_ = db.Exec("ALTER TABLE `users` MODIFY COLUMN `role` ENUM('VISITOR','ORGANIZER','GATE_STAFF','VENDOR','CASHIER','SUPER_ADMIN') NOT NULL").Error

	// Ensure image_url column in products table is LONGTEXT to support device photo uploads and long URLs
	_ = db.Exec("ALTER TABLE `products` MODIFY COLUMN `image_url` LONGTEXT NULL").Error

	// Ensure tax_amount column exists in orders table
	var orderTaxColCount int64
	_ = db.Raw("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'orders' AND COLUMN_NAME = 'tax_amount'").Scan(&orderTaxColCount)
	if orderTaxColCount == 0 {
		_ = db.Exec("ALTER TABLE `orders` ADD COLUMN `tax_amount` DECIMAL(15,2) NOT NULL DEFAULT 0.00 AFTER `subtotal`").Error
	}

	// Ensure allowed_barcode_type column in plans table
	var planBarcodeColCount int64
	_ = db.Raw("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'plans' AND COLUMN_NAME = 'allowed_barcode_type'").Scan(&planBarcodeColCount)
	if planBarcodeColCount == 0 {
		_ = db.Exec("ALTER TABLE `plans` ADD COLUMN `allowed_barcode_type` VARCHAR(20) NOT NULL DEFAULT 'ALL' AFTER `features`").Error
	}

	// Ensure barcode_type column in subscriptions table
	var subBarcodeColCount int64
	_ = db.Raw("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'subscriptions' AND COLUMN_NAME = 'barcode_type'").Scan(&subBarcodeColCount)
	if subBarcodeColCount == 0 {
		_ = db.Exec("ALTER TABLE `subscriptions` ADD COLUMN `barcode_type` VARCHAR(20) NOT NULL DEFAULT 'ALL' AFTER `plan`").Error
	}

	// Ensure barcode_type column in events table
	var evtBarcodeColCount int64
	_ = db.Raw("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'events' AND COLUMN_NAME = 'barcode_type'").Scan(&evtBarcodeColCount)
	if evtBarcodeColCount == 0 {
		_ = db.Exec("ALTER TABLE `events` ADD COLUMN `barcode_type` VARCHAR(20) NOT NULL DEFAULT 'DYNAMIC' AFTER `category`").Error
	}

	// Ensure barcode_type column in tickets table
	var tktBarcodeColCount int64
	_ = db.Raw("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'tickets' AND COLUMN_NAME = 'barcode_type'").Scan(&tktBarcodeColCount)
	if tktBarcodeColCount == 0 {
		_ = db.Exec("ALTER TABLE `tickets` ADD COLUMN `barcode_type` VARCHAR(20) NOT NULL DEFAULT 'DYNAMIC' AFTER `ticket_code`").Error
	}

	// Ensure rental_start_date and rental_end_date columns in venues table
	var vRentStartCount int64
	_ = db.Raw("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'venues' AND COLUMN_NAME = 'rental_start_date'").Scan(&vRentStartCount)
	if vRentStartCount == 0 {
		_ = db.Exec("ALTER TABLE `venues` ADD COLUMN `rental_start_date` VARCHAR(30) NULL AFTER `capacity`").Error
	}
	var vRentEndCount int64
	_ = db.Raw("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'venues' AND COLUMN_NAME = 'rental_end_date'").Scan(&vRentEndCount)
	if vRentEndCount == 0 {
		_ = db.Exec("ALTER TABLE `venues` ADD COLUMN `rental_end_date` VARCHAR(30) NULL AFTER `rental_start_date`").Error
	}

	// Run automigrations for domain models
	models := []interface{}{
		&model.Tenant{},
		&model.User{},
		&model.AuditLog{},
		&model.Organizer{},
		&model.OrganizerStaff{},
		&model.Venue{},
		&model.Event{},
		&model.EventSchedule{},
		&model.TicketCategory{},
		&model.Ticket{},
		&model.SeatMap{},
		&model.Seat{},
		&model.TicketHold{},
		&model.Gate{},
		&model.GateDevice{},
		&model.GateLog{},
		&model.OfflineSyncLog{},
		&model.Subscription{},
		&model.SubscriptionPayment{},
		&model.Vendor{},
		&model.Booth{},
		&model.BoothTransaction{},
		&model.EventVendor{},
		&model.Product{},
		&model.PosOrder{},
		&model.PosOrderItem{},
		&model.Order{},
		&model.OrderItem{},
		&model.Payment{},
		&model.EventPayout{},
		&model.Wallet{},
		&model.WalletTransaction{},
		&model.Favorite{},
		&model.OrganizerRating{},
		&model.Plan{},
		&model.CustomPricingConfig{},
	}
	for _, m := range models {
		if err := db.AutoMigrate(m); err != nil {
			log.Printf("[DB] AutoMigrate warning for %T: %v", m, err)
		}
	}

	// Migrate subscription ENUM columns to VARCHAR for dynamic plan support.
	// This is safe to run on fresh databases (no-op if column is already VARCHAR).
	db.Exec("ALTER TABLE subscriptions MODIFY COLUMN plan VARCHAR(100) NOT NULL DEFAULT 'BASIC'")
	db.Exec("ALTER TABLE subscriptions MODIFY COLUMN status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'")
	db.Exec("ALTER TABLE payments MODIFY COLUMN payment_method VARCHAR(50) NOT NULL DEFAULT 'MANUAL_SIMULATION'")

	// Seed default plans if empty
	if err := model.SeedDefaultPlans(db); err != nil {
		log.Printf("[DB] SeedDefaultPlans warning: %v", err)
	}

	// Seed custom pricing configuration if empty
	if err := model.SeedCustomPricingConfig(db); err != nil {
		log.Printf("[DB] SeedCustomPricingConfig warning: %v", err)
	}

	// Ensure default plans have proper allowed_barcode_type & allowed_categories
	db.Exec("UPDATE plans SET allowed_barcode_type = 'STATIC' WHERE code = 'ORGANIZER_BASIC' AND (allowed_barcode_type = 'ALL' OR allowed_barcode_type = '')")
	db.Exec("UPDATE plans SET allowed_barcode_type = 'DYNAMIC' WHERE code = 'ORGANIZER_PRO' AND (allowed_barcode_type = 'ALL' OR allowed_barcode_type = '')")
	db.Exec("UPDATE plans SET allowed_categories = 'CONCERT,WORKSHOP' WHERE code = 'ORGANIZER_BASIC'")
	db.Exec("UPDATE subscriptions SET allowed_categories = 'CONCERT,WORKSHOP' WHERE plan IN ('ORGANIZER_BASIC', 'BASIC') AND (allowed_categories = '' OR allowed_categories IS NULL OR allowed_categories LIKE '%CULINARY%')")
	// Ensure subscriptions sync allowed_categories and barcode_type with their defined plans
	db.Exec("UPDATE subscriptions s JOIN plans p ON (s.plan = p.code OR s.plan = CONCAT('ORGANIZER_', p.code) OR s.plan = CONCAT('OR-', p.code)) SET s.allowed_categories = p.allowed_categories WHERE p.allowed_categories != '' AND p.allowed_categories IS NOT NULL")
	db.Exec("UPDATE subscriptions s JOIN plans p ON (s.plan = p.code OR s.plan = CONCAT('ORGANIZER_', p.code) OR s.plan = CONCAT('OR-', p.code)) SET s.barcode_type = p.allowed_barcode_type WHERE p.allowed_barcode_type != '' AND p.allowed_barcode_type IS NOT NULL AND (s.barcode_type = '' OR s.barcode_type IS NULL OR s.barcode_type = 'ALL')")

	// Reconcile role database integrity on startup
	ReconcileRoleIntegrity(db)

	return db, nil
}

// GenerateRandomAccessCode creates a cryptographically secure 6-character access code with prefix RK-
func GenerateRandomAccessCode() string {
	const charset = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789" // 32 chars, eliminates ambiguous 0, O, 1, I
	b := make([]byte, 6)
	var randomBytes [6]byte
	_, _ = crand.Read(randomBytes[:])
	for i := 0; i < 6; i++ {
		b[i] = charset[int(randomBytes[i])%len(charset)]
	}
	return fmt.Sprintf("RK-%s", string(b))
}

// ReconcileRoleIntegrity ensures all users with ORGANIZER and VENDOR roles have proper database records and vice-versa.
func ReconcileRoleIntegrity(db *gorm.DB) {
	now := time.Now()
	dur := "12 Bulan"
	endYear := now.AddDate(1, 0, 0)
	defaultHashed, _ := bcrypt.GenerateFromPassword([]byte("password"), bcrypt.DefaultCost)

	// 1. Ensure master tenant exists
	var masterTenant model.Tenant
	if err := db.Order("created_at ASC").First(&masterTenant).Error; err != nil {
		masterTenant = model.Tenant{
			ID:        "a0000000-0000-0000-0000-000000000001",
			Name:      "RamaiKan Platform Master",
			Subdomain: "platform-master",
			Status:    "ACTIVE",
			CreatedAt: now,
			UpdatedAt: now,
		}
		_ = db.Create(&masterTenant).Error
	}

	// 2. Ensure master organizer exists
	var masterOrganizer model.Organizer
	if err := db.Order("created_at ASC").First(&masterOrganizer).Error; err != nil {
		masterOrganizer = model.Organizer{
			ID:          "c0000000-0000-0000-0000-000000000001",
			TenantID:    masterTenant.ID,
			UserID:      masterTenant.ID,
			CompanyName: "RamaiKan Organizer Master",
			Phone:       nil,
			Status:      "ACTIVE",
			CreatedAt:   now,
			UpdatedAt:   now,
		}
		_ = db.Create(&masterOrganizer).Error
	}

	// 3. Reverse Sync: For every Organizer in organizers table, ensure user & subscription exist
	var allOrgs []model.Organizer
	_ = db.Find(&allOrgs).Error
	for _, org := range allOrgs {
		var u model.User
		err := db.Unscoped().Where("id = ?", org.UserID).First(&u).Error
		if err != nil {
			// User is missing, recreate user
			code := GenerateRandomAccessCode()
			cleanOrgID := org.ID
			if len(cleanOrgID) > 8 {
				cleanOrgID = cleanOrgID[:8]
			}
			email := fmt.Sprintf("organizer-%s@ramaikan.com", cleanOrgID)
			newUser := model.User{
				ID:         org.UserID,
				TenantID:   &org.TenantID,
				Name:       org.CompanyName,
				Email:      email,
				Password:   string(defaultHashed),
				Phone:      org.Phone,
				Role:       model.RoleOrganizer,
				Provider:   "LOCAL",
				AccessCode: &code,
				Status:     org.Status,
				CreatedAt:  now,
				UpdatedAt:  now,
			}
			_ = db.Create(&newUser).Error
		} else {
			// User exists: if organizer is ACTIVE but user was soft-deleted or inactive, restore
			if org.Status == "ACTIVE" && u.DeletedAt != nil {
				_ = db.Model(&model.User{}).Where("id = ?", u.ID).Updates(map[string]interface{}{
					"deleted_at": nil,
					"status":     model.StatusActive,
					"role":       model.RoleOrganizer,
				}).Error
			} else if u.Role != model.RoleOrganizer && u.Role != model.RoleSuperAdmin {
				_ = db.Model(&model.User{}).Where("id = ?", u.ID).Update("role", model.RoleOrganizer).Error
			}
		}

		// Ensure subscription exists
		var subCount int64
		db.Model(&model.Subscription{}).Where("user_id = ? AND account_type = 'ORGANIZER'", org.UserID).Count(&subCount)
		if subCount == 0 {
			subStatus := model.SubscriptionStatusActive
			if org.Status != "ACTIVE" {
				subStatus = model.SubscriptionStatusInactive
			}
			orgTenantID := org.TenantID
			orgUserID := org.UserID
			_ = db.Create(&model.Subscription{
				ID:               uuid.New().String(),
				TenantID:         &orgTenantID,
				UserID:           &orgUserID,
				AccountType:      "ORGANIZER",
				Plan:             "PRO",
				StartDate:        &now,
				EndDate:          &endYear,
				ContractDuration: &dur,
				Status:           subStatus,
				CreatedAt:        now,
				UpdatedAt:        now,
			}).Error
		} else if org.Status == "ACTIVE" {
			_ = db.Model(&model.Subscription{}).
				Where("user_id = ? AND account_type = 'ORGANIZER' AND status = 'INACTIVE' AND (end_date IS NULL OR end_date > ?)", org.UserID, now).
				Update("status", model.SubscriptionStatusActive).Error
		}
	}

	// 4. Reverse Sync: For every Vendor in vendors table, ensure user & subscription exist
	var allVendors []model.Vendor
	_ = db.Find(&allVendors).Error
	for _, v := range allVendors {
		vendorOwnerID := ""
		if v.OwnerID != nil && *v.OwnerID != "" {
			vendorOwnerID = *v.OwnerID
		}

		var u model.User
		var err error
		if vendorOwnerID != "" {
			err = db.Unscoped().Where("id = ?", vendorOwnerID).First(&u).Error
		} else {
			err = gorm.ErrRecordNotFound
		}

		if err != nil {
			// Create user for vendor
			code := GenerateRandomAccessCode()
			cleanVID := v.ID
			if len(cleanVID) > 8 {
				cleanVID = cleanVID[:8]
			}
			email := fmt.Sprintf("vendor-%s@ramaikan.com", cleanVID)
			if v.Email != nil && *v.Email != "" {
				email = *v.Email
			}
			newUID := uuid.New().String()
			if vendorOwnerID != "" {
				newUID = vendorOwnerID
			}
			newUser := model.User{
				ID:         newUID,
				TenantID:   &v.TenantID,
				Name:       v.Name,
				Email:      email,
				Password:   string(defaultHashed),
				Phone:      v.Phone,
				Role:       model.RoleVendor,
				Provider:   "LOCAL",
				AccessCode: &code,
				Status:     v.Status,
				CreatedAt:  now,
				UpdatedAt:  now,
			}
			_ = db.Create(&newUser).Error
			_ = db.Model(&model.Vendor{}).Where("id = ?", v.ID).Update("owner_id", newUID).Error
			vendorOwnerID = newUID
		} else {
			// User exists: if vendor is ACTIVE and user was soft-deleted, restore
			if v.Status == "ACTIVE" && u.DeletedAt != nil {
				_ = db.Model(&model.User{}).Where("id = ?", u.ID).Updates(map[string]interface{}{
					"deleted_at": nil,
					"status":     model.StatusActive,
					"role":       model.RoleVendor,
				}).Error
			} else if u.Role != model.RoleVendor && u.Role != model.RoleSuperAdmin {
				_ = db.Model(&model.User{}).Where("id = ?", u.ID).Update("role", model.RoleVendor).Error
			}
		}

		// Ensure subscription exists
		if vendorOwnerID != "" {
			var subCount int64
			db.Model(&model.Subscription{}).Where("user_id = ? AND account_type = 'VENDOR'", vendorOwnerID).Count(&subCount)
			if subCount == 0 {
				subStatus := model.SubscriptionStatusActive
				if v.Status != "ACTIVE" {
					subStatus = model.SubscriptionStatusInactive
				}
				vTenantID := v.TenantID
				vUID := vendorOwnerID
				_ = db.Create(&model.Subscription{
					ID:               uuid.New().String(),
					TenantID:         &vTenantID,
					UserID:           &vUID,
					AccountType:      "VENDOR",
					Plan:             "PRO",
					StartDate:        &now,
					EndDate:          &endYear,
					ContractDuration: &dur,
					Status:           subStatus,
					CreatedAt:        now,
					UpdatedAt:        now,
				}).Error
			} else if v.Status == "ACTIVE" {
				_ = db.Model(&model.Subscription{}).
					Where("user_id = ? AND account_type = 'VENDOR' AND status = 'INACTIVE' AND (end_date IS NULL OR end_date > ?)", vendorOwnerID, now).
					Update("status", model.SubscriptionStatusActive).Error
			}
		}
	}

	// 5. Reverse Sync: For every Subscription in subscriptions table, ensure user exists
	var allSubs []model.Subscription
	_ = db.Find(&allSubs).Error
	for _, sub := range allSubs {
		if sub.UserID == nil || *sub.UserID == "" {
			continue
		}
		var u model.User
		if err := db.Unscoped().Where("id = ?", *sub.UserID).First(&u).Error; err != nil {
			// Missing user, recreate user
			code := GenerateRandomAccessCode()
			cleanSubID := sub.ID
			if len(cleanSubID) > 8 {
				cleanSubID = cleanSubID[:8]
			}
			email := fmt.Sprintf("sub-%s@ramaikan.com", cleanSubID)
			role := model.RoleVisitor
			if sub.AccountType == "ORGANIZER" {
				role = model.RoleOrganizer
			} else if sub.AccountType == "VENDOR" {
				role = model.RoleVendor
			}
			newUser := model.User{
				ID:         *sub.UserID,
				TenantID:   sub.TenantID,
				Name:       fmt.Sprintf("Akun %s (%s)", sub.AccountType, cleanSubID),
				Email:      email,
				Password:   string(defaultHashed),
				Role:       role,
				Provider:   "LOCAL",
				AccessCode: &code,
				Status:     sub.Status,
				CreatedAt:  now,
				UpdatedAt:  now,
			}
			_ = db.Create(&newUser).Error
		} else if sub.Status == model.SubscriptionStatusActive && u.DeletedAt != nil {
			_ = db.Model(&model.User{}).Where("id = ?", u.ID).Updates(map[string]interface{}{
				"deleted_at": nil,
				"status":     model.StatusActive,
			}).Error
		}
	}

	// 6. Forward Sync: Ensure every active non-deleted ORGANIZER user has Tenant, Organizer, and Subscription
	var orgUsers []model.User
	_ = db.Where("role = ? AND deleted_at IS NULL", model.RoleOrganizer).Find(&orgUsers).Error
	for _, u := range orgUsers {
		tid := masterTenant.ID
		if u.TenantID == nil || *u.TenantID == "" {
			subdomainBase := strings.ToLower(strings.ReplaceAll(u.Name, " ", ""))
			if len(subdomainBase) > 15 {
				subdomainBase = subdomainBase[:15]
			}
			subdomain := fmt.Sprintf("%s-%s", subdomainBase, uuid.New().String()[:6])
			t := model.Tenant{
				ID:        uuid.New().String(),
				Name:      u.Name + " Org",
				Subdomain: subdomain,
				Status:    "ACTIVE",
				CreatedAt: now,
				UpdatedAt: now,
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
				ID:          uuid.New().String(),
				TenantID:    tid,
				UserID:      u.ID,
				CompanyName: u.Name,
				Phone:       u.Phone,
				Status:      "ACTIVE",
				CreatedAt:   now,
				UpdatedAt:   now,
			}).Error
		}

		var subCount int64
		db.Model(&model.Subscription{}).Where("user_id = ? AND account_type = 'ORGANIZER'", u.ID).Count(&subCount)
		if subCount == 0 {
			_ = db.Create(&model.Subscription{
				ID:               uuid.New().String(),
				TenantID:         &tid,
				UserID:           &u.ID,
				AccountType:      "ORGANIZER",
				Plan:             "PRO",
				StartDate:        &now,
				EndDate:          &endYear,
				ContractDuration: &dur,
				Status:           model.SubscriptionStatusActive,
				CreatedAt:        now,
				UpdatedAt:        now,
			}).Error
		}
	}

	// 7. Forward Sync: Ensure every active non-deleted VENDOR user has Vendor record and Subscription
	var venUsers []model.User
	_ = db.Where("role = ? AND deleted_at IS NULL", model.RoleVendor).Find(&venUsers).Error
	for _, u := range venUsers {
		tid := masterTenant.ID
		if u.TenantID != nil && *u.TenantID != "" {
			tid = *u.TenantID
		}

		var count int64
		db.Model(&model.Vendor{}).Where("owner_id = ?", u.ID).Count(&count)
		if count == 0 {
			_ = db.Create(&model.Vendor{
				ID:          uuid.New().String(),
				TenantID:    tid,
				OrganizerID: "",
				OwnerID:     &u.ID,
				Name:        u.Name + " Store",
				Phone:       u.Phone,
				Email:       &u.Email,
				Type:        "FOOD",
				Status:      "ACTIVE",
				CreatedAt:   now,
				UpdatedAt:   now,
			}).Error
		}

		var subCount int64
		db.Model(&model.Subscription{}).Where("user_id = ? AND account_type = 'VENDOR'", u.ID).Count(&subCount)
		if subCount == 0 {
			_ = db.Create(&model.Subscription{
				ID:               uuid.New().String(),
				TenantID:         &tid,
				UserID:           &u.ID,
				AccountType:      "VENDOR",
				Plan:             "PRO",
				StartDate:        &now,
				EndDate:          &endYear,
				ContractDuration: &dur,
				Status:           model.SubscriptionStatusActive,
				CreatedAt:        now,
				UpdatedAt:        now,
			}).Error
		}
	}

	// 8. Access Code Generator for all users missing access codes
	var usersWithoutCode []model.User
	_ = db.Where("(access_code IS NULL OR access_code = '') AND role IN (?, ?, ?)",
		model.RoleVisitor, model.RoleOrganizer, model.RoleVendor).Find(&usersWithoutCode).Error
	for _, u := range usersWithoutCode {
		code := GenerateRandomAccessCode()
		_ = db.Model(&model.User{}).Where("id = ?", u.ID).Update("access_code", code).Error
	}
}
