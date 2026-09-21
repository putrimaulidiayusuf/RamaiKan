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

// SeedDefaultPlans seeds and synchronizes the initial canonical plans in the database.
func SeedDefaultPlans(db *gorm.DB) error {
	defaultPlans := []Plan{
		// ==================== ORGANIZER PLANS ====================
		{
			ID:                 uuid.New().String(),
			AccountType:        PlanAccountTypeOrganizer,
			Code:               "ORGANIZER_JELATA",
			Name:               "Jelata",
			Tagline:            "Paket ekonomis untuk pemula, uji coba, dan event mandiri skala ringkas.",
			PriceMonthly:       99999,
			DurationMonths:     1,
			MaxEvents:          1,
			MaxPaxPerEvent:     100,
			MaxStaff:           2,
			MaxVenues:          1,
			MaxGates:           1,
			MaxVendors:         1,
			MaxBooths:          0,
			MaxProducts:        0,
			StorageGB:          2,
			Features:           "1 Event Aktif,100 Tiket per Event,2 Akun Gate Staff,1 Gate & 1 Venue,1 Vendor Terhubung,Dynamic Barcode 30s,Basic Event Management",
			AllowedBarcodeType: "DYNAMIC",
			AllowedCategories:  "",
			AllowCustomCategories: true,
			Badge:              "Paket Hemat",
			IsPopular:          false,
			DisplayOrder:       1,
			Status:             "ACTIVE",
		},
		{
			ID:                 uuid.New().String(),
			AccountType:        PlanAccountTypeOrganizer,
			Code:               "ORGANIZER_BASIC",
			Name:               "Basic",
			Tagline:            "Pilihan tepat untuk komunitas, panggung independen, dan seminar berkapasitas sedang.",
			PriceMonthly:       299999,
			DurationMonths:     1,
			MaxEvents:          5,
			MaxPaxPerEvent:     500,
			MaxStaff:           5,
			MaxVenues:          3,
			MaxGates:           3,
			MaxVendors:         5,
			MaxBooths:          0,
			MaxProducts:        0,
			StorageGB:          5,
			Features:           "Seluruh fitur Jelata,5 Event Aktif,500 Tiket per Event,5 Akun Gate Staff,3 Gate & 3 Venue,5 Vendor Terhubung,Dynamic Barcode 30s,Seat Map Studio,Sistem Cashless RamaiKan",
			AllowedBarcodeType: "DYNAMIC",
			AllowedCategories:  "",
			AllowCustomCategories: true,
			Badge:              "Mulai Cepat",
			IsPopular:          false,
			DisplayOrder:       2,
			Status:             "ACTIVE",
		},
		{
			ID:                 uuid.New().String(),
			AccountType:        PlanAccountTypeOrganizer,
			Code:               "ORGANIZER_PRO",
			Name:               "Organizer Pro",
			Tagline:            "Solusi komprehensif festival musik, konser besar, & antrean tiket virtual terproteksi.",
			PriceMonthly:       799000,
			DurationMonths:     1,
			MaxEvents:          10,
			MaxPaxPerEvent:     2500,
			MaxStaff:           15,
			MaxVenues:          10,
			MaxGates:           10,
			MaxVendors:         15,
			MaxBooths:          0,
			MaxProducts:        0,
			StorageGB:          25,
			Features:           "Seluruh fitur Basic,10 Event Aktif,2.500 Tiket per Event,15 Akun Gate Staff,10 Gate & 10 Venue,15 Vendor Terhubung,Dynamic Barcode 30s,Seat Map & Waiting Room Queue,Cashless Wallet Integration,Live Analytics & Traffic,AI Chatbot Assistant",
			AllowedBarcodeType: "DYNAMIC",
			AllowedCategories:  "",
			AllowCustomCategories: true,
			Badge:              "Paling Populer",
			IsPopular:          true,
			DisplayOrder:       3,
			Status:             "ACTIVE",
		},
		{
			ID:                 uuid.New().String(),
			AccountType:        PlanAccountTypeOrganizer,
			Code:               "ORGANIZER_ENTERPRISE",
			Name:               "Enterprise",
			Tagline:            "Skala stadion akbar, promotor festival nasional, multi-stage & ribuan pengunjung.",
			PriceMonthly:       2500000,
			DurationMonths:     1,
			MaxEvents:          25,
			MaxPaxPerEvent:     10000,
			MaxStaff:           30,
			MaxVenues:          20,
			MaxGates:           20,
			MaxVendors:         30,
			MaxBooths:          0,
			MaxProducts:        0,
			StorageGB:          100,
			Features:           "Seluruh fitur Pro,25 Event Aktif,10.000 Tiket per Event,30 Akun Gate Staff,20 Gate & 20 Venue,30 Vendor Terhubung,Dynamic Barcode 30s,Seat Map & Waiting Room Queue,Cashless & Automated Split Payouts,Advanced Analytics & SLA 99.9%,AI Chatbot Assistant,Dedicated Technical Manager",
			AllowedBarcodeType: "DYNAMIC",
			AllowedCategories:  "",
			AllowCustomCategories: true,
			Badge:              "Skala Stadion",
			IsPopular:          false,
			DisplayOrder:       4,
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

	for _, p := range defaultPlans {
		var existing Plan
		if err := db.Where("code = ?", p.Code).First(&existing).Error; err != nil {
			db.Create(&p)
		} else {
			db.Model(&existing).Updates(map[string]interface{}{
				"name":                    p.Name,
				"tagline":                 p.Tagline,
				"price_monthly":           p.PriceMonthly,
				"max_events":              p.MaxEvents,
				"max_pax_per_event":       p.MaxPaxPerEvent,
				"max_staff":               p.MaxStaff,
				"max_venues":              p.MaxVenues,
				"max_gates":               p.MaxGates,
				"max_vendors":             p.MaxVendors,
				"features":                p.Features,
				"allowed_barcode_type":    p.AllowedBarcodeType,
				"allowed_categories":      "",
				"allow_custom_categories": true,
				"badge":                   p.Badge,
				"is_popular":              p.IsPopular,
				"display_order":           p.DisplayOrder,
				"status":                  p.Status,
			})
		}
	}

	return nil
}
