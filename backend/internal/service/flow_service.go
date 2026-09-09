package service

import (
	"fmt"
	"log"
	"time"

	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/repository"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

// FlowService orchestrates the automated cleanup and end-to-end synchronized flow.
type FlowService interface {
	RunCleanup() error
	RunFullSynchronizedFlow() error
}

type flowService struct {
	cfg      *config.Config
	db       *gorm.DB
	userRepo repository.UserRepository
}

// NewFlowService creates a new FlowService instance.
func NewFlowService(db *gorm.DB, cfg *config.Config) FlowService {
	return &flowService{
		cfg:      cfg,
		db:       db,
		userRepo: repository.NewUserRepository(db),
	}
}

// RunCleanup deletes all transactional and non-whitelisted user data.
func (f *flowService) RunCleanup() error {
	tables := []string{
		"offline_sync_logs", "gate_logs", "gate_devices",
		"booth_transactions", "pos_order_items", "pos_orders",
		"cashier_assignments", "products", "cashiers", "event_vendors", "booths",
		"tickets", "ticket_holds", "order_items", "orders",
		"payment_callbacks", "payments", "organizer_ratings",
		"organizer_staffs", "gates", "seats", "seat_maps",
		"event_schedules", "ticket_categories", "event_payouts",
		"events", "venues", "favorites", "wallet_transactions",
		"wallets", "subscriptions", "audit_logs", "notifications",
		"organizers", "vendors", "tenants",
	}

	f.db.Exec("SET FOREIGN_KEY_CHECKS = 0;")
	for _, t := range tables {
		if err := f.db.Exec(fmt.Sprintf("DELETE FROM %s;", t)).Error; err != nil {
			log.Printf("[WARN] Failed to truncate/delete table %s: %v", t, err)
		}
	}

	// Delete all users except the 4 core whitelisted accounts
	whitelist := []string{"admin@gmail.com", "visitor@gmail.com", "organizer@gmail.com", "vendor@gmail.com"}
	if err := f.userRepo.DeleteAllExcept(whitelist); err != nil {
		f.db.Exec("SET FOREIGN_KEY_CHECKS = 1;")
		return fmt.Errorf("failed to delete non-whitelisted users: %w", err)
	}
	f.db.Exec("SET FOREIGN_KEY_CHECKS = 1;")

	log.Printf("[INFO] Database cleanup completed successfully.")
	return nil
}

// RunFullSynchronizedFlow cleans database and executes the complete multi-role synchronized flow.
func (f *flowService) RunFullSynchronizedFlow() error {
	log.Println("[INFO] Starting Full Synchronized Multi-Role Userflow...")

	// 1. Cleanup all existing state
	if err := f.RunCleanup(); err != nil {
		return fmt.Errorf("cleanup failed: %w", err)
	}

	now := time.Now()
	defaultTenantID := "a0000000-0000-0000-0000-000000000001"
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte("password"), bcrypt.DefaultCost)
	if err != nil {
		return fmt.Errorf("failed to hash password: %w", err)
	}

	// 2. Setup Default Tenant
	if err := f.db.Exec("INSERT INTO tenants (id, name, subdomain, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
		defaultTenantID, "RamaiKan Platform", "main", "ACTIVE", now, now).Error; err != nil {
		return fmt.Errorf("failed to insert tenant: %w", err)
	}

	// 3. Ensure and Retrieve 4 Core Users
	coreAccounts := []struct {
		Email string
		Name  string
		Role  string
	}{
		{"admin@gmail.com", "Admin RamaiKan", model.RoleSuperAdmin},
		{"organizer@gmail.com", "Soundrenaline Promoters", model.RoleOrganizer},
		{"vendor@gmail.com", "Kopi Kenangan Senja", model.RoleVendor},
		{"visitor@gmail.com", "Visitor Festival", model.RoleVisitor},
	}

	usersByEmail := make(map[string]*model.User)
	phone := "081234567890"

	for _, acc := range coreAccounts {
		var u model.User
		err := f.db.Where("email = ?", acc.Email).First(&u).Error
		if err == gorm.ErrRecordNotFound {
			u = model.User{
				ID:       uuid.New().String(),
				TenantID: &defaultTenantID,
				Name:     acc.Name,
				Email:    acc.Email,
				Password: string(hashedPassword),
				Phone:    &phone,
				Role:     acc.Role,
				Status:   model.StatusActive,
			}
			if err := f.userRepo.Create(&u); err != nil {
				return fmt.Errorf("failed to create user %s: %w", acc.Email, err)
			}
		} else if err != nil {
			return fmt.Errorf("failed to query user %s: %w", acc.Email, err)
		} else {
			u.Name = acc.Name
			u.Role = acc.Role
			u.Password = string(hashedPassword)
			u.Phone = &phone
			u.Status = model.StatusActive
			u.TenantID = &defaultTenantID
			if err := f.db.Save(&u).Error; err != nil {
				return fmt.Errorf("failed to update user %s: %w", acc.Email, err)
			}
		}
		usersByEmail[acc.Email] = &u
	}

	organizerUser := usersByEmail["organizer@gmail.com"]
	vendorUser := usersByEmail["vendor@gmail.com"]
	visitorUser := usersByEmail["visitor@gmail.com"]

	// 4. Admin Sets Up Organizer Profile & Subscription
	organizerID := "c0000000-0000-0000-0000-000000000001"
	if err := f.db.Exec(`INSERT INTO organizers (id, tenant_id, user_id, company_name, phone, description, status, created_at, updated_at) 
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		organizerID, defaultTenantID, organizerUser.ID, "Soundrenaline Promoters & Event Management", "081234567890",
		"Promotor festival musik terkemuka dengan pengalaman lebih dari 10 tahun.", "ACTIVE", now, now).Error; err != nil {
		return fmt.Errorf("failed to insert organizer profile: %w", err)
	}

	orgSubID := uuid.New().String()
	startDate := now.Format("2006-01-02")
	endDate := now.Add(365 * 24 * time.Hour).Format("2006-01-02")
	f.db.Exec(`INSERT INTO subscriptions (id, tenant_id, user_id, account_type, plan, status, start_date, end_date, created_at, updated_at)
		VALUES (?, ?, ?, 'ORGANIZER', 'PRO', 'ACTIVE', ?, ?, ?, ?)`,
		orgSubID, defaultTenantID, organizerUser.ID, startDate, endDate, now, now)

	// 5. Organizer Creates Venue & Event with Full Series
	venueID := "ven00000-0000-0000-0000-000000000001"
	if err := f.db.Exec(`INSERT INTO venues (id, tenant_id, organizer_id, name, address, city, capacity, status, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?)`,
		venueID, defaultTenantID, organizerID, "Gelora Festival Park Jakarta", "Jl. Pintu Satu Senayan, Gelora, Jakarta Pusat", "Jakarta", 5000, now, now).Error; err != nil {
		return fmt.Errorf("failed to insert venue: %w", err)
	}

	eventID := "e0000000-0000-0000-0000-000000000001"
	startEvent := now.Add(48 * time.Hour)
	endEvent := now.Add(72 * time.Hour)
	bannerURL := "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=1200&q=80"
	if err := f.db.Exec(`INSERT INTO events (id, tenant_id, organizer_id, venue_id, title, description, banner_url, start_at, end_at, status, scale, category, promotion_status, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PUBLISHED', 'LARGE_COMMERCIAL', 'CONCERT_MUSIC', 'APPROVED', ?, ?)`,
		eventID, defaultTenantID, organizerID, venueID, "RamaiFest 2026: Music, Culture & Food Festival",
		"Festival musik, seni, dan kuliner terbesar tahun ini menghadirkan artis papan atas, puluhan booth kuliner pilihan, dan pengalaman festival serba digital.",
		bannerURL, startEvent, endEvent, now, now).Error; err != nil {
		return fmt.Errorf("failed to insert event: %w", err)
	}

	// Ticket Categories (1 VIP + 1 Regular)
	vipCatID := "tc000000-0000-0000-0000-000000000001"
	regCatID := "tc000000-0000-0000-0000-000000000002"
	saleStart := now.Add(-24 * time.Hour)
	saleEnd := now.Add(48 * time.Hour)

	// Available reflects sold counts: VIP 100 capacity (99 available), Regular 500 capacity (499 available)
	f.db.Exec(`INSERT INTO ticket_categories (id, event_id, name, description, price, capacity, available, sale_start_at, sale_end_at, is_refundable, created_at, updated_at)
		VALUES (?, ?, 'VIP Festival Pass', 'Akses VIP lounge, front-row view panggung utama, free welcome drink.', 250000.00, 100, 99, ?, ?, 1, ?, ?)`,
		vipCatID, eventID, saleStart, saleEnd, now, now)

	f.db.Exec(`INSERT INTO ticket_categories (id, event_id, name, description, price, capacity, available, sale_start_at, sale_end_at, is_refundable, created_at, updated_at)
		VALUES (?, ?, 'Early Bird Festival', 'Akses all-day festival ke seluruh area konser dan booth kuliner.', 100000.00, 500, 499, ?, ?, 1, ?, ?)`,
		regCatID, eventID, saleStart, saleEnd, now, now)

	// Event Schedules
	f.db.Exec(`INSERT INTO event_schedules (id, event_id, title, description, start_at, end_at, stage_name, created_at, updated_at)
		VALUES (?, ?, 'Opening Gate & Soundcheck Beats', 'Registrasi pengunjung dan penampilan pembuka DJ lokal.', ?, ?, 'Sunset Stage', ?, ?)`,
		uuid.New().String(), eventID, startEvent, startEvent.Add(2*time.Hour), now, now)

	f.db.Exec(`INSERT INTO event_schedules (id, event_id, title, description, start_at, end_at, stage_name, created_at, updated_at)
		VALUES (?, ?, 'Special Performance: Indie Rock Showcase', 'Penampilan spektakuler band indie nasional.', ?, ?, 'Main Stage', ?, ?)`,
		uuid.New().String(), eventID, startEvent.Add(3*time.Hour), startEvent.Add(5*time.Hour), now, now)

	// Gates
	gate1ID := "g0000000-0000-0000-0000-000000000001"
	gate2ID := "g0000000-0000-0000-0000-000000000002"
	f.db.Exec(`INSERT INTO gates (id, venue_id, event_id, name, access_code, status, created_at, updated_at)
		VALUES (?, ?, ?, 'Gate Utama (Festival Entry)', 'GATE-UTAMA-01', 'ACTIVE', ?, ?)`,
		gate1ID, venueID, eventID, now, now)
	f.db.Exec(`INSERT INTO gates (id, venue_id, event_id, name, access_code, status, created_at, updated_at)
		VALUES (?, ?, ?, 'Gate VIP & Media', 'GATE-VIP-01', 'ACTIVE', ?, ?)`,
		gate2ID, venueID, eventID, now, now)

	// 6. Organizer Creates Gate Staff & Confirms
	staffUser := model.User{
		ID:       uuid.New().String(),
		TenantID: &defaultTenantID,
		Name:     "Staff Scanner Gate",
		Email:    "staff@gmail.com",
		Password: string(hashedPassword),
		Phone:    &phone,
		Role:     model.RoleGateStaff,
		Status:   model.StatusActive,
	}
	if err := f.userRepo.Create(&staffUser); err != nil {
		return fmt.Errorf("failed to create staff user: %w", err)
	}

	f.db.Exec(`INSERT INTO organizer_staffs (id, organizer_id, user_id, staff_code, position, gate_id, status, created_at, updated_at)
		VALUES (?, ?, ?, 'STF-9901', 'Gate Access Controller', ?, 'ACTIVE', ?, ?)`,
		uuid.New().String(), organizerID, staffUser.ID, gate1ID, now, now)

	// 7. Admin Sets Up Vendor Profile & Subscription
	vendorID := "v0000000-0000-0000-0000-000000000001"
	if err := f.db.Exec(`INSERT INTO vendors (id, tenant_id, organizer_id, owner_id, name, type, status, phone, location, created_at, updated_at)
		VALUES (?, ?, ?, ?, 'Kopi Kenangan Senja Festival', 'FOOD', 'ACTIVE', '081234567890', 'Zona Kuliner A-1 Gelora Park', ?, ?)`,
		vendorID, defaultTenantID, organizerID, vendorUser.ID, now, now).Error; err != nil {
		return fmt.Errorf("failed to insert vendor: %w", err)
	}

	venSubID := uuid.New().String()
	f.db.Exec(`INSERT INTO subscriptions (id, tenant_id, user_id, account_type, plan, status, start_date, end_date, created_at, updated_at)
		VALUES (?, ?, ?, 'VENDOR', 'BASIC', 'ACTIVE', ?, ?, ?, ?)`,
		venSubID, defaultTenantID, vendorUser.ID, startDate, endDate, now, now)

	// 8. Organizer Sets Up Booth & Confirms Vendor Booth Application
	booth1ID := "b0000000-0000-0000-0000-000000000001"
	if err := f.db.Exec(`INSERT INTO booths (id, vendor_id, event_id, booth_name, booth_location, status, created_at, updated_at)
		VALUES (?, ?, ?, 'Booth B-01 (Kopi Kenangan & F&B)', 'Zona Kuliner A-1', 'ACTIVE', ?, ?)`,
		booth1ID, vendorID, eventID, now, now).Error; err != nil {
		return fmt.Errorf("failed to insert booth: %w", err)
	}

	f.db.Exec(`INSERT INTO event_vendors (id, event_id, vendor_id, booth_id, type, status, notes, requested_at, reviewed_at, created_at, updated_at)
		VALUES (?, ?, ?, ?, 'APPLICATION', 'APPROVED', 'Pengajuan sewa booth B-01 F&B untuk RamaiFest 2026 - Disetujui Organizer', ?, ?, ?, ?)`,
		uuid.New().String(), eventID, vendorID, booth1ID, now.Add(-2*time.Hour), now, now, now)

	// 9. Vendor Creates Products & Assigns to Booth
	prod1ID := "p0000000-0000-0000-0000-000000000001"
	prod2ID := "p0000000-0000-0000-0000-000000000002"
	prod3ID := "p0000000-0000-0000-0000-000000000003"

	f.db.Exec(`INSERT INTO products (id, vendor_id, booth_id, name, sku, category, description, price, cost_price, stock, min_stock_alert, status, created_at, updated_at)
		VALUES (?, ?, ?, 'Es Kopi Susu Aren Spesial', 'KOP-001', 'FOOD', 'Kopi susu gula aren segar signature Kenangan.', 25000.00, 12000.00, 98, 5, 'ACTIVE', ?, ?)`,
		prod1ID, vendorID, booth1ID, now, now)

	f.db.Exec(`INSERT INTO products (id, vendor_id, booth_id, name, sku, category, description, price, cost_price, stock, min_stock_alert, status, created_at, updated_at)
		VALUES (?, ?, ?, 'Official RamaiFest T-Shirt Edition', 'TSH-001', 'MERCHANDISE', 'Kaos katun premium edisi festival RamaiFest 2026.', 120000.00, 60000.00, 49, 5, 'ACTIVE', ?, ?)`,
		prod2ID, vendorID, booth1ID, now, now)

	f.db.Exec(`INSERT INTO products (id, vendor_id, booth_id, name, sku, category, description, price, cost_price, stock, min_stock_alert, status, created_at, updated_at)
		VALUES (?, ?, ?, 'Air Mineral Dingin 600ml', 'MIN-001', 'FOOD', 'Air mineral murni dingin kemasan botol.', 10000.00, 4000.00, 200, 10, 'ACTIVE', ?, ?)`,
		prod3ID, vendorID, booth1ID, now, now)

	// 10. Vendor Sets Up Cashier Account for Booth B-01
	cashierUser := model.User{
		ID:       uuid.New().String(),
		TenantID: &defaultTenantID,
		Name:     "Kasir Kenangan 01",
		Email:    "cashier@gmail.com",
		Password: string(hashedPassword),
		Phone:    &phone,
		Role:     model.RoleCashier,
		Status:   model.StatusActive,
	}
	if err := f.userRepo.Create(&cashierUser); err != nil {
		return fmt.Errorf("failed to create cashier user: %w", err)
	}

	pinHash, _ := bcrypt.GenerateFromPassword([]byte("123456"), bcrypt.DefaultCost)
	cashierID := "csh00000-0000-0000-0000-000000000001"
	f.db.Exec(`INSERT INTO cashiers (id, vendor_id, user_id, cashier_code, login_code_hash, phone, status, created_at, updated_at)
		VALUES (?, ?, ?, 'CSH-B01', ?, '081234567890', 'ACTIVE', ?, ?)`,
		cashierID, vendorID, cashierUser.ID, string(pinHash), now, now)

	// Assign cashier to Booth B-01 (ACTIVE assignment)
	assignID := uuid.New().String()
	f.db.Exec(`INSERT INTO cashier_assignments (id, cashier_id, booth_id, start_at, status, created_at, updated_at)
		VALUES (?, ?, ?, ?, 'ACTIVE', ?, ?)`,
		assignID, cashierID, booth1ID, now, now, now)

	// 11. Visitor Purchases Tickets & Completes Payment -> Synchronized with Organizer
	orderID := "ord00000-0000-0000-0000-000000000001"
	orderSubtotal := 350000.00
	f.db.Exec(`INSERT INTO orders (id, user_id, event_id, status, subtotal, discount_amount, total_amount, expires_at, created_at, updated_at)
		VALUES (?, ?, ?, 'PAID', ?, 0.00, ?, ?, ?, ?)`,
		orderID, visitorUser.ID, eventID, orderSubtotal, orderSubtotal, now.Add(24*time.Hour), now.Add(-1*time.Hour), now.Add(-1*time.Hour))

	orderItem1ID := uuid.New().String()
	orderItem2ID := uuid.New().String()
	f.db.Exec(`INSERT INTO order_items (id, order_id, ticket_category_id, price, quantity, subtotal, holder_name, holder_email, created_at, updated_at)
		VALUES (?, ?, ?, 250000.00, 1, 250000.00, 'Visitor Utama', 'visitor@gmail.com', ?, ?)`,
		orderItem1ID, orderID, vipCatID, now.Add(-1*time.Hour), now.Add(-1*time.Hour))

	f.db.Exec(`INSERT INTO order_items (id, order_id, ticket_category_id, price, quantity, subtotal, holder_name, holder_email, created_at, updated_at)
		VALUES (?, ?, ?, 100000.00, 1, 100000.00, 'Teman Visitor', 'visitor@gmail.com', ?, ?)`,
		orderItem2ID, orderID, regCatID, now.Add(-1*time.Hour), now.Add(-1*time.Hour))

	// Payment completed (status: 'SETTLED')
	f.db.Exec(`INSERT INTO payments (id, order_id, amount, status, payment_method, transaction_id, paid_at, created_at, updated_at)
		VALUES (?, ?, ?, 'SETTLED', 'QRIS', 'TRX-RAMAI-2026-001', ?, ?, ?)`,
		uuid.New().String(), orderID, orderSubtotal, now.Add(-1*time.Hour), now.Add(-1*time.Hour), now.Add(-1*time.Hour))

	// Tickets Issued
	tkt1ID := "tkt00000-0000-0000-0000-000000000001"
	tkt2ID := "tkt00000-0000-0000-0000-000000000002"
	usedAt := now.Add(-30 * time.Minute)

	// Ticket 1 (VIP): Scanned and Checked-in by Staff Scanner
	f.db.Exec(`INSERT INTO tickets (id, order_id, order_item_id, ticket_category_id, ticket_code, dynamic_qr_token, status, holder_name, holder_email, used_at, scanned_by, gate_name, created_at, updated_at)
		VALUES (?, ?, ?, ?, 'TKT-VIP-RAMAI-001', 'QR-VIP-RAMAI-001-TOKEN', 'USED', 'Visitor Utama', 'visitor@gmail.com', ?, 'Staff Scanner Gate', 'Gate Utama (Festival Entry)', ?, ?)`,
		tkt1ID, orderID, orderItem1ID, vipCatID, usedAt, now.Add(-1*time.Hour), usedAt)

	// Ticket 2 (Regular): Ready to scan / UNUSED
	f.db.Exec(`INSERT INTO tickets (id, order_id, order_item_id, ticket_category_id, ticket_code, dynamic_qr_token, status, holder_name, holder_email, created_at, updated_at)
		VALUES (?, ?, ?, ?, 'TKT-REG-RAMAI-002', 'QR-REG-RAMAI-002-TOKEN', 'UNUSED', 'Teman Visitor', 'visitor@gmail.com', ?, ?)`,
		tkt2ID, orderID, orderItem2ID, regCatID, now.Add(-1*time.Hour), now.Add(-1*time.Hour))

	// Gate Device & Gate Log: Real record of gate scan
	gateDeviceID := uuid.New().String()
	f.db.Exec(`INSERT INTO gate_devices (id, venue_id, device_name, device_type, status, created_at, updated_at)
		VALUES (?, ?, 'Terminal Scanner Gate 01', 'QR_SCANNER', 'ACTIVE', ?, ?)`,
		gateDeviceID, venueID, now, now)

	f.db.Exec(`INSERT INTO gate_logs (id, ticket_id, gate_device_id, gate_id, user_id, ticket_code, action, scan_method, result, offline, scanned_at, created_at)
		VALUES (?, ?, ?, ?, ?, 'TKT-VIP-RAMAI-001', 'SCAN_IN', 'QR', 'SUCCESS', 0, ?, ?)`,
		uuid.New().String(), tkt1ID, gateDeviceID, gate1ID, staffUser.ID, usedAt, usedAt)

	// 12. Cashier in POS Sells Products -> Stock Deducted & Sales Recorded
	walletID := uuid.New().String()
	f.db.Exec(`INSERT INTO wallets (id, user_id, balance, status, created_at, updated_at) VALUES (?, ?, 500000.00, 'ACTIVE', ?, ?)`,
		walletID, visitorUser.ID, now, now)

	posOrderID := "pos00000-0000-0000-0000-000000000001"
	posTotal := 170000.00
	if err := f.db.Exec(`INSERT INTO pos_orders (id, order_number, payment_reference, vendor_id, booth_id, cashier_id, status, subtotal, discount_amount, tax_amount, total_amount, expires_at, confirmed_at, created_at, updated_at)
		VALUES (?, 'TXN-260908-POS001', 'RAMAI-POS-2026-REF01', ?, ?, ?, 'COMPLETED', ?, 0.00, 0.00, ?, ?, ?, ?, ?)`,
		posOrderID, vendorID, booth1ID, cashierID, posTotal, posTotal, now.Add(2*time.Hour), now.Add(-15*time.Minute), now.Add(-15*time.Minute), now.Add(-15*time.Minute)).Error; err != nil {
		return fmt.Errorf("failed to insert pos_order: %w", err)
	}

	f.db.Exec(`INSERT INTO pos_order_items (id, pos_order_id, product_id, name, price, quantity, subtotal, created_at)
		VALUES (?, ?, ?, 'Es Kopi Susu Aren Spesial', 25000.00, 2, 50000.00, ?)`,
		uuid.New().String(), posOrderID, prod1ID, now.Add(-15*time.Minute))

	f.db.Exec(`INSERT INTO pos_order_items (id, pos_order_id, product_id, name, price, quantity, subtotal, created_at)
		VALUES (?, ?, ?, 'Official RamaiFest T-Shirt Edition', 120000.00, 1, 120000.00, ?)`,
		uuid.New().String(), posOrderID, prod2ID, now.Add(-15*time.Minute))

	// Wallet & Booth transaction
	walletTxID := uuid.New().String()
	f.db.Exec(`INSERT INTO wallet_transactions (id, wallet_id, type, amount, reference_type, reference_id, description, status, created_at, updated_at)
		VALUES (?, ?, 'PAYMENT', ?, 'BOOTH_TRANSACTION', ?, 'Pembelian 2x Es Kopi Susu + 1x Kaos di Booth B-01', 'COMPLETED', ?, ?)`,
		walletTxID, walletID, posTotal, posOrderID, now.Add(-15*time.Minute), now.Add(-15*time.Minute))

	f.db.Exec(`INSERT INTO booth_transactions (id, booth_id, wallet_id, wallet_transaction_id, amount, type, status, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, 'PURCHASE', 'COMPLETED', ?, ?)`,
		uuid.New().String(), booth1ID, walletID, walletTxID, posTotal, now.Add(-15*time.Minute), now.Add(-15*time.Minute))

	log.Println("[SUCCESS] Full Synchronized Multi-Role Userflow completed successfully!")
	return nil
}
