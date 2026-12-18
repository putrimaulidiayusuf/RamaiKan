package service

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"math"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/repository"
	"golang.org/x/crypto/bcrypt"
)

// Request & Response DTOs
type CreateCashierRequest struct {
	Name  string  `json:"name" binding:"required,min=2"`
	Email *string `json:"email,omitempty"`
	Phone *string `json:"phone,omitempty"`
}

type CashierWithPlainCodeResponse struct {
	ID          string    `json:"id"`
	CashierCode string    `json:"cashierCode"`
	LoginCode   string    `json:"loginCode"` // Plain-text one-time reveal for Vendor
	Name        string    `json:"name"`
	Email       string    `json:"email"`
	Phone       *string   `json:"phone,omitempty"`
	Status      string    `json:"status"`
	CreatedAt   time.Time `json:"createdAt"`
}

type CashierListItemResponse struct {
	ID                string                    `json:"id"`
	CashierCode       string                    `json:"cashierCode"`
	Name              string                    `json:"name"`
	Email             string                    `json:"email"`
	Phone             *string                   `json:"phone,omitempty"`
	Status            string                    `json:"status"`
	CurrentBoothID    *string                   `json:"currentBoothId,omitempty"`
	CurrentBoothName  *string                   `json:"currentBoothName,omitempty"`
	TodayTransactions int64                     `json:"todayTransactions"`
	CreatedAt         time.Time                 `json:"createdAt"`
	ActiveAssignment  *model.CashierAssignment `json:"activeAssignment,omitempty"`
}

type CashierLoginRequest struct {
	LoginCode string `json:"loginCode" binding:"required"`
}

type CashierLoginResponse struct {
	AccessToken  string         `json:"accessToken"`
	RefreshToken string         `json:"refreshToken"`
	User         *model.User    `json:"user"`
	Cashier      *model.Cashier `json:"cashier"`
}

type CashierAssignmentResponse struct {
	HasActiveAssignment bool                     `json:"hasActiveAssignment"`
	Assignment          *model.CashierAssignment `json:"assignment,omitempty"`
	Booth               *model.Booth             `json:"booth,omitempty"`
	Vendor              *model.Vendor            `json:"vendor,omitempty"`
	Cashier             *model.Cashier           `json:"cashier,omitempty"`
}

type CreatePosOrderItemRequest struct {
	ProductID string `json:"productId" binding:"required,uuid"`
	Quantity  int    `json:"quantity" binding:"required,gte=1"`
}

type CreatePosOrderRequest struct {
	Items          []CreatePosOrderItemRequest `json:"items" binding:"required,min=1"`
	PaymentMethod  *string                     `json:"paymentMethod,omitempty"`
	Notes          *string                     `json:"notes,omitempty"`
	IdempotencyKey *string                     `json:"idempotencyKey,omitempty"`
}

type PosOrderResponse struct {
	Order          *model.PosOrder `json:"order"`
	QRPayload      string          `json:"qrPayload"`
	PaymentRef     string          `json:"paymentReference"`
	FormattedTotal string          `json:"formattedTotal"`
	SnapToken      string          `json:"snapToken,omitempty"`
	PaymentURL     string          `json:"paymentUrl,omitempty"`
}

type CashierStatsResponse struct {
	TodaySalesAmount float64 `json:"todaySalesAmount"`
	TodayTxCount     int64   `json:"todayTxCount"`
	Status           string  `json:"status"`
	BoothName        string  `json:"boothName"`
}

type VendorSalesReportResponse struct {
	TotalRevenue float64                          `json:"totalRevenue"`
	TotalTx      int64                            `json:"totalTx"`
	SuccessTx    int64                            `json:"successTx"`
	FailedTx     int64                            `json:"failedTx"`
	CancelledTx  int64                            `json:"cancelledTx"`
	PerBooth     []repository.BoothSalesSummary   `json:"perBooth"`
	PerCashier   []repository.CashierSalesSummary `json:"perCashier"`
}

type CashierService interface {
	// Vendor Management
	CreateCashier(vendorUserID string, req *CreateCashierRequest) (*CashierWithPlainCodeResponse, error)
	ListCashiers(vendorUserID string) ([]CashierListItemResponse, error)
	SetCashierStatus(vendorUserID string, cashierID string, active bool) error
	ResetLoginCode(vendorUserID string, cashierID string) (string, error)
	DeleteCashier(vendorUserID string, cashierID string) error

	// Booth Assignment
	AssignCashierToBooth(vendorUserID string, cashierID string, boothID string) (*model.CashierAssignment, error)
	UnassignCashier(vendorUserID string, cashierID string) error

	// Mobile Cashier Auth & Operations
	CashierLogin(loginCode string) (*CashierLoginResponse, error)
	GetCashierAssignment(cashierUserID string) (*CashierAssignmentResponse, error)
	GetBoothProducts(cashierUserID string) ([]model.Product, error)
	CreatePosOrder(cashierUserID string, req *CreatePosOrderRequest) (*PosOrderResponse, error)
	GetPosOrder(orderID string) (*model.PosOrder, error)
	ConfirmVisitorPayment(orderID string) (*model.PosOrder, error)
	SyncPosPaymentStatus(orderID string) (*model.PosOrder, error)
	HandleMidtransNotification(payload *MidtransNotificationPayload) (bool, error)
	GetCashierTransactions(cashierUserID string, filterDate string) ([]model.PosOrder, error)
	GetCashierStats(cashierUserID string) (*CashierStatsResponse, error)

	// Vendor Reporting
	GetVendorSalesReport(vendorUserID string) (*VendorSalesReportResponse, error)
	SetWalletRepository(repo repository.WalletRepository)
	SetEntitlementService(entitlementSvc EntitlementService)
	SetMidtransProvider(p PaymentProvider)
}

type cashierService struct {
	cashierRepo    repository.CashierRepository
	userRepo       repository.UserRepository
	vendorRepo     repository.VendorRepository
	walletRepo     repository.WalletRepository
	authSvc        AuthService
	cfg            *config.Config
	entitlementSvc EntitlementService
	midtrans       PaymentProvider
}

func (s *cashierService) SetWalletRepository(repo repository.WalletRepository) {
	s.walletRepo = repo
}

func (s *cashierService) SetEntitlementService(entitlementSvc EntitlementService) {
	s.entitlementSvc = entitlementSvc
}

func (s *cashierService) SetMidtransProvider(p PaymentProvider) {
	s.midtrans = p
}

func NewCashierService(
	cashierRepo repository.CashierRepository,
	userRepo repository.UserRepository,
	vendorRepo repository.VendorRepository,
	authSvc AuthService,
	cfg *config.Config,
) CashierService {
	return &cashierService{
		cashierRepo: cashierRepo,
		userRepo:    userRepo,
		vendorRepo:  vendorRepo,
		authSvc:     authSvc,
		cfg:         cfg,
	}
}

// Generate secure random alphanumeric string
func generateSecureCode(prefix string, length int) string {
	bytes := make([]byte, length)
	_, _ = rand.Read(bytes)
	code := strings.ToUpper(hex.EncodeToString(bytes)[:length])
	return fmt.Sprintf("%s-%s", prefix, code)
}

func (s *cashierService) resolveVendorByUserID(userID string) (*model.Vendor, error) {
	vendor, err := s.vendorRepo.FindVendorByOwnerID(userID)
	if err != nil {
		return nil, err
	}
	if vendor == nil {
		return nil, errors.New("profil vendor tidak ditemukan untuk akun ini")
	}
	return vendor, nil
}

func (s *cashierService) CreateCashier(vendorUserID string, req *CreateCashierRequest) (*CashierWithPlainCodeResponse, error) {
	vendor, err := s.resolveVendorByUserID(vendorUserID)
	if err != nil {
		return nil, err
	}

	// 0. Entitlement & Subscription Limit check
	if s.entitlementSvc != nil {
		if err := s.entitlementSvc.CheckVendorLimit(vendorUserID, "cashiers", 1); err != nil {
			return nil, err
		}
	}

	cashierCode := generateSecureCode("CSH", 6)
	loginCode := generateSecureCode("PIN", 8)

	// Hash the login code
	loginHash, err := bcrypt.GenerateFromPassword([]byte(loginCode), bcrypt.DefaultCost)
	if err != nil {
		return nil, fmt.Errorf("gagal mengenkripsi login code: %w", err)
	}

	// Email for user record
	email := fmt.Sprintf("cashier.%s@vendor.ramaikan.id", strings.ToLower(cashierCode))
	if req.Email != nil && *req.Email != "" {
		email = strings.TrimSpace(*req.Email)
		// Check duplicate email
		if existing, _ := s.userRepo.FindByEmail(email); existing != nil {
			return nil, errors.New("email sudah terdaftar pada pengguna lain")
		}
	}

	newUser := &model.User{
		ID:       uuid.New().String(),
		TenantID: &vendor.TenantID,
		Name:     strings.TrimSpace(req.Name),
		Email:    email,
		Password: string(loginHash),
		Phone:    req.Phone,
		Role:     model.RoleCashier,
		Status:   model.StatusActive,
	}

	if err := s.userRepo.Create(newUser); err != nil {
		return nil, fmt.Errorf("gagal membuat user kasir: %w", err)
	}

	cashier := &model.Cashier{
		ID:            uuid.New().String(),
		VendorID:      vendor.ID,
		UserID:        newUser.ID,
		CashierCode:   cashierCode,
		LoginCodeHash: string(loginHash),
		Phone:         req.Phone,
		Status:        model.CashierStatusActive,
	}

	if err := s.cashierRepo.CreateCashier(cashier); err != nil {
		return nil, fmt.Errorf("gagal menyimpan data kasir: %w", err)
	}

	// Audit Log
	desc := fmt.Sprintf("Kasir %s (%s) dibuat oleh vendor %s dengan kode %s", newUser.Name, newUser.Email, vendor.Name, cashier.CashierCode)
	_ = s.cashierRepo.CreateAuditLog(&model.AuditLog{
		ID:          uuid.NewString(),
		UserID:      &vendorUserID,
		Action:      "CASHIER_CREATED",
		EntityType:  "VENDOR_CASHIER",
		EntityID:    &cashier.ID,
		Description: &desc,
		CreatedAt:   time.Now(),
	})

	return &CashierWithPlainCodeResponse{
		ID:          cashier.ID,
		CashierCode: cashier.CashierCode,
		LoginCode:   loginCode,
		Name:        newUser.Name,
		Email:       newUser.Email,
		Phone:       cashier.Phone,
		Status:      cashier.Status,
		CreatedAt:   cashier.CreatedAt,
	}, nil
}

func (s *cashierService) ListCashiers(vendorUserID string) ([]CashierListItemResponse, error) {
	vendor, err := s.resolveVendorByUserID(vendorUserID)
	if err != nil {
		return nil, err
	}

	cashiers, err := s.cashierRepo.ListCashiersByVendorID(vendor.ID)
	if err != nil {
		return nil, err
	}

	var res []CashierListItemResponse
	for _, c := range cashiers {
		name := ""
		email := ""
		if c.User != nil {
			name = c.User.Name
			email = c.User.Email
		}

		// Find active assignment
		activeAssign, _ := s.cashierRepo.FindActiveAssignmentByCashierID(c.ID)
		var boothID, boothName *string
		if activeAssign != nil && activeAssign.Booth != nil {
			boothID = &activeAssign.BoothID
			bName := activeAssign.Booth.BoothName
			boothName = &bName
		}

		// Today's tx count
		_, todayTx, _ := s.cashierRepo.GetCashierTodayStats(c.ID)

		res = append(res, CashierListItemResponse{
			ID:                c.ID,
			CashierCode:       c.CashierCode,
			Name:              name,
			Email:             email,
			Phone:             c.Phone,
			Status:            c.Status,
			CurrentBoothID:    boothID,
			CurrentBoothName:  boothName,
			TodayTransactions: todayTx,
			CreatedAt:         c.CreatedAt,
			ActiveAssignment:  activeAssign,
		})
	}

	return res, nil
}

func (s *cashierService) SetCashierStatus(vendorUserID string, cashierID string, active bool) error {
	vendor, err := s.resolveVendorByUserID(vendorUserID)
	if err != nil {
		return err
	}

	cashier, err := s.cashierRepo.FindCashierByID(cashierID)
	if err != nil || cashier == nil {
		return errors.New("kasir tidak ditemukan")
	}
	if cashier.VendorID != vendor.ID {
		return errors.New("akses ditolak: kasir ini bukan milik vendor Anda")
	}

	if active {
		cashier.Status = model.CashierStatusActive
	} else {
		cashier.Status = model.CashierStatusInactive
		// End any active assignment
		if activeAssign, _ := s.cashierRepo.FindActiveAssignmentByCashierID(cashierID); activeAssign != nil {
			_ = s.cashierRepo.EndAssignment(activeAssign.ID, time.Now())
		}
	}

	// Update user status
	if cashier.User != nil {
		if active {
			cashier.User.Status = model.StatusActive
		} else {
			cashier.User.Status = model.StatusInactive
		}
		_ = s.userRepo.Update(cashier.User)
	}

	return s.cashierRepo.UpdateCashier(cashier)
}

func (s *cashierService) ResetLoginCode(vendorUserID string, cashierID string) (string, error) {
	vendor, err := s.resolveVendorByUserID(vendorUserID)
	if err != nil {
		return "", err
	}

	cashier, err := s.cashierRepo.FindCashierByID(cashierID)
	if err != nil || cashier == nil {
		return "", errors.New("kasir tidak ditemukan")
	}
	if cashier.VendorID != vendor.ID {
		return "", errors.New("akses ditolak: kasir bukan milik vendor Anda")
	}

	newLoginCode := generateSecureCode("PIN", 8)
	loginHash, err := bcrypt.GenerateFromPassword([]byte(newLoginCode), bcrypt.DefaultCost)
	if err != nil {
		return "", fmt.Errorf("gagal mengenkripsi login code baru: %w", err)
	}

	cashier.LoginCodeHash = string(loginHash)
	if err := s.cashierRepo.UpdateCashier(cashier); err != nil {
		return "", err
	}

	// Also update User password so standard JWT login aligns
	if cashier.User != nil {
		cashier.User.Password = string(loginHash)
		_ = s.userRepo.Update(cashier.User)
	}

	return newLoginCode, nil
}

func (s *cashierService) DeleteCashier(vendorUserID string, cashierID string) error {
	vendor, err := s.resolveVendorByUserID(vendorUserID)
	if err != nil {
		return err
	}

	cashier, err := s.cashierRepo.FindCashierByID(cashierID)
	if err != nil || cashier == nil {
		return errors.New("kasir tidak ditemukan")
	}
	if cashier.VendorID != vendor.ID {
		return errors.New("akses ditolak: kasir bukan milik vendor Anda")
	}

	err = s.cashierRepo.DeleteCashier(cashierID)
	if err == nil {
		desc := fmt.Sprintf("Kasir %s dihapus oleh vendor %s", cashier.CashierCode, vendor.Name)
		_ = s.cashierRepo.CreateAuditLog(&model.AuditLog{
			ID:          uuid.NewString(),
			UserID:      &vendorUserID,
			Action:      "CASHIER_DELETED",
			EntityType:  "VENDOR_CASHIER",
			EntityID:    &cashierID,
			Description: &desc,
			CreatedAt:   time.Now(),
		})
	}
	return err
}

func (s *cashierService) AssignCashierToBooth(vendorUserID string, cashierID string, boothID string) (*model.CashierAssignment, error) {
	vendor, err := s.resolveVendorByUserID(vendorUserID)
	if err != nil {
		return nil, err
	}

	cashier, err := s.cashierRepo.FindCashierByID(cashierID)
	if err != nil || cashier == nil {
		return nil, errors.New("kasir tidak ditemukan")
	}
	if cashier.VendorID != vendor.ID {
		return nil, errors.New("akses ditolak: kasir bukan milik vendor Anda")
	}
	if cashier.Status != model.CashierStatusActive {
		return nil, errors.New("tidak dapat menugaskan kasir yang sedang nonaktif")
	}

	// Verify booth belongs to vendor
	booth, err := s.vendorRepo.FindBoothByID(boothID)
	if err != nil || booth == nil {
		return nil, errors.New("booth tidak ditemukan")
	}
	if booth.VendorID != vendor.ID {
		return nil, errors.New("booth bukan milik vendor Anda")
	}

	now := time.Now()

	// Business Rule: End any existing active assignment for THIS cashier
	if existingCashierAssign, _ := s.cashierRepo.FindActiveAssignmentByCashierID(cashierID); existingCashierAssign != nil {
		_ = s.cashierRepo.EndAssignment(existingCashierAssign.ID, now)
	}

	// Business Rule: End any existing active assignment on THIS booth (single cashier per booth at a time)
	if existingBoothAssign, _ := s.cashierRepo.FindActiveAssignmentByBoothID(boothID); existingBoothAssign != nil {
		_ = s.cashierRepo.EndAssignment(existingBoothAssign.ID, now)
	}

	// Create new assignment
	assignment := &model.CashierAssignment{
		ID:        uuid.New().String(),
		CashierID: cashierID,
		BoothID:   boothID,
		StartAt:   now,
		Status:    model.AssignmentStatusActive,
	}

	if err := s.cashierRepo.CreateAssignment(assignment); err != nil {
		return nil, fmt.Errorf("gagal membuat penugasan kasir ke booth: %w", err)
	}

	assignment.Cashier = cashier
	assignment.Booth = booth

	// Audit Log
	loc := "-"
	if booth.BoothLocation != nil {
		loc = *booth.BoothLocation
	}
	desc := fmt.Sprintf("Kasir %s ditugaskan ke booth %s (%s)", cashier.CashierCode, booth.BoothName, loc)
	_ = s.cashierRepo.CreateAuditLog(&model.AuditLog{
		ID:          uuid.NewString(),
		UserID:      &vendorUserID,
		Action:      "CASHIER_ASSIGNED_BOOTH",
		EntityType:  "VENDOR_CASHIER",
		EntityID:    &cashierID,
		Description: &desc,
		CreatedAt:   now,
	})

	return assignment, nil
}

func (s *cashierService) UnassignCashier(vendorUserID string, cashierID string) error {
	vendor, err := s.resolveVendorByUserID(vendorUserID)
	if err != nil {
		return err
	}

	cashier, err := s.cashierRepo.FindCashierByID(cashierID)
	if err != nil || cashier == nil {
		return errors.New("kasir tidak ditemukan")
	}
	if cashier.VendorID != vendor.ID {
		return errors.New("akses ditolak: kasir bukan milik vendor Anda")
	}

	activeAssign, err := s.cashierRepo.FindActiveAssignmentByCashierID(cashierID)
	if err != nil || activeAssign == nil {
		return errors.New("kasir saat ini tidak memiliki penugasan booth aktif")
	}

	return s.cashierRepo.EndAssignment(activeAssign.ID, time.Now())
}

// Cashier Mobile Auth via Login Code
func (s *cashierService) CashierLogin(loginCode string) (*CashierLoginResponse, error) {
	cleanCode := strings.TrimSpace(loginCode)
	cleanCode = strings.Trim(cleanCode, `"'`)
	if cleanCode == "" {
		return nil, errors.New("login code tidak boleh kosong")
	}

	var matchedCashier *model.Cashier
	var matchedUser *model.User

	upperCode := strings.ToUpper(cleanCode)

	// 1. Try lookup by cashier_code first if code looks like CashierCode
	if strings.HasPrefix(upperCode, "CSH-") {
		c, err := s.cashierRepo.FindCashierByCode(upperCode)
		if err == nil && c != nil {
			matchedCashier = c
			matchedUser = c.User
		}
	} else if !strings.HasPrefix(upperCode, "PIN-") {
		c, err := s.cashierRepo.FindCashierByCode("CSH-" + upperCode)
		if err == nil && c != nil {
			matchedCashier = c
			matchedUser = c.User
		}
	}

	// 2. If not found by cashier_code, scan cashiers and verify hash against candidates
	if matchedCashier == nil {
		allCashiers, err := s.cashierRepo.ListAllActiveCashiers()
		if err == nil {
			rawNoPrefix := cleanCode
			if strings.HasPrefix(upperCode, "PIN-") || strings.HasPrefix(upperCode, "CSH-") {
				rawNoPrefix = cleanCode[4:]
			}
			upperNoPrefix := strings.ToUpper(rawNoPrefix)

			candidates := []string{
				cleanCode,
				upperCode,
				rawNoPrefix,
				upperNoPrefix,
				"PIN-" + upperNoPrefix,
				"CSH-" + upperNoPrefix,
			}

			for idx := range allCashiers {
				c := &allCashiers[idx]
				if strings.EqualFold(c.CashierCode, cleanCode) || strings.EqualFold(c.CashierCode, "CSH-"+cleanCode) || strings.EqualFold(c.CashierCode, "CSH-"+upperNoPrefix) {
					matchedCashier = c
					matchedUser = c.User
					break
				}
				for _, cand := range candidates {
					if c.LoginCodeHash != "" && bcrypt.CompareHashAndPassword([]byte(c.LoginCodeHash), []byte(cand)) == nil {
						matchedCashier = c
						matchedUser = c.User
						break
					}
					if c.User != nil && c.User.Password != "" && bcrypt.CompareHashAndPassword([]byte(c.User.Password), []byte(cand)) == nil {
						matchedCashier = c
						matchedUser = c.User
						break
					}
				}
				if matchedCashier != nil {
					break
				}
			}
		}
	}

	if matchedCashier == nil || matchedUser == nil {
		return nil, errors.New("kode login kasir tidak valid atau tidak terdaftar")
	}

	if matchedCashier.Status != model.CashierStatusActive || (matchedUser != nil && matchedUser.Status != model.StatusActive) {
		return nil, errors.New("akun kasir sedang dinonaktifkan oleh Vendor")
	}

	// Issue JWT tokens
	accessToken, err := s.authSvc.GenerateToken(matchedUser, 12*time.Hour)
	if err != nil {
		return nil, fmt.Errorf("gagal membuat access token: %w", err)
	}

	refreshToken, err := s.authSvc.GenerateToken(matchedUser, 7*24*time.Hour)
	if err != nil {
		return nil, fmt.Errorf("gagal membuat refresh token: %w", err)
	}

	return &CashierLoginResponse{
		AccessToken:  accessToken,
		RefreshToken: refreshToken,
		User:         matchedUser,
		Cashier:      matchedCashier,
	}, nil
}

func (s *cashierService) GetCashierAssignment(cashierUserID string) (*CashierAssignmentResponse, error) {
	cashier, err := s.cashierRepo.FindCashierByUserID(cashierUserID)
	if err != nil || cashier == nil {
		return nil, errors.New("profil kasir tidak ditemukan")
	}

	assign, err := s.cashierRepo.FindActiveAssignmentByCashierID(cashier.ID)
	if err != nil || assign == nil {
		return &CashierAssignmentResponse{
			HasActiveAssignment: false,
			Cashier:             cashier,
			Vendor:              cashier.Vendor,
		}, nil
	}

	booth, _ := s.vendorRepo.FindBoothByID(assign.BoothID)
	return &CashierAssignmentResponse{
		HasActiveAssignment: true,
		Assignment:          assign,
		Booth:               booth,
		Vendor:              cashier.Vendor,
		Cashier:             cashier,
	}, nil
}

func (s *cashierService) GetBoothProducts(cashierUserID string) ([]model.Product, error) {
	cashier, err := s.cashierRepo.FindCashierByUserID(cashierUserID)
	if err != nil || cashier == nil {
		return nil, errors.New("profil kasir tidak ditemukan")
	}

	assign, err := s.cashierRepo.FindActiveAssignmentByCashierID(cashier.ID)
	if err != nil || assign == nil {
		return nil, errors.New("kasir belum ditugaskan ke booth manapun. Hubungi vendor untuk assignment")
	}

	// Return ONLY products assigned to this booth
	return s.cashierRepo.FindBoothProducts(assign.BoothID)
}

func (s *cashierService) CreatePosOrder(cashierUserID string, req *CreatePosOrderRequest) (*PosOrderResponse, error) {
	cashier, err := s.cashierRepo.FindCashierByUserID(cashierUserID)
	if err != nil || cashier == nil {
		return nil, errors.New("profil kasir tidak ditemukan")
	}

	assign, err := s.cashierRepo.FindActiveAssignmentByCashierID(cashier.ID)
	if err != nil || assign == nil {
		return nil, errors.New("tidak dapat memproses pesanan: kasir belum ditugaskan ke booth aktif")
	}

	// Enforce Idempotency if key is provided
	if req.IdempotencyKey != nil && *req.IdempotencyKey != "" {
		if existing, _ := s.cashierRepo.FindPosOrderByIdempotencyKey(*req.IdempotencyKey); existing != nil {
			resp := &PosOrderResponse{
				Order:          existing,
				QRPayload:      existing.PaymentReference,
				PaymentRef:     existing.PaymentReference,
				FormattedTotal: fmt.Sprintf("Rp%s", formatRupiah(existing.TotalAmount)),
			}
			if existing.SnapToken != nil {
				resp.SnapToken = *existing.SnapToken
			}
			if existing.PaymentURL != nil && *existing.PaymentURL != "" {
				resp.PaymentURL = *existing.PaymentURL
				resp.QRPayload = *existing.PaymentURL
			}
			return resp, nil
		}
	}

	if len(req.Items) == 0 {
		return nil, errors.New("keranjang belanja kosong")
	}

	// Server-side price calculation
	var subtotal float64
	var orderItems []model.PosOrderItem

	for _, item := range req.Items {
		prod, err := s.cashierRepo.FindProductByID(item.ProductID)
		if err != nil || prod == nil {
			return nil, fmt.Errorf("produk ID %s tidak ditemukan", item.ProductID)
		}
		// Verify product belongs to current booth
		if prod.BoothID == nil || *prod.BoothID != assign.BoothID {
			return nil, fmt.Errorf("produk '%s' tidak terdaftar pada booth penugasan Anda", prod.Name)
		}
		if prod.Status != model.ProductStatusActive {
			return nil, fmt.Errorf("produk '%s' sedang nonaktif atau stok habis", prod.Name)
		}

		itemSubtotal := prod.Price * float64(item.Quantity)
		subtotal += itemSubtotal

		orderItems = append(orderItems, model.PosOrderItem{
			ID:        uuid.New().String(),
			ProductID: prod.ID,
			Name:      prod.Name,
			Price:     prod.Price,
			Quantity:  item.Quantity,
			Subtotal:  itemSubtotal,
		})
	}

	totalAmount := subtotal
	orderID := uuid.New().String()
	now := time.Now()
	orderNumber := fmt.Sprintf("TXN-%s-%s", now.Format("060102"), strings.ToUpper(orderID[:6]))
	paymentRef := fmt.Sprintf("RAMAI-POS-%s", strings.ToUpper(uuid.New().String()[:12]))

	paymentMethod := "MIDTRANS"
	if req.PaymentMethod != nil && strings.TrimSpace(*req.PaymentMethod) != "" {
		paymentMethod = strings.ToUpper(strings.TrimSpace(*req.PaymentMethod))
	}

	var snapToken *string
	var paymentURL *string
	qrPayload := paymentRef

	if paymentMethod == "MIDTRANS" && s.midtrans != nil {
		grossAmount := int64(math.Round(totalAmount))
		if grossAmount > 0 {
			snapItems := make([]MidtransSnapItem, 0, len(orderItems))
			var itemSum int64
			for _, it := range orderItems {
				unitPrice := int64(math.Round(it.Price))
				itemName := it.Name
				if len(itemName) > 50 {
					itemName = itemName[:50]
				}
				snapItems = append(snapItems, MidtransSnapItem{
					ID:       it.ProductID,
					Price:    unitPrice,
					Quantity: it.Quantity,
					Name:     itemName,
				})
				itemSum += unitPrice * int64(it.Quantity)
			}
			// Midtrans rejects requests if sum(item_details) != gross_amount
			if itemSum != grossAmount {
				snapItems = []MidtransSnapItem{
					{
						ID:       orderNumber,
						Price:    grossAmount,
						Quantity: 1,
						Name:     fmt.Sprintf("Pesanan POS %s", orderNumber),
					},
				}
			}

			custEmail := "pos@ramaikan.com"
			custName := "Pelanggan Booth"
			if cashier.Vendor != nil {
				if cashier.Vendor.Email != nil && *cashier.Vendor.Email != "" {
					custEmail = *cashier.Vendor.Email
				}
				if cashier.Vendor.Name != "" {
					custName = "Pelanggan " + cashier.Vendor.Name
				}
			}

			snapReq := &MidtransSnapRequest{
				TransactionDetails: MidtransTransactionDetails{
					OrderID:     paymentRef,
					GrossAmount: grossAmount,
				},
				CustomerDetails: &MidtransCustomerDetails{
					FirstName: custName,
					Email:     custEmail,
				},
				ItemDetails: snapItems,
			}

			snapResp, snapErr := s.midtrans.CreateSnapTransaction(snapReq)
			if snapErr != nil {
				return nil, fmt.Errorf("gagal membuat transaksi Midtrans Snap: %w", snapErr)
			}
			if snapResp != nil {
				if snapResp.Token != "" {
					tok := snapResp.Token
					snapToken = &tok
				}
				if snapResp.RedirectURL != "" {
					url := snapResp.RedirectURL
					paymentURL = &url
					qrPayload = url
				}
			}
		}
	}

	order := &model.PosOrder{
		ID:               orderID,
		OrderNumber:      orderNumber,
		PaymentReference: paymentRef,
		VendorID:         cashier.VendorID,
		BoothID:          assign.BoothID,
		CashierID:        &cashier.ID,
		Status:           model.PosOrderStatusPendingConfirmation,
		Subtotal:         subtotal,
		DiscountAmount:   0.00,
		TaxAmount:        0.00,
		TotalAmount:      totalAmount,
		PaymentMethod:    &paymentMethod,
		SnapToken:        snapToken,
		PaymentURL:       paymentURL,
		Notes:            req.Notes,
		IdempotencyKey:   req.IdempotencyKey,
		ExpiresAt:        now.Add(15 * time.Minute),
		CreatedAt:        now,
		UpdatedAt:        now,
		Items:            orderItems,
	}

	if err := s.cashierRepo.CreatePosOrder(order); err != nil {
		return nil, fmt.Errorf("gagal membuat transaksi POS: %w", err)
	}

	order.Vendor = cashier.Vendor
	order.Booth = assign.Booth
	order.Cashier = cashier

	resp := &PosOrderResponse{
		Order:          order,
		QRPayload:      qrPayload,
		PaymentRef:     paymentRef,
		FormattedTotal: fmt.Sprintf("Rp%s", formatRupiah(totalAmount)),
	}
	if snapToken != nil {
		resp.SnapToken = *snapToken
	}
	if paymentURL != nil {
		resp.PaymentURL = *paymentURL
	}
	return resp, nil
}

func (s *cashierService) GetPosOrder(orderID string) (*model.PosOrder, error) {
	order, err := s.cashierRepo.FindPosOrderByID(orderID)
	if err != nil || order == nil {
		// Try search by payment reference
		order, err = s.cashierRepo.FindPosOrderByPaymentReference(orderID)
		if err != nil || order == nil {
			return nil, errors.New("transaksi POS tidak ditemukan")
		}
	}
	return order, nil
}

func (s *cashierService) settlePosOrder(order *model.PosOrder, paymentMethod string) (*model.PosOrder, error) {
	if order.Status == model.PosOrderStatusCompleted {
		return order, nil
	}

	if order.Status != model.PosOrderStatusPendingConfirmation {
		return nil, fmt.Errorf("transaksi tidak dapat dibayar (status saat ini: %s)", order.Status)
	}

	now := time.Now()
	if now.After(order.ExpiresAt) {
		_ = s.cashierRepo.UpdatePosOrderStatus(order.ID, model.PosOrderStatusExpired, nil)
		return nil, errors.New("permintaan pembayaran telah kadaluarsa")
	}

	order.Status = model.PosOrderStatusCompleted
	order.ConfirmedAt = &now
	if paymentMethod != "" {
		m := paymentMethod
		order.PaymentMethod = &m
	}

	if err := s.cashierRepo.UpdatePosOrder(order); err != nil {
		return nil, fmt.Errorf("gagal mengonfirmasi pembayaran: %w", err)
	}

	// 1. Record BoothTransaction for booth sales metrics
	boothTxID := uuid.NewString()
	boothTx := &model.BoothTransaction{
		ID:        boothTxID,
		BoothID:   order.BoothID,
		Amount:    order.TotalAmount,
		Type:      model.BoothTxTypePurchase,
		Status:    model.BoothTxStatusCompleted,
		CreatedAt: now,
		UpdatedAt: now,
	}
	_ = s.vendorRepo.CreateBoothTransaction(boothTx)

	// 2. Credit Vendor's wallet
	if s.walletRepo != nil {
		if vendor, err := s.vendorRepo.FindVendorByID(order.VendorID); err == nil && vendor != nil {
			desc := fmt.Sprintf("Penjualan Kasir POS (%s) - Ref #%s", order.OrderNumber, order.PaymentReference)
			if vendor.OwnerID != nil && *vendor.OwnerID != "" {
				if wallet, err := s.walletRepo.GetOrCreateWallet(*vendor.OwnerID); err == nil && wallet != nil {
					_, _ = s.walletRepo.UpdateWalletBalanceWithTx(
						wallet.ID,
						order.TotalAmount,
						model.TxTypePayment,
						model.RefTypeBoothTransaction,
						boothTxID,
						desc,
						model.TxStatusCompleted,
					)
				}
			}
		}
	}

	return order, nil
}

// ConfirmVisitorPayment transitions PENDING_CONFIRMATION to COMPLETED (used for Cash/EDC/Transfer or demo fallback).
func (s *cashierService) ConfirmVisitorPayment(orderID string) (*model.PosOrder, error) {
	order, err := s.GetPosOrder(orderID)
	if err != nil {
		return nil, err
	}

	method := ""
	if order.PaymentMethod != nil {
		method = *order.PaymentMethod
	}
	return s.settlePosOrder(order, method)
}

// SyncPosPaymentStatus polls Midtrans transaction status for a POS order and settles it if paid.
func (s *cashierService) SyncPosPaymentStatus(orderID string) (*model.PosOrder, error) {
	order, err := s.GetPosOrder(orderID)
	if err != nil {
		return nil, err
	}

	if order.Status == model.PosOrderStatusCompleted {
		return order, nil
	}

	if s.midtrans != nil && order.Status == model.PosOrderStatusPendingConfirmation {
		payload, err := s.midtrans.GetTransactionStatus(order.PaymentReference)
		if err == nil && payload != nil {
			internalStatus := s.midtrans.MapStatus(payload.TransactionStatus, payload.FraudStatus)
			switch internalStatus {
			case model.PaymentStatusSettled:
				method := s.midtrans.MapPaymentMethod(payload.PaymentType)
				return s.settlePosOrder(order, method)
			case model.PaymentStatusExpired:
				_ = s.cashierRepo.UpdatePosOrderStatus(order.ID, model.PosOrderStatusExpired, nil)
				order.Status = model.PosOrderStatusExpired
				return order, nil
			case model.PaymentStatusFailed:
				_ = s.cashierRepo.UpdatePosOrderStatus(order.ID, model.PosOrderStatusCancelled, nil)
				order.Status = model.PosOrderStatusCancelled
				return order, nil
			}
		}
	}

	return order, nil
}

// HandleMidtransNotification processes an incoming Midtrans webhook notification for a POS order.
func (s *cashierService) HandleMidtransNotification(payload *MidtransNotificationPayload) (bool, error) {
	if payload == nil || payload.OrderID == "" {
		return false, nil
	}

	order, err := s.cashierRepo.FindPosOrderByPaymentReference(payload.OrderID)
	if err != nil || order == nil {
		return false, err
	}

	if s.midtrans == nil {
		return true, nil
	}

	internalStatus := s.midtrans.MapStatus(payload.TransactionStatus, payload.FraudStatus)
	switch internalStatus {
	case model.PaymentStatusSettled:
		method := s.midtrans.MapPaymentMethod(payload.PaymentType)
		_, err := s.settlePosOrder(order, method)
		return true, err
	case model.PaymentStatusExpired:
		_ = s.cashierRepo.UpdatePosOrderStatus(order.ID, model.PosOrderStatusExpired, nil)
		return true, nil
	case model.PaymentStatusFailed:
		_ = s.cashierRepo.UpdatePosOrderStatus(order.ID, model.PosOrderStatusCancelled, nil)
		return true, nil
	default:
		return true, nil
	}
}

func (s *cashierService) GetCashierTransactions(cashierUserID string, filterDate string) ([]model.PosOrder, error) {
	cashier, err := s.cashierRepo.FindCashierByUserID(cashierUserID)
	if err != nil || cashier == nil {
		return nil, errors.New("profil kasir tidak ditemukan")
	}

	return s.cashierRepo.ListPosOrdersByCashier(cashier.ID, filterDate)
}

func (s *cashierService) GetCashierStats(cashierUserID string) (*CashierStatsResponse, error) {
	cashier, err := s.cashierRepo.FindCashierByUserID(cashierUserID)
	if err != nil || cashier == nil {
		return nil, errors.New("profil kasir tidak ditemukan")
	}

	totalSales, txCount, err := s.cashierRepo.GetCashierTodayStats(cashier.ID)
	if err != nil {
		return nil, err
	}

	boothName := "-"
	if assign, _ := s.cashierRepo.FindActiveAssignmentByCashierID(cashier.ID); assign != nil && assign.Booth != nil {
		boothName = assign.Booth.BoothName
	}

	return &CashierStatsResponse{
		TodaySalesAmount: totalSales,
		TodayTxCount:     txCount,
		Status:           cashier.Status,
		BoothName:        boothName,
	}, nil
}

func (s *cashierService) GetVendorSalesReport(vendorUserID string) (*VendorSalesReportResponse, error) {
	vendor, err := s.resolveVendorByUserID(vendorUserID)
	if err != nil {
		return nil, err
	}

	rev, totalTx, successTx, failedTx, cancelledTx, err := s.cashierRepo.GetVendorSalesOverview(vendor.ID)
	if err != nil {
		return nil, err
	}

	boothSummary, _ := s.cashierRepo.GetVendorBoothSalesBreakdown(vendor.ID)
	cashierSummary, _ := s.cashierRepo.GetVendorCashierSalesBreakdown(vendor.ID)

	return &VendorSalesReportResponse{
		TotalRevenue: rev,
		TotalTx:      totalTx,
		SuccessTx:    successTx,
		FailedTx:     failedTx,
		CancelledTx:  cancelledTx,
		PerBooth:     boothSummary,
		PerCashier:   cashierSummary,
	}, nil
}

func formatRupiah(amount float64) string {
	str := fmt.Sprintf("%.0f", amount)
	n := len(str)
	if n <= 3 {
		return str
	}
	var res []string
	rem := n % 3
	if rem > 0 {
		res = append(res, str[:rem])
	}
	for i := rem; i < n; i += 3 {
		res = append(res, str[i:i+3])
	}
	return strings.Join(res, ".")
}
