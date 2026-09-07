package model

import "time"

// Product Categories
const (
	ProductCategoryFood        = "FOOD"
	ProductCategoryBeverage    = "BEVERAGE"
	ProductCategorySnack       = "SNACK"
	ProductCategoryMerchandise = "MERCHANDISE"
	ProductCategoryOther       = "OTHER"
)

// Product Statuses
const (
	ProductStatusActive     = "ACTIVE"
	ProductStatusInactive   = "INACTIVE"
	ProductStatusOutOfStock = "OUT_OF_STOCK"
)

// Product represents an item sold by a vendor at their booth.
type Product struct {
	ID            string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	VendorID        string    `gorm:"column:vendor_id;type:varchar(36);not null" json:"vendorId"`
	BoothID         *string   `gorm:"column:booth_id;type:varchar(36)" json:"boothId,omitempty"`
	MasterProductID *string   `gorm:"column:master_product_id;type:varchar(36)" json:"masterProductId,omitempty"`
	Name            string    `gorm:"type:varchar(150);not null" json:"name"`
	SKU           *string   `gorm:"column:sku;type:varchar(50)" json:"sku,omitempty"`
	Category      string    `gorm:"type:varchar(50);default:'FOOD';not null" json:"category"`
	Description   *string   `gorm:"type:text" json:"description,omitempty"`
	Price         float64   `gorm:"type:decimal(12,2);default:0.00;not null" json:"price"`
	CostPrice     *float64  `gorm:"column:cost_price;type:decimal(12,2);default:0.00" json:"costPrice,omitempty"`
	Stock         int       `gorm:"type:int;default:0;not null" json:"stock"`
	MinStockAlert int       `gorm:"column:min_stock_alert;type:int;default:5;not null" json:"minStockAlert"`
	ImageURL      *string   `gorm:"column:image_url;type:varchar(500)" json:"imageUrl,omitempty"`
	Status        string    `gorm:"type:enum('ACTIVE','INACTIVE','OUT_OF_STOCK');default:'ACTIVE';not null" json:"status"`
	CreatedAt     time.Time `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt     time.Time `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`

	Vendor *Vendor `gorm:"foreignKey:VendorID" json:"vendor,omitempty"`
	Booth  *Booth  `gorm:"foreignKey:BoothID" json:"booth,omitempty"`
}
