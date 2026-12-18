package main

import (
	"fmt"
	"log"
	"time"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/database"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

func strPtr(s string) *string     { return &s }
func f64Ptr(f float64) *float64   { return &f }
func intPtr(i int) *int           { return &i }
func timePtr(t time.Time) *time.Time { return &t }

// nextWeekend returns the upcoming Saturday at the given hour (UTC+7 local).
func nextWeekend(now time.Time, weeksAhead int, sunday bool, hour int) time.Time {
	daysUntilSat := (int(time.Saturday) - int(now.Weekday()) + 7) % 7
	if daysUntilSat == 0 {
		daysUntilSat = 7
	}
	if sunday {
		daysUntilSat++
	}
	daysUntilSat += weeksAhead * 7
	d := now.AddDate(0, 0, daysUntilSat)
	return time.Date(d.Year(), d.Month(), d.Day(), hour, 0, 0, 0, now.Location())
}

func upsertUser(db *gorm.DB, id string, tenantID *string, name, email, pwHash, phone, role string, accessCode, avatarURL *string, status string, deletedAt *time.Time) {
	// Also clean up any conflicting user with same email under a different ID? No: preserve ID if email already exists.
	var existingID string
	_ = db.Raw("SELECT id FROM users WHERE email = ? LIMIT 1", email).Scan(&existingID).Error
	targetID := id
	if existingID != "" {
		targetID = existingID
	}

	err := db.Exec(`
		INSERT INTO users (id, tenant_id, name, email, password, phone, role, access_code, provider, avatar_url, status, deleted_at, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'LOCAL', ?, ?, ?, NOW(), NOW())
		ON DUPLICATE KEY UPDATE
			tenant_id = VALUES(tenant_id),
			name = VALUES(name),
			password = VALUES(password),
			phone = VALUES(phone),
			role = VALUES(role),
			access_code = VALUES(access_code),
			avatar_url = VALUES(avatar_url),
			status = VALUES(status),
			deleted_at = VALUES(deleted_at),
			updated_at = NOW()`,
		targetID, tenantID, name, email, pwHash, phone, role, accessCode, avatarURL, status, deletedAt,
	).Error
	if err != nil {
		log.Fatalf("Failed upserting user %s: %v", email, err)
	}
}

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("Failed to load config: %v", err)
	}

	db, err := database.Connect(cfg)
	if err != nil {
		log.Fatalf("Failed to connect to database: %v", err)
	}

	now := time.Now()
	pwBytes, err := bcrypt.GenerateFromPassword([]byte("password"), bcrypt.DefaultCost)
	if err != nil {
		log.Fatalf("Failed to hash password: %v", err)
	}
	pwHash := string(pwBytes)

	// ============================================================
	// 1. TENANTS
	// ============================================================
	masterTenantID := "a0000000-0000-0000-0000-000000000001"
	org1TenantID := "a1000000-0000-0000-0000-000000000001"
	org2TenantID := "a1000000-0000-0000-0000-000000000002"
	org3TenantID := "a1000000-0000-0000-0000-000000000003"
	org4TenantID := "a1000000-0000-0000-0000-000000000004"

	tenants := []struct {
		ID, Name, Subdomain, Status string
	}{
		{masterTenantID, "RamaiKan Platform", "main", "ACTIVE"},
		{org1TenantID, "Soundrenaline & Nusantara Live", "ramaikan-org", "ACTIVE"},
		{org2TenantID, "Nusantara Expo Collective", "nusantara-expo", "ACTIVE"},
		{org3TenantID, "Indie Stage Bandung", "indie-bandung", "ACTIVE"},
		{org4TenantID, "Arka Creative EO", "arka-eo", "SUSPENDED"},
	}
	for _, t := range tenants {
		db.Exec(`INSERT INTO tenants (id, name, subdomain, status, created_at, updated_at)
			VALUES (?, ?, ?, ?, NOW(), NOW())
			ON DUPLICATE KEY UPDATE name=VALUES(name), status=VALUES(status), updated_at=NOW()`,
			t.ID, t.Name, t.Subdomain, t.Status)
	}

	// ============================================================
	// 2. USERS (ALL ROLES, STATUSES, ACCESS CODES, TRASH)
	// ============================================================
	adminUID := "u1000000-0000-0000-0000-000000000001"
	org1UID := "u1000000-0000-0000-0000-000000000002"
	vendor1UID := "u1000000-0000-0000-0000-000000000003"
	visitor1UID := "u1000000-0000-0000-0000-000000000004"
	cashier1UID := "u1000000-0000-0000-0000-000000000005"
	staff1UID := "u1000000-0000-0000-0000-000000000006"

	org2UID := "u1000000-0000-0000-0000-000000000012"
	org3UID := "u1000000-0000-0000-0000-000000000013"
	org4UID := "u1000000-0000-0000-0000-000000000014"

	vendor2UID := "u1000000-0000-0000-0000-000000000022"
	vendor3UID := "u1000000-0000-0000-0000-000000000023"
	vendor4UID := "u1000000-0000-0000-0000-000000000024"
	vendor5UID := "u1000000-0000-0000-0000-000000000025"

	visitor2UID := "u1000000-0000-0000-0000-000000000032"
	visitor3UID := "u1000000-0000-0000-0000-000000000033"
	visitor4UID := "u1000000-0000-0000-0000-000000000034"
	visitor5UID := "u1000000-0000-0000-0000-000000000035"

	staff2UID := "u1000000-0000-0000-0000-000000000042"
	staff3UID := "u1000000-0000-0000-0000-000000000043"
	staff4UID := "u1000000-0000-0000-0000-000000000044"

	cashier2UID := "u1000000-0000-0000-0000-000000000052"
	cashier3UID := "u1000000-0000-0000-0000-000000000053"
	cashier4UID := "u1000000-0000-0000-0000-000000000054"

	avatar1 := "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=400&q=80"
	avatar2 := "https://images.unsplash.com/photo-1543610892-0b1f7e6d8ac1?auto=format&fit=crop&w=400&q=80"

	// Core 6 @ramaikan.com accounts
	upsertUser(db, adminUID, nil, "Admin RamaiKan", "admin@ramaikan.com", pwHash, "081234567890", model.RoleSuperAdmin, nil, strPtr(avatar1), model.StatusActive, nil)
	upsertUser(db, org1UID, &org1TenantID, "Soundrenaline & Nusantara Live", "organizer@ramaikan.com", pwHash, "081234567891", model.RoleOrganizer, strPtr("RK-ORG001"), strPtr(avatar1), model.StatusActive, nil)
	upsertUser(db, vendor1UID, &org1TenantID, "Kopi Kenangan & Artisan Booth", "vendor@ramaikan.com", pwHash, "081234567892", model.RoleVendor, strPtr("RK-VND001"), strPtr(avatar2), model.StatusActive, nil)
	upsertUser(db, visitor1UID, &masterTenantID, "Raka Pratama", "visitor@ramaikan.com", pwHash, "081234567893", model.RoleVisitor, strPtr("RK-VIS001"), strPtr(avatar1), model.StatusActive, nil)
	upsertUser(db, cashier1UID, &org1TenantID, "Cashier RamaiKan", "cashier@ramaikan.com", pwHash, "081234567894", model.RoleCashier, nil, strPtr(avatar2), model.StatusActive, nil)
	upsertUser(db, staff1UID, &org1TenantID, "Gate Staff RamaiKan", "staff@ramaikan.com", pwHash, "081234567895", model.RoleGateStaff, nil, strPtr(avatar1), model.StatusActive, nil)

	// Secondary Organizers (ACTIVE, NO ACCESS CODE, INACTIVE)
	upsertUser(db, org2UID, &org2TenantID, "Nusantara Expo Collective", "kreasi.organizer@ramaikan.com", pwHash, "081211112222", model.RoleOrganizer, strPtr("RK-ORG002"), strPtr(avatar2), model.StatusActive, nil)
	upsertUser(db, org3UID, &org3TenantID, "Indie Stage Bandung", "komunitas.organizer@ramaikan.com", pwHash, "081211113333", model.RoleOrganizer, nil, nil, model.StatusActive, nil)
	upsertUser(db, org4UID, &org4TenantID, "Arka Creative EO", "paused.organizer@ramaikan.com", pwHash, "081211114444", model.RoleOrganizer, strPtr("RK-ORG004"), nil, model.StatusInactive, nil)

	// Secondary Vendors (FOOD, MERCHANDISE, OTHERS, INACTIVE)
	upsertUser(db, vendor2UID, &org1TenantID, "Grill & Smash Wagyu House", "burger.vendor@ramaikan.com", pwHash, "081222221111", model.RoleVendor, strPtr("RK-VND002"), strPtr(avatar1), model.StatusActive, nil)
	upsertUser(db, vendor3UID, &org1TenantID, "Nusantara Streetwear & Merch", "merch.vendor@ramaikan.com", pwHash, "081222223333", model.RoleVendor, nil, nil, model.StatusActive, nil)
	upsertUser(db, vendor4UID, &org1TenantID, "Lensa Photobooth & Locker", "photobooth.vendor@ramaikan.com", pwHash, "081222224444", model.RoleVendor, strPtr("RK-VND004"), nil, model.StatusActive, nil)
	upsertUser(db, vendor5UID, &org1TenantID, "Snack Corner Lama", "inactive.vendor@ramaikan.com", pwHash, "081222225555", model.RoleVendor, strPtr("RK-VND005"), nil, model.StatusInactive, nil)

	// Secondary Visitors (ACTIVE, NO ACCESS CODE, SUSPENDED, TRASH/DELETED)
	upsertUser(db, visitor2UID, &masterTenantID, "Nadia Kusuma", "nadia.visitor@ramaikan.com", pwHash, "081233331111", model.RoleVisitor, strPtr("RK-VIS002"), strPtr(avatar2), model.StatusActive, nil)
	upsertUser(db, visitor3UID, &masterTenantID, "Dimas Anggara", "dimas.visitor@ramaikan.com", pwHash, "081233332222", model.RoleVisitor, nil, strPtr(avatar1), model.StatusActive, nil)
	upsertUser(db, visitor4UID, &masterTenantID, "Bagus Terbatas", "suspended.visitor@ramaikan.com", pwHash, "081233334444", model.RoleVisitor, strPtr("RK-VIS004"), nil, model.StatusSuspended, nil)
	upsertUser(db, visitor5UID, &masterTenantID, "Akun Dihapus Demo", "deleted.visitor@ramaikan.com", pwHash, "081233335555", model.RoleVisitor, nil, nil, model.StatusInactive, timePtr(now.Add(-48*time.Hour)))

	// Additional Gate Staff
	upsertUser(db, staff2UID, &org1TenantID, "Rendi Pratama (VIP Gate)", "staff2@ramaikan.com", pwHash, "081244441111", model.RoleGateStaff, nil, nil, model.StatusActive, nil)
	upsertUser(db, staff3UID, &org1TenantID, "Sari Dewi (Culinary Gate)", "staff3@ramaikan.com", pwHash, "081244442222", model.RoleGateStaff, nil, nil, model.StatusActive, nil)
	upsertUser(db, staff4UID, &org1TenantID, "Budi Cadangan (Nonaktif)", "staff.inactive@ramaikan.com", pwHash, "081244443333", model.RoleGateStaff, nil, nil, model.StatusInactive, nil)

	// Additional Cashiers
	upsertUser(db, cashier2UID, &org1TenantID, "Maya Kasir Booth 2", "cashier2@ramaikan.com", pwHash, "081255551111", model.RoleCashier, nil, nil, model.StatusActive, nil)
	upsertUser(db, cashier3UID, &org1TenantID, "Bagas Kasir Standby", "cashier3@ramaikan.com", pwHash, "081255552222", model.RoleCashier, nil, nil, model.StatusActive, nil)
	upsertUser(db, cashier4UID, &org1TenantID, "Dewi Shift Nonaktif", "cashier.inactive@ramaikan.com", pwHash, "081255553333", model.RoleCashier, nil, nil, model.StatusInactive, nil)

	// ============================================================
	// 3. ORGANIZERS
	// ============================================================
	org1ID := "o1000000-0000-0000-0000-000000000001"
	org2ID := "o1000000-0000-0000-0000-000000000002"
	org3ID := "o1000000-0000-0000-0000-000000000003"
	org4ID := "o1000000-0000-0000-0000-000000000004"

	logo1 := "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=400&q=80"
	logo2 := "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=400&q=80"
	logo3 := "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=400&q=80"

	organizers := []struct {
		ID, TenantID, UserID, Company, Address, Phone, Desc, Logo, Status string
	}{
		{org1ID, org1TenantID, org1UID, "Soundrenaline & Nusantara Live", "Jl. Jenderal Sudirman Kav. 52-53, SCBD, Jakarta Selatan", "081234567891", "Promotor festival musik, pameran kreatif, dan konferensi teknologi terdepan dengan sistem tiket digital anti-calo & cashless terintegrasi.", logo1, "ACTIVE"},
		{org2ID, org2TenantID, org2UID, "Nusantara Expo Collective", "Jl. Kemang Raya No. 88, Jakarta Selatan", "081211112222", "Kolektif penyelenggara bazar seni kontemporer, ekspo desain, dan pasar kreatif di Jakarta & Bali.", logo2, "ACTIVE"},
		{org3ID, org3TenantID, org3UID, "Indie Stage Bandung", "Jl. Braga No. 45, Bandung", "081211113333", "Komunitas panggung musik akustik & workshop kreatif independen Jawa Barat.", logo3, "ACTIVE"},
		{org4ID, org4TenantID, org4UID, "Arka Creative EO", "Jl. Pemuda No. 12, Surabaya", "081211114444", "Event organizer korporat & aktivasi brand (status tidak aktif sementara).", logo2, "INACTIVE"},
	}
	for _, o := range organizers {
		db.Exec(`INSERT INTO organizers (id, tenant_id, user_id, company_name, address, phone, description, logo_url, status, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
			ON DUPLICATE KEY UPDATE company_name=VALUES(company_name), address=VALUES(address), phone=VALUES(phone), description=VALUES(description), logo_url=VALUES(logo_url), status=VALUES(status), updated_at=NOW()`,
			o.ID, o.TenantID, o.UserID, o.Company, o.Address, o.Phone, o.Desc, o.Logo, o.Status)
	}

	// ============================================================
	// 4. VENDORS (ALL TYPES: FOOD, MERCHANDISE, OTHERS; ACTIVE & INACTIVE)
	// ============================================================
	vendor1ID := "v1000000-0000-0000-0000-000000000001"
	vendor2ID := "v1000000-0000-0000-0000-000000000002"
	vendor3ID := "v1000000-0000-0000-0000-000000000003"
	vendor4ID := "v1000000-0000-0000-0000-000000000004"
	vendor5ID := "v1000000-0000-0000-0000-000000000005"

	vendors := []struct {
		ID, TenantID, OrgID, OwnerID, Name, Loc, Phone, Email, Type, Bank, Status string
	}{
		{vendor1ID, org1TenantID, org1ID, vendor1UID, "Kopi Kenangan & Artisan Booth", "Zona Kuliner Utama A-01, Senayan Jakarta", "081234567892", "vendor@ramaikan.com", model.VendorTypeFood, "BCA 8810234912", model.VendorStatusActive},
		{vendor2ID, org1TenantID, org1ID, vendor2UID, "Grill & Smash Wagyu House", "Zona Kuliner B-03, Jakarta Selatan", "081222221111", "burger.vendor@ramaikan.com", model.VendorTypeFood, "Mandiri 124009887123", model.VendorStatusActive},
		{vendor3ID, org1TenantID, org1ID, vendor3UID, "Nusantara Streetwear & Merch", "Hall Merchandise C-01, Jakarta", "081222223333", "merch.vendor@ramaikan.com", model.VendorTypeMerchandise, "BNI 0912837465", model.VendorStatusActive},
		{vendor4ID, org1TenantID, org1ID, vendor4UID, "Lensa Photobooth & Locker", "Area Aktivasi Plaza D-02, Jakarta", "081222224444", "photobooth.vendor@ramaikan.com", model.VendorTypeOthers, "BRI 331001928374", model.VendorStatusActive},
		{vendor5ID, org1TenantID, org1ID, vendor5UID, "Snack Corner Lama", "Bandung", "081222225555", "inactive.vendor@ramaikan.com", model.VendorTypeFood, "BCA 1122334455", model.VendorStatusInactive},
	}
	for _, v := range vendors {
		db.Exec(`INSERT INTO vendors (id, tenant_id, organizer_id, owner_id, name, location, phone, email, type, bank_account, status, deleted_at, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NOW(), NOW())
			ON DUPLICATE KEY UPDATE name=VALUES(name), location=VALUES(location), phone=VALUES(phone), email=VALUES(email), type=VALUES(type), bank_account=VALUES(bank_account), status=VALUES(status), deleted_at=NULL, updated_at=NOW()`,
			v.ID, v.TenantID, v.OrgID, v.OwnerID, v.Name, v.Loc, v.Phone, v.Email, v.Type, v.Bank, v.Status)
	}

	// ============================================================
	// 5. SUBSCRIPTIONS (ACTIVE, EXPIRING_SOON <= 7d, EXPIRED)
	// ============================================================
	contractPDF := "/uploads/contracts/544fbdd6_sample_organizer_contract.pdf"
	contractImg := "/uploads/contracts/14766b13_WhatsApp_Image_2026-09-02_at_06.24.04.jpeg"

	subs := []struct {
		ID, TenantID, UserID, AccType, Plan, Duration, ContractFile, Status string
		Start, End                                                          time.Time
	}{
		{"sub10000-0000-0000-0000-000000000001", org1TenantID, org1UID, "ORGANIZER", "ORGANIZER_ENTERPRISE", "12 Bulan", contractPDF, model.SubscriptionStatusActive, now.AddDate(0, -1, 0), now.AddDate(1, 0, 0)},
		{"sub10000-0000-0000-0000-000000000002", org1TenantID, vendor1UID, "VENDOR", "VENDOR_ENTERPRISE", "12 Bulan", contractImg, model.SubscriptionStatusActive, now.AddDate(0, -1, 0), now.AddDate(1, 0, 0)},
		{"sub10000-0000-0000-0000-000000000003", org2TenantID, org2UID, "ORGANIZER", "ORGANIZER_PRO", "6 Bulan", contractPDF, model.SubscriptionStatusActive, now.AddDate(0, -2, 0), now.AddDate(0, 4, 0)},
		{"sub10000-0000-0000-0000-000000000004", org3TenantID, org3UID, "ORGANIZER", "ORGANIZER_BASIC", "1 Bulan", contractPDF, model.SubscriptionStatusActive, now.AddDate(0, 0, -27), now.AddDate(0, 0, 3)}, // EXPIRING_SOON (3 days)
		{"sub10000-0000-0000-0000-000000000005", org4TenantID, org4UID, "ORGANIZER", "ORGANIZER_BASIC", "1 Bulan", contractPDF, model.SubscriptionStatusExpired, now.AddDate(0, -2, 0), now.AddDate(0, 0, -10)}, // EXPIRED
		{"sub10000-0000-0000-0000-000000000006", org1TenantID, vendor2UID, "VENDOR", "VENDOR_PRO", "6 Bulan", contractImg, model.SubscriptionStatusActive, now.AddDate(0, -1, 0), now.AddDate(0, 5, 0)},
		{"sub10000-0000-0000-0000-000000000007", org1TenantID, vendor3UID, "VENDOR", "VENDOR_PRO", "3 Bulan", contractImg, model.SubscriptionStatusActive, now.AddDate(0, -1, 0), now.AddDate(0, 2, 0)},
		{"sub10000-0000-0000-0000-000000000008", org1TenantID, vendor4UID, "VENDOR", "VENDOR_BASIC", "1 Bulan", contractImg, model.SubscriptionStatusActive, now.AddDate(0, 0, -25), now.AddDate(0, 0, 5)}, // EXPIRING_SOON (5 days)
		{"sub10000-0000-0000-0000-000000000009", org1TenantID, vendor5UID, "VENDOR", "VENDOR_BASIC", "1 Bulan", contractImg, model.SubscriptionStatusExpired, now.AddDate(0, -2, 0), now.AddDate(0, 0, -15)}, // EXPIRED
	}
	for _, s := range subs {
		db.Exec(`INSERT INTO subscriptions (id, tenant_id, user_id, account_type, start_date, end_date, contract_duration, contract_file, plan, barcode_type, allow_custom_categories, allowed_categories, status, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ALL', 1, '', ?, NOW(), NOW())
			ON DUPLICATE KEY UPDATE start_date=VALUES(start_date), end_date=VALUES(end_date), contract_duration=VALUES(contract_duration), contract_file=VALUES(contract_file), plan=VALUES(plan), status=VALUES(status), updated_at=NOW()`,
			s.ID, s.TenantID, s.UserID, s.AccType, s.Start.Format("2006-01-02"), s.End.Format("2006-01-02"), s.Duration, s.ContractFile, s.Plan, s.Status)
	}

	// ============================================================
	// 6. VENUES (ACTIVE & INACTIVE, REAL COORDINATES)
	// ============================================================
	venue1ID := "ven10000-0000-0000-0000-000000000001"
	venue2ID := "ven10000-0000-0000-0000-000000000002"
	venue3ID := "ven10000-0000-0000-0000-000000000003"
	venue4ID := "ven10000-0000-0000-0000-000000000004"
	venue5ID := "ven10000-0000-0000-0000-000000000005"

	venues := []struct {
		ID, TenantID, OrgID, Name, Address, City string
		Lat, Lng                                 float64
		Cap                                      int
		Status                                   string
	}{
		{venue1ID, org1TenantID, org1ID, "Gelora Festival Park Senayan", "Jl. Pintu Satu Senayan, Gelora, Tanah Abang, Jakarta Pusat", "Jakarta", -6.2186, 106.8025, 8000, "ACTIVE"},
		{venue2ID, org1TenantID, org1ID, "Nusantara Convention Hall (ICE BSD)", "Jl. BSD Grand Boulevard Raya No. 1, Pagedangan, Tangerang", "Tangerang", -6.3006, 106.6363, 5000, "ACTIVE"},
		{venue3ID, org1TenantID, org1ID, "Lapangan Gasibu Culinary Arena", "Jl. Diponegoro, Citarum, Bandung Wetan, Kota Bandung", "Bandung", -6.9003, 107.6187, 3500, "ACTIVE"},
		{venue4ID, org2TenantID, org2ID, "Canggu Creative Beachfront Stage", "Jl. Pantai Batu Bolong, Canggu, Kuta Utara, Badung", "Bali", -8.6594, 115.1304, 2500, "ACTIVE"},
		{venue5ID, org1TenantID, org1ID, "Gudang Ekspo Surabaya (Renovasi)", "Jl. Mayjen Sungkono No. 101, Surabaya", "Surabaya", -7.2892, 112.7166, 1200, "INACTIVE"},
	}
	rentStart := now.AddDate(0, 0, -5).Format("2006-01-02")
	rentEnd := now.AddDate(0, 3, 0).Format("2006-01-02")
	for _, v := range venues {
		db.Exec(`INSERT INTO venues (id, tenant_id, organizer_id, name, address, city, capacity, rental_start_date, rental_end_date, opening_time, closing_time, latitude, longitude, status, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '08:00', '23:00', ?, ?, ?, NOW(), NOW())
			ON DUPLICATE KEY UPDATE name=VALUES(name), address=VALUES(address), city=VALUES(city), capacity=VALUES(capacity), latitude=VALUES(latitude), longitude=VALUES(longitude), status=VALUES(status), updated_at=NOW()`,
			v.ID, v.TenantID, v.OrgID, v.Name, v.Address, v.City, v.Cap, rentStart, rentEnd, v.Lat, v.Lng, v.Status)
	}

	// ============================================================
	// 7. EVENTS (ALL CATEGORIES, ALL STATUSES, ALL PROMOTION STATES)
	// ============================================================
	ev1ID := "ev100000-0000-0000-0000-000000000001" // CONCERT, PUBLISHED, VERIFIED, PROMO APPROVED (Sat this week)
	ev2ID := "ev100000-0000-0000-0000-000000000002" // CULINARY, PUBLISHED, VERIFIED, PROMO APPROVED (Sun next week)
	ev3ID := "ev100000-0000-0000-0000-000000000003" // WORKSHOP, PUBLISHED, VERIFIED, PROMO REQUESTED
	ev4ID := "ev100000-0000-0000-0000-000000000004" // EXHIBITION, PUBLISHED, VERIFIED, PROMO REJECTED
	ev5ID := "ev100000-0000-0000-0000-000000000005" // SPORTS, PUBLISHED, UNVERIFIED, PROMO NONE
	ev6ID := "ev100000-0000-0000-0000-000000000006" // CONCERT, PENDING_REVIEW, PROMO REQUESTED
	ev7ID := "ev100000-0000-0000-0000-000000000007" // CULINARY, DRAFT, PROMO NONE
	ev8ID := "ev100000-0000-0000-0000-000000000008" // CONCERT, COMPLETED (ended 3 days ago -> rating eligible!)
	ev9ID := "ev100000-0000-0000-0000-000000000009" // CONCERT, CANCELLED
	ev10ID := "ev100000-0000-0000-0000-000000000010" // EXHIBITION, PUBLISHED, Org 2
	ev11ID := "ev100000-0000-0000-0000-000000000011" // SPORTS, PENDING_REVIEW, Org 2

	seatLayout := "/layouts/seating_blueprint_3_4.jpg"
	verifiedChecklist := `["VERIFIED_BY_ADMIN","SAFETY_PERMIT_OK","VENUE_CONFIRMED","MIDTRANS_SETTLEMENT_READY"]`
	pendingChecklist := `["PENDING_DOCUMENT_REVIEW","AWAITING_ADMIN_ACC"]`
	complianceJSON := `[{"id":"permit","label":"Izin Keramaian & Kepolisian","checked":true},{"id":"safety","label":"Jalur Evakuasi & P3K Lengkap","checked":true},{"id":"sound","label":"Batas Kebisingan & Jadwal Sesuai","checked":true}]`

	bannerConcert1 := "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=1200&q=80"
	bannerConcert2 := "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80"
	bannerJazz := "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1200&q=80"
	bannerArena := "https://images.unsplash.com/photo-1540039155733-5bb30b53aa14?auto=format&fit=crop&w=1200&q=80"
	bannerCulinary1 := "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8f/Myeongdong_night_market_seoul_4.jpg/1280px-Myeongdong_night_market_seoul_4.jpg"
	bannerCulinary2 := "https://images.unsplash.com/photo-1556742393-d75f468bfcb0?auto=format&fit=crop&w=1200&q=80"
	bannerWorkshop := "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e8/LAR-Konferanse_06_Foto_Lars-Andreas_Kvisle_-_forsamling_5.jpg/1280px-LAR-Konferanse_06_Foto_Lars-Andreas_Kvisle_-_forsamling_5.jpg"
	bannerExpo1 := "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80"
	bannerExpo2 := "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f1/Gallery_view_during_United_ART_Z%C3%BCrich_DELUXE_2024_14.jpg/1280px-Gallery_view_during_United_ART_Z%C3%BCrich_DELUXE_2024_14.jpg"
	bannerSports1 := "https://images.unsplash.com/photo-1522778119026-d647f0596c20?auto=format&fit=crop&w=1200&q=80"
	bannerSports2 := "https://images.unsplash.com/photo-1459865264687-595d652de67e?auto=format&fit=crop&w=1200&q=80"

	type evDef struct {
		ID, TenantID, OrgID, VenueID, Title, Desc, Banner string
		SeatLayout                                        *string
		Start, End                                        time.Time
		Status, Scale, Cat, PromoStatus, BarcodeType      string
		PromoBanner, PromoDesc, AdminChecklist            *string
	}

	sat1 := nextWeekend(now, 0, false, 16)
	sun2 := nextWeekend(now, 1, true, 11)
	events := []evDef{
		{
			ev1ID, org1TenantID, org1ID, venue1ID,
			"RamaiFest 2026: Jakarta Music & Night Carnival",
			"Festival musik lintas genre terbesar akhir tahun dengan 3 panggung megah, zona kuliner cashless 40+ tenant pilihan, instalasi cahaya interaktif, dan sistem tiket Dynamic QR anti-calo.",
			bannerConcert1, &seatLayout,
			sat1, sat1.Add(7 * time.Hour),
			model.EventStatusPublished, "LARGE_COMMERCIAL", "CONCERT", model.PromotionStatusApproved, "DYNAMIC",
			&bannerConcert1, strPtr("Headline Spotlight Akhir Pekan! Nikmati penampilan spesial artis papan atas dan zona kuliner cashless di Senayan."), &verifiedChecklist,
		},
		{
			ev2ID, org1TenantID, org1ID, venue3ID,
			"Nusantara Street Food & Coffee Week 2026",
			"Surga kuliner jalanan & kopi artisan dari 50+ tenant lokal terbaik. Pembayaran serba praktis via QRIS & Midtrans POS langsung di setiap booth.",
			bannerCulinary1, nil,
			sun2, sun2.Add(10 * time.Hour),
			model.EventStatusPublished, "MEDIUM_COMMERCIAL", "CULINARY", model.PromotionStatusApproved, "DYNAMIC",
			&bannerCulinary1, strPtr("Festival Kuliner & Kopi Terlengkap di Bandung dengan promo spesial menu bundling booth."), &verifiedChecklist,
		},
		{
			ev3ID, org1TenantID, org1ID, venue2ID,
			"TechCraft & AI Product Summit Jakarta",
			"Konferensi teknologi, AI engineering, dan product design bersama pembicara industri terkemuka. Dilengkapi sesi hands-on workshop dan networking lounge.",
			bannerWorkshop, &seatLayout,
			now.AddDate(0, 0, 5), now.AddDate(0, 0, 5).Add(8 * time.Hour),
			model.EventStatusPublished, "MEDIUM_COMMERCIAL", "WORKSHOP", model.PromotionStatusRequested, "DYNAMIC",
			&bannerWorkshop, strPtr("Pengajuan banner utama TechCraft & AI Product Summit untuk tampil di halaman depan RamaiKan."), &verifiedChecklist,
		},
		{
			ev4ID, org1TenantID, org1ID, venue2ID,
			"Lumina Art & Projection Mapping Expo",
			"Pameran seni digital imersif, ruang proyeksi 360 derajat, dan karya seni kontemporer dari 30 seniman visual Asia Tenggara.",
			bannerExpo1, nil,
			now.AddDate(0, 0, 12), now.AddDate(0, 0, 13),
			model.EventStatusPublished, "MEDIUM_COMMERCIAL", "EXHIBITION", model.PromotionStatusRejected, "DYNAMIC",
			&bannerExpo1, strPtr("Materi promosi awal ditolak karena rasio poster belum sesuai standar hero banner 16:9."), &verifiedChecklist,
		},
		{
			ev5ID, org1TenantID, org1ID, venue1ID,
			"Jakarta Night Run & 3x3 Hoops Arena",
			"Lomba lari malam 5K/10K mengelilingi kawasan Senayan dilanjutkan turnamen basket 3x3 eksibisi dan DJ live set.",
			bannerSports1, nil,
			now.AddDate(0, 0, 19), now.AddDate(0, 0, 19).Add(6 * time.Hour),
			model.EventStatusPublished, "MEDIUM_COMMERCIAL", "SPORTS", model.PromotionStatusNone, "STATIC",
			nil, nil, nil,
		},
		{
			ev6ID, org1TenantID, org1ID, venue3ID,
			"Indie Acoustic Sunset Session",
			"Pertunjukan musik akustik senja intim bersama musisi indie pilihan di panggung terbuka dengan suasana hangat.",
			bannerJazz, nil,
			now.AddDate(0, 0, 24), now.AddDate(0, 0, 24).Add(5 * time.Hour),
			model.EventStatusPendingReview, "SMALL_COMMUNITY", "CONCERT", model.PromotionStatusRequested, "DYNAMIC",
			&bannerJazz, strPtr("Menunggu ACC Super Admin untuk publikasi acara dan penayangan materi promosi."), &pendingChecklist,
		},
		{
			ev7ID, org1TenantID, org1ID, venue3ID,
			"Bandung Artisan Coffee & Pastry Fair",
			"Draft acara pameran roastery kopi spesialti dan artisan pastry Bandung (masih disiapkan oleh Organizer).",
			bannerCulinary2, nil,
			now.AddDate(0, 1, 2), now.AddDate(0, 1, 2).Add(8 * time.Hour),
			model.EventStatusDraft, "SMALL_COMMUNITY", "CULINARY", model.PromotionStatusNone, "DYNAMIC",
			nil, nil, nil,
		},
		{
			ev8ID, org1TenantID, org1ID, venue1ID,
			"RamaiKan Summer Kickoff Concert (Selesai)",
			"Konser pembuka musim yang sukses dihadiri ribuan penonton dengan tingkat check-in gerbang 98% dan transaksi booth cashless lancar.",
			bannerConcert2, nil,
			now.AddDate(0, 0, -4), now.AddDate(0, 0, -3),
			model.EventStatusCompleted, "LARGE_COMMERCIAL", "CONCERT", model.PromotionStatusApproved, "DYNAMIC",
			&bannerConcert2, strPtr("Highlight acara sukses dengan ribuan pengunjung puas."), &verifiedChecklist,
		},
		{
			ev9ID, org1TenantID, org1ID, venue5ID,
			"Outdoor Jazz Garden Surabaya (Dibatalkan)",
			"Acara dibatalkan karena penjadwalan ulang renovasi venue.",
			bannerArena, nil,
			now.AddDate(0, 0, 10), now.AddDate(0, 0, 10).Add(5 * time.Hour),
			model.EventStatusCancelled, "SMALL_COMMUNITY", "CONCERT", model.PromotionStatusNone, "DYNAMIC",
			nil, nil, nil,
		},
		{
			ev10ID, org2TenantID, org2ID, venue4ID,
			"Bali Creative Market & Sunset Sound",
			"Pasar kreatif tepi pantai Canggu yang memadukan karya kriya lokal, pameran seni, kuliner sehat, dan live electronic ambient.",
			bannerExpo2, nil,
			now.AddDate(0, 0, 9), now.AddDate(0, 0, 9).Add(9 * time.Hour),
			model.EventStatusPublished, "MEDIUM_COMMERCIAL", "EXHIBITION", model.PromotionStatusApproved, "DYNAMIC",
			&bannerExpo2, strPtr("Event kurasi kreatif akhir pekan di tepi pantai Canggu, Bali."), &verifiedChecklist,
		},
		{
			ev11ID, org2TenantID, org2ID, venue2ID,
			"Senayan Esports & Gaming Showdown",
			"Turnamen esports antar komunitas dengan panggung arena LED, booth gaming gear, dan meet-and-greet pro player.",
			bannerSports2, nil,
			now.AddDate(0, 0, 28), now.AddDate(0, 0, 28).Add(9 * time.Hour),
			model.EventStatusPendingReview, "LARGE_COMMERCIAL", "SPORTS", model.PromotionStatusNone, "DYNAMIC",
			nil, nil, &pendingChecklist,
		},
	}

	for idx, e := range events {
		createdAt := now.Add(-time.Duration(idx) * time.Minute)
		db.Exec(`INSERT INTO events (id, tenant_id, organizer_id, venue_id, seat_layout_url, title, description, banner_url, start_at, end_at, status, scale, category, compliance_checklist, promotion_banner_url, promotion_description, promotion_status, barcode_type, admin_review_checklist, deleted_at, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, NOW())
			ON DUPLICATE KEY UPDATE
				venue_id=VALUES(venue_id), seat_layout_url=VALUES(seat_layout_url), title=VALUES(title), description=VALUES(description),
				banner_url=VALUES(banner_url), start_at=VALUES(start_at), end_at=VALUES(end_at), status=VALUES(status),
				scale=VALUES(scale), category=VALUES(category), compliance_checklist=VALUES(compliance_checklist),
				promotion_banner_url=VALUES(promotion_banner_url), promotion_description=VALUES(promotion_description),
				promotion_status=VALUES(promotion_status), barcode_type=VALUES(barcode_type),
				admin_review_checklist=VALUES(admin_review_checklist), created_at=VALUES(created_at), deleted_at=NULL, updated_at=NOW()`,
			e.ID, e.TenantID, e.OrgID, e.VenueID, e.SeatLayout, e.Title, e.Desc, e.Banner,
			e.Start, e.End, e.Status, e.Scale, e.Cat, complianceJSON,
			e.PromoBanner, e.PromoDesc, e.PromoStatus, e.BarcodeType, e.AdminChecklist, createdAt)
	}

	// ============================================================
	// 8. SEAT MAPS & SEATS (for ev1 & ev3)
	// ============================================================
	sm1ID := "sm100000-0000-0000-0000-000000000001"
	sm2ID := "sm100000-0000-0000-0000-000000000002"
	db.Exec(`INSERT INTO seat_maps (id, venue_id, name, description, row_count, col_count, layout_url, created_at, updated_at)
		VALUES (?, ?, 'Senayan Main Stage Arena', 'Denah kursi utama menghadap panggung RamaiFest (Baris A-D)', 4, 8, ?, NOW(), NOW())
		ON DUPLICATE KEY UPDATE name=VALUES(name), layout_url=VALUES(layout_url), updated_at=NOW()`, sm1ID, venue1ID, seatLayout)
	db.Exec(`INSERT INTO seat_maps (id, venue_id, name, description, row_count, col_count, layout_url, created_at, updated_at)
		VALUES (?, ?, 'ICE BSD Tech Auditorium', 'Denah auditorium konferensi & workshop', 4, 8, ?, NOW(), NOW())
		ON DUPLICATE KEY UPDATE name=VALUES(name), layout_url=VALUES(layout_url), updated_at=NOW()`, sm2ID, venue2ID, seatLayout)

	db.Exec("UPDATE events SET seat_map_id = ? WHERE id = ?", sm1ID, ev1ID)
	db.Exec("UPDATE events SET seat_map_id = ? WHERE id = ?", sm2ID, ev3ID)

	// ============================================================
	// 9. TICKET CATEGORIES & EVENT SCHEDULES
	// ============================================================
	tc1Vip := "tc100000-0000-0000-0000-000000000001"
	tc1Reg := "tc100000-0000-0000-0000-000000000002"
	tc1Eb := "tc100000-0000-0000-0000-000000000003"
	tc2Vip := "tc100000-0000-0000-0000-000000000004"
	tc2Reg := "tc100000-0000-0000-0000-000000000005"
	tc3Pro := "tc100000-0000-0000-0000-000000000006"
	tc3Std := "tc100000-0000-0000-0000-000000000007"
	tc4Std := "tc100000-0000-0000-0000-000000000008"
	tc5Run := "tc100000-0000-0000-0000-000000000009"
	tc6Std := "tc100000-0000-0000-0000-000000000010"
	tc8Vip := "tc100000-0000-0000-0000-000000000011"
	tc10Std := "tc100000-0000-0000-0000-000000000012"

	saleStart := now.AddDate(0, 0, -14)
	saleEnd := now.AddDate(0, 2, 0)
	cats := []struct {
		ID, EventID, Name, Desc, Included string
		Price                             float64
		Cap, Avail                        int
		Refundable                        bool
	}{
		{tc1Vip, ev1ID, "VIP Seated Front-Row", "Kursi bernomor baris depan panggung utama + akses VIP Lounge ber-AC.", "VIP Lanyard, Fast-Track Gate, 1x Free Kopi Kenangan, Toilet VIP", 450000, 100, 96, true},
		{tc1Reg, ev1ID, "Festival Standing Pass", "Akses penuh ke seluruh area panggung utama & zona kuliner cashless.", "E-Ticket Dynamic QR, Akses 3 Stage, Akses Zona Kuliner", 185000, 600, 595, true},
		{tc1Eb, ev1ID, "Early Bird Festival", "Tiket hemat gelombang awal dengan akses penuh seharian penuh.", "E-Ticket Dynamic QR, Akses Zona Kuliner", 125000, 200, 198, false},
		{tc2Vip, ev2ID, "Culinary Tasting VIP", "Akses fast-lane booth kuliner + voucher jajan senilai Rp 75.000.", "Fast-Lane Pass, Voucher Kuliner Rp75rb, Totebag Festival", 150000, 150, 146, true},
		{tc2Reg, ev2ID, "General Culinary Entry", "Tiket masuk area Nusantara Street Food & Coffee Week.", "Akses 50+ Booth Kuliner, Area Live Acoustic", 45000, 1000, 995, false},
		{tc3Pro, ev3ID, "All-Access Summit & Lab", "Akses keynote auditorium + sesi hands-on workshop AI & sertifikat.", "Kursi Bernomor, Sertifikat Digital, Lunch Box, Networking Lounge", 350000, 120, 118, true},
		{tc3Std, ev3ID, "Conference Pass", "Akses seluruh sesi keynote di panggung utama konferensi.", "Akses Main Hall, Digital Handout, Coffee Break", 175000, 300, 297, false},
		{tc4Std, ev4ID, "Immersive Exhibition Pass", "Tiket masuk galeri proyeksi 360 derajat & seluruh ruang instalasi seni.", "Akses 6 Zona Instalasi Cahaya, Audio Guide Digital", 135000, 400, 398, true},
		{tc5Run, ev5ID, "Night Run 5K + Race Pack", "Nomor dada BIB chip timing, jersey lari, dan medali finisher.", "Jersey Night Run, BIB Timing Chip, Medali Finisher, Minuman Isotonik", 220000, 500, 498, false},
		{tc6Std, ev6ID, "Sunset Acoustic Ticket", "Tiket duduk lesehan & beanbag area panggung akustik senja.", "Akses Sunset Stage, 1x Minuman Segar", 85000, 200, 200, true},
		{tc8Vip, ev8ID, "Summer Kickoff VIP Pass", "Tiket VIP konser pembuka RamaiKan (event telah selesai).", "Front Row Access, Exclusive Merchandise", 300000, 200, 195, true},
		{tc10Std, ev10ID, "Bali Creative All-Day Pass", "Tiket masuk pameran kriya & sunset music di Canggu.", "Akses Beachfront Market, Sunset DJ Set", 110000, 350, 348, true},
	}
	for _, c := range cats {
		db.Exec(`INSERT INTO ticket_categories (id, event_id, name, description, price, capacity, available, sale_start_at, sale_end_at, is_refundable, whats_included, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
			ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), price=VALUES(price), capacity=VALUES(capacity), available=VALUES(available), sale_start_at=VALUES(sale_start_at), sale_end_at=VALUES(sale_end_at), is_refundable=VALUES(is_refundable), whats_included=VALUES(whats_included), updated_at=NOW()`,
			c.ID, c.EventID, c.Name, c.Desc, c.Price, c.Cap, c.Avail, saleStart, saleEnd, c.Refundable, c.Included)
	}

	// Populate seats for ev1 (rows A-D, seats 1-8) and ev3 (rows A-D, seats 1-8)
	seatBooked1 := "seat1000-0000-0000-0000-000000000001"
	seatBooked2 := "seat1000-0000-0000-0000-000000000002"
	rows := []string{"A", "B", "C", "D"}
	seatIdx := 1
	for _, r := range rows {
		for col := 1; col <= 8; col++ {
			id := fmt.Sprintf("seat1000-0000-0000-0000-%012d", seatIdx)
			catID := tc1Vip
			if r == "C" || r == "D" {
				catID = tc1Reg
			}
			status := model.SeatStatusAvailable
			if seatIdx == 1 || seatIdx == 2 {
				status = model.SeatStatusBooked
			} else if seatIdx == 5 {
				status = model.SeatStatusHeld
			} else if seatIdx == 8 {
				status = model.SeatStatusBlocked
			}
			db.Exec(`INSERT INTO seats (id, seat_map_id, event_id, ticket_category_id, row_label, seat_number, status, created_at, updated_at)
				VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
				ON DUPLICATE KEY UPDATE status=VALUES(status), ticket_category_id=VALUES(ticket_category_id), updated_at=NOW()`,
				id, sm1ID, ev1ID, catID, r, col, status)
			seatIdx++
		}
	}
	for _, r := range rows {
		for col := 1; col <= 8; col++ {
			id := fmt.Sprintf("seat2000-0000-0000-0000-%012d", (int(r[0]-'A')*8)+col)
			catID := tc3Pro
			if r == "C" || r == "D" {
				catID = tc3Std
			}
			status := model.SeatStatusAvailable
			if r == "A" && col <= 2 {
				status = model.SeatStatusBooked
			}
			db.Exec(`INSERT INTO seats (id, seat_map_id, event_id, ticket_category_id, row_label, seat_number, status, created_at, updated_at)
				VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
				ON DUPLICATE KEY UPDATE status=VALUES(status), updated_at=NOW()`,
				id, sm2ID, ev3ID, catID, r, col, status)
		}
	}

	// Event Schedules
	schedules := []struct {
		ID, EventID, Name string
		Start, End        time.Time
	}{
		{"sch10000-0000-0000-0000-000000000001", ev1ID, "Open Gate & DJ Sunset Warmup (Sunset Stage)", sat1, sat1.Add(2 * time.Hour)},
		{"sch10000-0000-0000-0000-000000000002", ev1ID, "Main Headliner: Nusantara Symphony Live (Main Stage)", sat1.Add(2 * time.Hour), sat1.Add(5 * time.Hour)},
		{"sch10000-0000-0000-0000-000000000003", ev1ID, "Midnight Electronic Finale (Main Stage)", sat1.Add(5 * time.Hour), sat1.Add(7 * time.Hour)},
		{"sch10000-0000-0000-0000-000000000004", ev2ID, "Opening Parade & Coffee Cupping (Pavilion Kopi)", sun2, sun2.Add(3 * time.Hour)},
		{"sch10000-0000-0000-0000-000000000005", ev2ID, "Chef Live Cooking & Night Market (Culinary Stage)", sun2.Add(4 * time.Hour), sun2.Add(9 * time.Hour)},
		{"sch10000-0000-0000-0000-000000000006", ev3ID, "Keynote: Scaling AI Products in Indonesia (Hall Utama)", now.AddDate(0, 0, 5), now.AddDate(0, 0, 5).Add(3 * time.Hour)},
		{"sch10000-0000-0000-0000-000000000007", ev8ID, "Summer Kickoff Main Concert (Main Stage)", now.AddDate(0, 0, -4), now.AddDate(0, 0, -3)},
		{"sch10000-0000-0000-0000-000000000008", ev4ID, "Sesi Pameran Imersif & Proyeksi 360", now.AddDate(0, 0, 12), now.AddDate(0, 0, 13)},
		{"sch10000-0000-0000-0000-000000000009", ev5ID, "Night Run 5K Start & 3x3 Hoops Arena", now.AddDate(0, 0, 19), now.AddDate(0, 0, 19).Add(6 * time.Hour)},
		{"sch10000-0000-0000-0000-000000000010", ev10ID, "Bali Creative Market & Sunset Sound", now.AddDate(0, 0, 9), now.AddDate(0, 0, 9).Add(9 * time.Hour)},
	}
	for _, sc := range schedules {
		db.Exec(`INSERT INTO event_schedules (id, event_id, name, start_time, end_time, status, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, 'ACTIVE', NOW(), NOW())
			ON DUPLICATE KEY UPDATE name=VALUES(name), start_time=VALUES(start_time), end_time=VALUES(end_time), status='ACTIVE', updated_at=NOW()`,
			sc.ID, sc.EventID, sc.Name, sc.Start, sc.End)
	}

	// ============================================================
	// 10. GATES, GATE STAFF, GATE DEVICES, GATE LOGS & OFFLINE SYNC
	// ============================================================
	gate1ID := "g1000000-0000-0000-0000-000000000001"
	gate2ID := "g1000000-0000-0000-0000-000000000002"
	gate3ID := "g1000000-0000-0000-0000-000000000003"
	gate4ID := "g1000000-0000-0000-0000-000000000004"
	gateVendorID := "g1000000-0000-0000-0000-000000000005"

	gates := []struct {
		ID, VenueID, EventID string
		VendorID             *string
		Name, Loc, Code, Token, StaffName, StaffPhone, StartT, EndT, Status string
	}{
		{gate1ID, venue1ID, ev1ID, nil, "Gate Utama (Festival Entry)", "Pintu Utara Senayan", "GATE-UTAMA-01", "GATE_AUTH_EV1_UTAMA", "Gate Staff RamaiKan", "081234567895", "14:00", "23:30", "ACTIVE"},
		{gate2ID, venue1ID, ev1ID, nil, "Gate VIP & Media", "Lobby Barat VIP Entrance", "GATE-VIP-01", "GATE_AUTH_EV1_VIP", "Rendi Pratama", "081244441111", "14:00", "23:30", "ACTIVE"},
		{gate3ID, venue3ID, ev2ID, nil, "Gate Zona Kuliner Gasibu", "Gerbang Timur Gasibu", "GATE-KULINER-01", "GATE_AUTH_EV2_KUL", "Sari Dewi", "081244442222", "10:00", "22:00", "ACTIVE"},
		{gate4ID, venue1ID, ev1ID, nil, "Gate Darurat Selatan (Standby)", "Sisi Selatan Senayan", "GATE-SOUTH-01", "GATE_AUTH_EV1_SOUTH", "Budi Cadangan", "081244443333", "15:00", "22:00", "INACTIVE"},
		{gateVendorID, venue1ID, ev1ID, &vendor1ID, "Akses Booth A-01 Kopi Kenangan", "Zona Kuliner A-01", "VGATE-KOPI-01", "VGATE_AUTH_KOPI01", "Cashier RamaiKan", "081234567894", "13:00", "23:00", "ACTIVE"},
	}
	for _, g := range gates {
		db.Exec(`INSERT INTO gates (id, venue_id, event_id, vendor_id, name, location, access_code, barcode_token, current_staff_name, staff_phone, current_location, scan_start_time, scan_end_time, status, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
			ON DUPLICATE KEY UPDATE name=VALUES(name), location=VALUES(location), access_code=VALUES(access_code), current_staff_name=VALUES(current_staff_name), status=VALUES(status), updated_at=NOW()`,
			g.ID, g.VenueID, g.EventID, g.VendorID, g.Name, g.Loc, g.Code, g.Token, g.StaffName, g.StaffPhone, g.Loc, g.StartT, g.EndT, g.Status)
	}

	staffs := []struct {
		ID, OrgID, UserID, Code, Pos, GateID, Status string
	}{
		{"s1000000-0000-0000-0000-000000000001", org1ID, staff1UID, "STF-RMK1", "Kepala Scanner Gate Utama", gate1ID, "ACTIVE"},
		{"s1000000-0000-0000-0000-000000000002", org1ID, staff2UID, "STF-RMK2", "Petugas Gate VIP", gate2ID, "ACTIVE"},
		{"s1000000-0000-0000-0000-000000000003", org1ID, staff3UID, "STF-RMK3", "Petugas Gate Kuliner", gate3ID, "ACTIVE"},
		{"s1000000-0000-0000-0000-000000000004", org1ID, staff4UID, "STF-RMK4", "Petugas Cadangan", gate4ID, "INACTIVE"},
	}
	for _, st := range staffs {
		db.Exec(`INSERT INTO organizer_staffs (id, organizer_id, user_id, staff_code, position, gate_id, status, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
			ON DUPLICATE KEY UPDATE staff_code=VALUES(staff_code), position=VALUES(position), gate_id=VALUES(gate_id), status=VALUES(status), updated_at=NOW()`,
			st.ID, st.OrgID, st.UserID, st.Code, st.Pos, st.GateID, st.Status)
	}

	dev1ID := "gd100000-0000-0000-0000-000000000001"
	dev2ID := "gd100000-0000-0000-0000-000000000002"
	db.Exec(`INSERT INTO gate_devices (id, venue_id, device_name, device_type, status, created_at, updated_at)
		VALUES (?, ?, 'Scanner Gate Utama Android #01', 'QR_SCANNER', 'ACTIVE', NOW(), NOW())
		ON DUPLICATE KEY UPDATE device_name=VALUES(device_name), status='ACTIVE', updated_at=NOW()`, dev1ID, venue1ID)
	db.Exec(`INSERT INTO gate_devices (id, venue_id, device_name, device_type, status, created_at, updated_at)
		VALUES (?, ?, 'Terminal NFC VIP #02', 'NFC', 'ACTIVE', NOW(), NOW())
		ON DUPLICATE KEY UPDATE device_name=VALUES(device_name), status='ACTIVE', updated_at=NOW()`, dev2ID, venue1ID)

	// ============================================================
	// 11. ORDERS, PAYMENTS, TICKETS (ALL STATUSES) & TICKET HOLDS
	// ============================================================
	ord1ID := "ord10000-0000-0000-0000-000000000001" // PAID ev1 (Raka: 1 VIP UNUSED + 1 Reg USED)
	ord2ID := "ord10000-0000-0000-0000-000000000002" // PAID ev2 (Raka: 2 Culinary UNUSED)
	ord3ID := "ord10000-0000-0000-0000-000000000003" // PAID ev8 (Raka: 1 Completed USED -> eligible to rate!)
	ord4ID := "ord10000-0000-0000-0000-000000000004" // PAID ev3/ev4/ev5 (Raka: REFUNDED, CANCELLED, VOID tickets!)
	ord5ID := "ord10000-0000-0000-0000-000000000005" // PENDING_PAYMENT ev4 (Raka)
	ord6ID := "ord10000-0000-0000-0000-000000000006" // PAID ev1 (Nadia: 1 VIP USED + 1 Reg UNUSED)
	ord7ID := "ord10000-0000-0000-0000-000000000007" // PAID ev10 (Raka: Bali Creative Market -> already rated!)

	orders := []struct {
		ID, UserID, EventID, Status string
		Sub, Disc, Total            float64
		Created                     time.Time
	}{
		{ord1ID, visitor1UID, ev1ID, model.OrderStatusPaid, 635000, 0, 635000, now.Add(-6 * time.Hour)},
		{ord2ID, visitor1UID, ev2ID, model.OrderStatusPaid, 300000, 0, 300000, now.Add(-20 * time.Hour)},
		{ord3ID, visitor1UID, ev8ID, model.OrderStatusPaid, 300000, 0, 300000, now.AddDate(0, 0, -5)},
		{ord4ID, visitor1UID, ev3ID, model.OrderStatusPaid, 700000, 0, 700000, now.AddDate(0, 0, -2)},
		{ord5ID, visitor1UID, ev4ID, model.OrderStatusPendingPayment, 135000, 0, 135000, now.Add(-20 * time.Minute)},
		{ord6ID, visitor2UID, ev1ID, model.OrderStatusPaid, 635000, 0, 635000, now.Add(-3 * time.Hour)},
		{ord7ID, visitor1UID, ev10ID, model.OrderStatusPaid, 110000, 0, 110000, now.AddDate(0, 0, -6)},
	}
	for _, o := range orders {
		db.Exec(`INSERT INTO orders (id, user_id, event_id, status, subtotal, tax_amount, discount_amount, total_amount, expires_at, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
			ON DUPLICATE KEY UPDATE status=VALUES(status), total_amount=VALUES(total_amount), updated_at=NOW()`,
			o.ID, o.UserID, o.EventID, o.Status, o.Sub, o.Disc, o.Total, o.Created.Add(24*time.Hour), o.Created, o.Created)
	}

	// Order Items
	oi1 := "oi100000-0000-0000-0000-000000000001"
	oi2 := "oi100000-0000-0000-0000-000000000002"
	oi3 := "oi100000-0000-0000-0000-000000000003"
	oi4 := "oi100000-0000-0000-0000-000000000004"
	oi5 := "oi100000-0000-0000-0000-000000000005"
	oi6 := "oi100000-0000-0000-0000-000000000006"
	oi7 := "oi100000-0000-0000-0000-000000000007"
	oi8 := "oi100000-0000-0000-0000-000000000008"
	oi9 := "oi100000-0000-0000-0000-000000000009"
	oi10 := "oi100000-0000-0000-0000-000000000010"

	orderItems := []struct {
		ID, OrderID, CatID string
		SeatID             *string
		Price              float64
		Qty                int
		Sub                float64
		Name, Email        string
	}{
		{oi1, ord1ID, tc1Vip, &seatBooked1, 450000, 1, 450000, "Raka Pratama", "visitor@ramaikan.com"},
		{oi2, ord1ID, tc1Reg, nil, 185000, 1, 185000, "Raka Pratama", "visitor@ramaikan.com"},
		{oi3, ord2ID, tc2Vip, nil, 150000, 2, 300000, "Raka Pratama", "visitor@ramaikan.com"},
		{oi4, ord3ID, tc8Vip, nil, 300000, 1, 300000, "Raka Pratama", "visitor@ramaikan.com"},
		{oi5, ord4ID, tc3Pro, nil, 350000, 1, 350000, "Raka Pratama", "visitor@ramaikan.com"},
		{oi6, ord4ID, tc3Std, nil, 175000, 2, 350000, "Raka Pratama", "visitor@ramaikan.com"},
		{oi7, ord5ID, tc4Std, nil, 135000, 1, 135000, "Raka Pratama", "visitor@ramaikan.com"},
		{oi8, ord6ID, tc1Vip, &seatBooked2, 450000, 1, 450000, "Nadia Kusuma", "nadia.visitor@ramaikan.com"},
		{oi9, ord6ID, tc1Reg, nil, 185000, 1, 185000, "Nadia Kusuma", "nadia.visitor@ramaikan.com"},
		{oi10, ord7ID, tc10Std, nil, 110000, 1, 110000, "Raka Pratama", "visitor@ramaikan.com"},
	}
	for _, oi := range orderItems {
		db.Exec(`INSERT INTO order_items (id, order_id, ticket_category_id, seat_id, price, quantity, subtotal, holder_name, holder_email, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
			ON DUPLICATE KEY UPDATE price=VALUES(price), quantity=VALUES(quantity), subtotal=VALUES(subtotal), updated_at=NOW()`,
			oi.ID, oi.OrderID, oi.CatID, oi.SeatID, oi.Price, oi.Qty, oi.Sub, oi.Name, oi.Email)
	}

	// Payments
	payments := []struct {
		ID, OrderID, Method, TxID, Status string
		Amount                            float64
		PaidAt                            *time.Time
	}{
		{"pay10000-0000-0000-0000-000000000001", ord1ID, model.PaymentMethodQris, "MT-TRX-2026-0001", model.PaymentStatusSettled, 635000, timePtr(now.Add(-6 * time.Hour))},
		{"pay10000-0000-0000-0000-000000000002", ord2ID, model.PaymentMethodVirtualAccount, "MT-TRX-2026-0002", model.PaymentStatusSettled, 300000, timePtr(now.Add(-20 * time.Hour))},
		{"pay10000-0000-0000-0000-000000000003", ord3ID, model.PaymentMethodCreditCard, "MT-TRX-2026-0003", model.PaymentStatusSettled, 300000, timePtr(now.AddDate(0, 0, -5))},
		{"pay10000-0000-0000-0000-000000000004", ord4ID, model.PaymentMethodQris, "MT-TRX-2026-0004", model.PaymentStatusSettled, 700000, timePtr(now.AddDate(0, 0, -2))},
		{"pay10000-0000-0000-0000-000000000005", ord5ID, model.PaymentMethodVirtualAccount, "MT-TRX-2026-0005", model.PaymentStatusPending, 135000, nil},
		{"pay10000-0000-0000-0000-000000000006", ord6ID, model.PaymentMethodQris, "MT-TRX-2026-0006", model.PaymentStatusSettled, 635000, timePtr(now.Add(-3 * time.Hour))},
		{"pay10000-0000-0000-0000-000000000007", ord7ID, model.PaymentMethodQris, "MT-TRX-2026-0007", model.PaymentStatusSettled, 110000, timePtr(now.AddDate(0, 0, -6))},
	}
	for _, p := range payments {
		db.Exec(`INSERT INTO payments (id, order_id, payment_method, transaction_id, amount, status, paid_at, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
			ON DUPLICATE KEY UPDATE status=VALUES(status), amount=VALUES(amount), paid_at=VALUES(paid_at), updated_at=NOW()`,
			p.ID, p.OrderID, p.Method, p.TxID, p.Amount, p.Status, p.PaidAt)
	}

	// Tickets (covering UNUSED, USED, REFUNDED, CANCELLED, VOID)
	tkt1 := "tkt10000-0000-0000-0000-000000000001" // UNUSED VIP Seated (Raka, RamaiFest)
	tkt2 := "tkt10000-0000-0000-0000-000000000002" // USED Festival (Raka, RamaiFest)
	tkt3 := "tkt10000-0000-0000-0000-000000000003" // UNUSED Culinary VIP 1 (Raka)
	tkt4 := "tkt10000-0000-0000-0000-000000000004" // UNUSED Culinary VIP 2 (Raka)
	tkt5 := "tkt10000-0000-0000-0000-000000000005" // USED Summer Kickoff (Raka -> eligible to rate)
	tkt6 := "tkt10000-0000-0000-0000-000000000006" // REFUNDED TechCraft (Raka)
	tkt7 := "tkt10000-0000-0000-0000-000000000007" // CANCELLED TechCraft (Raka)
	tkt8 := "tkt10000-0000-0000-0000-000000000008" // VOID TechCraft (Raka)
	tkt9 := "tkt10000-0000-0000-0000-000000000009" // USED VIP Nadia (RamaiFest)
	tkt10 := "tkt10000-0000-0000-0000-000000000010" // UNUSED Reg Nadia (RamaiFest)
	tkt11 := "tkt10000-0000-0000-0000-000000000011" // USED Bali Creative (Raka)

	tickets := []struct {
		ID, OrderID, OrderItemID, CatID string
		SeatID                          *string
		Code, QR, BarcodeType, Status   string
		Holder, Email, Session          string
		UsedAt                          *time.Time
		ScannedBy, GateName             *string
	}{
		{tkt1, ord1ID, oi1, tc1Vip, &seatBooked1, "RMK-FEST-VIP-001", "QR-DYN-FEST-VIP-001", "DYNAMIC", model.TicketStatusUnused, "Raka Pratama", "visitor@ramaikan.com", "Main Stage & VIP Lounge", nil, nil, nil},
		{tkt2, ord1ID, oi2, tc1Reg, nil, "RMK-FEST-REG-002", "QR-DYN-FEST-REG-002", "DYNAMIC", model.TicketStatusUsed, "Raka Pratama", "visitor@ramaikan.com", "Festival All-Area", timePtr(now.Add(-45 * time.Minute)), strPtr("Gate Staff RamaiKan"), strPtr("Gate Utama (Festival Entry)")},
		{tkt3, ord2ID, oi3, tc2Vip, nil, "RMK-KUL-VIP-003", "QR-DYN-KUL-VIP-003", "DYNAMIC", model.TicketStatusUnused, "Raka Pratama", "visitor@ramaikan.com", "Culinary Day Pass", nil, nil, nil},
		{tkt4, ord2ID, oi3, tc2Vip, nil, "RMK-KUL-VIP-004", "QR-DYN-KUL-VIP-004", "DYNAMIC", model.TicketStatusUnused, "Partner Kuliner Raka", "visitor@ramaikan.com", "Culinary Day Pass", nil, nil, nil},
		{tkt5, ord3ID, oi4, tc8Vip, nil, "RMK-SUM-VIP-005", "QR-DYN-SUM-VIP-005", "DYNAMIC", model.TicketStatusUsed, "Raka Pratama", "visitor@ramaikan.com", "Summer Kickoff VIP", timePtr(now.AddDate(0, 0, -4)), strPtr("Gate Staff RamaiKan"), strPtr("Gate Utama (Festival Entry)")},
		{tkt6, ord4ID, oi5, tc3Pro, nil, "RMK-TECH-PRO-006", "QR-DYN-TECH-PRO-006", "DYNAMIC", model.TicketStatusRefunded, "Raka Pratama", "visitor@ramaikan.com", "Summit Lab", nil, nil, nil},
		{tkt7, ord4ID, oi6, tc3Std, nil, "RMK-TECH-STD-007", "QR-DYN-TECH-STD-007", "DYNAMIC", model.TicketStatusCancelled, "Raka Pratama", "visitor@ramaikan.com", "Conference Hall", nil, nil, nil},
		{tkt8, ord4ID, oi6, tc3Std, nil, "RMK-TECH-STD-008", "QR-DYN-TECH-STD-008", "STATIC", model.TicketStatusVoid, "Raka Pratama", "visitor@ramaikan.com", "Conference Hall", nil, nil, nil},
		{tkt9, ord6ID, oi8, tc1Vip, &seatBooked2, "RMK-FEST-VIP-009", "QR-DYN-FEST-VIP-009", "DYNAMIC", model.TicketStatusUsed, "Nadia Kusuma", "nadia.visitor@ramaikan.com", "Main Stage & VIP Lounge", timePtr(now.Add(-20 * time.Minute)), strPtr("Rendi Pratama (VIP Gate)"), strPtr("Gate VIP & Media")},
		{tkt10, ord6ID, oi9, tc1Reg, nil, "RMK-FEST-REG-010", "QR-DYN-FEST-REG-010", "DYNAMIC", model.TicketStatusUnused, "Nadia Kusuma", "nadia.visitor@ramaikan.com", "Festival All-Area", nil, nil, nil},
		{tkt11, ord7ID, oi10, tc10Std, nil, "RMK-BALI-STD-011", "QR-DYN-BALI-STD-011", "DYNAMIC", model.TicketStatusUsed, "Raka Pratama", "visitor@ramaikan.com", "Beachfront All-Day", timePtr(now.AddDate(0, 0, -5)), strPtr("Gate Staff RamaiKan"), strPtr("Gate Utama")},
	}
	for _, tk := range tickets {
		db.Exec(`INSERT INTO tickets (id, order_id, order_item_id, ticket_category_id, seat_id, ticket_code, barcode_type, dynamic_qr_token, status, holder_name, holder_email, session_name, used_at, scanned_by, gate_name, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
			ON DUPLICATE KEY UPDATE status=VALUES(status), used_at=VALUES(used_at), scanned_by=VALUES(scanned_by), gate_name=VALUES(gate_name), updated_at=NOW()`,
			tk.ID, tk.OrderID, tk.OrderItemID, tk.CatID, tk.SeatID, tk.Code, tk.BarcodeType, tk.QR, tk.Status, tk.Holder, tk.Email, tk.Session, tk.UsedAt, tk.ScannedBy, tk.GateName)
	}

	// Gate Logs & Offline Sync Logs (for Gate Staff & Organizer Gate Reports)
	gl1 := "gl100000-0000-0000-0000-000000000001"
	gl2 := "gl100000-0000-0000-0000-000000000002"
	gl3 := "gl100000-0000-0000-0000-000000000003"
	gl4 := "gl100000-0000-0000-0000-000000000004"

	gateLogs := []struct {
		ID, TicketID, DevID, GateID, UserID, Code, Action, Method, Result string
		Offline                                                           bool
		ScannedAt                                                         time.Time
	}{
		{gl1, tkt2, dev1ID, gate1ID, staff1UID, "RMK-FEST-REG-002", model.ActionScanIn, "QR", model.ResultSuccess, false, now.Add(-45 * time.Minute)},
		{gl2, tkt2, dev1ID, gate1ID, staff1UID, "RMK-FEST-REG-002", model.ActionReject, "QR", model.ResultFailed, false, now.Add(-38 * time.Minute)},
		{gl3, tkt9, dev2ID, gate2ID, staff2UID, "RMK-FEST-VIP-009", model.ActionScanIn, "NFC", model.ResultSuccess, false, now.Add(-20 * time.Minute)},
		{gl4, tkt5, dev1ID, gate1ID, staff1UID, "RMK-SUM-VIP-005", model.ActionScanIn, "QR", model.ResultSuccess, true, now.Add(-12 * time.Minute)},
	}
	for _, gl := range gateLogs {
		db.Exec(`INSERT INTO gate_logs (id, ticket_id, gate_device_id, gate_id, user_id, ticket_code, action, scan_method, result, offline, scanned_at, synced_at, latitude, longitude, created_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), -6.2186, 106.8025, NOW())
			ON DUPLICATE KEY UPDATE action=VALUES(action), result=VALUES(result), scanned_at=VALUES(scanned_at)`,
			gl.ID, gl.TicketID, gl.DevID, gl.GateID, gl.UserID, gl.Code, gl.Action, gl.Method, gl.Result, gl.Offline, gl.ScannedAt)
	}
	db.Exec(`INSERT INTO offline_sync_logs (id, gate_device_id, gate_log_id, status, synced_at, created_at)
		VALUES ('osl10000-0000-0000-0000-000000000001', ?, ?, 'SUCCESS', NOW(), NOW())
		ON DUPLICATE KEY UPDATE status='SUCCESS'`, dev1ID, gl4)

	// ============================================================
	// 12. FAVORITES (WISHLIST) & ORGANIZER RATINGS (PINNED + UNPINNED)
	// ============================================================
	favs := []struct{ ID, TenantID, UserID, EventID string }{
		{"fav10000-0000-0000-0000-000000000001", masterTenantID, visitor1UID, ev1ID},
		{"fav10000-0000-0000-0000-000000000002", masterTenantID, visitor1UID, ev2ID},
		{"fav10000-0000-0000-0000-000000000003", masterTenantID, visitor1UID, ev4ID},
		{"fav10000-0000-0000-0000-000000000004", masterTenantID, visitor2UID, ev1ID},
	}
	for _, f := range favs {
		db.Exec(`INSERT INTO favorites (id, tenant_id, user_id, event_id, created_at, updated_at)
			VALUES (?, ?, ?, ?, NOW(), NOW())
			ON DUPLICATE KEY UPDATE updated_at=NOW()`, f.ID, f.TenantID, f.UserID, f.EventID)
	}

	ratings := []struct {
		ID, TenantID, OrgID, UserID, EventID string
		Rating                               int
		Feedback                             string
		Pinned                               bool
	}{
		{"rat10000-0000-0000-0000-000000000001", org1TenantID, org1ID, visitor2UID, ev8ID, 5, "Penyelenggaraan luar biasa! Gate masuk cepat tanpa antri, audio panggung jernih, dan bayar jajan di booth tinggal tap QR.", true},
		{"rat10000-0000-0000-0000-000000000002", org1TenantID, org1ID, visitor3UID, ev8ID, 5, "Denah kursi interaktifnya sangat membantu pilih spot paling pas. Tenant makanan juga lengkap dan cashless lancar!", true},
		{"rat10000-0000-0000-0000-000000000003", org1TenantID, org1ID, visitor2UID, ev1ID, 5, "Ticketing anti-calo dengan Dynamic QR 30 detik bikin aman banget. Sangat direkomendasikan!", true},
		{"rat10000-0000-0000-0000-000000000004", org2TenantID, org2ID, visitor1UID, ev10ID, 5, "Suasana pasar kreatif tepi pantai sangat estetik, kurasi tenant keren dan fasilitas nyaman.", true},
		{"rat10000-0000-0000-0000-000000000005", org2TenantID, org2ID, visitor2UID, ev10ID, 4, "Acara seru dan ramai, area parkir mudah diakses.", false},
	}
	for _, rt := range ratings {
		db.Exec(`INSERT INTO organizer_ratings (id, tenant_id, organizer_id, user_id, event_id, rating, feedback, is_pinned, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
			ON DUPLICATE KEY UPDATE rating=VALUES(rating), feedback=VALUES(feedback), is_pinned=VALUES(is_pinned), updated_at=NOW()`,
			rt.ID, rt.TenantID, rt.OrgID, rt.UserID, rt.EventID, rt.Rating, rt.Feedback, rt.Pinned)
	}

	// ============================================================
	// 13. BOOTHS & EVENT VENDORS (APPLICATIONS + INVITATIONS across ALL STATUSES)
	// ============================================================
	booth1ID := "b1000000-0000-0000-0000-000000000001" // Vendor 1 @ ev1 ACTIVE
	booth2ID := "b1000000-0000-0000-0000-000000000002" // Vendor 1 @ ev2 ACTIVE
	booth3ID := "b1000000-0000-0000-0000-000000000003" // Vendor 1 @ ev1 INACTIVE
	booth4ID := "b1000000-0000-0000-0000-000000000004" // Vendor 2 @ ev1 ACTIVE
	booth5ID := "b1000000-0000-0000-0000-000000000005" // Vendor 3 @ ev1 ACTIVE

	booths := []struct {
		ID, VendorID, EventID, Name, Loc string
		GateID                           *string
		Status                           string
	}{
		{booth1ID, vendor1ID, ev1ID, "Booth A-01: Kopi Kenangan & Bistro", "Zona Kuliner Utama A-01", &gate1ID, "ACTIVE"},
		{booth2ID, vendor1ID, ev2ID, "Booth K-05: Corner Seduh Nusantara", "Area Tengah Gasibu K-05", &gate3ID, "ACTIVE"},
		{booth3ID, vendor1ID, ev1ID, "Booth M-02: Pop-Up Express (Cadangan)", "Koridor Barat M-02", &gate2ID, "INACTIVE"},
		{booth4ID, vendor2ID, ev1ID, "Booth B-03: Wagyu Smash Grill", "Zona Kuliner Utama B-03", &gate1ID, "ACTIVE"},
		{booth5ID, vendor3ID, ev1ID, "Booth C-01: Official Merch Store", "Hall Merchandise C-01", &gate2ID, "ACTIVE"},
	}
	for _, b := range booths {
		db.Exec(`INSERT INTO booths (id, vendor_id, event_id, booth_name, booth_location, gate_id, status, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
			ON DUPLICATE KEY UPDATE booth_name=VALUES(booth_name), booth_location=VALUES(booth_location), gate_id=VALUES(gate_id), status=VALUES(status), updated_at=NOW()`,
			b.ID, b.VendorID, b.EventID, b.Name, b.Loc, b.GateID, b.Status)
	}

	evVendors := []struct {
		ID, EventID, VendorID string
		BoothID               *string
		Type, Status, Notes   string
		Reviewed              *time.Time
	}{
		{"evv10000-0000-0000-0000-000000000001", ev1ID, vendor1ID, &booth1ID, model.EventVendorTypeApplication, model.EventVendorStatusApproved, "Pengajuan Booth F&B Kopi & Burger untuk RamaiFest 2026 - Disetujui.", timePtr(now.Add(-12 * time.Hour))},
		{"evv10000-0000-0000-0000-000000000002", ev2ID, vendor1ID, &booth2ID, model.EventVendorTypeInvitation, model.EventVendorStatusApproved, "Undangan khusus tenant kopi pilihan di Gasibu Culinary Week.", timePtr(now.Add(-10 * time.Hour))},
		{"evv10000-0000-0000-0000-000000000003", ev3ID, vendor1ID, nil, model.EventVendorTypeApplication, model.EventVendorStatusPending, "Mengajukan 1 booth coffee break untuk peserta TechCraft Summit.", nil},
		{"evv10000-0000-0000-0000-000000000004", ev4ID, vendor1ID, nil, model.EventVendorTypeInvitation, model.EventVendorStatusPending, "Organizer mengundang Kopi Kenangan & Artisan Booth ke Lumina Art Expo!", nil},
		{"evv10000-0000-0000-0000-000000000005", ev5ID, vendor1ID, nil, model.EventVendorTypeApplication, model.EventVendorStatusRejected, "Slot booth zona lintasan lari sudah penuh.", timePtr(now.Add(-24 * time.Hour))},
		{"evv10000-0000-0000-0000-000000000006", ev1ID, vendor2ID, &booth4ID, model.EventVendorTypeApplication, model.EventVendorStatusApproved, "Tenant makanan berat Wagyu Smash.", timePtr(now.Add(-8 * time.Hour))},
		{"evv10000-0000-0000-0000-000000000007", ev1ID, vendor3ID, &booth5ID, model.EventVendorTypeInvitation, model.EventVendorStatusApproved, "Official Merchandise Booth RamaiFest 2026.", timePtr(now.Add(-8 * time.Hour))},
		{"evv10000-0000-0000-0000-000000000008", ev1ID, vendor4ID, nil, model.EventVendorTypeApplication, model.EventVendorStatusPending, "Pengajuan area aktivasi Photobooth & Loker Pengunjung.", nil},
		{"evv10000-0000-0000-0000-000000000009", ev2ID, vendor2ID, nil, model.EventVendorTypeInvitation, model.EventVendorStatusPending, "Undangan tenant burger untuk Nusantara Street Food Week.", nil},
	}
	for _, ev := range evVendors {
		db.Exec(`INSERT INTO event_vendors (id, event_id, vendor_id, booth_id, type, status, notes, requested_at, reviewed_at, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), ?, NOW(), NOW())
			ON DUPLICATE KEY UPDATE booth_id=VALUES(booth_id), type=VALUES(type), status=VALUES(status), notes=VALUES(notes), reviewed_at=VALUES(reviewed_at), updated_at=NOW()`,
			ev.ID, ev.EventID, ev.VendorID, ev.BoothID, ev.Type, ev.Status, ev.Notes, ev.Reviewed)
	}

	// ============================================================
	// 14. PRODUCTS (ALL CATEGORIES, STOCK FILTERS, BOOTHS & CENTRAL WAREHOUSE)
	// ============================================================
	imgCoffee := "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ac/Affogato_al_Caffe.jpg/1280px-Affogato_al_Caffe.jpg"
	imgColdBrew := "https://images.unsplash.com/photo-1556742393-d75f468bfcb0?auto=format&fit=crop&w=800&q=80"
	imgMatcha := "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d9/Matcha_Scoop.jpg/1280px-Matcha_Scoop.jpg"
	imgBurger := "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4d/Cheeseburger.jpg/1280px-Cheeseburger.jpg"
	imgRamen := "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c3/Shoyu_Ramen%EF%BC%88Tokyo_Ramen%EF%BC%89_-_01.jpg/1280px-Shoyu_Ramen%EF%BC%88Tokyo_Ramen%EF%BC%89_-_01.jpg"
	imgDimsum := "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/81/Chinese_DimSum_%289023590541%29.jpg/1280px-Chinese_DimSum_%289023590541%29.jpg"
	imgFries := "https://upload.wikimedia.org/wikipedia/commons/8/83/French_Fries.JPG"
	imgTshirt := "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/39/Black_t-shirt_from_Dirty_Coast.jpg/1280px-Black_t-shirt_from_Dirty_Coast.jpg"
	imgTotebag := "https://upload.wikimedia.org/wikipedia/commons/8/89/Totebag.jpg"
	imgTumbler := "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fc/Thermos.JPG/1280px-Thermos.JPG"
	imgPizzaCombo := "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80"

	products := []struct {
		ID, VendorID string
		BoothID      *string
		Name, SKU, Cat, Desc, Img, Status string
		Price, Cost                       float64
		Stock, MinStock                   int
	}{
		// Booth 1 (RamaiFest - Kopi & Food) -> Ready for Cashier CSH-RMK001!
		{"prd10000-0000-0000-0000-000000000001", vendor1ID, &booth1ID, "Es Kopi Susu Aren Signature", "KOP-001", model.ProductCategoryBeverage, "Espresso house blend dengan susu segar dan gula aren organik.", imgCoffee, model.ProductStatusActive, 25000, 11000, 85, 10},
		{"prd10000-0000-0000-0000-000000000002", vendor1ID, &booth1ID, "Iced Matcha Ceremonial Latte", "MTC-002", model.ProductCategoryBeverage, "Matcha Uji premium dengan creamy milk dingin.", imgMatcha, model.ProductStatusActive, 32000, 15000, 48, 8},
		{"prd10000-0000-0000-0000-000000000003", vendor1ID, &booth1ID, "Double Wagyu Smash Burger", "BRG-003", model.ProductCategoryFood, "Patty wagyu ganda, cheddar leleh, dan saus truffle di brioche bun.", imgBurger, model.ProductStatusActive, 58000, 29000, 36, 6},
		{"prd10000-0000-0000-0000-000000000004", vendor1ID, &booth1ID, "Shoyu Truffle Ramen Bowl", "RMN-004", model.ProductCategoryFood, "Kaldu ayam gurih dengan chashu ayam & minyak truffle (Stok Menipis).", imgRamen, model.ProductStatusActive, 52000, 25000, 4, 5}, // LOW_STOCK
		{"prd10000-0000-0000-0000-000000000005", vendor1ID, &booth1ID, "Dimsum Mentai Platter (6 pcs)", "DMS-005", model.ProductCategorySnack, "Dimsum ayam udang hangat dengan torch saus mentai (Stok Menipis).", imgDimsum, model.ProductStatusActive, 35000, 17000, 3, 5}, // LOW_STOCK
		{"prd10000-0000-0000-0000-000000000006", vendor1ID, &booth1ID, "Kaos Oversize RamaiFest Edition", "TSH-006", model.ProductCategoryMerchandise, "Kaos katun combed 24s edisi resmi festival.", imgTshirt, model.ProductStatusActive, 149000, 75000, 40, 5},

		// Booth 2 (Culinary Week) -> Ready for Cashier CSH-RMK002!
		{"prd10000-0000-0000-0000-000000000007", vendor1ID, &booth2ID, "Cold Brew Oat Latte", "CBW-007", model.ProductCategoryBeverage, "Cold brew 18 jam dengan oat milk creamy.", imgColdBrew, model.ProductStatusActive, 34000, 16000, 42, 8},
		{"prd10000-0000-0000-0000-000000000008", vendor1ID, &booth2ID, "Crispy Truffle Fries Box", "FRS-008", model.ProductCategorySnack, "Kentang goreng renyah dengan taburan parmesan & truffle.", imgFries, model.ProductStatusActive, 28000, 12000, 60, 10},
		{"prd10000-0000-0000-0000-000000000009", vendor1ID, &booth2ID, "Totebag Kanvas Nusantara", "TBG-009", model.ProductCategoryMerchandise, "Totebag kanvas tebal edisi terbatas (Stok Habis).", imgTotebag, model.ProductStatusOutOfStock, 75000, 35000, 0, 5}, // OUT_OF_STOCK

		// Central Warehouse (booth_id = NULL) -> populates Gudang Pusat Vendor!
		{"prd10000-0000-0000-0000-000000000010", vendor1ID, nil, "Tumbler Insulated Matte 500ml", "TMB-010", model.ProductCategoryOther, "Tumbler stainless tahan panas/dingin 12 jam (Stok Gudang Pusat).", imgTumbler, model.ProductStatusActive, 165000, 80000, 25, 5},
		{"prd10000-0000-0000-0000-000000000011", vendor1ID, nil, "Paket Pizza Artisanal & Kopi", "BND-011", model.ProductCategoryFood, "Paket bundling hemat pizza wood-fired + es kopi susu (Stok Gudang Pusat).", imgPizzaCombo, model.ProductStatusActive, 89000, 42000, 30, 5},
	}
	for _, p := range products {
		db.Exec(`INSERT INTO products (id, vendor_id, booth_id, name, sku, category, description, price, cost_price, stock, min_stock_alert, image_url, status, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
			ON DUPLICATE KEY UPDATE booth_id=VALUES(booth_id), name=VALUES(name), category=VALUES(category), description=VALUES(description), price=VALUES(price), cost_price=VALUES(cost_price), stock=VALUES(stock), min_stock_alert=VALUES(min_stock_alert), image_url=VALUES(image_url), status=VALUES(status), updated_at=NOW()`,
			p.ID, p.VendorID, p.BoothID, p.Name, p.SKU, p.Cat, p.Desc, p.Price, p.Cost, p.Stock, p.MinStock, p.Img, p.Status)
	}

	// ============================================================
	// 15. CASHIERS & CASHIER ASSIGNMENTS (ACTIVE, UNASSIGNED, INACTIVE)
	// ============================================================
	csh1ID := "c1000000-0000-0000-0000-000000000001"
	csh2ID := "c1000000-0000-0000-0000-000000000002"
	csh3ID := "c1000000-0000-0000-0000-000000000003"
	csh4ID := "c1000000-0000-0000-0000-000000000004"

	cashiers := []struct {
		ID, VendorID, UserID, Code, Phone, Status string
	}{
		{csh1ID, vendor1ID, cashier1UID, "CSH-RMK001", "081234567894", "ACTIVE"},
		{csh2ID, vendor1ID, cashier2UID, "CSH-RMK002", "081255551111", "ACTIVE"},
		{csh3ID, vendor1ID, cashier3UID, "CSH-RMK003", "081255552222", "ACTIVE"},
		{csh4ID, vendor1ID, cashier4UID, "CSH-RMK004", "081255553333", "INACTIVE"},
	}
	for _, c := range cashiers {
		db.Exec(`INSERT INTO cashiers (id, vendor_id, user_id, cashier_code, login_code_hash, phone, status, deleted_at, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, NULL, NOW(), NOW())
			ON DUPLICATE KEY UPDATE vendor_id=VALUES(vendor_id), cashier_code=VALUES(cashier_code), login_code_hash=VALUES(login_code_hash), status=VALUES(status), deleted_at=NULL, updated_at=NOW()`,
			c.ID, c.VendorID, c.UserID, c.Code, pwHash, c.Phone, c.Status)
	}

	// Assignments: CSH-RMK001 -> Booth 1 (ACTIVE), CSH-RMK002 -> Booth 2 (ACTIVE), CSH-RMK003 -> Ended history (unassigned)
	db.Exec(`INSERT INTO cashier_assignments (id, cashier_id, booth_id, start_at, end_at, status, created_at, updated_at)
		VALUES ('ca100000-0000-0000-0000-000000000001', ?, ?, DATE_SUB(NOW(), INTERVAL 4 HOUR), NULL, 'ACTIVE', NOW(), NOW())
		ON DUPLICATE KEY UPDATE booth_id=VALUES(booth_id), status='ACTIVE', end_at=NULL, updated_at=NOW()`, csh1ID, booth1ID)
	db.Exec(`INSERT INTO cashier_assignments (id, cashier_id, booth_id, start_at, end_at, status, created_at, updated_at)
		VALUES ('ca100000-0000-0000-0000-000000000002', ?, ?, DATE_SUB(NOW(), INTERVAL 3 HOUR), NULL, 'ACTIVE', NOW(), NOW())
		ON DUPLICATE KEY UPDATE booth_id=VALUES(booth_id), status='ACTIVE', end_at=NULL, updated_at=NOW()`, csh2ID, booth2ID)
	db.Exec(`INSERT INTO cashier_assignments (id, cashier_id, booth_id, start_at, end_at, status, created_at, updated_at)
		VALUES ('ca100000-0000-0000-0000-000000000003', ?, ?, DATE_SUB(NOW(), INTERVAL 2 DAY), DATE_SUB(NOW(), INTERVAL 1 DAY), 'ENDED', NOW(), NOW())
		ON DUPLICATE KEY UPDATE status='ENDED', updated_at=NOW()`, csh3ID, booth1ID)

	// ============================================================
	// 16. POS ORDERS (TODAY, YESTERDAY, COMPLETED, PENDING MIDTRANS, CANCELLED, EXPIRED)
	// ============================================================
	todayMorning := time.Date(now.Year(), now.Month(), now.Day(), 9, 15, 0, 0, now.Location())
	if todayMorning.After(now) {
		todayMorning = now.Add(-30 * time.Minute)
	}
	yesterday := now.AddDate(0, 0, -1)

	posOrders := []struct {
		ID, Num, Ref, VendorID, BoothID, CashierID, Status, PayMethod string
		Total                                                         float64
		SnapTok, PayURL                                               *string
		Created, Expires                                              time.Time
		Confirmed                                                     *time.Time
	}{
		{"pos10000-0000-0000-0000-000000000001", "TXN-261218-POS001", "RAMAI-POS-DEMO0001", vendor1ID, booth1ID, csh1ID, model.PosOrderStatusCompleted, "QRIS", 108000, strPtr("mock-snap-RAMAI-POS-DEMO0001"), strPtr("https://app.sandbox.midtrans.com/snap/v2/vtweb/mock-snap-RAMAI-POS-DEMO0001"), todayMorning, todayMorning.Add(15 * time.Minute), timePtr(todayMorning.Add(2 * time.Minute))},
		{"pos10000-0000-0000-0000-000000000002", "TXN-261218-POS002", "RAMAI-POS-DEMO0002", vendor1ID, booth1ID, csh1ID, model.PosOrderStatusCompleted, "CASH", 67000, nil, nil, now.Add(-20 * time.Minute), now.Add(-5 * time.Minute), timePtr(now.Add(-19 * time.Minute))},
		{"pos10000-0000-0000-0000-000000000003", "TXN-261218-POS003", "RAMAI-POS-DEMO0003", vendor1ID, booth1ID, csh1ID, model.PosOrderStatusPendingConfirmation, "MIDTRANS", 149000, strPtr("mock-snap-RAMAI-POS-DEMO0003"), strPtr("https://app.sandbox.midtrans.com/snap/v2/vtweb/mock-snap-RAMAI-POS-DEMO0003"), now.Add(-5 * time.Minute), now.Add(25 * time.Minute), nil},
		{"pos10000-0000-0000-0000-000000000004", "TXN-261217-POS004", "RAMAI-POS-DEMO0004", vendor1ID, booth1ID, csh1ID, model.PosOrderStatusCompleted, "VIRTUAL_ACCOUNT", 116000, strPtr("mock-snap-RAMAI-POS-DEMO0004"), strPtr("https://app.sandbox.midtrans.com/snap/v2/vtweb/mock-snap-RAMAI-POS-DEMO0004"), yesterday, yesterday.Add(15 * time.Minute), timePtr(yesterday.Add(3 * time.Minute))},
		{"pos10000-0000-0000-0000-000000000005", "TXN-261217-POS005", "RAMAI-POS-DEMO0005", vendor1ID, booth1ID, csh1ID, model.PosOrderStatusCancelled, "MIDTRANS", 52000, nil, nil, yesterday.Add(-2 * time.Hour), yesterday.Add(-1 * time.Hour), nil},
		{"pos10000-0000-0000-0000-000000000006", "TXN-261218-POS006", "RAMAI-POS-DEMO0006", vendor1ID, booth2ID, csh2ID, model.PosOrderStatusCompleted, "QRIS", 62000, strPtr("mock-snap-RAMAI-POS-DEMO0006"), strPtr("https://app.sandbox.midtrans.com/snap/v2/vtweb/mock-snap-RAMAI-POS-DEMO0006"), todayMorning, todayMorning.Add(15 * time.Minute), timePtr(todayMorning.Add(1 * time.Minute))},
	}
	for _, po := range posOrders {
		db.Exec(`INSERT INTO pos_orders (id, order_number, payment_reference, vendor_id, booth_id, cashier_id, status, subtotal, discount_amount, tax_amount, total_amount, payment_method, snap_token, payment_url, expires_at, confirmed_at, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?, ?, ?, ?)
			ON DUPLICATE KEY UPDATE status=VALUES(status), total_amount=VALUES(total_amount), payment_method=VALUES(payment_method), snap_token=VALUES(snap_token), payment_url=VALUES(payment_url), expires_at=VALUES(expires_at), confirmed_at=VALUES(confirmed_at), updated_at=NOW()`,
			po.ID, po.Num, po.Ref, po.VendorID, po.BoothID, po.CashierID, po.Status, po.Total, po.Total, po.PayMethod, po.SnapTok, po.PayURL, po.Expires, po.Confirmed, po.Created, po.Created)
	}

	posItems := []struct {
		ID, OrderID, ProdID, Name string
		Price                     float64
		Qty                       int
		Sub                       float64
	}{
		{"poi10000-0000-0000-0000-000000000001", "pos10000-0000-0000-0000-000000000001", "prd10000-0000-0000-0000-000000000001", "Es Kopi Susu Aren Signature", 25000, 2, 50000},
		{"poi10000-0000-0000-0000-000000000002", "pos10000-0000-0000-0000-000000000001", "prd10000-0000-0000-0000-000000000003", "Double Wagyu Smash Burger", 58000, 1, 58000},
		{"poi10000-0000-0000-0000-000000000003", "pos10000-0000-0000-0000-000000000002", "prd10000-0000-0000-0000-000000000002", "Iced Matcha Ceremonial Latte", 32000, 1, 32000},
		{"poi10000-0000-0000-0000-000000000004", "pos10000-0000-0000-0000-000000000002", "prd10000-0000-0000-0000-000000000005", "Dimsum Mentai Platter (6 pcs)", 35000, 1, 35000},
		{"poi10000-0000-0000-0000-000000000005", "pos10000-0000-0000-0000-000000000003", "prd10000-0000-0000-0000-000000000006", "Kaos Oversize RamaiFest Edition", 149000, 1, 149000},
		{"poi10000-0000-0000-0000-000000000006", "pos10000-0000-0000-0000-000000000004", "prd10000-0000-0000-0000-000000000003", "Double Wagyu Smash Burger", 58000, 2, 116000},
		{"poi10000-0000-0000-0000-000000000007", "pos10000-0000-0000-0000-000000000005", "prd10000-0000-0000-0000-000000000004", "Shoyu Truffle Ramen Bowl", 52000, 1, 52000},
		{"poi10000-0000-0000-0000-000000000008", "pos10000-0000-0000-0000-000000000006", "prd10000-0000-0000-0000-000000000007", "Cold Brew Oat Latte", 34000, 1, 34000},
		{"poi10000-0000-0000-0000-000000000009", "pos10000-0000-0000-0000-000000000006", "prd10000-0000-0000-0000-000000000008", "Crispy Truffle Fries Box", 28000, 1, 28000},
	}
	for _, pi := range posItems {
		db.Exec(`INSERT INTO pos_order_items (id, pos_order_id, product_id, name, price, quantity, subtotal, created_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, NOW())
			ON DUPLICATE KEY UPDATE price=VALUES(price), quantity=VALUES(quantity), subtotal=VALUES(subtotal)`,
			pi.ID, pi.OrderID, pi.ProdID, pi.Name, pi.Price, pi.Qty, pi.Sub)
	}

	// ============================================================
	// 17. WALLETS, WALLET TRANSACTIONS (ADMIN REVENUE, VENDOR, VISITOR), BOOTH TRANSACTIONS, PAYOUTS
	// ============================================================
	// Ensure both earliest SUPER_ADMIN (if any) and admin@ramaikan.com have revenue wallet transactions
	var firstAdminID string
	_ = db.Raw("SELECT id FROM users WHERE role = 'SUPER_ADMIN' AND deleted_at IS NULL ORDER BY created_at ASC LIMIT 1").Scan(&firstAdminID).Error
	adminWalletUserIDs := []string{adminUID}
	if firstAdminID != "" && firstAdminID != adminUID {
		adminWalletUserIDs = append(adminWalletUserIDs, firstAdminID)
	}

	for idx, aUID := range adminWalletUserIDs {
		wID := fmt.Sprintf("wal10000-0000-0000-0000-0000000000%02d", idx+1)
		var existingWID string
		_ = db.Raw("SELECT id FROM wallets WHERE user_id = ? LIMIT 1", aUID).Scan(&existingWID).Error
		if existingWID != "" {
			wID = existingWID
		}
		db.Exec(`INSERT INTO wallets (id, user_id, balance, status, created_at, updated_at)
			VALUES (?, ?, 110500.00, 'ACTIVE', NOW(), NOW())
			ON DUPLICATE KEY UPDATE balance=VALUES(balance), updated_at=NOW()`, wID, aUID)

		revTxs := []struct {
			ID, Type, RefType, RefID, Desc string
			Amount                         float64
		}{
			{fmt.Sprintf("wtx-adm-%d-01", idx), model.TxTypeFee, model.RefTypeOrder, ord1ID, "Biaya Platform 5% Penjualan Tiket RamaiFest 2026 (Organizer)", 31750},
			{fmt.Sprintf("wtx-adm-%d-02", idx), model.TxTypeFee, model.RefTypeOrder, ord2ID, "Biaya Platform 5% Penjualan Tiket Culinary Week (Organizer)", 15000},
			{fmt.Sprintf("wtx-adm-%d-03", idx), model.TxTypeFee, model.RefTypeOrder, ord3ID, "Biaya Platform 5% Penjualan Tiket Summer Kickoff (Organizer)", 15000},
			{fmt.Sprintf("wtx-adm-%d-04", idx), model.TxTypeFee, model.RefTypeBoothTransaction, "bt100000-0000-0000-0000-000000000001", "Bagi Hasil Platform 10% Transaksi Booth A-01 (Vendor Kopi)", 10800},
			{fmt.Sprintf("wtx-adm-%d-05", idx), model.TxTypeFee, model.RefTypeBoothTransaction, "bt100000-0000-0000-0000-000000000002", "Bagi Hasil Platform 10% Transaksi Booth K-05 (Vendor Kopi)", 6200},
			{fmt.Sprintf("wtx-adm-%d-06", idx), model.TxTypeFee, model.RefTypeOrder, ord6ID, "Biaya Platform 5% Penjualan Tiket VIP RamaiFest (Organizer)", 31750},
		}
		for _, tx := range revTxs {
			db.Exec(`INSERT INTO wallet_transactions (id, wallet_id, type, amount, reference_type, reference_id, description, status, created_at, updated_at)
				VALUES (?, ?, ?, ?, ?, ?, ?, 'COMPLETED', NOW(), NOW())
				ON DUPLICATE KEY UPDATE wallet_id=VALUES(wallet_id), amount=VALUES(amount), description=VALUES(description), updated_at=NOW()`,
				tx.ID, wID, tx.Type, tx.Amount, tx.RefType, tx.RefID, tx.Desc)
		}
		db.Exec(`UPDATE wallets SET balance = COALESCE((SELECT SUM(amount) FROM wallet_transactions WHERE wallet_id = ? AND status = 'COMPLETED'), 0), updated_at = NOW() WHERE id = ?`, wID, wID)
	}

	// Visitor, Organizer, Vendor Wallets & Booth Transactions
	walVisitor := "wal20000-0000-0000-0000-000000000001"
	if err := db.Raw("SELECT id FROM wallets WHERE user_id = ? LIMIT 1", visitor1UID).Scan(&walVisitor).Error; err != nil || walVisitor == "" {
		walVisitor = "wal20000-0000-0000-0000-000000000001"
	}
	walVendor := "wal20000-0000-0000-0000-000000000002"
	if err := db.Raw("SELECT id FROM wallets WHERE user_id = ? LIMIT 1", vendor1UID).Scan(&walVendor).Error; err != nil || walVendor == "" {
		walVendor = "wal20000-0000-0000-0000-000000000002"
	}
	walOrg := "wal20000-0000-0000-0000-000000000003"
	if err := db.Raw("SELECT id FROM wallets WHERE user_id = ? LIMIT 1", org1UID).Scan(&walOrg).Error; err != nil || walOrg == "" {
		walOrg = "wal20000-0000-0000-0000-000000000003"
	}

	db.Exec(`INSERT INTO wallets (id, user_id, balance, status, created_at, updated_at) VALUES (?, ?, 750000.00, 'ACTIVE', NOW(), NOW()) ON DUPLICATE KEY UPDATE balance=750000.00`, walVisitor, visitor1UID)
	db.Exec(`INSERT INTO wallets (id, user_id, balance, status, created_at, updated_at) VALUES (?, ?, 353000.00, 'ACTIVE', NOW(), NOW()) ON DUPLICATE KEY UPDATE balance=353000.00`, walVendor, vendor1UID)
	db.Exec(`INSERT INTO wallets (id, user_id, balance, status, created_at, updated_at) VALUES (?, ?, 1870000.00, 'ACTIVE', NOW(), NOW()) ON DUPLICATE KEY UPDATE balance=1870000.00`, walOrg, org1UID)

	btRows := []struct {
		ID, BoothID, WalletID, WTxID, Type, Status, Desc string
		Amount                                           float64
		Created                                          time.Time
	}{
		{"bt100000-0000-0000-0000-000000000001", booth1ID, walVendor, "wtx-vnd-0001", model.BoothTxTypePurchase, model.BoothTxStatusCompleted, "Penjualan POS #TXN-261218-POS001 (QRIS Midtrans)", 108000, todayMorning},
		{"bt100000-0000-0000-0000-000000000002", booth2ID, walVendor, "wtx-vnd-0002", model.BoothTxTypePurchase, model.BoothTxStatusCompleted, "Penjualan POS #TXN-261218-POS006 (QRIS Midtrans)", 62000, todayMorning},
		{"bt100000-0000-0000-0000-000000000003", booth1ID, walVendor, "wtx-vnd-0003", model.BoothTxTypePurchase, model.BoothTxStatusCompleted, "Penjualan POS #TXN-261218-POS002 (Tunai)", 67000, now.Add(-20 * time.Minute)},
		{"bt100000-0000-0000-0000-000000000004", booth1ID, walVendor, "wtx-vnd-0004", model.BoothTxTypePurchase, model.BoothTxStatusCompleted, "Penjualan POS #TXN-261217-POS004 (Virtual Account)", 116000, yesterday},
		{"bt100000-0000-0000-0000-000000000005", booth1ID, walVisitor, "wtx-vnd-0005", model.BoothTxTypeRefund, model.BoothTxStatusCompleted, "Refund Transaksi Booth #TXN-261217-POS005", 52000, yesterday},
	}
	for _, bt := range btRows {
		txType := model.TxTypePayment
		if bt.Type == model.BoothTxTypeRefund {
			txType = model.TxTypeRefund
		}
		db.Exec(`INSERT INTO wallet_transactions (id, wallet_id, type, amount, reference_type, reference_id, description, status, created_at, updated_at)
			VALUES (?, ?, ?, ?, 'BOOTH_TRANSACTION', ?, ?, 'COMPLETED', ?, ?)
			ON DUPLICATE KEY UPDATE amount=VALUES(amount), description=VALUES(description), updated_at=NOW()`,
			bt.WTxID, bt.WalletID, txType, bt.Amount, bt.ID, bt.Desc, bt.Created, bt.Created)
		db.Exec(`INSERT INTO booth_transactions (id, booth_id, wallet_id, wallet_transaction_id, amount, type, status, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
			ON DUPLICATE KEY UPDATE amount=VALUES(amount), type=VALUES(type), status=VALUES(status), updated_at=NOW()`,
			bt.ID, bt.BoothID, bt.WalletID, bt.WTxID, bt.Amount, bt.Type, bt.Status, bt.Created, bt.Created)
	}

	// Event Payouts (PENDING, APPROVED, FAILED)
	payouts := []struct {
		ID, TenantID, OrgID, EventID, Bank, Acc, Status, Notes string
		Amount                                                 float64
		Processed                                              *time.Time
	}{
		{"payo1000-0000-0000-0000-000000000001", org1TenantID, org1ID, ev8ID, "BCA", "8810099221", model.PayoutStatusApproved, "Settlement konser Summer Kickoff selesai ditransfer.", 200000, timePtr(now.AddDate(0, 0, -2))},
		{"payo1000-0000-0000-0000-000000000002", org1TenantID, org1ID, ev1ID, "Mandiri", "124001122334", model.PayoutStatusPending, "Pengajuan pencairan tahap 1 RamaiFest 2026.", 350000, nil},
		{"payo1000-0000-0000-0000-000000000003", org1TenantID, org1ID, ev2ID, "BNI", "0099887766", model.PayoutStatusFailed, "Nomor rekening tujuan perlu verifikasi ulang.", 150000, timePtr(now.AddDate(0, 0, -1))},
	}
	for _, p := range payouts {
		db.Exec(`INSERT INTO event_payouts (id, tenant_id, organizer_id, event_id, amount, destination_bank, destination_account, status, notes, requested_at, processed_at, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 2 DAY), ?, NOW(), NOW())
			ON DUPLICATE KEY UPDATE status=VALUES(status), amount=VALUES(amount), notes=VALUES(notes), processed_at=VALUES(processed_at), updated_at=NOW()`,
			p.ID, p.TenantID, p.OrgID, p.EventID, p.Amount, p.Bank, p.Acc, p.Status, p.Notes, p.Processed)
	}

	// ============================================================
	// 18. AUDIT LOGS (ALL ADMIN FILTER ACTIONS)
	// ============================================================
	audits := []struct {
		ID, Action, EntityType, EntityID, Desc string
		Created                                time.Time
	}{
		{"aud10000-0000-0000-0000-000000000001", "ORGANIZER_CREATED", "ORGANIZER", org1ID, "Akun Organizer 'Soundrenaline & Nusantara Live' dibuat dan diaktifkan dengan paket Enterprise.", now.AddDate(0, 0, -10)},
		{"aud10000-0000-0000-0000-000000000002", "VENDOR_CREATED", "VENDOR", vendor1ID, "Akun Vendor 'Kopi Kenangan & Artisan Booth' didaftarkan di kategori FOOD.", now.AddDate(0, 0, -9)},
		{"aud10000-0000-0000-0000-000000000003", "SUBSCRIPTION_UPDATED", "SUBSCRIPTION", "sub10000-0000-0000-0000-000000000001", "Paket langganan Enterprise Organizer diperpanjang 12 bulan.", now.AddDate(0, 0, -7)},
		{"aud10000-0000-0000-0000-000000000004", "CONTRACT_UPLOADED", "SUBSCRIPTION", "sub10000-0000-0000-0000-000000000001", "Dokumen kontrak kerja sama PDF berhasil diunggah oleh Super Admin.", now.AddDate(0, 0, -6)},
		{"aud10000-0000-0000-0000-000000000005", "EVENT_REVIEWED", "EVENT", ev1ID, "Event 'RamaiFest 2026: Jakarta Music & Night Carnival' lolos checklist kepatuhan & dipublikasikan.", now.AddDate(0, 0, -3)},
		{"aud10000-0000-0000-0000-000000000006", "PROMOTION_REVIEWED", "EVENT", ev1ID, "Materi promosi RamaiFest 2026 disetujui untuk penayangan spotlight.", now.AddDate(0, 0, -2)},
		{"aud10000-0000-0000-0000-000000000007", "PROMOTION_REVIEWED", "EVENT", ev4ID, "Materi promosi Lumina Art Expo ditolak: rasio banner perlu disesuaikan 16:9.", now.AddDate(0, 0, -1)},
	}
	for _, a := range audits {
		db.Exec(`INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, description, created_at)
			VALUES (?, ?, ?, ?, ?, ?, ?)
			ON DUPLICATE KEY UPDATE action=VALUES(action), description=VALUES(description)`,
			a.ID, adminUID, a.Action, a.EntityType, a.EntityID, a.Desc, a.Created)
	}

	fmt.Println("===============================================================")
	fmt.Println("  RAMAIKAN COMPREHENSIVE DEMO DATA SEEDED SUCCESSFULLY!")
	fmt.Println("===============================================================")
	fmt.Println("  Accounts (password: password):")
	fmt.Println("   - SUPER_ADMIN : admin@ramaikan.com")
	fmt.Println("   - ORGANIZER   : organizer@ramaikan.com (+ kreasi.organizer@, komunitas.organizer@, paused.organizer@)")
	fmt.Println("   - VENDOR      : vendor@ramaikan.com (+ burger.vendor@, merch.vendor@, photobooth.vendor@, inactive.vendor@)")
	fmt.Println("   - VISITOR     : visitor@ramaikan.com (+ nadia.visitor@, dimas.visitor@)")
	fmt.Println("   - GATE_STAFF  : staff@ramaikan.com (code: STF-RMK1) (+ STF-RMK2, STF-RMK3)")
	fmt.Println("   - CASHIER     : cashier@ramaikan.com (code: CSH-RMK001) (+ CSH-RMK002, CSH-RMK003)")
	fmt.Println("===============================================================")
}
