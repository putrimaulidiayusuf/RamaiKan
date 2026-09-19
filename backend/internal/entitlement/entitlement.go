package entitlement

import "strings"

// Plan Types
const (
	PlanTypeOrganizer = "ORGANIZER"
	PlanTypeVendor    = "VENDOR"
)

// Plan Tiers
const (
	TierBasic      = "BASIC"
	TierPro        = "PRO"
	TierEnterprise = "ENTERPRISE"
)

// PlanConfig represents the complete entitlement and limit configuration for a subscription tier.
type PlanConfig struct {
	PlanType       string          `json:"planType"`
	Tier           string          `json:"tier"`
	Name           string          `json:"name"`
	Tagline        string          `json:"tagline"`
	MonthlyPrice   int64           `json:"monthlyPrice"` // In IDR (Rupiah)
	Duration       string          `json:"duration"`     // "1 Bulan"
	EventLimit     int             `json:"eventLimit"`   // 0 for unlimited / not applicable
	StaffLimit     int             `json:"staffLimit"`
	AttendeeLimit  int             `json:"attendeeLimit"` // Per event attendee quota
	VenueLimit     int             `json:"venueLimit"`
	GateLimit      int             `json:"gateLimit"`
	BoothLimit     int             `json:"boothLimit"`
	ProductLimit       int             `json:"productLimit"`
	AllowedBarcodeType    string          `json:"allowedBarcodeType"`
	AllowCustomCategories bool            `json:"allowCustomCategories"`
	AllowedCategories     string          `json:"allowedCategories"`
	Features              []string        `json:"features"`
	FeatureFlags          map[string]bool `json:"featureFlags"`
}

// OrganizerPlans central source of truth for Organizer subscriptions
var OrganizerPlans = map[string]PlanConfig{
	TierBasic: {
		PlanType:              PlanTypeOrganizer,
		Tier:                  TierBasic,
		Name:                  "Organizer Basic",
		Tagline:               "Ideal untuk komunitas dan penyelenggara acara mandiri.",
		MonthlyPrice:          299000,
		Duration:              "1 Bulan",
		EventLimit:            3,
		StaffLimit:            3,
		AttendeeLimit:         500, // 500 Peserta / Event
		VenueLimit:            1,
		GateLimit:             2,
		BoothLimit:            0,
		ProductLimit:          0,
		AllowedBarcodeType:    "STATIC",
		AllowCustomCategories: false,
		AllowedCategories:     "CONCERT,WORKSHOP",
		Features: []string{
			"3 Event Aktif",
			"3 Akun Gate Staff",
			"Hingga 500 Peserta per Event",
			"Ticketing & Dynamic QR Code",
			"Check-in Real-time di Gate",
			"Sistem Cashless RamaiKan",
		},
		FeatureFlags: map[string]bool{
			"ticketing_qr":      true,
			"gate_checkin":      true,
			"cashless":          true,
			"advanced_reports":  false,
			"vendor_management": false,
			"custom_domain":     false,
			"api_access":        false,
		},
	},
	TierPro: {
		PlanType:              PlanTypeOrganizer,
		Tier:                  TierPro,
		Name:                  "Organizer Pro",
		Tagline:               "Solusi lengkap ekosistem festival, konser musik, dan pameran.",
		MonthlyPrice:          799000,
		Duration:              "1 Bulan",
		EventLimit:            10,
		StaffLimit:            10,
		AttendeeLimit:         3000, // 3.000 Peserta / Event
		VenueLimit:            3,
		GateLimit:             10,
		BoothLimit:            0,
		ProductLimit:          0,
		AllowedBarcodeType:    "DYNAMIC",
		AllowCustomCategories: true,
		AllowedCategories:     "CONCERT,CULINARY,WORKSHOP,EXHIBITION,SPORTS",
		Features: []string{
			"10 Event Aktif",
			"10 Akun Gate Staff",
			"Hingga 3.000 Peserta per Event",
			"Advanced Ticketing (Seat Map & Multi-tier)",
			"Sistem Cashless RamaiKan Terintegrasi",
			"Analitik Penjualan & Traffic Gate",
			"Vendor & Tenant Management",
		},
		FeatureFlags: map[string]bool{
			"ticketing_qr":      true,
			"gate_checkin":      true,
			"cashless":          true,
			"advanced_reports":  true,
			"vendor_management": true,
			"custom_domain":     false,
			"api_access":        false,
		},
	},
	TierEnterprise: {
		PlanType:              PlanTypeOrganizer,
		Tier:                  TierEnterprise,
		Name:                  "Organizer Enterprise",
		Tagline:               "Skala stadion, promotor festival akbar nasional, & multi-day events.",
		MonthlyPrice:          2500000,
		Duration:              "1 Bulan",
		EventLimit:            30,
		StaffLimit:            30,
		AttendeeLimit:         10000, // 10.000 Peserta / Event
		VenueLimit:            10,
		GateLimit:             30,
		BoothLimit:            0,
		ProductLimit:          0,
		AllowedBarcodeType:    "ALL",
		AllowCustomCategories: true,
		AllowedCategories:     "CONCERT,CULINARY,WORKSHOP,EXHIBITION,SPORTS",
		Features: []string{
			"30 Event Aktif",
			"30 Akun Gate Staff",
			"Hingga 10.000 Peserta per Event",
			"Advanced Check-in & Offline SQLite Sync",
			"Advanced Analytics & Rekonsiliasi Finansial",
			"Custom Domain & Branding Acara",
			"Akses RESTful API & Webhook Integrasi",
		},
		FeatureFlags: map[string]bool{
			"ticketing_qr":      true,
			"gate_checkin":      true,
			"cashless":          true,
			"advanced_reports":  true,
			"vendor_management": true,
			"custom_domain":     true,
			"api_access":        true,
		},
	},
}

// VendorPlans central source of truth for Vendor subscriptions
var VendorPlans = map[string]PlanConfig{
	TierBasic: {
		PlanType:      PlanTypeVendor,
		Tier:          TierBasic,
		Name:          "Vendor Basic",
		Tagline:       "Ideal untuk UMKM dan pedagang tenant mandiri.",
		MonthlyPrice:  99000,
		Duration:      "1 Bulan",
		EventLimit:    0,
		StaffLimit:    2, // 2 Staff / Kasir
		AttendeeLimit: 0,
		VenueLimit:    0,
		GateLimit:     0,
		BoothLimit:    1,  // 1 Booth
		ProductLimit:  30, // 30 Produk
		Features: []string{
			"1 Booth Kasir Aktif",
			"2 Akun Kasir POS Mobile",
			"Katalog Hingga 30 Produk / Menu",
			"Penerimaan Pembayaran Cashless QR",
			"Laporan Transaksi & Penjualan Dasar",
		},
		FeatureFlags: map[string]bool{
			"cashless":         true,
			"basic_report":     true,
			"multi_booth":      false,
			"analytics":        false,
			"settlement_mgmt":  false,
			"custom_reporting": false,
			"api_access":       false,
		},
	},
	TierPro: {
		PlanType:      PlanTypeVendor,
		Tier:          TierPro,
		Name:          "Vendor Pro",
		Tagline:       "Multi-booth untuk brand kuliner, franchise, & merchandise.",
		MonthlyPrice:  249000,
		Duration:      "1 Bulan",
		EventLimit:    0,
		StaffLimit:    5, // 5 Staff / Kasir
		AttendeeLimit: 0,
		VenueLimit:    0,
		GateLimit:     0,
		BoothLimit:    3,   // 3 Booths
		ProductLimit:  100, // 100 Produk
		Features: []string{
			"Hingga 3 Booth Kasir Aktif",
			"5 Akun Kasir POS Mobile",
			"Katalog Hingga 100 Produk / Varian",
			"Multi-Booth Management",
			"Analitik Penjualan & Produk Terlaris",
			"Manajemen Settlement & Payout Dana",
		},
		FeatureFlags: map[string]bool{
			"cashless":         true,
			"basic_report":     true,
			"multi_booth":      true,
			"analytics":        true,
			"settlement_mgmt":  true,
			"custom_reporting": false,
			"api_access":       false,
		},
	},
	TierEnterprise: {
		PlanType:      PlanTypeVendor,
		Tier:          TierEnterprise,
		Name:          "Vendor Enterprise",
		Tagline:       "Waralaba besar, chain store, & merchant skala nasional.",
		MonthlyPrice:  599000,
		Duration:      "1 Bulan",
		EventLimit:    0,
		StaffLimit:    15, // 15 Staff / Kasir
		AttendeeLimit: 0,
		VenueLimit:    0,
		GateLimit:     0,
		BoothLimit:    10,  // 10 Booths
		ProductLimit:  300, // 300 Produk
		Features: []string{
			"Hingga 10 Booth Kasir Aktif",
			"15 Akun Kasir POS Mobile",
			"Katalog Hingga 300 Produk / SKU",
			"Advanced Analytics & Sales Forecasting",
			"Custom Financial & Payout Reports",
			"Akses RESTful API & POS Integrasi",
		},
		FeatureFlags: map[string]bool{
			"cashless":         true,
			"basic_report":     true,
			"multi_booth":      true,
			"analytics":        true,
			"settlement_mgmt":  true,
			"custom_reporting": true,
			"api_access":       true,
		},
	},
}

// GetOrganizerPlan retrieves configuration for an Organizer tier. Defaults to BASIC.
func GetOrganizerPlan(tier string) PlanConfig {
	t := strings.ToUpper(strings.TrimSpace(tier))
	if plan, exists := OrganizerPlans[t]; exists {
		return plan
	}
	t = strings.TrimPrefix(t, "ORGANIZER_")
	t = strings.TrimPrefix(t, "OR-")
	if plan, exists := OrganizerPlans[t]; exists {
		return plan
	}
	return OrganizerPlans[TierBasic]
}

// GetVendorPlan retrieves configuration for a Vendor tier. Defaults to BASIC.
func GetVendorPlan(tier string) PlanConfig {
	t := strings.ToUpper(strings.TrimSpace(tier))
	if plan, exists := VendorPlans[t]; exists {
		return plan
	}
	t = strings.TrimPrefix(t, "VENDOR_")
	t = strings.TrimPrefix(t, "VR-")
	if plan, exists := VendorPlans[t]; exists {
		return plan
	}
	return VendorPlans[TierBasic]
}

// GetNextTier determines the recommended upgrade tier.
func GetNextTier(currentTier string) *string {
	switch currentTier {
	case TierBasic:
		next := TierPro
		return &next
	case TierPro:
		next := TierEnterprise
		return &next
	default:
		return nil
	}
}

// GetAllPlans returns lists of all organizer and vendor plans for public consumption.
func GetAllPlans() map[string][]PlanConfig {
	return map[string][]PlanConfig{
		PlanTypeOrganizer: {
			OrganizerPlans[TierBasic],
			OrganizerPlans[TierPro],
			OrganizerPlans[TierEnterprise],
		},
		PlanTypeVendor: {
			VendorPlans[TierBasic],
			VendorPlans[TierPro],
			VendorPlans[TierEnterprise],
		},
	}
}
