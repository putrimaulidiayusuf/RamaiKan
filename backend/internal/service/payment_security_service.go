package service

import (
	"errors"
	"fmt"
	"regexp"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

var (
	ErrInvalidSecurityCodeFormat = errors.New("kode keamanan pembayaran harus berupa 6 digit angka")
	ErrSecurityCodeMismatch      = errors.New("kode keamanan pembayaran yang Anda masukkan salah")
	ErrSecurityCodeNotSet        = errors.New("kode keamanan pembayaran belum dibuat")
	ErrCurrentCodeRequired       = errors.New("masukkan kode keamanan pembayaran saat ini untuk mengganti kode")
	ErrUnauthorizedOwnerOnly     = errors.New("hanya pemilik akun (Owner) yang berhak mengelola pengaturan pembayaran")
)

type PaymentConfigResponse struct {
	HasSecurityCode bool    `json:"hasSecurityCode"`
	AccountType     string  `json:"accountType"` // ORGANIZER or VENDOR
	AccountName     string  `json:"accountName"`
	BankName        *string `json:"bankName,omitempty"`
	BankAccount     *string `json:"bankAccount,omitempty"`
	BeneficiaryName *string `json:"beneficiaryName,omitempty"`
}

type UpdatePaymentConfigRequest struct {
	BankName        *string `json:"bankName"`
	BankAccount     *string `json:"bankAccount"`
	BeneficiaryName *string `json:"beneficiaryName"`
}

type PaymentSecurityService interface {
	GetPaymentConfig(userID string) (*PaymentConfigResponse, error)
	VerifySecurityCode(userID string, code string) (bool, error)
	SetSecurityCode(userID string, currentCode *string, newCode string) error
	UpdatePaymentConfig(userID string, req *UpdatePaymentConfigRequest) error
}

type paymentSecurityService struct {
	db *gorm.DB
}

func NewPaymentSecurityService(db *gorm.DB) PaymentSecurityService {
	return &paymentSecurityService{db: db}
}

var sixDigitRegex = regexp.MustCompile(`^\d{6}$`)

func (s *paymentSecurityService) resolveOwnerEntity(userID string) (*model.Organizer, *model.Vendor, error) {
	// 1. Try finding organizer where user_id is the owner
	var org model.Organizer
	if err := s.db.Where("user_id = ?", userID).First(&org).Error; err == nil {
		return &org, nil, nil
	}

	// 2. Try finding vendor where owner_id is the owner
	var vendor model.Vendor
	if err := s.db.Where("owner_id = ?", userID).First(&vendor).Error; err == nil {
		return nil, &vendor, nil
	}

	return nil, nil, ErrUnauthorizedOwnerOnly
}

func (s *paymentSecurityService) GetPaymentConfig(userID string) (*PaymentConfigResponse, error) {
	org, vendor, err := s.resolveOwnerEntity(userID)
	if err != nil {
		return nil, err
	}

	if org != nil {
		hasCode := org.PaymentSecurityCode != nil && *org.PaymentSecurityCode != ""
		return &PaymentConfigResponse{
			HasSecurityCode: hasCode,
			AccountType:     "ORGANIZER",
			AccountName:     org.CompanyName,
			BankName:        nil, // Organizers can store payout details or bank accounts
			BankAccount:     nil,
			BeneficiaryName: nil,
		}, nil
	}

	hasCode := vendor.PaymentSecurityCode != nil && *vendor.PaymentSecurityCode != ""
	return &PaymentConfigResponse{
		HasSecurityCode: hasCode,
		AccountType:     "VENDOR",
		AccountName:     vendor.Name,
		BankName:        nil,
		BankAccount:     vendor.BankAccount,
		BeneficiaryName: nil,
	}, nil
}

func (s *paymentSecurityService) VerifySecurityCode(userID string, code string) (bool, error) {
	org, vendor, err := s.resolveOwnerEntity(userID)
	if err != nil {
		return false, err
	}

	var storedHash *string
	if org != nil {
		storedHash = org.PaymentSecurityCode
	} else if vendor != nil {
		storedHash = vendor.PaymentSecurityCode
	}

	if storedHash == nil || *storedHash == "" {
		return false, ErrSecurityCodeNotSet
	}

	err = bcrypt.CompareHashAndPassword([]byte(*storedHash), []byte(code))
	if err != nil {
		return false, ErrSecurityCodeMismatch
	}

	return true, nil
}

func (s *paymentSecurityService) SetSecurityCode(userID string, currentCode *string, newCode string) error {
	if !sixDigitRegex.MatchString(newCode) {
		return ErrInvalidSecurityCodeFormat
	}

	org, vendor, err := s.resolveOwnerEntity(userID)
	if err != nil {
		return err
	}

	var storedHash *string
	if org != nil {
		storedHash = org.PaymentSecurityCode
	} else if vendor != nil {
		storedHash = vendor.PaymentSecurityCode
	}

	// If code already exists, verify currentCode
	if storedHash != nil && *storedHash != "" {
		if currentCode == nil || *currentCode == "" {
			return ErrCurrentCodeRequired
		}
		if err := bcrypt.CompareHashAndPassword([]byte(*storedHash), []byte(*currentCode)); err != nil {
			return fmt.Errorf("kode saat ini salah: %w", ErrSecurityCodeMismatch)
		}
	}

	newHashBytes, err := bcrypt.GenerateFromPassword([]byte(newCode), bcrypt.DefaultCost)
	if err != nil {
		return fmt.Errorf("gagal mengenkripsi kode keamanan: %w", err)
	}
	newHash := string(newHashBytes)

	if org != nil {
		return s.db.Model(&model.Organizer{}).Where("id = ?", org.ID).Update("payment_security_code", newHash).Error
	}
	return s.db.Model(&model.Vendor{}).Where("id = ?", vendor.ID).Update("payment_security_code", newHash).Error
}

func (s *paymentSecurityService) UpdatePaymentConfig(userID string, req *UpdatePaymentConfigRequest) error {
	org, vendor, err := s.resolveOwnerEntity(userID)
	if err != nil {
		return err
	}

	if vendor != nil && req.BankAccount != nil {
		return s.db.Model(&model.Vendor{}).Where("id = ?", vendor.ID).Update("bank_account", *req.BankAccount).Error
	}
	if org != nil && req.BankAccount != nil {
		// Could store bank account in organizer or payout settings
		return nil
	}

	return nil
}
