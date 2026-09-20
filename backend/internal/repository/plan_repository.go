package repository

import (
	"errors"
	"strings"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
)

type PlanRepository interface {
	ListPlans(accountType string, onlyActive bool) ([]model.Plan, error)
	GetPlanByID(id string) (*model.Plan, error)
	GetPlanByCode(code string) (*model.Plan, error)
	CreatePlan(plan *model.Plan) error
	UpdatePlan(id string, updates map[string]interface{}) error
	DeletePlan(id string) error
	SyncPlanBarcodeType(planCode string, barcodeType string) error
	SyncPlanAllowedCategories(planCode string, allowedCategories string) error
}

type planRepository struct {
	db *gorm.DB
}

func NewPlanRepository(db *gorm.DB) PlanRepository {
	return &planRepository{db: db}
}

func (r *planRepository) ListPlans(accountType string, onlyActive bool) ([]model.Plan, error) {
	var plans []model.Plan
	query := r.db.Model(&model.Plan{})

	if accountType != "" {
		query = query.Where("account_type = ?", strings.ToUpper(accountType))
	}
	if onlyActive {
		query = query.Where("status = ?", "ACTIVE")
	}

	err := query.Order("account_type ASC, display_order ASC, price_monthly ASC").Find(&plans).Error
	return plans, err
}

func (r *planRepository) GetPlanByID(id string) (*model.Plan, error) {
	var plan model.Plan
	err := r.db.First(&plan, "id = ?", id).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &plan, nil
}

func (r *planRepository) GetPlanByCode(code string) (*model.Plan, error) {
	var plan model.Plan
	err := r.db.First(&plan, "code = ?", strings.ToUpper(code)).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &plan, nil
}

func (r *planRepository) CreatePlan(plan *model.Plan) error {
	// If an old soft-deleted plan with the same code exists, purge it to prevent unique index collisions
	_ = r.db.Unscoped().Where("code = ? AND deleted_at IS NOT NULL", plan.Code).Delete(&model.Plan{}).Error
	return r.db.Create(plan).Error
}

func (r *planRepository) UpdatePlan(id string, updates map[string]interface{}) error {
	return r.db.Model(&model.Plan{}).Where("id = ?", id).Updates(updates).Error
}

func (r *planRepository) DeletePlan(id string) error {
	return r.db.Delete(&model.Plan{}, "id = ?", id).Error
}

func (r *planRepository) SyncPlanBarcodeType(planCode string, barcodeType string) error {
	code := strings.TrimSpace(planCode)
	cleanCode := strings.TrimPrefix(code, "OR-")
	cleanCode = strings.TrimPrefix(cleanCode, "VR-")
	cleanCode = strings.TrimPrefix(cleanCode, "ORGANIZER_")
	cleanCode = strings.TrimPrefix(cleanCode, "VENDOR_")
	return r.db.Model(&model.Subscription{}).Where("plan IN (?)", []string{code, cleanCode, "ORGANIZER_" + cleanCode, "OR-" + cleanCode, "VENDOR_" + cleanCode, "VR-" + cleanCode}).Update("barcode_type", barcodeType).Error
}

func (r *planRepository) SyncPlanAllowedCategories(planCode string, allowedCategories string) error {
	code := strings.TrimSpace(planCode)
	cleanCode := strings.TrimPrefix(code, "OR-")
	cleanCode = strings.TrimPrefix(cleanCode, "VR-")
	cleanCode = strings.TrimPrefix(cleanCode, "ORGANIZER_")
	cleanCode = strings.TrimPrefix(cleanCode, "VENDOR_")
	return r.db.Model(&model.Subscription{}).Where("plan IN (?)", []string{code, cleanCode, "ORGANIZER_" + cleanCode, "OR-" + cleanCode, "VENDOR_" + cleanCode, "VR-" + cleanCode}).Update("allowed_categories", allowedCategories).Error
}
