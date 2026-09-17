package model

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// PlanAccountType defines whether the plan is for Organizer or Vendor
type PlanAccountType string

const (
	PlanAccountTypeOrganizer PlanAccountType = "ORGANIZER"
	PlanAccountTypeVendor    PlanAccountType = "VENDOR"
)

// Plan represents a dynamic subscription plan configured by Super Admin.
type Plan struct {
	ID              string          `gorm:"type:char(36);primaryKey" json:"id"`
	AccountType     PlanAccountType `gorm:"type:varchar(20);not null;index" json:"accountType"` // ORGANIZER or VENDOR
	Code            string          `gorm:"type:varchar(50);not null;uniqueIndex" json:"code"`  // e.g. ORGANIZER_BASIC, VENDOR_PRO
	Name            string          `gorm:"type:varchar(100);not null" json:"name"`
	Tagline         string          `gorm:"type:varchar(255)" json:"tagline"`
	PriceMonthly    float64         `gorm:"type:decimal(15,2);not null;default:0" json:"priceMonthly"`
	DurationMonths  int             `gorm:"type:int;not null;default:1" json:"durationMonths"`
	DiscountPercent float64         `gorm:"type:decimal(5,2);default:0" json:"discountPercent"`

	// Resource Quota Limits (-1 represents Unlimited)
	MaxEvents       int `gorm:"type:int;not null;default:1" json:"maxEvents"`
	MaxPaxPerEvent  int `gorm:"type:int;not null;default:500" json:"maxPaxPerEvent"`
	MaxStaff        int `gorm:"type:int;not null;default:3" json:"maxStaff"`
	MaxVenues       int `gorm:"type:int;not null;default:1" json:"maxVenues"`
	MaxGates        int `gorm:"type:int;not null;default:2" json:"maxGates"`
	MaxVendors      int `gorm:"type:int;not null;default:5" json:"maxVendors"`
	MaxBooths       int `gorm:"type:int;not null;default:1" json:"maxBooths"`
	MaxProducts     int `gorm:"type:int;not null;default:30" json:"maxProducts"`
	StorageGB       int `gorm:"type:int;not null;default:5" json:"storageGb"`

	// Features list stored as JSON string or comma-separated
	Features string `gorm:"type:text" json:"features"`

	// Barcode entitlement: STATIC, DYNAMIC, ALL
	AllowedBarcodeType string `gorm:"type:varchar(20);not null;default:'ALL'" json:"allowedBarcodeType"`

	// Category entitlement: Whether organizer can add custom categories
	AllowCustomCategories bool `gorm:"type:boolean;default:true" json:"allowCustomCategories"`

	// Allowed Event Categories stored as comma-separated string (e.g. CONCERT,CULINARY,WORKSHOP,EXHIBITION,SPORTS)
	AllowedCategories string `gorm:"type:text;default:''" json:"allowedCategories"`

	// UI Badges & Status
	Badge        string `gorm:"type:varchar(50)" json:"badge,omitempty"`
	IsPopular    bool   `gorm:"type:boolean;default:false" json:"isPopular"`
	DisplayOrder int    `gorm:"type:int;default:0" json:"displayOrder"`
	Status       string `gorm:"type:varchar(20);not null;default:'ACTIVE';index" json:"status"` // ACTIVE, INACTIVE

	CreatedAt time.Time      `json:"createdAt"`
	UpdatedAt time.Time      `json:"updatedAt"`
	DeletedAt gorm.DeletedAt `gorm:"index" json:"-"`
}

func (p *Plan) BeforeCreate(tx *gorm.DB) error {
	if p.ID == "" {
		p.ID = uuid.New().String()
	}
	return nil
}

// SeedDefaultPlans seeds the initial default plans if the plans table is empty.
func SeedDefaultPlans(db *gorm.DB) error {
	var count int64
	db.Model(&Plan{}).Count(&count)
	if count > 0 {
		return nil
	}

	defaultPlans := []Plan{
		// ==================== ORGANIZER PLANS ====================
		{
			ID:              uuid.New().String(),
			AccountType:     PlanAccountTypeOrganizer,
			Code:            "ORGANIZER_BASIC",
			Name:            "Organizer Basic",
			Tagline:         "Ideal untuk komunitas, seminar, panggung independen, dan event berkapasitas sedang.",
			PriceMonthly:    299000,
			DurationMonths:  1,
			MaxEvents:       3,
			MaxPaxPerEvent:  500,
			MaxStaff:        3,
			MaxVenues:       2,
			MaxGates:        2,
			MaxVendors:      5,
			MaxBooths:       0,
			MaxProducts:     0,
			StorageGB:          5,
			Features:           "Akses Web Portal Organizer,Ticketing & QR Code,Check-in Staff Mobile App,Cashless Wallet Integration,Laporan Penjualan Dasar",
			AllowedBarcodeType: "STATIC",
			AllowedCategories:  "CONCERT,CULINARY,WORKSHOP,EXHIBITION,SPORTS",
			Badge:              "Mulai Cepat",
			IsPopular:          false,
			DisplayOrder:       1,
			Status:             "ACTIVE",
		},
		{
			ID:                 uuid.New().String(),
			AccountType:        PlanAccountTypeOrganizer,
			Code:               "ORGANIZER_PRO",
			Name:               "Organizer Pro",
			Tagline:            "Solusi lengkap konser festival, bazaar multi-tenant, dan sistem tiket kursi interaktif.",
			PriceMonthly:       799000,
			DurationMonths:     1,
			MaxEvents:          10,
			MaxPaxPerEvent:     3000,
			MaxStaff:           10,
			MaxVenues:          10,
			MaxGates:           10,
			MaxVendors:         50,
			MaxBooths:          0,
			MaxProducts:        0,
			StorageGB:          25,
			Features:           "Seluruh fitur Basic,Advanced Ticketing & Seat Map Builder,Gate Offline SQLite Sync,Ekosistem Vendor & Stan Bazaar,Live Analytics & Traffic Velocity,Prioritas Dukungan 24/7",
			AllowedBarcodeType: "DYNAMIC",
			AllowedCategories:  "CONCERT,CULINARY,WORKSHOP,EXHIBITION,SPORTS",
			Badge:              "Paling Populer",
			IsPopular:          true,
			DisplayOrder:       2,
			Status:             "ACTIVE",
		},
		{
			ID:                 uuid.New().String(),
			AccountType:        PlanAccountTypeOrganizer,
			Code:               "ORGANIZER_ENTERPRISE",
			Name:               "Organizer Enterprise",
			Tagline:            "Skala akbar stadion, promotor festival nasional, multi-stage & multi-day.",
			PriceMonthly:       2500000,
			DurationMonths:     1,
			MaxEvents:          30,
			MaxPaxPerEvent:     10000,
			MaxStaff:           30,
			MaxVenues:          30,
			MaxGates:           30,
			MaxVendors:         200,
			MaxBooths:          0,
			MaxProducts:        0,
			StorageGB:          100,
			Features:           "Seluruh fitur Pro,Kapasitas hingga 10.000 pax per acara,Automated Split Payouts Vendor,Audit Log Staf Lengkap,Custom Domain & REST API Webhook,Dedicated Technical Account Manager",
			AllowedBarcodeType: "ALL",
			AllowedCategories:  "CONCERT,CULINARY,WORKSHOP,EXHIBITION,SPORTS",
			Badge:              "Skala Stadion",
			IsPopular:          false,
			DisplayOrder:       3,
			Status:             "ACTIVE",
		},

		// ==================== VENDOR PLANS ====================
		{
			ID:              uuid.New().String(),
			AccountType:     PlanAccountTypeVendor,
			Code:            "VENDOR_BASIC",
			Name:            "Vendor Starter",
			Tagline:         "Ideal untuk stan kuliner, brand lokal, atau tenant pameran mandiri skala perorangan.",
			PriceMonthly:    99000,
			DurationMonths:  1,
			MaxEvents:       0,
			MaxPaxPerEvent:  0,
			MaxStaff:        2,
			MaxVenues:       0,
			MaxGates:        1,
			MaxVendors:      0,
			MaxBooths:       1,
			MaxProducts:     30,
			StorageGB:          2,
			Features:           "1 Booth Aktif di Event Terdaftar,Aplikasi Kasir POS Android,Katalog 30 Produk,QRIS & Cashless Wallet RamaiKan,Laporan Transaksi Harian",
			AllowedBarcodeType: "ALL",
			Badge:              "Mulai Praktis",
			IsPopular:          false,
			DisplayOrder:       1,
			Status:             "ACTIVE",
		},
		{
			ID:                 uuid.New().String(),
			AccountType:        PlanAccountTypeVendor,
			Code:               "VENDOR_PRO",
			Name:               "Vendor Pro",
			Tagline:            "Solusi terlengkap jaringan F&B, multi-cabang bazaar, dan retail brand festival.",
			PriceMonthly:       249000,
			DurationMonths:     1,
			MaxEvents:          0,
			MaxPaxPerEvent:     0,
			MaxStaff:           5,
			MaxVenues:          0,
			MaxGates:           5,
			MaxVendors:         0,
			MaxBooths:          3,
			MaxProducts:        100,
			StorageGB:          10,
			Features:           "Hingga 3 Booth di berbagai event,5 Akun Kasir POS dengan PIN staf terpisah,Katalog 100 Produk dengan stok SKU,Manajemen Gate Masuk Tenant,Analitik Produk Terlaris & Settlement",
			AllowedBarcodeType: "ALL",
			Badge:              "Paling Diminati Tenant",
			IsPopular:          true,
			DisplayOrder:       2,
			Status:             "ACTIVE",
		},
		{
			ID:                 uuid.New().String(),
			AccountType:        PlanAccountTypeVendor,
			Code:               "VENDOR_ENTERPRISE",
			Name:               "Vendor Enterprise",
			Tagline:            "Dirancang untuk pengelola food court, asosiasi kuliner, dan konglomerasi retail festival.",
			PriceMonthly:       599000,
			DurationMonths:     1,
			MaxEvents:          0,
			MaxPaxPerEvent:     0,
			MaxStaff:           15,
			MaxVenues:          0,
			MaxGates:           15,
			MaxVendors:         0,
			MaxBooths:          10,
			MaxProducts:        300,
			StorageGB:          50,
			Features:           "Hingga 10 Booth di berbagai festival,15 Akun Kasir POS Staf,Katalog 300 Produk SKU,Multi-Bank Settlement Payouts,Audit Trail Transaksi Anti-Fraud,Dedicated Account Manager 24/7",
			AllowedBarcodeType: "ALL",
			Badge:              "Skala Food Court",
			IsPopular:          false,
			DisplayOrder:       3,
			Status:             "ACTIVE",
		},
	}

	return db.Create(&defaultPlans).Error
}
