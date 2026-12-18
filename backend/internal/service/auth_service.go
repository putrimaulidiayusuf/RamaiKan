package service

import (
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/repository"
	"golang.org/x/crypto/bcrypt"
)

var (
	ErrEmailAlreadyExists   = errors.New("email address is already registered")
	ErrInvalidCredentials   = errors.New("invalid email or password")
	ErrInvalidToken         = errors.New("invalid token")
	ErrExpiredToken         = errors.New("token has expired")
	ErrSubscriptionExpired  = errors.New("Your subscription has expired. Please contact RamaiKan administrator.")
)

// Claims defines custom JWT claims.
type Claims struct {
	UserID   string  `json:"userId"`
	TenantID *string `json:"tenantId,omitempty"`
	Role     string  `json:"role"`
	jwt.RegisteredClaims
}

// RegisterRequest holds data for registering a new user.
type RegisterRequest struct {
	Email    string  `json:"email" binding:"required,email"`
	Password string  `json:"password" binding:"required,min=8"`
	Name     string  `json:"name" binding:"required,min=2"`
	Phone    *string `json:"phone"`
	TenantID *string `json:"-"` // Resolved from context header if applicable
}

// LoginRequest holds user credentials for logging in.
type LoginRequest struct {
	Email     string  `json:"email" binding:"required,email"`
	Password  string  `json:"password" binding:"required"`
	StaffCode *string `json:"staffCode,omitempty"`
}

// LoginResponse contains authentication tokens and user details.
type LoginResponse struct {
	AccessToken  string                `json:"accessToken"`
	RefreshToken string                `json:"refreshToken"`
	User         *model.User           `json:"user"`
	Staff        *model.OrganizerStaff `json:"staff,omitempty"`
}

// RefreshRequest holds the refresh token for renewal.
type RefreshRequest struct {
	RefreshToken string `json:"refreshToken" binding:"required"`
}

// RefreshResponse contains the newly issued access and refresh tokens.
type RefreshResponse struct {
	AccessToken  string `json:"accessToken"`
	RefreshToken string `json:"refreshToken"`
}

// AuthService defines the business actions for authentication.
type AuthService interface {
	Register(req *RegisterRequest) (*model.User, error)
	Login(req *LoginRequest) (*LoginResponse, error)
	StaffLogin(staffCode string) (*LoginResponse, error)
	Refresh(req *RefreshRequest) (*RefreshResponse, error)
	VerifyToken(tokenStr string) (*Claims, error)
	GenerateToken(user *model.User, duration time.Duration) (string, error)
}

type authService struct {
	repo repository.UserRepository
	cfg  *config.Config
}

// NewAuthService creates a new AuthService instance.
func NewAuthService(repo repository.UserRepository, cfg *config.Config) AuthService {
	return &authService{
		repo: repo,
		cfg:  cfg,
	}
}

// Register creates a new visitor user with hashed password and UUID ID.
func (s *authService) Register(req *RegisterRequest) (*model.User, error) {
	cleanEmail := strings.TrimSpace(strings.ToLower(req.Email))
	// Check if email already exists
	existing, err := s.repo.FindByEmail(cleanEmail)
	if err != nil {
		return nil, fmt.Errorf("failed to check existing email: %w", err)
	}
	if existing != nil {
		return nil, ErrEmailAlreadyExists
	}

	// Hash password
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		return nil, fmt.Errorf("failed to hash password: %w", err)
	}

	// Default role is VISITOR
	user := &model.User{
		ID:       uuid.New().String(),
		TenantID: req.TenantID,
		Name:     strings.TrimSpace(req.Name),
		Email:    cleanEmail,
		Password: string(hashedPassword),
		Phone:    req.Phone,
		Role:     model.RoleVisitor,
		Status:   model.StatusActive,
	}

	if err := s.repo.Create(user); err != nil {
		return nil, fmt.Errorf("failed to save user: %w", err)
	}

	return user, nil
}

// Login verifies credentials and issues tokens.
func (s *authService) Login(req *LoginRequest) (*LoginResponse, error) {
	cleanEmail := strings.TrimSpace(strings.ToLower(req.Email))
	user, err := s.repo.FindByEmail(cleanEmail)
	if err != nil {
		return nil, fmt.Errorf("failed to find user: %w", err)
	}
	if user == nil {
		return nil, ErrInvalidCredentials
	}

	// Compare password
	if err := bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(req.Password)); err != nil {
		return nil, ErrInvalidCredentials
	}

	// Subscription expiration check for ORGANIZER and VENDOR
	if user.Role == model.RoleOrganizer || user.Role == model.RoleVendor {
		sub, err := s.repo.FindLatestSubscriptionByUserID(user.ID)
		if err != nil {
			return nil, fmt.Errorf("failed to check subscription status: %w", err)
		}
		if sub != nil {
			if sub.EndDate != nil && time.Now().After(*sub.EndDate) {
				_ = s.repo.UpdateSubscriptionStatus(sub.ID, model.SubscriptionStatusExpired)
				user.Status = model.StatusInactive
				_ = s.repo.Update(user)
				return nil, ErrSubscriptionExpired
			}
			if sub.Status == model.SubscriptionStatusExpired || sub.Status == model.SubscriptionStatusInactive {
				return nil, ErrSubscriptionExpired
			}
		}
	}

	if user.Status != model.StatusActive {
		if user.Role == model.RoleOrganizer || user.Role == model.RoleVendor {
			return nil, ErrSubscriptionExpired
		}
		return nil, fmt.Errorf("user account status is %s", user.Status)
	}

	var staff *model.OrganizerStaff
	if user.Role == model.RoleGateStaff {
		sRecord, err := s.repo.FindStaffByUserID(user.ID)
		if err != nil {
			return nil, fmt.Errorf("failed to load staff data: %w", err)
		}
		if sRecord == nil {
			return nil, errors.New("data akun petugas gate tidak ditemukan di organizer")
		}
		if req.StaffCode != nil && strings.TrimSpace(*req.StaffCode) != "" {
			cleanCode := strings.ToUpper(strings.TrimSpace(*req.StaffCode))
			if sRecord.StaffCode == nil || strings.ToUpper(strings.TrimSpace(*sRecord.StaffCode)) != cleanCode {
				return nil, errors.New("kode staff tidak cocok dengan akun petugas yang terdaftar")
			}
		}
		if sRecord.Status != "ACTIVE" {
			return nil, errors.New("akun petugas gate sedang dinonaktifkan oleh organizer")
		}
		staff = sRecord
	}

	// Issue tokens
	accessToken, err := s.GenerateToken(user, time.Hour)
	if err != nil {
		return nil, fmt.Errorf("failed to generate access token: %w", err)
	}

	refreshToken, err := s.GenerateToken(user, 7*24*time.Hour)
	if err != nil {
		return nil, fmt.Errorf("failed to generate refresh token: %w", err)
	}

	return &LoginResponse{
		AccessToken:  accessToken,
		RefreshToken: refreshToken,
		User:         user,
		Staff:        staff,
	}, nil
}

// StaffLogin logs in a gate staff member using only their unique staff code or QR card.
func (s *authService) StaffLogin(staffCode string) (*LoginResponse, error) {
	cleanCode := strings.TrimSpace(staffCode)
	if cleanCode == "" {
		return nil, errors.New("kode petugas gate wajib diisi")
	}

	staff, err := s.repo.FindStaffByCode(cleanCode)
	if err != nil {
		return nil, fmt.Errorf("gagal memuat data petugas gate: %w", err)
	}
	if staff == nil {
		return nil, errors.New("kode petugas gate tidak ditemukan atau belum terdaftar")
	}

	if staff.Status != "ACTIVE" {
		return nil, errors.New("akun petugas gate sedang dinonaktifkan oleh organizer")
	}

	user := staff.User
	if user == nil {
		user, err = s.repo.FindByID(staff.UserID)
		if err != nil || user == nil {
			return nil, errors.New("data akun pengguna petugas gate tidak ditemukan")
		}
	}

	if user.Status != model.StatusActive {
		return nil, fmt.Errorf("user account status is %s", user.Status)
	}

	// Issue tokens
	accessToken, err := s.GenerateToken(user, time.Hour)
	if err != nil {
		return nil, fmt.Errorf("failed to generate access token: %w", err)
	}

	refreshToken, err := s.GenerateToken(user, 7*24*time.Hour)
	if err != nil {
		return nil, fmt.Errorf("failed to generate refresh token: %w", err)
	}

	return &LoginResponse{
		AccessToken:  accessToken,
		RefreshToken: refreshToken,
		User:         user,
		Staff:        staff,
	}, nil
}

// Refresh generates a new access token and refresh token using a valid refresh token.
func (s *authService) Refresh(req *RefreshRequest) (*RefreshResponse, error) {
	claims, err := s.VerifyToken(req.RefreshToken)
	if err != nil {
		return nil, err
	}

	user, err := s.repo.FindByID(claims.UserID)
	if err != nil {
		return nil, fmt.Errorf("failed to find user: %w", err)
	}
	if user == nil {
		return nil, ErrInvalidToken
	}

	if user.Status != model.StatusActive {
		return nil, fmt.Errorf("user account status is %s", user.Status)
	}

	// Re-issue tokens
	accessToken, err := s.GenerateToken(user, time.Hour)
	if err != nil {
		return nil, fmt.Errorf("failed to generate access token: %w", err)
	}

	refreshToken, err := s.GenerateToken(user, 7*24*time.Hour)
	if err != nil {
		return nil, fmt.Errorf("failed to generate refresh token: %w", err)
	}

	return &RefreshResponse{
		AccessToken:  accessToken,
		RefreshToken: refreshToken,
	}, nil
}

// VerifyToken decodes and validates a JWT token string.
func (s *authService) VerifyToken(tokenStr string) (*Claims, error) {
	token, err := jwt.ParseWithClaims(tokenStr, &Claims{}, func(token *jwt.Token) (interface{}, error) {
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
		}
		return []byte(s.cfg.JWTSecret), nil
	})

	if err != nil {
		if errors.Is(err, jwt.ErrTokenExpired) {
			return nil, ErrExpiredToken
		}
		return nil, ErrInvalidToken
	}

	claims, ok := token.Claims.(*Claims)
	if !ok || !token.Valid {
		return nil, ErrInvalidToken
	}

	return claims, nil
}

// GenerateToken creates a signed JWT token.
func (s *authService) GenerateToken(user *model.User, duration time.Duration) (string, error) {
	now := time.Now()
	claims := Claims{
		UserID:   user.ID,
		TenantID: user.TenantID,
		Role:     user.Role,
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(now.Add(duration)),
			IssuedAt:  jwt.NewNumericDate(now),
			NotBefore: jwt.NewNumericDate(now),
			Subject:   user.ID,
			Issuer:    "ramai_kan_auth",
		},
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	tokenStr, err := token.SignedString([]byte(s.cfg.JWTSecret))
	if err != nil {
		return "", err
	}

	return tokenStr, nil
}
