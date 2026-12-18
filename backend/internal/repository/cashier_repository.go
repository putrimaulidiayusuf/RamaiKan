package repository

import (
	"errors"
	"time"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
)

type BoothSalesSummary struct {
	BoothID     string  `json:"boothId"`
	BoothName   string  `json:"boothName"`
	Revenue     float64 `json:"revenue"`
	TxCount     int64   `json:"txCount"`
}

type CashierSalesSummary struct {
	CashierID   string  `json:"cashierId"`
	CashierName string  `json:"cashierName"`
	CashierCode string  `json:"cashierCode"`
	Revenue     float64 `json:"revenue"`
	TxCount     int64   `json:"txCount"`
}

type CashierRepository interface {
	CreateCashier(cashier *model.Cashier) error
	FindCashierByID(id string) (*model.Cashier, error)
	FindCashierByUserID(userID string) (*model.Cashier, error)
	FindCashierByCode(code string) (*model.Cashier, error)
	ListCashiersByVendorID(vendorID string) ([]model.Cashier, error)
	ListAllActiveCashiers() ([]model.Cashier, error)
	UpdateCashier(cashier *model.Cashier) error
	DeleteCashier(id string) error
	CreateAuditLog(auditLog *model.AuditLog) error

	// Assignment
	FindActiveAssignmentByCashierID(cashierID string) (*model.CashierAssignment, error)
	FindActiveAssignmentByBoothID(boothID string) (*model.CashierAssignment, error)
	CreateAssignment(assignment *model.CashierAssignment) error
	EndAssignment(assignmentID string, endAt time.Time) error

	// Booth & Products
	FindBoothProducts(boothID string) ([]model.Product, error)
	FindProductByID(id string) (*model.Product, error)

	// POS Orders
	CreatePosOrder(order *model.PosOrder) error
	FindPosOrderByID(id string) (*model.PosOrder, error)
	FindPosOrderByPaymentReference(ref string) (*model.PosOrder, error)
	FindPosOrderByIdempotencyKey(key string) (*model.PosOrder, error)
	UpdatePosOrder(order *model.PosOrder) error
	UpdatePosOrderStatus(orderID string, status string, confirmedAt *time.Time) error
	ListPosOrdersByCashier(cashierID string, filterDate string) ([]model.PosOrder, error)
	ListPosOrdersByVendor(vendorID string) ([]model.PosOrder, error)
	GetCashierTodayStats(cashierID string) (float64, int64, error)
	GetVendorSalesOverview(vendorID string) (totalRevenue float64, totalTx int64, successTx int64, failedTx int64, cancelledTx int64, err error)
	GetVendorBoothSalesBreakdown(vendorID string) ([]BoothSalesSummary, error)
	GetVendorCashierSalesBreakdown(vendorID string) ([]CashierSalesSummary, error)
}

type cashierRepository struct {
	db *gorm.DB
}

func NewCashierRepository(db *gorm.DB) CashierRepository {
	return &cashierRepository{db: db}
}

func (r *cashierRepository) CreateCashier(cashier *model.Cashier) error {
	return r.db.Create(cashier).Error
}

func (r *cashierRepository) FindCashierByID(id string) (*model.Cashier, error) {
	var c model.Cashier
	err := r.db.Preload("User").Preload("Vendor").Where("id = ? AND deleted_at IS NULL", id).First(&c).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	return &c, err
}

func (r *cashierRepository) FindCashierByUserID(userID string) (*model.Cashier, error) {
	var c model.Cashier
	err := r.db.Preload("User").Preload("Vendor").Where("user_id = ? AND deleted_at IS NULL", userID).First(&c).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	return &c, err
}

func (r *cashierRepository) FindCashierByCode(code string) (*model.Cashier, error) {
	var c model.Cashier
	err := r.db.Preload("User").Preload("Vendor").Where("cashier_code = ? AND deleted_at IS NULL", code).First(&c).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	return &c, err
}

func (r *cashierRepository) ListCashiersByVendorID(vendorID string) ([]model.Cashier, error) {
	var cashiers []model.Cashier
	err := r.db.Preload("User").
		Where("vendor_id = ? AND deleted_at IS NULL", vendorID).
		Order("created_at DESC").
		Find(&cashiers).Error
	return cashiers, err
}

func (r *cashierRepository) ListAllActiveCashiers() ([]model.Cashier, error) {
	var list []model.Cashier
	err := r.db.Preload("User").Preload("Vendor").
		Where("deleted_at IS NULL").
		Find(&list).Error
	return list, err
}

func (r *cashierRepository) UpdateCashier(cashier *model.Cashier) error {
	return r.db.Save(cashier).Error
}

func (r *cashierRepository) DeleteCashier(id string) error {
	now := time.Now()
	// End active assignments
	_ = r.db.Model(&model.CashierAssignment{}).
		Where("cashier_id = ? AND status = ?", id, model.AssignmentStatusActive).
		Updates(map[string]interface{}{
			"status": model.AssignmentStatusEnded,
			"end_at": now,
		}).Error

	return r.db.Model(&model.Cashier{}).Where("id = ?", id).Update("deleted_at", now).Error
}

func (r *cashierRepository) CreateAuditLog(auditLog *model.AuditLog) error {
	return r.db.Create(auditLog).Error
}

func (r *cashierRepository) FindActiveAssignmentByCashierID(cashierID string) (*model.CashierAssignment, error) {
	var a model.CashierAssignment
	err := r.db.Preload("Booth").
		Where("cashier_id = ? AND status = ?", cashierID, model.AssignmentStatusActive).
		First(&a).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	return &a, err
}

func (r *cashierRepository) FindActiveAssignmentByBoothID(boothID string) (*model.CashierAssignment, error) {
	var a model.CashierAssignment
	err := r.db.Preload("Cashier").Preload("Cashier.User").
		Where("booth_id = ? AND status = ?", boothID, model.AssignmentStatusActive).
		First(&a).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	return &a, err
}

func (r *cashierRepository) CreateAssignment(assignment *model.CashierAssignment) error {
	return r.db.Create(assignment).Error
}

func (r *cashierRepository) EndAssignment(assignmentID string, endAt time.Time) error {
	return r.db.Model(&model.CashierAssignment{}).
		Where("id = ?", assignmentID).
		Updates(map[string]interface{}{
			"status": model.AssignmentStatusEnded,
			"end_at": endAt,
		}).Error
}

func (r *cashierRepository) FindBoothProducts(boothID string) ([]model.Product, error) {
	var products []model.Product
	err := r.db.Where("booth_id = ? AND status = ?", boothID, model.ProductStatusActive).
		Order("category ASC, name ASC").
		Find(&products).Error
	return products, err
}

func (r *cashierRepository) FindProductByID(id string) (*model.Product, error) {
	var p model.Product
	err := r.db.Where("id = ?", id).First(&p).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	return &p, err
}

func (r *cashierRepository) CreatePosOrder(order *model.PosOrder) error {
	return r.db.Create(order).Error
}

func (r *cashierRepository) FindPosOrderByID(id string) (*model.PosOrder, error) {
	var o model.PosOrder
	err := r.db.Preload("Items").Preload("Vendor").Preload("Booth").Preload("Cashier.User").
		Where("id = ?", id).First(&o).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	return &o, err
}

func (r *cashierRepository) FindPosOrderByPaymentReference(ref string) (*model.PosOrder, error) {
	var o model.PosOrder
	err := r.db.Preload("Items").Preload("Vendor").Preload("Booth").
		Where("payment_reference = ?", ref).First(&o).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	return &o, err
}

func (r *cashierRepository) FindPosOrderByIdempotencyKey(key string) (*model.PosOrder, error) {
	var o model.PosOrder
	err := r.db.Preload("Items").Where("idempotency_key = ?", key).First(&o).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	return &o, err
}

func (r *cashierRepository) UpdatePosOrder(order *model.PosOrder) error {
	return r.db.Save(order).Error
}

func (r *cashierRepository) UpdatePosOrderStatus(orderID string, status string, confirmedAt *time.Time) error {
	updates := map[string]interface{}{
		"status": status,
	}
	if confirmedAt != nil {
		updates["confirmed_at"] = confirmedAt
	}
	return r.db.Model(&model.PosOrder{}).Where("id = ?", orderID).Updates(updates).Error
}

func (r *cashierRepository) ListPosOrdersByCashier(cashierID string, filterDate string) ([]model.PosOrder, error) {
	var orders []model.PosOrder
	query := r.db.Preload("Items").Where("cashier_id = ?", cashierID)

	switch filterDate {
	case "today":
		startOfDay := time.Now().Truncate(24 * time.Hour)
		query = query.Where("created_at >= ?", startOfDay)
	case "yesterday":
		startOfDay := time.Now().Truncate(24 * time.Hour).Add(-24 * time.Hour)
		endOfDay := time.Now().Truncate(24 * time.Hour)
		query = query.Where("created_at >= ? AND created_at < ?", startOfDay, endOfDay)
	}

	err := query.Order("created_at DESC").Limit(100).Find(&orders).Error
	return orders, err
}

func (r *cashierRepository) ListPosOrdersByVendor(vendorID string) ([]model.PosOrder, error) {
	var orders []model.PosOrder
	err := r.db.Preload("Items").Preload("Booth").Preload("Cashier.User").
		Where("vendor_id = ?", vendorID).
		Order("created_at DESC").
		Limit(200).
		Find(&orders).Error
	return orders, err
}

func (r *cashierRepository) GetCashierTodayStats(cashierID string) (float64, int64, error) {
	startOfDay := time.Now().Truncate(24 * time.Hour)

	type Result struct {
		TotalAmount float64
		TotalTx     int64
	}
	var res Result
	err := r.db.Model(&model.PosOrder{}).
		Select("COALESCE(SUM(total_amount), 0) as total_amount, COUNT(*) as total_tx").
		Where("cashier_id = ? AND status = ? AND created_at >= ?", cashierID, model.PosOrderStatusCompleted, startOfDay).
		Scan(&res).Error

	return res.TotalAmount, res.TotalTx, err
}

func (r *cashierRepository) GetVendorSalesOverview(vendorID string) (totalRevenue float64, totalTx int64, successTx int64, failedTx int64, cancelledTx int64, err error) {
	var res struct {
		TotalRevenue float64
		TotalCount   int64
	}
	err = r.db.Model(&model.PosOrder{}).
		Select("COALESCE(SUM(CASE WHEN status = 'COMPLETED' THEN total_amount ELSE 0 END), 0) as total_revenue, COUNT(*) as total_count").
		Where("vendor_id = ?", vendorID).
		Scan(&res).Error
	if err != nil {
		return 0, 0, 0, 0, 0, err
	}

	totalRevenue = res.TotalRevenue
	totalTx = res.TotalCount

	_ = r.db.Model(&model.PosOrder{}).Where("vendor_id = ? AND status = ?", vendorID, model.PosOrderStatusCompleted).Count(&successTx)
	_ = r.db.Model(&model.PosOrder{}).Where("vendor_id = ? AND status = ?", vendorID, model.PosOrderStatusCancelled).Count(&cancelledTx)
	_ = r.db.Model(&model.PosOrder{}).Where("vendor_id = ? AND status = ?", vendorID, model.PosOrderStatusExpired).Count(&failedTx)

	return totalRevenue, totalTx, successTx, failedTx, cancelledTx, nil
}

func (r *cashierRepository) GetVendorBoothSalesBreakdown(vendorID string) ([]BoothSalesSummary, error) {
	var list []BoothSalesSummary
	err := r.db.Table("booths").
		Select("booths.id as booth_id, booths.booth_name, COALESCE(SUM(pos_orders.total_amount), 0) as revenue, COUNT(pos_orders.id) as tx_count").
		Joins("LEFT JOIN pos_orders ON pos_orders.booth_id = booths.id AND pos_orders.status = ?", model.PosOrderStatusCompleted).
		Where("booths.vendor_id = ?", vendorID).
		Group("booths.id, booths.booth_name").
		Order("revenue DESC").
		Scan(&list).Error
	return list, err
}

func (r *cashierRepository) GetVendorCashierSalesBreakdown(vendorID string) ([]CashierSalesSummary, error) {
	var list []CashierSalesSummary
	err := r.db.Table("cashiers").
		Select("cashiers.id as cashier_id, users.name as cashier_name, cashiers.cashier_code, COALESCE(SUM(pos_orders.total_amount), 0) as revenue, COUNT(pos_orders.id) as tx_count").
		Joins("JOIN users ON users.id = cashiers.user_id").
		Joins("LEFT JOIN pos_orders ON pos_orders.cashier_id = cashiers.id AND pos_orders.status = ?", model.PosOrderStatusCompleted).
		Where("cashiers.vendor_id = ? AND cashiers.deleted_at IS NULL", vendorID).
		Group("cashiers.id, users.name, cashiers.cashier_code").
		Order("revenue DESC").
		Scan(&list).Error
	return list, err
}
