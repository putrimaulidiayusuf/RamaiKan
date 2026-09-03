package repository

import (
	"errors"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
)

type VendorRepository interface {
	CreateVendor(vendor *model.Vendor) error
	FindVendorByID(id string) (*model.Vendor, error)
	FindVendorByOwnerID(ownerID string) (*model.Vendor, error)
	FindVendorsByTenantID(tenantID string) ([]model.Vendor, error)
	FindVendorsByOrganizerID(organizerID string) ([]model.Vendor, error)
	FindBoothByID(id string) (*model.Booth, error)
	CreateBoothTransaction(tx *model.BoothTransaction) error
	UpdateBoothTransaction(tx *model.BoothTransaction) error
	FindBoothTransactionByID(id string) (*model.BoothTransaction, error)
	ListBoothTransactions(boothIDs []string, page, limit int) ([]model.BoothTransaction, int64, error)
	FindBoothsByVendorID(vendorID string) ([]model.Booth, error)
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

func (r *vendorRepository) FindVendorsByOrganizerID(organizerID string) ([]model.Vendor, error) {
	var vendors []model.Vendor
	err := r.db.Where("organizer_id = ?", organizerID).Order("created_at DESC").Find(&vendors).Error
	return vendors, err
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
	err := r.db.Where("owner_id = ?", ownerID).First(&vendor).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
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
