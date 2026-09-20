package service

import (
	"crypto/hmac"
	"crypto/sha256"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/database"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/repository"
	"golang.org/x/crypto/bcrypt"
)

var (
	ErrVendorNotFound        = errors.New("vendor not found")
	ErrBoothNotFound         = errors.New("booth not found")
	ErrUserNotFound          = errors.New("user not found")
	ErrInvalidWalletQRToken  = errors.New("invalid dynamic wallet QR token")
	ErrBoothTxAlreadyRefunded = errors.New("transaction already refunded or cancelled")
)

type VendorService interface {
	CreateVendor(organizerUserID string, name string, ownerEmail string) (*model.Vendor, error)
	DeleteOrganizerVendor(organizerUserID string, vendorID string) error
	ListVendorsByOrganizer(organizerUserID string) ([]model.Vendor, error)
	ProcessBoothPayment(callerUserID string, boothID string, qrToken string, amount float64) (*model.BoothTransaction, error)
	ListBoothSales(callerUserID string, page, limit int) ([]model.BoothTransaction, int64, error)
	RefundBoothTransaction(callerUserID string, txID string, reason string) (*model.BoothTransaction, error)

	// Vendor Ecosystem & Application / Invitation flows
	ApplyToEvent(vendorUserID string, eventID string, notes string) (*model.EventVendor, error)
	InviteVendorToEvent(organizerUserID string, eventID string, vendorID string, notes string) (*model.EventVendor, error)
	ReviewApplication(organizerUserID string, eventID string, applicationID string, approve bool) (*model.EventVendor, error)
	RespondToInvitation(vendorUserID string, invitationID string, accept bool) (*model.EventVendor, error)
	AssignBooth(organizerUserID string, eventID string, vendorID string, boothName string, boothLocation string) (*model.Booth, error)
	ListEventVendorsForOrganizer(organizerUserID string, eventID string, status string) ([]model.EventVendor, error)
	ListVendorApplications(vendorUserID string) ([]model.EventVendor, error)
	ListVendorInvitations(vendorUserID string) ([]model.EventVendor, error)
	ListVendorAssignedBooths(vendorUserID string) ([]model.Booth, error)
	CreateVendorBooth(vendorUserID string, req *CreateBoothRequest) (*model.Booth, error)
	UpdateVendorBooth(vendorUserID string, boothID string, req *UpdateBoothRequest) (*model.Booth, error)
	DeleteVendorBooth(vendorUserID string, boothID string) error
	GetVendorOverview(vendorUserID string) (map[string]any, error)
	ListAvailableEventsForVendor(vendorUserID string) ([]map[string]any, error)
	SearchVendorsForOrganizer(organizerUserID string, search string) ([]model.Vendor, error)
	GetVendorProfile(vendorUserID string) (*model.Vendor, error)

	// Vendor Gate Management
	CreateVendorGate(vendorUserID string, req *CreateVendorGateRequest) (*model.Gate, error)
	ListVendorGates(vendorUserID string) ([]model.Gate, error)
	ListConnectedEventGates(vendorUserID string) ([]model.Gate, error)
	DeleteVendorGate(vendorUserID string, gateID string) error

	// Product & Stock Inventory Management
	CreateProduct(vendorUserID string, req *CreateProductRequest) (*model.Product, error)
	ListProducts(vendorUserID string, category, status string) ([]model.Product, error)
	GetProduct(vendorUserID string, productID string) (*model.Product, error)
	UpdateProduct(vendorUserID string, productID string, req *UpdateProductRequest) (*model.Product, error)
	DeleteProduct(vendorUserID string, productID string) error
	AdjustStock(vendorUserID string, productID string, req *AdjustStockRequest) (*model.Product, error)
	AssignProductToBooth(vendorUserID string, req *AssignProductToBoothRequest) (*model.Product, error)
	SetEntitlementService(entitlementSvc EntitlementService)
}

type CreateBoothRequest struct {
	EventID       *string `json:"eventId"`
	BoothName     string  `json:"boothName" binding:"required"`
	BoothLocation *string `json:"boothLocation"`
	GateID        *string `json:"gateId"`
	Status        string  `json:"status"`
}

type UpdateBoothRequest struct {
	EventID       *string `json:"eventId"`
	BoothName     *string `json:"boothName"`
	BoothLocation *string `json:"boothLocation"`
	GateID        *string `json:"gateId"`
	Status        *string `json:"status"`
}

type AssignProductToBoothRequest struct {
	MasterProductID string   `json:"masterProductId" binding:"required"`
	BoothID         string   `json:"boothId"`
	Stock           int      `json:"stock" binding:"required,gt=0"`
	Price           *float64 `json:"price"`
}

type CreateVendorGateRequest struct {
	EventID          *string `json:"eventId"`
	Name             string  `json:"name" binding:"required"`
	Location         *string `json:"location"`
	AccessCode       *string `json:"accessCode"`
	CurrentStaffName *string `json:"currentStaffName"`
	StaffPhone       *string `json:"staffPhone"`
	CurrentLocation  *string `json:"currentLocation"`
}

type CreateProductRequest struct {
	BoothID       *string  `json:"boothId"`
	Name          string   `json:"name" binding:"required"`
	SKU           *string  `json:"sku"`
	Category      string   `json:"category"`
	Description   *string  `json:"description"`
	Price         float64  `json:"price" binding:"gte=0"`
	CostPrice     *float64 `json:"costPrice"`
	Stock         int      `json:"stock" binding:"gte=0"`
	MinStockAlert *int     `json:"minStockAlert"`
	ImageURL      *string  `json:"imageUrl"`
}

type UpdateProductRequest struct {
	BoothID       *string  `json:"boothId"`
	Name          *string  `json:"name"`
	SKU           *string  `json:"sku"`
	Category      *string  `json:"category"`
	Description   *string  `json:"description"`
	Price         *float64 `json:"price" binding:"omitempty,gte=0"`
	CostPrice     *float64 `json:"costPrice"`
	Stock         *int     `json:"stock" binding:"omitempty,gte=0"`
	MinStockAlert *int     `json:"minStockAlert"`
	ImageURL      *string  `json:"imageUrl"`
	Status        *string  `json:"status"`
}

type AdjustStockRequest struct {
	Adjustment int    `json:"adjustment"`
	NewStock   *int   `json:"newStock"`
	Reason     string `json:"reason"`
}

type vendorService struct {
	vendorRepo     repository.VendorRepository
	walletRepo     repository.WalletRepository
	userRepo       repository.UserRepository
	organizerRepo  repository.OrganizerRepository
	cfg            *config.Config
	entitlementSvc EntitlementService
}

func (s *vendorService) SetEntitlementService(entitlementSvc EntitlementService) {
	s.entitlementSvc = entitlementSvc
}

func NewVendorService(
	vendorRepo repository.VendorRepository,
	walletRepo repository.WalletRepository,
	userRepo repository.UserRepository,
	organizerRepo repository.OrganizerRepository,
	cfg *config.Config,
) VendorService {
	return &vendorService{
		vendorRepo:    vendorRepo,
		walletRepo:    walletRepo,
		userRepo:      userRepo,
		organizerRepo: organizerRepo,
		cfg:           cfg,
	}
}

func (s *vendorService) CreateVendor(organizerUserID string, name string, ownerEmail string) (*model.Vendor, error) {
	// 1. Fetch organizer profile to get current Tenant ID
	org, err := s.organizerRepo.FindContextByUserID(organizerUserID)
	if err != nil {
		return nil, err
	}
	if org == nil {
		return nil, errors.New("organizer profile not found")
	}

	// 2. Fetch target user by email
	owner, err := s.userRepo.FindByEmail(ownerEmail)
	if err != nil {
		return nil, err
	}

	now := time.Now()

	if owner == nil {
		defaultHashed, _ := bcrypt.GenerateFromPassword([]byte("password"), bcrypt.DefaultCost)
		newUID := uuid.NewString()
		code := database.GenerateRandomAccessCode()
		owner = &model.User{
			ID:         newUID,
			TenantID:   &org.TenantID,
			Name:       name,
			Email:      ownerEmail,
			Password:   string(defaultHashed),
			Role:       model.RoleVendor,
			Provider:   "LOCAL",
			AccessCode: &code,
			Status:     model.StatusActive,
			CreatedAt:  now,
			UpdatedAt:  now,
		}
		if err := s.userRepo.Create(owner); err != nil {
			return nil, err
		}
	} else {
		// Set/update owner's role to VENDOR and set their TenantID to match organizer's TenantID
		owner.Role = model.RoleVendor
		if owner.TenantID == nil || *owner.TenantID == "" {
			owner.TenantID = &org.TenantID
		}
		owner.Status = model.StatusActive
		owner.DeletedAt = nil
		if err := s.userRepo.Update(owner); err != nil {
			return nil, err
		}
	}

	// Check if vendor record already exists for this owner
	existingVendor, err := s.vendorRepo.FindVendorByOwnerID(owner.ID)
	if err == nil && existingVendor != nil {
		existingVendor.TenantID = org.TenantID
		existingVendor.OrganizerID = org.ID
		existingVendor.Name = name
		existingVendor.Email = &owner.Email
		existingVendor.Phone = owner.Phone
		existingVendor.Status = model.VendorStatusActive
		if err := s.vendorRepo.UpdateVendor(existingVendor); err != nil {
			return nil, err
		}
		return existingVendor, nil
	}

	vendor := &model.Vendor{
		ID:          uuid.NewString(),
		TenantID:    org.TenantID,
		OrganizerID: org.ID,
		OwnerID:     &owner.ID,
		Name:        name,
		Email:       &owner.Email,
		Phone:       owner.Phone,
		Type:        model.VendorTypeFood,
		Status:      model.VendorStatusActive,
		CreatedAt:   now,
		UpdatedAt:   now,
	}

	if err := s.vendorRepo.CreateVendor(vendor); err != nil {
		return nil, err
	}

	return vendor, nil
}

func (s *vendorService) DeleteOrganizerVendor(organizerUserID string, vendorID string) error {
	org, err := s.organizerRepo.FindContextByUserID(organizerUserID)
	if err != nil {
		return err
	}
	if org == nil {
		return errors.New("organizer profile not found")
	}

	vendor, err := s.vendorRepo.FindVendorByID(vendorID)
	if err != nil {
		return err
	}
	if vendor == nil {
		return ErrVendorNotFound
	}

	return s.vendorRepo.DeleteVendor(vendorID)
}

func (s *vendorService) ListVendorsByOrganizer(organizerUserID string) ([]model.Vendor, error) {
	org, err := s.organizerRepo.FindContextByUserID(organizerUserID)
	if err != nil {
		return nil, err
	}
	if org == nil {
		return nil, errors.New("organizer profile not found")
	}
	return s.vendorRepo.FindVendorsByOrganizerID(org.ID)
}

func (s *vendorService) ProcessBoothPayment(callerUserID string, boothID string, qrToken string, amount float64) (*model.BoothTransaction, error) {
	// 1. Fetch booth
	booth, err := s.vendorRepo.FindBoothByID(boothID)
	if err != nil {
		return nil, err
	}
	if booth == nil {
		return nil, ErrBoothNotFound
	}

	// 2. Fetch vendor
	vendor, err := s.vendorRepo.FindVendorByID(booth.VendorID)
	if err != nil {
		return nil, err
	}
	if vendor == nil || vendor.Status != model.VendorStatusActive {
		return nil, ErrVendorNotFound
	}

	// 3. Tenant Isolation: Check caller user
	caller, err := s.userRepo.FindByID(callerUserID)
	if err != nil {
		return nil, err
	}
	if caller == nil {
		return nil, ErrUserNotFound
	}

	// Non-super-admins must belong to the same tenant as the vendor
	if caller.Role != model.RoleSuperAdmin {
		if caller.TenantID == nil || *caller.TenantID != vendor.TenantID {
			return nil, ErrTenantMismatch
		}
	}

	// Vendor role can only process payments on booths belonging to their vendor
	if caller.Role == model.RoleVendor {
		if vendor.OwnerID == nil || *vendor.OwnerID != caller.ID {
			return nil, errors.New("unauthorized: booth does not belong to your vendor account")
		}
	}

	// 4. Validate dynamic QR token and resolve visitor's wallet
	var walletID string
	if strings.Contains(qrToken, ":") {
		parts := strings.Split(qrToken, ":")
		if len(parts) != 2 {
			return nil, ErrInvalidWalletQRToken
		}
		walletID = parts[0]
		totpToken := parts[1]

		// Verify TOTP signature (for current and previous window)
		now := time.Now().Unix()
		window1 := now / 30
		window2 := window1 - 1

		sig1 := s.generateWalletTOTP(walletID, window1)
		sig2 := s.generateWalletTOTP(walletID, window2)

		if totpToken != sig1 && totpToken != sig2 {
			return nil, ErrInvalidWalletQRToken
		}
	} else {
		// Fallback to raw walletID for simplicity
		walletID = qrToken
	}

	// 5. Fetch visitor wallet to check tenant isolation
	wallet, err := s.walletRepo.FindWalletByID(walletID)
	if err != nil {
		return nil, err
	}
	if wallet == nil {
		return nil, repository.ErrWalletNotFound
	}

	visitorUser, err := s.userRepo.FindByID(wallet.UserID)
	if err != nil {
		return nil, err
	}
	if visitorUser == nil {
		return nil, ErrUserNotFound
	}

	// Tenant isolation: Visitor must belong to same tenant as vendor
	if visitorUser.TenantID == nil || *visitorUser.TenantID != vendor.TenantID {
		return nil, ErrTenantMismatch
	}

	// 6. Perform atomic debit on visitor's wallet balance
	// Pre-generate booth transaction ID so we can set it as the wallet tx reference
	boothTxID := uuid.NewString()

	// Deducting balance (amount passed as negative)
	walletTx, err := s.walletRepo.UpdateWalletBalanceWithTx(
		wallet.ID,
		-amount,
		model.TxTypePayment,
		model.RefTypeBoothTransaction,
		boothTxID,
		fmt.Sprintf("Payment to booth %s", booth.BoothName),
		model.TxStatusCompleted,
	)
	if err != nil {
		return nil, err
	}

	// 7. Create booth transaction
	boothTx := &model.BoothTransaction{
		ID:                  boothTxID,
		BoothID:             booth.ID,
		WalletID:            wallet.ID,
		WalletTransactionID: walletTx.ID,
		Amount:              amount,
		Type:                model.BoothTxTypePurchase,
		Status:              model.BoothTxStatusCompleted,
	}

	if err := s.vendorRepo.CreateBoothTransaction(boothTx); err != nil {
		return nil, err
	}

	return boothTx, nil
}

func (s *vendorService) ListBoothSales(callerUserID string, page, limit int) ([]model.BoothTransaction, int64, error) {
	caller, err := s.userRepo.FindByID(callerUserID)
	if err != nil {
		return nil, 0, err
	}
	if caller == nil {
		return nil, 0, ErrUserNotFound
	}

	var boothIDs []string

	switch caller.Role {
	case model.RoleVendor:
		vendor, err := s.vendorRepo.FindVendorByOwnerID(callerUserID)
		if err != nil {
			return nil, 0, err
		}
		if vendor == nil {
			return nil, 0, ErrVendorNotFound
		}
		booths, err := s.vendorRepo.FindBoothsByVendorID(vendor.ID)
		if err != nil {
			return nil, 0, err
		}
		for _, b := range booths {
			boothIDs = append(boothIDs, b.ID)
		}
	case model.RoleOrganizer:
		if caller.TenantID == nil {
			return nil, 0, errors.New("organizer has no tenant")
		}
		vendors, err := s.vendorRepo.FindVendorsByTenantID(*caller.TenantID)
		if err != nil {
			return nil, 0, err
		}
		for _, v := range vendors {
			booths, err := s.vendorRepo.FindBoothsByVendorID(v.ID)
			if err != nil {
				return nil, 0, err
			}
			for _, b := range booths {
				boothIDs = append(boothIDs, b.ID)
			}
		}
	case model.RoleSuperAdmin:
		// Super admin not scoped — would need a different approach
		return nil, 0, errors.New("super admin must specify vendor or tenant")
	default:
		return nil, 0, errors.New("unauthorized to view booth sales")
	}

	return s.vendorRepo.ListBoothTransactions(boothIDs, page, limit)
}

func (s *vendorService) RefundBoothTransaction(callerUserID string, txID string, reason string) (*model.BoothTransaction, error) {
	// 1. Fetch booth transaction
	boothTx, err := s.vendorRepo.FindBoothTransactionByID(txID)
	if err != nil {
		return nil, err
	}
	if boothTx == nil {
		return nil, errors.New("booth transaction not found")
	}

	if boothTx.Status != model.BoothTxStatusCompleted {
		return nil, ErrBoothTxAlreadyRefunded
	}

	// 2. Fetch booth & vendor
	booth, err := s.vendorRepo.FindBoothByID(boothTx.BoothID)
	if err != nil {
		return nil, err
	}
	if booth == nil {
		return nil, ErrBoothNotFound
	}

	vendor, err := s.vendorRepo.FindVendorByID(booth.VendorID)
	if err != nil {
		return nil, err
	}
	if vendor == nil {
		return nil, ErrVendorNotFound
	}

	// 3. Tenant Isolation check on caller
	caller, err := s.userRepo.FindByID(callerUserID)
	if err != nil {
		return nil, err
	}
	if caller == nil {
		return nil, ErrUserNotFound
	}

	if caller.Role != model.RoleSuperAdmin {
		switch caller.Role {
		case model.RoleVendor:
			if vendor.OwnerID == nil || *vendor.OwnerID != caller.ID {
				return nil, errors.New("unauthorized to refund this vendor's transaction")
			}
		case model.RoleOrganizer:
			// Organizer must be from the same tenant
			if caller.TenantID == nil || *caller.TenantID != vendor.TenantID {
				return nil, ErrTenantMismatch
			}
		default:
			return nil, errors.New("unauthorized role to perform refund")
		}
	}

	// 4. Atomic credit visitor's wallet back
	// Adding back balance (amount passed is positive)
	walletTx, err := s.walletRepo.UpdateWalletBalanceWithTx(
		boothTx.WalletID,
		boothTx.Amount,
		model.TxTypeRefund,
		model.RefTypeBoothTransaction,
		boothTx.ID,
		fmt.Sprintf("Refund for transaction: %s. Reason: %s", txID, reason),
		model.TxStatusCompleted,
	)
	if err != nil {
		return nil, err
	}

	// 5. Create refund booth transaction
	refundBoothTx := &model.BoothTransaction{
		ID:                  uuid.NewString(),
		BoothID:             booth.ID,
		WalletID:            boothTx.WalletID,
		WalletTransactionID: walletTx.ID,
		Amount:              boothTx.Amount,
		Type:                model.BoothTxTypeRefund,
		Status:              model.BoothTxStatusCompleted,
	}

	if err := s.vendorRepo.CreateBoothTransaction(refundBoothTx); err != nil {
		return nil, err
	}

	// 6. Update original booth transaction status to CANCELLED
	boothTx.Status = model.BoothTxStatusCancelled
	if err := s.vendorRepo.UpdateBoothTransaction(boothTx); err != nil {
		return nil, err
	}

	return refundBoothTx, nil
}

func (s *vendorService) generateWalletTOTP(walletID string, timeWindow int64) string {
	h := hmac.New(sha256.New, []byte(s.cfg.JWTSecret))
	h.Write(fmt.Appendf(nil, "%s:%d", walletID, timeWindow))
	return fmt.Sprintf("%x", h.Sum(nil))
}

func (s *vendorService) ApplyToEvent(vendorUserID string, eventID string, notes string) (*model.EventVendor, error) {
	vendor, err := s.vendorRepo.FindVendorByOwnerID(vendorUserID)
	if err != nil {
		return nil, err
	}
	if vendor == nil {
		return nil, ErrVendorNotFound
	}

	event, err := s.vendorRepo.FindEventByID(eventID)
	if err != nil {
		return nil, err
	}
	if event == nil {
		return nil, errors.New("event tidak ditemukan")
	}
	if event.Status == model.EventStatusCancelled || event.Status == model.EventStatusCompleted {
		return nil, errors.New("event telah dibatalkan atau selesai, pendaftaran vendor tidak dapat dilakukan")
	}
	if !event.StartAt.IsZero() && time.Now().After(event.StartAt) {
		return nil, errors.New("pendaftaran vendor telah ditutup karena event telah dimulai")
	}

	var notesPtr *string
	if strings.TrimSpace(notes) != "" {
		trimmed := strings.TrimSpace(notes)
		notesPtr = &trimmed
	}

	existing, err := s.vendorRepo.FindEventVendorByEventAndVendor(eventID, vendor.ID)
	if err != nil {
		return nil, err
	}
	if existing != nil {
		if existing.Status == model.EventVendorStatusRejected || existing.Status == model.EventVendorStatusCancelled {
			now := time.Now()
			existing.Type = model.EventVendorTypeApplication
			existing.Status = model.EventVendorStatusPending
			existing.Notes = notesPtr
			existing.RequestedAt = now
			existing.ReviewedAt = nil
			if err := s.vendorRepo.UpdateEventVendor(existing); err != nil {
				return nil, err
			}
			return existing, nil
		}
		if existing.Status == model.EventVendorStatusPending {
			return nil, errors.New("Pengajuan Anda untuk event ini sedang menunggu peninjauan dari pihak organizer.")
		}
		if existing.Status == model.EventVendorStatusApproved {
			return nil, errors.New("Akun vendor Anda sudah disetujui untuk event ini.")
		}
		return nil, errors.New("Vendor telah terdaftar pada event ini.")
	}

	ev := &model.EventVendor{
		ID:          uuid.NewString(),
		EventID:     eventID,
		VendorID:    vendor.ID,
		Type:        model.EventVendorTypeApplication,
		Status:      model.EventVendorStatusPending,
		Notes:       notesPtr,
		RequestedAt: time.Now(),
	}

	if err := s.vendorRepo.CreateEventVendor(ev); err != nil {
		return nil, err
	}

	return ev, nil
}

func (s *vendorService) InviteVendorToEvent(organizerUserID string, eventID string, vendorID string, notes string) (*model.EventVendor, error) {
	org, err := s.organizerRepo.FindContextByUserID(organizerUserID)
	if err != nil {
		return nil, err
	}
	if org == nil {
		return nil, errors.New("organizer profile not found")
	}

	targetVendor, err := s.vendorRepo.FindVendorByID(vendorID)
	if err != nil {
		return nil, err
	}
	if targetVendor == nil {
		return nil, ErrVendorNotFound
	}

	event, err := s.vendorRepo.FindEventByID(eventID)
	if err != nil {
		return nil, err
	}
	if event == nil {
		return nil, errors.New("event tidak ditemukan")
	}
	if event.OrganizerID != org.ID && (event.TenantID != org.TenantID) {
		return nil, errors.New("unauthorized: event tidak berada di bawah wewenang organizer Anda")
	}
	if event.Status == model.EventStatusCancelled || event.Status == model.EventStatusCompleted {
		return nil, errors.New("event telah dibatalkan atau selesai, tidak dapat mengundang mitra vendor")
	}
	if !event.StartAt.IsZero() && time.Now().After(event.StartAt) {
		return nil, errors.New("undangan vendor telah ditutup karena event telah dimulai")
	}

	var notesPtr *string
	if strings.TrimSpace(notes) != "" {
		trimmed := strings.TrimSpace(notes)
		notesPtr = &trimmed
	}

	existing, err := s.vendorRepo.FindEventVendorByEventAndVendor(eventID, vendorID)
	if err != nil {
		return nil, err
	}
	if existing != nil {
		if existing.Status == model.EventVendorStatusRejected || existing.Status == model.EventVendorStatusCancelled {
			now := time.Now()
			existing.Type = model.EventVendorTypeInvitation
			existing.Status = model.EventVendorStatusPending
			existing.Notes = notesPtr
			existing.RequestedAt = now
			existing.ReviewedAt = nil
			if err := s.vendorRepo.UpdateEventVendor(existing); err != nil {
				return nil, err
			}
			return existing, nil
		}
		if existing.Status == model.EventVendorStatusPending {
			return nil, errors.New("Vendor ini sudah memiliki pengajuan / undangan tertunda untuk event ini.")
		}
		if existing.Status == model.EventVendorStatusApproved {
			return nil, errors.New("Vendor ini sudah menjadi mitra terdaftar di event ini.")
		}
		return nil, errors.New("Vendor sudah terdaftar pada event ini.")
	}

	ev := &model.EventVendor{
		ID:          uuid.NewString(),
		EventID:     eventID,
		VendorID:    vendorID,
		Type:        model.EventVendorTypeInvitation,
		Status:      model.EventVendorStatusPending,
		Notes:       notesPtr,
		RequestedAt: time.Now(),
	}

	if err := s.vendorRepo.CreateEventVendor(ev); err != nil {
		return nil, err
	}

	return ev, nil
}

func (s *vendorService) ReviewApplication(organizerUserID string, eventID string, applicationID string, approve bool) (*model.EventVendor, error) {
	org, err := s.organizerRepo.FindContextByUserID(organizerUserID)
	if err != nil {
		return nil, err
	}
	if org == nil {
		return nil, errors.New("organizer profile not found")
	}

	ev, err := s.vendorRepo.FindEventVendorByID(applicationID)
	if err != nil {
		return nil, err
	}
	if ev == nil {
		return nil, errors.New("application not found")
	}

	if ev.EventID != eventID {
		return nil, errors.New("event ID mismatch")
	}

	if ev.Status != model.EventVendorStatusPending {
		return nil, errors.New("application is not pending")
	}

	now := time.Now()
	ev.ReviewedAt = &now
	if approve {
		ev.Status = model.EventVendorStatusApproved
	} else {
		ev.Status = model.EventVendorStatusRejected
	}

	if err := s.vendorRepo.UpdateEventVendor(ev); err != nil {
		return nil, err
	}

	return ev, nil
}

func (s *vendorService) RespondToInvitation(vendorUserID string, invitationID string, accept bool) (*model.EventVendor, error) {
	vendor, err := s.vendorRepo.FindVendorByOwnerID(vendorUserID)
	if err != nil {
		return nil, err
	}
	if vendor == nil {
		return nil, ErrVendorNotFound
	}

	ev, err := s.vendorRepo.FindEventVendorByID(invitationID)
	if err != nil {
		return nil, err
	}
	if ev == nil {
		return nil, errors.New("invitation not found")
	}

	if ev.VendorID != vendor.ID {
		return nil, errors.New("unauthorized: invitation is for another vendor")
	}

	if ev.Type != model.EventVendorTypeInvitation {
		return nil, errors.New("record is not an invitation")
	}

	if ev.Status != model.EventVendorStatusPending {
		return nil, errors.New("invitation is not pending")
	}

	now := time.Now()
	ev.ReviewedAt = &now
	if accept {
		ev.Status = model.EventVendorStatusApproved
	} else {
		ev.Status = model.EventVendorStatusCancelled
	}

	if err := s.vendorRepo.UpdateEventVendor(ev); err != nil {
		return nil, err
	}

	return ev, nil
}

func (s *vendorService) AssignBooth(organizerUserID string, eventID string, vendorID string, boothName string, boothLocation string) (*model.Booth, error) {
	org, err := s.organizerRepo.FindContextByUserID(organizerUserID)
	if err != nil {
		return nil, err
	}
	if org == nil {
		return nil, errors.New("organizer profile not found")
	}

	ev, err := s.vendorRepo.FindEventVendorByEventAndVendor(eventID, vendorID)
	if err != nil {
		return nil, err
	}
	if ev == nil || ev.Status != model.EventVendorStatusApproved {
		return nil, errors.New("vendor is not approved for this event")
	}

	var locPtr *string
	if strings.TrimSpace(boothLocation) != "" {
		trimmed := strings.TrimSpace(boothLocation)
		locPtr = &trimmed
	}

	booth := &model.Booth{
		ID:            uuid.NewString(),
		VendorID:      vendorID,
		EventID:       eventID,
		BoothName:     boothName,
		BoothLocation: locPtr,
		Status:        model.BoothStatusActive,
	}

	if err := s.vendorRepo.CreateBooth(booth); err != nil {
		return nil, err
	}

	ev.BoothID = &booth.ID
	if err := s.vendorRepo.UpdateEventVendor(ev); err != nil {
		return nil, err
	}

	return booth, nil
}

func (s *vendorService) ListEventVendorsForOrganizer(organizerUserID string, eventID string, status string) ([]model.EventVendor, error) {
	org, err := s.organizerRepo.FindContextByUserID(organizerUserID)
	if err != nil {
		return nil, err
	}
	if org == nil {
		return nil, errors.New("organizer profile not found")
	}

	return s.vendorRepo.ListEventVendorsByEventID(eventID, status)
}

func (s *vendorService) ListVendorApplications(vendorUserID string) ([]model.EventVendor, error) {
	vendor, err := s.vendorRepo.FindVendorByOwnerID(vendorUserID)
	if err != nil {
		return nil, err
	}
	if vendor == nil {
		return nil, ErrVendorNotFound
	}

	return s.vendorRepo.ListEventVendorsByVendorID(vendor.ID, model.EventVendorTypeApplication)
}

func (s *vendorService) ListVendorInvitations(vendorUserID string) ([]model.EventVendor, error) {
	vendor, err := s.vendorRepo.FindVendorByOwnerID(vendorUserID)
	if err != nil {
		return nil, err
	}
	if vendor == nil {
		return nil, ErrVendorNotFound
	}

	return s.vendorRepo.ListEventVendorsByVendorID(vendor.ID, model.EventVendorTypeInvitation)
}

func (s *vendorService) ListVendorAssignedBooths(vendorUserID string) ([]model.Booth, error) {
	vendor, err := s.vendorRepo.FindVendorByOwnerID(vendorUserID)
	if err != nil {
		return nil, err
	}
	if vendor == nil {
		return nil, ErrVendorNotFound
	}

	return s.vendorRepo.FindBoothsWithEventByVendorID(vendor.ID)
}

func (s *vendorService) CreateVendorBooth(vendorUserID string, req *CreateBoothRequest) (*model.Booth, error) {
	vendor, err := s.vendorRepo.FindVendorByOwnerID(vendorUserID)
	if err != nil {
		return nil, err
	}
	if vendor == nil {
		return nil, ErrVendorNotFound
	}

	// 0. Entitlement & Subscription Limit check
	if s.entitlementSvc != nil {
		if err := s.entitlementSvc.CheckVendorLimit(vendorUserID, "booths", 1); err != nil {
			return nil, err
		}
	}

	eventID := ""
	if req.EventID != nil && *req.EventID != "" {
		eventID = *req.EventID
	} else {
		apps, _ := s.vendorRepo.ListEventVendorsByVendorID(vendor.ID, "")
		for _, a := range apps {
			if a.Status == model.EventVendorStatusApproved {
				eventID = a.EventID
				break
			}
		}
		if eventID == "" {
			events, _ := s.vendorRepo.ListPublishedEventsInTenant(vendor.TenantID)
			if len(events) > 0 {
				eventID = events[0].ID
			}
		}
	}

	status := model.BoothStatusActive
	if req.Status != "" {
		status = req.Status
	}

	booth := &model.Booth{
		ID:            uuid.NewString(),
		VendorID:      vendor.ID,
		EventID:       eventID,
		BoothName:     req.BoothName,
		BoothLocation: req.BoothLocation,
		GateID:        req.GateID,
		Status:        status,
		CreatedAt:     time.Now(),
		UpdatedAt:     time.Now(),
	}

	if err := s.vendorRepo.CreateBooth(booth); err != nil {
		return nil, err
	}

	if eventID != "" {
		ev, _ := s.vendorRepo.FindEventVendorByEventAndVendor(eventID, vendor.ID)
		if ev != nil {
			ev.BoothID = &booth.ID
			ev.Status = model.EventVendorStatusApproved
			_ = s.vendorRepo.UpdateEventVendor(ev)
		} else {
			bID := booth.ID
			newEv := &model.EventVendor{
				ID:          uuid.NewString(),
				EventID:     eventID,
				VendorID:    vendor.ID,
				BoothID:     &bID,
				Type:        model.EventVendorTypeApplication,
				Status:      model.EventVendorStatusApproved,
				RequestedAt: time.Now(),
				CreatedAt:   time.Now(),
				UpdatedAt:   time.Now(),
			}
			_ = s.vendorRepo.CreateEventVendor(newEv)
		}
	}

	return booth, nil
}

func (s *vendorService) UpdateVendorBooth(vendorUserID string, boothID string, req *UpdateBoothRequest) (*model.Booth, error) {
	vendor, err := s.vendorRepo.FindVendorByOwnerID(vendorUserID)
	if err != nil {
		return nil, err
	}
	if vendor == nil {
		return nil, ErrVendorNotFound
	}

	booth, err := s.vendorRepo.FindBoothByID(boothID)
	if err != nil {
		return nil, err
	}
	if booth == nil || booth.VendorID != vendor.ID {
		return nil, errors.New("booth not found or access denied")
	}

	if req.BoothName != nil && strings.TrimSpace(*req.BoothName) != "" {
		booth.BoothName = strings.TrimSpace(*req.BoothName)
	}
	if req.BoothLocation != nil {
		booth.BoothLocation = req.BoothLocation
	}
	if req.EventID != nil && *req.EventID != "" {
		booth.EventID = *req.EventID
	}
	if req.GateID != nil {
		booth.GateID = req.GateID
	}
	if req.Status != nil && *req.Status != "" {
		booth.Status = *req.Status
	}
	booth.UpdatedAt = time.Now()

	if err := s.vendorRepo.UpdateBooth(booth); err != nil {
		return nil, err
	}
	return booth, nil
}

func (s *vendorService) DeleteVendorBooth(vendorUserID string, boothID string) error {
	vendor, err := s.vendorRepo.FindVendorByOwnerID(vendorUserID)
	if err != nil {
		return err
	}
	if vendor == nil {
		return ErrVendorNotFound
	}

	booth, err := s.vendorRepo.FindBoothByID(boothID)
	if err != nil {
		return err
	}
	if booth == nil || booth.VendorID != vendor.ID {
		return errors.New("booth not found or access denied")
	}

	return s.vendorRepo.DeleteBooth(boothID)
}

func (s *vendorService) GetVendorOverview(vendorUserID string) (map[string]any, error) {
	vendor, err := s.vendorRepo.FindVendorByOwnerID(vendorUserID)
	if err != nil {
		return nil, err
	}
	if vendor == nil {
		return nil, ErrVendorNotFound
	}

	booths, err := s.vendorRepo.FindBoothsByVendorID(vendor.ID)
	if err != nil {
		return nil, err
	}

	var boothIDs []string
	for _, b := range booths {
		boothIDs = append(boothIDs, b.ID)
	}

	todaySales, totalTx, successTx, refundTx, err := s.vendorRepo.GetVendorOverviewMetrics(boothIDs)
	if err != nil {
		return nil, err
	}

	return map[string]any{
		"vendor":                  vendor,
		"today_sales":             todaySales,
		"total_transactions":      totalTx,
		"successful_transactions": successTx,
		"refunded_transactions":   refundTx,
		"booths_count":            len(booths),
	}, nil
}

func (s *vendorService) ListAvailableEventsForVendor(vendorUserID string) ([]map[string]any, error) {
	vendor, err := s.vendorRepo.FindVendorByOwnerID(vendorUserID)
	if err != nil {
		return nil, err
	}
	if vendor == nil {
		return nil, ErrVendorNotFound
	}

	events, err := s.vendorRepo.ListPublishedEventsInTenant(vendor.TenantID)
	if err != nil {
		return nil, err
	}

	evs, err := s.vendorRepo.ListEventVendorsByVendorID(vendor.ID, "")
	if err != nil {
		return nil, err
	}

	evMap := make(map[string]model.EventVendor)
	for _, ev := range evs {
		evMap[ev.EventID] = ev
	}

	var result []map[string]any
	for _, event := range events {
		item := map[string]any{
			"event": event,
		}
		if ev, exists := evMap[event.ID]; exists {
			item["participation"] = ev
		} else {
			item["participation"] = nil
		}
		result = append(result, item)
	}

	return result, nil
}

func (s *vendorService) SearchVendorsForOrganizer(organizerUserID string, search string) ([]model.Vendor, error) {
	org, err := s.organizerRepo.FindContextByUserID(organizerUserID)
	if err != nil {
		return nil, err
	}
	if org == nil {
		return nil, errors.New("organizer profile not found")
	}

	return s.vendorRepo.SearchVendorsInTenant(org.TenantID, search)
}

func (s *vendorService) GetVendorProfile(vendorUserID string) (*model.Vendor, error) {
	vendor, err := s.vendorRepo.FindVendorByOwnerID(vendorUserID)
	if err != nil {
		return nil, err
	}
	if vendor == nil {
		return nil, ErrVendorNotFound
	}
	return vendor, nil
}

// =========================================================================
// Vendor Gate Access Management (Own Booth Gates & Connected Event Gates)
// =========================================================================

func (s *vendorService) CreateVendorGate(vendorUserID string, req *CreateVendorGateRequest) (*model.Gate, error) {
	vendor, err := s.vendorRepo.FindVendorByOwnerID(vendorUserID)
	if err != nil {
		return nil, err
	}
	if vendor == nil {
		return nil, ErrVendorNotFound
	}

	var venueID *string
	var eventID *string
	if req.EventID != nil && *req.EventID != "" {
		eventID = req.EventID
		event, err := s.vendorRepo.FindEventByID(*req.EventID)
		if err == nil && event != nil {
			venueID = &event.VenueID
		}
	}

	accessCode := ""
	if req.AccessCode != nil && *req.AccessCode != "" {
		accessCode = *req.AccessCode
	} else {
		prefix := strings.ToUpper(strings.ReplaceAll(req.Name, " ", ""))
		if len(prefix) > 8 {
			prefix = prefix[:8]
		}
		if prefix == "" {
			prefix = "BOOTH"
		}
		accessCode = fmt.Sprintf("GATE-VND-%s-%s", prefix, strings.ToUpper(uuid.NewString()[:6]))
	}

	tokenPrefix := vendor.ID
	if len(tokenPrefix) > 8 {
		tokenPrefix = tokenPrefix[:8]
	}
	barcodeToken := fmt.Sprintf("GATE_VND_AUTH_%s_%s", tokenPrefix, strings.ToUpper(uuid.NewString()[:8]))

	currentStaffName := "Staff Scanner Vendor"
	if req.CurrentStaffName != nil && *req.CurrentStaffName != "" {
		currentStaffName = *req.CurrentStaffName
	}

	currentLocation := "Standby di Posisi Booth Gate"
	if req.CurrentLocation != nil && *req.CurrentLocation != "" {
		currentLocation = *req.CurrentLocation
	} else if req.Location != nil && *req.Location != "" {
		currentLocation = *req.Location
	}

	gate := &model.Gate{
		ID:               uuid.NewString(),
		VenueID:          venueID,
		EventID:          eventID,
		VendorID:         &vendor.ID,
		Name:             req.Name,
		Location:         req.Location,
		AccessCode:       accessCode,
		BarcodeToken:     &barcodeToken,
		CurrentStaffName: &currentStaffName,
		StaffPhone:       req.StaffPhone,
		CurrentLocation:  &currentLocation,
		Status:           model.GateStatusActive,
	}

	if err := s.vendorRepo.CreateVendorGate(gate); err != nil {
		return nil, err
	}

	return gate, nil
}

func (s *vendorService) ListVendorGates(vendorUserID string) ([]model.Gate, error) {
	vendor, err := s.vendorRepo.FindVendorByOwnerID(vendorUserID)
	if err != nil {
		return nil, err
	}
	if vendor == nil {
		return nil, ErrVendorNotFound
	}

	return s.vendorRepo.FindGatesByVendorID(vendor.ID)
}

func (s *vendorService) ListConnectedEventGates(vendorUserID string) ([]model.Gate, error) {
	vendor, err := s.vendorRepo.FindVendorByOwnerID(vendorUserID)
	if err != nil {
		return nil, err
	}
	if vendor == nil {
		return nil, ErrVendorNotFound
	}

	booths, err := s.vendorRepo.FindBoothsByVendorID(vendor.ID)
	if err != nil {
		return nil, err
	}

	seenEvents := make(map[string]bool)
	var allGates []model.Gate

	for _, b := range booths {
		if b.EventID == "" || seenEvents[b.EventID] {
			continue
		}
		seenEvents[b.EventID] = true

		gates, err := s.vendorRepo.FindGatesByEventID(b.EventID)
		if err == nil && len(gates) > 0 {
			allGates = append(allGates, gates...)
		}
	}

	return allGates, nil
}

func (s *vendorService) DeleteVendorGate(vendorUserID string, gateID string) error {
	vendor, err := s.vendorRepo.FindVendorByOwnerID(vendorUserID)
	if err != nil {
		return err
	}
	if vendor == nil {
		return ErrVendorNotFound
	}

	gate, err := s.vendorRepo.FindGateByID(gateID)
	if err != nil {
		return err
	}
	if gate == nil {
		return errors.New("gate not found")
	}

	if gate.VendorID == nil || *gate.VendorID != vendor.ID {
		return errors.New("unauthorized to delete this gate")
	}

	return s.vendorRepo.DeleteGate(gateID)
}

// =========================================================
// Vendor Product & Stock Inventory Implementation
// =========================================================

func (s *vendorService) CreateProduct(vendorUserID string, req *CreateProductRequest) (*model.Product, error) {
	vendor, err := s.vendorRepo.FindVendorByOwnerID(vendorUserID)
	if err != nil {
		return nil, err
	}
	if vendor == nil {
		return nil, ErrVendorNotFound
	}

	// 0. Entitlement & Subscription Limit check
	if s.entitlementSvc != nil {
		if err := s.entitlementSvc.CheckVendorLimit(vendorUserID, "products", 1); err != nil {
			return nil, err
		}
	}

	minStock := 5
	if req.MinStockAlert != nil && *req.MinStockAlert >= 0 {
		minStock = *req.MinStockAlert
	}
	category := model.ProductCategoryFood
	if req.Category != "" {
		category = req.Category
	}
	status := model.ProductStatusActive
	if req.Stock <= 0 {
		status = model.ProductStatusOutOfStock
	}

	sku := req.SKU
	if sku == nil || *sku == "" {
		catPrefix := category
		if len(catPrefix) > 4 {
			catPrefix = catPrefix[:4]
		}
		generated := fmt.Sprintf("PRD-%s-%s", strings.ToUpper(catPrefix), strings.ToUpper(uuid.NewString()[:6]))
		sku = &generated
	}

	var boothID *string
	if req.BoothID != nil && *req.BoothID != "" {
		booth, err := s.vendorRepo.FindBoothByID(*req.BoothID)
		if err == nil && booth != nil && booth.VendorID == vendor.ID {
			boothID = req.BoothID
		}
	}

	product := &model.Product{
		ID:            uuid.NewString(),
		VendorID:      vendor.ID,
		BoothID:       boothID,
		Name:          req.Name,
		SKU:           sku,
		Category:      category,
		Description:   req.Description,
		Price:         req.Price,
		CostPrice:     req.CostPrice,
		Stock:         req.Stock,
		MinStockAlert: minStock,
		ImageURL:      req.ImageURL,
		Status:        status,
	}

	if err := s.vendorRepo.CreateProduct(product); err != nil {
		return nil, err
	}

	return product, nil
}

func (s *vendorService) ListProducts(vendorUserID string, category, status string) ([]model.Product, error) {
	vendor, err := s.vendorRepo.FindVendorByOwnerID(vendorUserID)
	if err != nil {
		return nil, err
	}
	if vendor == nil {
		return nil, ErrVendorNotFound
	}

	return s.vendorRepo.FindProductsByVendorID(vendor.ID, category, status)
}

func (s *vendorService) GetProduct(vendorUserID string, productID string) (*model.Product, error) {
	vendor, err := s.vendorRepo.FindVendorByOwnerID(vendorUserID)
	if err != nil {
		return nil, err
	}
	if vendor == nil {
		return nil, ErrVendorNotFound
	}

	product, err := s.vendorRepo.FindProductByID(productID)
	if err != nil {
		return nil, err
	}
	if product == nil {
		return nil, errors.New("product not found")
	}
	if product.VendorID != vendor.ID {
		return nil, errors.New("unauthorized to view this product")
	}

	return product, nil
}

func (s *vendorService) UpdateProduct(vendorUserID string, productID string, req *UpdateProductRequest) (*model.Product, error) {
	vendor, err := s.vendorRepo.FindVendorByOwnerID(vendorUserID)
	if err != nil {
		return nil, err
	}
	if vendor == nil {
		return nil, ErrVendorNotFound
	}

	product, err := s.vendorRepo.FindProductByID(productID)
	if err != nil {
		return nil, err
	}
	if product == nil {
		return nil, errors.New("product not found")
	}
	if product.VendorID != vendor.ID {
		return nil, errors.New("unauthorized to update this product")
	}

	if req.BoothID != nil {
		if *req.BoothID == "" {
			product.BoothID = nil
		} else {
			booth, err := s.vendorRepo.FindBoothByID(*req.BoothID)
			if err == nil && booth != nil && booth.VendorID == vendor.ID {
				product.BoothID = req.BoothID
			} else {
				product.BoothID = nil
			}
		}
	}
	if req.Name != nil && *req.Name != "" {
		product.Name = *req.Name
	}
	if req.SKU != nil {
		product.SKU = req.SKU
	}
	if req.Category != nil && *req.Category != "" {
		product.Category = *req.Category
	}
	if req.Description != nil {
		product.Description = req.Description
	}
	if req.Price != nil && *req.Price >= 0 {
		product.Price = *req.Price
	}
	if req.CostPrice != nil {
		product.CostPrice = req.CostPrice
	}
	if req.Stock != nil {
		if *req.Stock < 0 {
			product.Stock = 0
		} else {
			product.Stock = *req.Stock
		}
		if product.Stock <= 0 {
			product.Status = model.ProductStatusOutOfStock
		} else if product.Status == model.ProductStatusOutOfStock {
			product.Status = model.ProductStatusActive
		}
	}
	if req.MinStockAlert != nil && *req.MinStockAlert >= 0 {
		product.MinStockAlert = *req.MinStockAlert
	}
	if req.ImageURL != nil {
		product.ImageURL = req.ImageURL
	}
	if req.Status != nil && *req.Status != "" {
		product.Status = *req.Status
	}

	if err := s.vendorRepo.UpdateProduct(product); err != nil {
		return nil, err
	}

	return product, nil
}

func (s *vendorService) DeleteProduct(vendorUserID string, productID string) error {
	vendor, err := s.vendorRepo.FindVendorByOwnerID(vendorUserID)
	if err != nil {
		return err
	}
	if vendor == nil {
		return ErrVendorNotFound
	}

	product, err := s.vendorRepo.FindProductByID(productID)
	if err != nil {
		return err
	}
	if product == nil {
		return errors.New("product not found")
	}
	if product.VendorID != vendor.ID {
		return errors.New("unauthorized to delete this product")
	}

	return s.vendorRepo.DeleteProduct(productID)
}

func (s *vendorService) AdjustStock(vendorUserID string, productID string, req *AdjustStockRequest) (*model.Product, error) {
	vendor, err := s.vendorRepo.FindVendorByOwnerID(vendorUserID)
	if err != nil {
		return nil, err
	}
	if vendor == nil {
		return nil, ErrVendorNotFound
	}

	product, err := s.vendorRepo.FindProductByID(productID)
	if err != nil {
		return nil, err
	}
	if product == nil {
		return nil, errors.New("product not found")
	}
	if product.VendorID != vendor.ID {
		return nil, errors.New("unauthorized to adjust stock for this product")
	}

	if req.NewStock != nil {
		if *req.NewStock < 0 {
			product.Stock = 0
		} else {
			product.Stock = *req.NewStock
		}
	} else {
		newStock := product.Stock + req.Adjustment
		if newStock < 0 {
			product.Stock = 0
		} else {
			product.Stock = newStock
		}
	}

	if product.Stock <= 0 {
		product.Status = model.ProductStatusOutOfStock
	} else if product.Status == model.ProductStatusOutOfStock {
		product.Status = model.ProductStatusActive
	}

	if err := s.vendorRepo.UpdateProduct(product); err != nil {
		return nil, err
	}

	return product, nil
}

// AssignProductToBooth assigns a master product into a specific vendor booth with dedicated stock.
func (s *vendorService) AssignProductToBooth(vendorUserID string, req *AssignProductToBoothRequest) (*model.Product, error) {
	vendor, err := s.vendorRepo.FindVendorByOwnerID(vendorUserID)
	if err != nil {
		return nil, err
	}
	if vendor == nil {
		return nil, ErrVendorNotFound
	}

	masterProduct, err := s.vendorRepo.FindProductByID(req.MasterProductID)
	if err != nil {
		return nil, err
	}
	if masterProduct == nil || masterProduct.VendorID != vendor.ID {
		return nil, errors.New("master produk tidak ditemukan")
	}

	if req.Stock > masterProduct.Stock {
		return nil, fmt.Errorf("stok yang dialokasikan (%d unit) melebihi stok yang tersedia di master katalog (%d unit)", req.Stock, masterProduct.Stock)
	}

	booth, err := s.vendorRepo.FindBoothByID(req.BoothID)
	if err != nil {
		return nil, err
	}
	if booth == nil || booth.VendorID != vendor.ID {
		return nil, errors.New("booth tidak ditemukan atau bukan milik vendor")
	}

	price := masterProduct.Price
	if req.Price != nil && *req.Price >= 0 {
		price = *req.Price
	}

	// Deduct distributed stock from master catalog
	masterProduct.Stock -= req.Stock
	if masterProduct.Stock <= 0 {
		masterProduct.Status = model.ProductStatusOutOfStock
	}
	if err := s.vendorRepo.UpdateProduct(masterProduct); err != nil {
		return nil, err
	}

	products, err := s.vendorRepo.FindProductsByVendorID(vendor.ID, "", "")
	if err != nil {
		return nil, err
	}

	for _, p := range products {
		if p.BoothID != nil && *p.BoothID == req.BoothID &&
			((p.MasterProductID != nil && *p.MasterProductID == masterProduct.ID) || p.ID == masterProduct.ID || p.Name == masterProduct.Name) {
			p.Stock += req.Stock
			p.Price = price
			p.Status = model.ProductStatusActive
			if err := s.vendorRepo.UpdateProduct(&p); err != nil {
				return nil, err
			}
			return &p, nil
		}
	}

	boothProduct := &model.Product{
		ID:              uuid.NewString(),
		VendorID:        vendor.ID,
		BoothID:         &req.BoothID,
		MasterProductID: &masterProduct.ID,
		Name:            masterProduct.Name,
		SKU:             masterProduct.SKU,
		Category:        masterProduct.Category,
		Description:     masterProduct.Description,
		Price:           price,
		CostPrice:       masterProduct.CostPrice,
		Stock:           req.Stock,
		MinStockAlert:   masterProduct.MinStockAlert,
		ImageURL:        masterProduct.ImageURL,
		Status:          model.ProductStatusActive,
	}

	if err := s.vendorRepo.CreateProduct(boothProduct); err != nil {
		return nil, err
	}

	return boothProduct, nil
}


