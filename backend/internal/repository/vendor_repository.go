package repository

import (
	"errors"
	"time"

	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
)

type VendorRepository interface {
	CreateVendor(vendor *model.Vendor) error
	UpdateVendor(vendor *model.Vendor) error
	FindVendorByID(id string) (*model.Vendor, error)
	FindVendorByOwnerID(ownerID string) (*model.Vendor, error)
	FindVendorsByTenantID(tenantID string) ([]model.Vendor, error)
	FindVendorsByOrganizerID(organizerID string) ([]model.Vendor, error)
	DeleteVendor(id string) error
	FindBoothByID(id string) (*model.Booth, error)
	CreateBoothTransaction(tx *model.BoothTransaction) error
	UpdateBoothTransaction(tx *model.BoothTransaction) error
	FindBoothTransactionByID(id string) (*model.BoothTransaction, error)
	ListBoothTransactions(boothIDs []string, page, limit int) ([]model.BoothTransaction, int64, error)
	FindBoothsByVendorID(vendorID string) ([]model.Booth, error)

	// EventVendor participation & Booth assignment
	CreateEventVendor(ev *model.EventVendor) error
	UpdateEventVendor(ev *model.EventVendor) error
	FindEventVendorByID(id string) (*model.EventVendor, error)
	FindEventVendorByEventAndVendor(eventID, vendorID string) (*model.EventVendor, error)
	ListEventVendorsByEventID(eventID string, status string) ([]model.EventVendor, error)
	ListEventVendorsByVendorID(vendorID string, evType string) ([]model.EventVendor, error)
	CreateBooth(booth *model.Booth) error
	UpdateBooth(booth *model.Booth) error
	DeleteBooth(id string) error
	FindBoothsByEventID(eventID string) ([]model.Booth, error)
	FindBoothsWithEventByVendorID(vendorID string) ([]model.Booth, error)
	GetVendorOverviewMetrics(boothIDs []string) (todaySales float64, totalTx int64, successTx int64, refundTx int64, err error)
	SearchVendorsInTenant(tenantID string, query string) ([]model.Vendor, error)
	ListPublishedEventsInTenant(tenantID string) ([]model.Event, error)
	CreateVendorGate(gate *model.Gate) error
	FindGatesByVendorID(vendorID string) ([]model.Gate, error)
	FindGatesByEventID(eventID string) ([]model.Gate, error)
	FindGateByID(id string) (*model.Gate, error)
	FindEventByID(id string) (*model.Event, error)
	DeleteGate(id string) error

	// Product & Stock Management
	CreateProduct(product *model.Product) error
	FindProductByID(id string) (*model.Product, error)
	FindProductsByVendorID(vendorID string, category, status string) ([]model.Product, error)
	UpdateProduct(product *model.Product) error
	DeleteProduct(id string) error
	AdjustProductStock(productID string, adjustment int) error
}

type vendorRepository struct {
	db *gorm.DB
}

func NewVendorRepository(db *gorm.DB) VendorRepository {
	return &vendorRepository{db: db}
}

func (r *vendorRepository) CreateVendor(vendor *model.Vendor) error {
	return r.db.Create(vendor).Error
}

func (r *vendorRepository) UpdateVendor(vendor *model.Vendor) error {
	return r.db.Save(vendor).Error
}

func (r *vendorRepository) FindVendorsByOrganizerID(organizerID string) ([]model.Vendor, error) {
	// Auto sync any active VENDOR users without a Vendor record so they are always discoverable
	var vendorUsers []model.User
	if err := r.db.Where("role = ? AND status = ? AND deleted_at IS NULL", model.RoleVendor, model.StatusActive).Find(&vendorUsers).Error; err == nil {
		now := time.Now()
		for _, u := range vendorUsers {
			var count int64
			r.db.Model(&model.Vendor{}).Where("owner_id = ?", u.ID).Count(&count)
			if count == 0 {
				tid := "system"
				if u.TenantID != nil && *u.TenantID != "" {
					tid = *u.TenantID
				}
				_ = r.db.Create(&model.Vendor{
					ID:        uuid.New().String(),
					TenantID:  tid,
					OwnerID:   &u.ID,
					Name:      u.Name + " Store",
					Phone:     u.Phone,
					Email:     &u.Email,
					Type:      model.VendorTypeFood,
					Status:    model.VendorStatusActive,
					CreatedAt: now,
					UpdatedAt: now,
				}).Error
			}
		}
	}

	var vendors []model.Vendor
	err := r.db.Preload("Owner").
		Joins("LEFT JOIN users ON users.id = vendors.owner_id").
		Where("vendors.status = ? AND (users.deleted_at IS NULL OR vendors.owner_id IS NULL)", model.VendorStatusActive).
		Order("vendors.name ASC, vendors.created_at DESC").
		Find(&vendors).Error
	return vendors, err
}

func (r *vendorRepository) DeleteVendor(id string) error {
	return r.db.Where("id = ?", id).Delete(&model.Vendor{}).Error
}

func (r *vendorRepository) FindVendorByID(id string) (*model.Vendor, error) {
	var vendor model.Vendor
	err := r.db.Where("id = ?", id).First(&vendor).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &vendor, nil
}

func (r *vendorRepository) FindVendorByOwnerID(ownerID string) (*model.Vendor, error) {
	var vendor model.Vendor
	err := r.db.Where("owner_id = ?", ownerID).Order("created_at DESC").First(&vendor).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			var user model.User
			if uErr := r.db.Where("id = ?", ownerID).First(&user).Error; uErr == nil {
				// 1. Try matching by email
				if vErr := r.db.Where("email = ?", user.Email).First(&vendor).Error; vErr == nil {
					_ = r.db.Model(&model.Vendor{}).Where("id = ?", vendor.ID).Update("owner_id", ownerID).Error
					vendor.OwnerID = &ownerID
					return &vendor, nil
				}
				// 2. If user is VENDOR role, auto-provision default vendor record so product/booth management succeeds
				tenantID := ""
				if user.TenantID != nil && *user.TenantID != "" {
					tenantID = *user.TenantID
				} else {
					var tenant model.Tenant
					if tErr := r.db.Order("created_at ASC").First(&tenant).Error; tErr == nil {
						tenantID = tenant.ID
					}
				}
				// Scope organizer lookup by user's tenant_id to prevent cross-tenant phantom vendors
				var org model.Organizer
				if tenantID != "" {
					_ = r.db.Where("tenant_id = ?", tenantID).Order("created_at ASC").First(&org)
				} else {
					_ = r.db.Order("created_at ASC").First(&org)
				}

				newVendor := model.Vendor{
					ID:          ownerID,
					TenantID:    tenantID,
					OrganizerID: org.ID,
					OwnerID:     &ownerID,
					Name:        user.Name + " Merchant Store",
					Type:        model.VendorTypeFood,
					Phone:       user.Phone,
					Email:       &user.Email,
					Status:      model.VendorStatusActive,
					CreatedAt:   time.Now(),
					UpdatedAt:   time.Now(),
				}
				if cErr := r.db.Create(&newVendor).Error; cErr == nil {
					return &newVendor, nil
				}
			}
			return nil, nil
		}
		return nil, err
	}
	return &vendor, nil
}

func (r *vendorRepository) FindBoothByID(id string) (*model.Booth, error) {
	var booth model.Booth
	err := r.db.Where("id = ?", id).First(&booth).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &booth, nil
}

func (r *vendorRepository) CreateBoothTransaction(tx *model.BoothTransaction) error {
	return r.db.Create(tx).Error
}

func (r *vendorRepository) UpdateBoothTransaction(tx *model.BoothTransaction) error {
	return r.db.Save(tx).Error
}

func (r *vendorRepository) FindBoothTransactionByID(id string) (*model.BoothTransaction, error) {
	var tx model.BoothTransaction
	err := r.db.Where("id = ?", id).First(&tx).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &tx, nil
}

func (r *vendorRepository) ListBoothTransactions(boothIDs []string, page, limit int) ([]model.BoothTransaction, int64, error) {
	var txs []model.BoothTransaction
	var total int64

	if len(boothIDs) == 0 {
		return txs, 0, nil
	}

	db := r.db.Model(&model.BoothTransaction{}).Where("booth_id IN ?", boothIDs)
	if err := db.Count(&total).Error; err != nil {
		return nil, 0, err
	}

	offset := (page - 1) * limit
	err := db.Order("created_at desc").Offset(offset).Limit(limit).Find(&txs).Error
	return txs, total, err
}

func (r *vendorRepository) FindBoothsByVendorID(vendorID string) ([]model.Booth, error) {
	var booths []model.Booth
	err := r.db.Where("vendor_id = ?", vendorID).Find(&booths).Error
	return booths, err
}

func (r *vendorRepository) FindVendorsByTenantID(tenantID string) ([]model.Vendor, error) {
	var vendors []model.Vendor
	err := r.db.Where("tenant_id = ? AND status = ?", tenantID, model.VendorStatusActive).Find(&vendors).Error
	return vendors, err
}

func (r *vendorRepository) CreateEventVendor(ev *model.EventVendor) error {
	return r.db.Create(ev).Error
}

func (r *vendorRepository) UpdateEventVendor(ev *model.EventVendor) error {
	return r.db.Save(ev).Error
}

func (r *vendorRepository) FindEventVendorByID(id string) (*model.EventVendor, error) {
	var ev model.EventVendor
	err := r.db.Preload("Event").Preload("Event.Venue").Preload("Event.Organizer").Preload("Event.Organizer.User").Preload("Vendor").Preload("Vendor.Owner").Preload("Booth").Where("id = ?", id).First(&ev).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &ev, nil
}

func (r *vendorRepository) FindEventVendorByEventAndVendor(eventID, vendorID string) (*model.EventVendor, error) {
	var ev model.EventVendor
	err := r.db.Preload("Event").Preload("Event.Venue").Preload("Event.Organizer").Preload("Event.Organizer.User").Preload("Vendor").Preload("Vendor.Owner").Preload("Booth").Where("event_id = ? AND vendor_id = ?", eventID, vendorID).First(&ev).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &ev, nil
}

func (r *vendorRepository) ListEventVendorsByEventID(eventID string, status string) ([]model.EventVendor, error) {
	// Sync booth_id to any approved event_vendors record if booth was assigned
	var unlinkedBooths []model.Booth
	_ = r.db.Where("event_id = ?", eventID).Find(&unlinkedBooths).Error
	for _, b := range unlinkedBooths {
		_ = r.db.Model(&model.EventVendor{}).
			Where("event_id = ? AND vendor_id = ? AND status = ? AND (booth_id IS NULL OR booth_id = '')", eventID, b.VendorID, model.EventVendorStatusApproved).
			Update("booth_id", b.ID).Error
	}

	var list []model.EventVendor
	query := r.db.Preload("Vendor").Preload("Vendor.Owner").Preload("Booth").Where("event_id = ?", eventID)
	if status != "" {
		query = query.Where("status = ?", status)
	}
	err := query.Order("requested_at DESC").Find(&list).Error
	return list, err
}

func (r *vendorRepository) ListEventVendorsByVendorID(vendorID string, evType string) ([]model.EventVendor, error) {
	var list []model.EventVendor
	query := r.db.Preload("Event").Preload("Event.Venue").Preload("Event.Organizer").Preload("Event.Organizer.User").Preload("Booth").Where("vendor_id = ?", vendorID)
	if evType != "" {
		query = query.Where("type = ?", evType)
	}
	err := query.Order("requested_at DESC").Find(&list).Error
	return list, err
}

func (r *vendorRepository) CreateBooth(booth *model.Booth) error {
	return r.db.Create(booth).Error
}

func (r *vendorRepository) UpdateBooth(booth *model.Booth) error {
	return r.db.Save(booth).Error
}

func (r *vendorRepository) DeleteBooth(id string) error {
	return r.db.Where("id = ?", id).Delete(&model.Booth{}).Error
}

func (r *vendorRepository) FindBoothsByEventID(eventID string) ([]model.Booth, error) {
	var booths []model.Booth
	err := r.db.Where("event_id = ?", eventID).Order("created_at ASC").Find(&booths).Error
	return booths, err
}

func (r *vendorRepository) FindBoothsWithEventByVendorID(vendorID string) ([]model.Booth, error) {
	var booths []model.Booth
	err := r.db.Preload("Event").Preload("Gate").Where("vendor_id = ?", vendorID).Order("created_at DESC").Find(&booths).Error
	return booths, err
}

func (r *vendorRepository) GetVendorOverviewMetrics(boothIDs []string) (todaySales float64, totalTx int64, successTx int64, refundTx int64, err error) {
	if len(boothIDs) == 0 {
		return 0, 0, 0, 0, nil
	}

	// 1. Total Transactions
	if err := r.db.Model(&model.BoothTransaction{}).Where("booth_id IN ?", boothIDs).Count(&totalTx).Error; err != nil {
		return 0, 0, 0, 0, err
	}

	// 2. Successful Transactions
	if err := r.db.Model(&model.BoothTransaction{}).Where("booth_id IN ? AND status = ? AND type = ?", boothIDs, model.BoothTxStatusCompleted, model.BoothTxTypePurchase).Count(&successTx).Error; err != nil {
		return 0, 0, 0, 0, err
	}

	// 3. Refunded Transactions
	if err := r.db.Model(&model.BoothTransaction{}).Where("booth_id IN ? AND (type = ? OR status = ?)", boothIDs, model.BoothTxTypeRefund, model.BoothTxStatusCancelled).Count(&refundTx).Error; err != nil {
		return 0, 0, 0, 0, err
	}

	// 4. Today's Sales
	now := time.Now()
	startOfToday := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
	var sumResult struct {
		Total float64
	}
	r.db.Model(&model.BoothTransaction{}).
		Select("COALESCE(SUM(amount), 0) as total").
		Where("booth_id IN ? AND status = ? AND type = ? AND created_at >= ?", boothIDs, model.BoothTxStatusCompleted, model.BoothTxTypePurchase, startOfToday).
		Scan(&sumResult)
	todaySales = sumResult.Total

	return todaySales, totalTx, successTx, refundTx, nil
}

func (r *vendorRepository) SearchVendorsInTenant(tenantID string, search string) ([]model.Vendor, error) {
	// Auto sync any active VENDOR users without a Vendor record so they are always discoverable
	var vendorUsers []model.User
	if err := r.db.Where("role = ? AND status = ? AND deleted_at IS NULL", model.RoleVendor, model.StatusActive).Find(&vendorUsers).Error; err == nil {
		now := time.Now()
		for _, u := range vendorUsers {
			var count int64
			r.db.Model(&model.Vendor{}).Where("owner_id = ?", u.ID).Count(&count)
			if count == 0 {
				tid := tenantID
				if u.TenantID != nil && *u.TenantID != "" {
					tid = *u.TenantID
				}
				_ = r.db.Create(&model.Vendor{
					ID:        uuid.New().String(),
					TenantID:  tid,
					OwnerID:   &u.ID,
					Name:      u.Name + " Store",
					Phone:     u.Phone,
					Email:     &u.Email,
					Type:      model.VendorTypeFood,
					Status:    model.VendorStatusActive,
					CreatedAt: now,
					UpdatedAt: now,
				}).Error
			}
		}
	}

	var vendors []model.Vendor
	dbQuery := r.db.Model(&model.Vendor{}).
		Preload("Owner").
		Joins("LEFT JOIN users ON users.id = vendors.owner_id").
		Where("vendors.status = ? AND (users.deleted_at IS NULL OR vendors.owner_id IS NULL)", model.VendorStatusActive)
	if search != "" {
		pattern := "%" + search + "%"
		dbQuery = dbQuery.Where("vendors.name LIKE ? OR vendors.location LIKE ? OR vendors.phone LIKE ? OR users.name LIKE ? OR users.email LIKE ?", pattern, pattern, pattern, pattern, pattern)
	}
	err := dbQuery.Order("vendors.name ASC").Find(&vendors).Error
	return vendors, err
}

func (r *vendorRepository) ListPublishedEventsInTenant(tenantID string) ([]model.Event, error) {
	var events []model.Event
	// Allow vendors to see all active upcoming platform events so they can participate across organizers
	err := r.db.Preload("Venue").Preload("Organizer").Preload("Organizer.User").
		Where("status IN ?", []string{model.EventStatusPublished, model.EventStatusPendingReview, model.EventStatusDraft}).
		Order("start_at ASC").
		Find(&events).Error
	return events, err
}

func (r *vendorRepository) CreateVendorGate(gate *model.Gate) error {
	return r.db.Create(gate).Error
}

func (r *vendorRepository) FindGatesByVendorID(vendorID string) ([]model.Gate, error) {
	var gates []model.Gate
	err := r.db.Where("vendor_id = ?", vendorID).Preload("Event").Order("created_at DESC").Find(&gates).Error
	return gates, err
}

func (r *vendorRepository) FindGateByID(id string) (*model.Gate, error) {
	var gate model.Gate
	err := r.db.Where("id = ?", id).Preload("Event").First(&gate).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &gate, nil
}

func (r *vendorRepository) FindGatesByEventID(eventID string) ([]model.Gate, error) {
	var gates []model.Gate
	err := r.db.Where("event_id = ?", eventID).Preload("Event").Order("created_at ASC").Find(&gates).Error
	return gates, err
}

func (r *vendorRepository) FindEventByID(id string) (*model.Event, error) {
	var event model.Event
	err := r.db.Where("id = ?", id).Preload("Venue").First(&event).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &event, nil
}

func (r *vendorRepository) DeleteGate(id string) error {
	return r.db.Where("id = ?", id).Delete(&model.Gate{}).Error
}

// =========================================================
// Products & Inventory Repository Implementation
// =========================================================

func (r *vendorRepository) CreateProduct(product *model.Product) error {
	return r.db.Create(product).Error
}

func (r *vendorRepository) FindProductByID(id string) (*model.Product, error) {
	var product model.Product
	err := r.db.Where("id = ?", id).Preload("Booth").First(&product).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &product, nil
}

func (r *vendorRepository) FindProductsByVendorID(vendorID string, category, status string) ([]model.Product, error) {
	var products []model.Product
	query := r.db.Where("vendor_id = ?", vendorID).Preload("Booth")
	if category != "" && category != "ALL" {
		query = query.Where("category = ?", category)
	}
	if status != "" && status != "ALL" {
		query = query.Where("status = ?", status)
	}
	err := query.Order("created_at DESC").Find(&products).Error
	return products, err
}

func (r *vendorRepository) UpdateProduct(product *model.Product) error {
	return r.db.Save(product).Error
}

func (r *vendorRepository) DeleteProduct(id string) error {
	return r.db.Where("id = ?", id).Delete(&model.Product{}).Error
}

func (r *vendorRepository) AdjustProductStock(productID string, adjustment int) error {
	return r.db.Model(&model.Product{}).Where("id = ?", productID).
		UpdateColumn("stock", gorm.Expr("GREATEST(0, stock + ?)", adjustment)).Error
}




