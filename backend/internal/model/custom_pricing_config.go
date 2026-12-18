package model

import (
	"encoding/json"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type EventCategoryItem struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	Icon        string `json:"icon"`
	Description string `json:"description"`
}

type CustomPricingConfig struct {
	ID                 string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	BaseMonthlyPrice   float64   `gorm:"type:decimal(15,2);not null;default:50000" json:"baseMonthlyPrice"`
	RatePerEvent       float64   `gorm:"type:decimal(15,2);not null;default:25000" json:"ratePerEvent"`
	RatePerTicketBatch float64   `gorm:"type:decimal(15,2);not null;default:15000" json:"ratePerTicketBatch"`
	TicketBatchSize    int       `gorm:"type:int;not null;default:100" json:"ticketBatchSize"` // Kelipatan tiket (e.g. 100 pax)
	RatePerStaff       float64   `gorm:"type:decimal(15,2);not null;default:10000" json:"ratePerStaff"`
	RatePerGate        float64   `gorm:"type:decimal(15,2);not null;default:15000" json:"ratePerGate"`
	RatePerVendor      float64   `gorm:"type:decimal(15,2);not null;default:10000" json:"ratePerVendor"`
	RatePerVenue       float64   `gorm:"type:decimal(15,2);not null;default:15000" json:"ratePerVenue"`

	// Feature add-on rates (monthly)
	RateSeatMap     float64 `gorm:"type:decimal(15,2);not null;default:50000" json:"rateSeatMap"`
	RateWaitingRoom float64 `gorm:"type:decimal(15,2);not null;default:100000" json:"rateWaitingRoom"`
	RateCashless    float64 `gorm:"type:decimal(15,2);not null;default:50000" json:"rateCashless"`
	RateAnalytics   float64 `gorm:"type:decimal(15,2);not null;default:75000" json:"rateAnalytics"`
	RateAIChatbot   float64 `gorm:"type:decimal(15,2);not null;default:75000" json:"rateAIChatbot"`

	// Stepper Steps & Bounds
	MinEvents   int `gorm:"type:int;not null;default:1" json:"minEvents"`
	MaxEvents   int `gorm:"type:int;not null;default:100" json:"maxEvents"`
	StepEvents  int `gorm:"type:int;not null;default:1" json:"stepEvents"`

	MinTickets  int `gorm:"type:int;not null;default:100" json:"minTickets"`
	MaxTickets  int `gorm:"type:int;not null;default:50000" json:"maxTickets"`
	StepTickets int `gorm:"type:int;not null;default:100" json:"stepTickets"`

	MinStaff    int `gorm:"type:int;not null;default:1" json:"minStaff"`
	MaxStaff    int `gorm:"type:int;not null;default:100" json:"maxStaff"`
	StepStaff   int `gorm:"type:int;not null;default:1" json:"stepStaff"`

	MinGates    int `gorm:"type:int;not null;default:1" json:"minGates"`
	MaxGates    int `gorm:"type:int;not null;default:50" json:"maxGates"`
	StepGates   int `gorm:"type:int;not null;default:1" json:"stepGates"`

	MinVendors  int `gorm:"type:int;not null;default:0" json:"minVendors"`
	MaxVendors  int `gorm:"type:int;not null;default:100" json:"maxVendors"`
	StepVendors int `gorm:"type:int;not null;default:1" json:"stepVendors"`

	MinVenues   int `gorm:"type:int;not null;default:1" json:"minVenues"`
	MaxVenues   int `gorm:"type:int;not null;default:50" json:"maxVenues"`
	StepVenues  int `gorm:"type:int;not null;default:1" json:"stepVenues"`

	// Duration Discounts
	Discount3Months  float64 `gorm:"type:decimal(5,2);not null;default:0.05" json:"discount3Months"`
	Discount6Months  float64 `gorm:"type:decimal(5,2);not null;default:0.15" json:"discount6Months"`
	Discount12Months float64 `gorm:"type:decimal(5,2);not null;default:0.30" json:"discount12Months"`

	// Global Categories (Stored as JSON text)
	CategoriesJSON string `gorm:"type:longtext;not null" json:"categoriesJson"`

	UpdatedAt time.Time `json:"updatedAt"`
}

func (c *CustomPricingConfig) BeforeCreate(tx *gorm.DB) error {
	if c.ID == "" {
		c.ID = uuid.New().String()
	}
	return nil
}

func (c *CustomPricingConfig) GetCategories() []EventCategoryItem {
	if c.CategoriesJSON == "" {
		return DefaultCategories()
	}
	var cats []EventCategoryItem
	if err := json.Unmarshal([]byte(c.CategoriesJSON), &cats); err != nil || len(cats) == 0 {
		return DefaultCategories()
	}
	return cats
}

func DefaultCategories() []EventCategoryItem {
	return []EventCategoryItem{
		{ID: "CONCERT", Name: "Konser & Musik", Icon: "🎵", Description: "Live performance, festival musik, showcase band & pertunjukan orkestra"},
		{ID: "CULINARY", Name: "Kuliner & F&B (Bazaar/Festival)", Icon: "🍔", Description: "Food festival, bazaar kuliner, pasar malam, dan pameran makanan"},
		{ID: "WORKSHOP", Name: "Workshop & Seminar", Icon: "🎓", Description: "Pelatihan praktis, seminar ilmiah, masterclass, dan sharing session"},
		{ID: "EXHIBITION", Name: "Pameran & Ekspo", Icon: "🏛️", Description: "Art expo, pameran dagang, pameran properti/otomotif & pameran kriya"},
		{ID: "SPORTS", Name: "Olahraga & Turnamen", Icon: "🏆", Description: "Kompetisi atletik, e-sports championship, turnamen futsal & marathon"},
		{ID: "FESTIVAL", Name: "Festival & Karnaval", Icon: "🎪", Description: "Parade budaya, karnaval kostum, perayaan tahunan & festival komunitas"},
	}
}

func DefaultCustomPricingConfig() CustomPricingConfig {
	catsBytes, _ := json.Marshal(DefaultCategories())
	return CustomPricingConfig{
		ID:                 "default-pricing-config",
		BaseMonthlyPrice:   50000,
		RatePerEvent:       25000,
		RatePerTicketBatch: 15000,
		TicketBatchSize:    100,
		RatePerStaff:       10000,
		RatePerGate:        15000,
		RatePerVendor:      10000,
		RatePerVenue:       15000,
		RateSeatMap:        50000,
		RateWaitingRoom:    100000,
		RateCashless:       50000,
		RateAnalytics:      75000,
		RateAIChatbot:      75000,
		MinEvents:          1,
		MaxEvents:          100,
		StepEvents:         1,
		MinTickets:         100,
		MaxTickets:         50000,
		StepTickets:        100,
		MinStaff:           1,
		MaxStaff:           100,
		StepStaff:          1,
		MinGates:           1,
		MaxGates:           50,
		StepGates:          1,
		MinVendors:         0,
		MaxVendors:         100,
		StepVendors:        1,
		MinVenues:          1,
		MaxVenues:          50,
		StepVenues:         1,
		Discount3Months:    0.05,
		Discount6Months:    0.15,
		Discount12Months:   0.30,
		CategoriesJSON:     string(catsBytes),
	}
}

func SeedCustomPricingConfig(db *gorm.DB) error {
	var count int64
	db.Model(&CustomPricingConfig{}).Count(&count)
	if count == 0 {
		cfg := DefaultCustomPricingConfig()
		return db.Create(&cfg).Error
	}
	return nil
}
