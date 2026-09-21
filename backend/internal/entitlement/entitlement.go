package entitlement

import "strings"

// Plan Types
const (
	PlanTypeOrganizer = "ORGANIZER"
	PlanTypeVendor    = "VENDOR"
)

// Plan Tiers
const (
	TierJelata     = "JELATA"
	TierBasic      = "BASIC"
	TierPro        = "PRO"
	TierEnterprise = "ENTERPRISE"
)

// PlanConfig represents the complete entitlement and limit configuration for a subscription tier.
type PlanConfig struct {
	PlanType              string          `json:"planType"`
	Tier                  string          `json:"tier"`
	Name                  string          `json:"name"`
	Tagline               string          `json:"tagline"`
	MonthlyPrice          int64           `json:"monthlyPrice"` // In IDR (Rupiah)
	Duration              string          `json:"duration"`     // "1 Bulan"
	EventLimit            int             `json:"eventLimit"`   // 0 for unlimited / not applicable
	StaffLimit            int             `json:"staffLimit"`
	AttendeeLimit         int             `json:"attendeeLimit"` // Per event attendee quota
	VenueLimit            int             `json:"venueLimit"`
	GateLimit             int             `json:"gateLimit"`
	VendorLimit           int             `json:"vendorLimit"`
	BoothLimit            int             `json:"boothLimit"`
	ProductLimit          int             `json:"productLimit"`
	AllowedBarcodeType    string          `json:"allowedBarcodeType"`
	AllowCustomCategories bool            `json:"allowCustomCategories"`
	AllowedCategories     string          `json:"allowedCategories"`
	Features              []string        `json:"features"`
	FeatureFlags          map[string]bool `json:"featureFlags"`
}

// OrganizerPlans central source of truth for Organizer subscriptions
var OrganizerPlans = map[string]PlanConfig{
	TierJelata: {
		PlanType:              PlanTypeOrganizer,
		Tier:                  TierJelata,
		Name:                  "Jelata",
		Tagline:               "Paket ekonomis untuk pemula, uji coba, dan event mandiri skala ringkas.",
		MonthlyPrice:          99999,
		Duration:              "1 Bulan",
		EventLimit:            1,
		StaffLimit:            2,
		AttendeeLimit:         100, // 100 Tiket / Event
		VenueLimit:            1,
		GateLimit:             1,
		VendorLimit:           1,
		BoothLimit:            0,
		ProductLimit:          0,
		AllowedBarcodeType:    "DYNAMIC",
		AllowCustomCategories: true,
		AllowedCategories:     "",
		Features: []string{
			"1 Event Aktif",
			"100 Tiket per Event",
			"2 Akun Gate Staff",
			"1 Gate & 1 Venue",
			"1 Vendor Terhubung",
			"Dynamic Barcode 30s",
			"Basic Event Management",
		},
		FeatureFlags: map[string]bool{
			"ticketing_qr":      true,
			"gate_checkin":      true,
			"seat_map":          false,
			"waiting_room":      false,
			"cashless":          false,
			"analytics":         false,
			"ai_chatbot":        false,
			"vendor_management": true,
			"custom_domain":     false,
			"api_access":        false,
		},
	},
	TierBasic: {
		PlanType:              PlanTypeOrganizer,
		Tier:                  TierBasic,
		Name:                  "Basic",
		Tagline:               "Pilihan tepat untuk komunitas, panggung independen, dan seminar sedang.",
		MonthlyPrice:          299999,
		Duration:              "1 Bulan",
		EventLimit:            5,
		StaffLimit:            5,
		AttendeeLimit:         500, // 500 Tiket / Event
		VenueLimit:            3,
		GateLimit:             3,
		VendorLimit:           5,
		BoothLimit:            0,
		ProductLimit:          0,
		AllowedBarcodeType:    "DYNAMIC",
		AllowCustomCategories: true,
		AllowedCategories:     "",
		Features: []string{
			"5 Event Aktif",
			"500 Tiket per Event",
			"5 Akun Gate Staff",
			"3 Gate & 3 Venue",
			"5 Vendor Terhubung",
			"Dynamic Barcode 30s",
			"Seat Map Studio",
			"Sistem Cashless RamaiKan",
		},
		FeatureFlags: map[string]bool{
			"ticketing_qr":      true,
			"gate_checkin":      true,
			"seat_map":          true,
			"waiting_room":      false,
			"cashless":          true,
			"analytics":         false,
			"ai_chatbot":        false,
			"vendor_management": true,
			"custom_domain":     false,
			"api_access":        false,
		},
	},
	TierPro: {
		PlanType:              PlanTypeOrganizer,
		Tier:                  TierPro,
		Name:                  "Organizer Pro",
		Tagline:               "Solusi komprehensif festival musik, konser besar, & antrean tiket virtual.",
		MonthlyPrice:          799000,
		Duration:              "1 Bulan",
		EventLimit:            10,
		StaffLimit:            15,
		AttendeeLimit:         2500, // 2.500 Tiket / Event
		VenueLimit:            10,
		GateLimit:             10,
		VendorLimit:           15,
		BoothLimit:            0,
		ProductLimit:          0,
		AllowedBarcodeType:    "DYNAMIC",
		AllowCustomCategories: true,
		AllowedCategories:     "",
		Features: []string{
			"10 Event Aktif",
			"2.500 Tiket per Event",
			"15 Akun Gate Staff",
			"10 Gate & 10 Venue",
			"15 Vendor Terhubung",
			"Dynamic Barcode 30s",
			"Seat Map & Waiting Room Queue",
			"Cashless Wallet Integration",
			"Live Analytics & Traffic",
			"AI Chatbot Assistant",
		},
		FeatureFlags: map[string]bool{
			"ticketing_qr":      true,
			"gate_checkin":      true,
			"seat_map":          true,
			"waiting_room":      true,
			"cashless":          true,
			"analytics":         true,
			"ai_chatbot":        true,
			"vendor_management": true,
			"custom_domain":     false,
			"api_access":        false,
		},
	},
	TierEnterprise: {
		PlanType:              PlanTypeOrganizer,
		Tier:                  TierEnterprise,
		Name:                  "Enterprise",
		Tagline:               "Skala stadion akbar, promotor festival nasional, multi-stage & ribuan pengunjung.",
		MonthlyPrice:          2500000,
		Duration:              "1 Bulan",
		EventLimit:            25,
		StaffLimit:            30,
		AttendeeLimit:         10000, // 10.000 Tiket / Event
		VenueLimit:            20,
		GateLimit:             20,
		VendorLimit:           30,
		BoothLimit:            0,
		ProductLimit:          0,
		AllowedBarcodeType:    "DYNAMIC",
		AllowCustomCategories: true,
		AllowedCategories:     "",
		Features: []string{
			"25 Event Aktif",
			"10.000 Tiket per Event",
			"30 Akun Gate Staff",
			"20 Gate & 20 Venue",
			"30 Vendor Terhubung",
			"Dynamic Barcode 30s",
			"Seat Map & Waiting Room Queue",
			"Cashless & Automated Split Payouts",
			"Advanced Analytics & SLA 99.9%",
			"AI Chatbot Assistant",
			"Dedicated Technical Manager",
		},
		FeatureFlags: map[string]bool{
			"ticketing_qr":      true,
			"gate_checkin":      true,
			"seat_map":          true,
			"waiting_room":      true,
			"cashless":          true,
			"analytics":         true,
			"ai_chatbot":        true,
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
	clean := strings.ToUpper(strings.TrimSpace(currentTier))
	clean = strings.TrimPrefix(clean, "ORGANIZER_")
	clean = strings.TrimPrefix(clean, "OR-")
	switch clean {
	case TierJelata:
		next := TierBasic
		return &next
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
			OrganizerPlans[TierJelata],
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
