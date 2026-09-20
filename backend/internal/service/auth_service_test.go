package service

import (
	"errors"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
)

// MockUserRepository implements repository.UserRepository in-memory for testing.
type MockUserRepository struct {
	usersByID    map[string]*model.User
	usersByEmail map[string]*model.User
	subsByUserID map[string]*model.Subscription
}

func NewMockUserRepository() *MockUserRepository {
	return &MockUserRepository{
		usersByID:    make(map[string]*model.User),
		usersByEmail: make(map[string]*model.User),
		subsByUserID: make(map[string]*model.Subscription),
	}
}

func (m *MockUserRepository) Create(user *model.User) error {
	if _, exists := m.usersByEmail[user.Email]; exists {
		return errors.New("duplicate key error")
	}
	m.usersByID[user.ID] = user
	m.usersByEmail[user.Email] = user
	return nil
}

func (m *MockUserRepository) FindByEmail(email string) (*model.User, error) {
	return m.usersByEmail[email], nil
}

func (m *MockUserRepository) FindByID(id string) (*model.User, error) {
	return m.usersByID[id], nil
}

func (m *MockUserRepository) Update(user *model.User) error {
	if _, exists := m.usersByID[user.ID]; !exists {
		return errors.New("user not found")
	}
	m.usersByID[user.ID] = user
	m.usersByEmail[user.Email] = user
	return nil
}

func (m *MockUserRepository) FindStaffByUserID(userID string) (*model.OrganizerStaff, error) {
	return nil, nil
}

func (m *MockUserRepository) FindStaffByCode(staffCode string) (*model.OrganizerStaff, error) {
	return nil, nil
}

func (m *MockUserRepository) DeleteAllExcept(emails []string) error {
	// No-op implementation for tests; actual cleanup logic is not needed in unit tests.
	return nil
}


func (m *MockUserRepository) FindLatestSubscriptionByUserID(userID string) (*model.Subscription, error) {
	return m.subsByUserID[userID], nil
}

func (m *MockUserRepository) UpdateSubscriptionStatus(subscriptionID string, status string) error {
	for _, sub := range m.subsByUserID {
		if sub.ID == subscriptionID {
			sub.Status = status
			return nil
		}
	}
	return nil
}

func TestAuthService_Register(t *testing.T) {
	cfg := &config.Config{JWTSecret: "test-secret"}
	repo := NewMockUserRepository()
	authSvc := NewAuthService(repo, cfg)

	req := &RegisterRequest{
		Email:    "test@example.com",
		Password: "password123",
		Name:     "Test User",
	}

	// 1. Success Register
	user, err := authSvc.Register(req)
	if err != nil {
		t.Fatalf("Expected no error, got %v", err)
	}

	if user.Email != req.Email {
		t.Errorf("Expected email %s, got %s", req.Email, user.Email)
	}
	if user.Role != model.RoleVisitor {
		t.Errorf("Expected default role VISITOR, got %s", user.Role)
	}
	if user.ID == "" {
		t.Error("Expected generated UUID, got empty string")
	}

	// 2. Duplicate Register
	_, err = authSvc.Register(req)
	if !errors.Is(err, ErrEmailAlreadyExists) {
		t.Errorf("Expected ErrEmailAlreadyExists, got %v", err)
	}
}

func TestAuthService_Login(t *testing.T) {
	cfg := &config.Config{JWTSecret: "test-secret"}
	repo := NewMockUserRepository()
	authSvc := NewAuthService(repo, cfg)

	// Register a test user
	regReq := &RegisterRequest{
		Email:    "login@example.com",
		Password: "secure_password",
		Name:     "Login User",
	}
	_, err := authSvc.Register(regReq)
	if err != nil {
		t.Fatalf("Failed to pre-register user: %v", err)
	}

	// 1. Success Login
	loginReq := &LoginRequest{
		Email:    "login@example.com",
		Password: "secure_password",
	}
	resp, err := authSvc.Login(loginReq)
	if err != nil {
		t.Fatalf("Login failed: %v", err)
	}

	if resp.AccessToken == "" || resp.RefreshToken == "" {
		t.Error("Expected token strings, got empty")
	}
	if resp.User.Email != loginReq.Email {
		t.Errorf("Expected logged-in user email %s, got %s", loginReq.Email, resp.User.Email)
	}

	// 2. Failure Login - wrong password
	loginReq.Password = "wrong_password"
	_, err = authSvc.Login(loginReq)
	if !errors.Is(err, ErrInvalidCredentials) {
		t.Errorf("Expected ErrInvalidCredentials, got %v", err)
	}

	// 3. Failure Login - email not found
	loginReq.Email = "nonexistent@example.com"
	_, err = authSvc.Login(loginReq)
	if !errors.Is(err, ErrInvalidCredentials) {
		t.Errorf("Expected ErrInvalidCredentials, got %v", err)
	}
}

func TestAuthService_VerifyToken(t *testing.T) {
	cfg := &config.Config{JWTSecret: "super-secret-key-12345"}
	repo := NewMockUserRepository()
	authSvc := NewAuthService(repo, cfg)

	user := &model.User{
		ID:    "user-uuid-1",
		Role:  model.RoleVisitor,
	}

	// Generate token manually
	now := time.Now()
	claims := Claims{
		UserID: user.ID,
		Role:   user.Role,
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(now.Add(time.Hour)),
			IssuedAt:  jwt.NewNumericDate(now),
			Subject:   user.ID,
		},
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	tokenStr, _ := token.SignedString([]byte(cfg.JWTSecret))

	// Verify token
	verifiedClaims, err := authSvc.VerifyToken(tokenStr)
	if err != nil {
		t.Fatalf("Failed to verify valid token: %v", err)
	}

	if verifiedClaims.UserID != user.ID {
		t.Errorf("Expected UserID %s, got %s", user.ID, verifiedClaims.UserID)
	}

	// Verify invalid secret token
	token2 := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	tokenStr2, _ := token2.SignedString([]byte("wrong-secret"))
	_, err = authSvc.VerifyToken(tokenStr2)
	if !errors.Is(err, ErrInvalidToken) {
		t.Errorf("Expected ErrInvalidToken, got %v", err)
	}
}

func TestAuthService_SubscriptionLoginCheck(t *testing.T) {
	cfg := &config.Config{JWTSecret: "test-secret"}
	repo := NewMockUserRepository()
	authSvc := NewAuthService(repo, cfg)

	// Hash a standard password
	pwd := "password123"
	regReq := &RegisterRequest{
		Email:    "organizer@test.com",
		Password: pwd,
		Name:     "Test Organizer",
	}
	user, err := authSvc.Register(regReq)
	if err != nil {
		t.Fatalf("Failed to register: %v", err)
	}
	// Change user role to ORGANIZER
	user.Role = model.RoleOrganizer
	_ = repo.Update(user)

	// Scenario 1: Active Subscription -> Login succeeds
	tenantID := "tenant-1"
	futureDate := time.Now().Add(30 * 24 * time.Hour)
	activeSub := &model.Subscription{
		ID:        "sub-active-1",
		TenantID:  &tenantID,
		UserID:    &user.ID,
		Status:    model.SubscriptionStatusActive,
		StartDate: &time.Time{},
		EndDate:   &futureDate,
	}
	repo.subsByUserID[user.ID] = activeSub

	loginRes, err := authSvc.Login(&LoginRequest{Email: user.Email, Password: pwd})
	if err != nil {
		t.Fatalf("Expected successful login with active subscription, got error: %v", err)
	}
	if loginRes.User.ID != user.ID {
		t.Errorf("Expected user ID %s, got %s", user.ID, loginRes.User.ID)
	}

	// Scenario 2: Expired Subscription -> Login rejected with ErrSubscriptionExpired
	pastDate := time.Now().Add(-24 * time.Hour)
	expiredSub := &model.Subscription{
		ID:        "sub-expired-1",
		TenantID:  &tenantID,
		UserID:    &user.ID,
		Status:    model.SubscriptionStatusActive, // Was active, but end date passed
		StartDate: &time.Time{},
		EndDate:   &pastDate,
	}
	repo.subsByUserID[user.ID] = expiredSub

	_, err = authSvc.Login(&LoginRequest{Email: user.Email, Password: pwd})
	if err == nil {
		t.Fatalf("Expected login rejection for expired subscription, but login succeeded")
	}
	if !errors.Is(err, ErrSubscriptionExpired) {
		t.Errorf("Expected ErrSubscriptionExpired, got %v", err)
	}

	// Verify that user status is now INACTIVE in repo
	updatedUser, _ := repo.FindByID(user.ID)
	if updatedUser.Status != model.StatusInactive {
		t.Errorf("Expected user status to be INACTIVE, got %s", updatedUser.Status)
	}

	// Scenario 3: Login attempt when account status is INACTIVE
	_, err = authSvc.Login(&LoginRequest{Email: user.Email, Password: pwd})
	if err == nil || !errors.Is(err, ErrSubscriptionExpired) {
		t.Errorf("Expected ErrSubscriptionExpired on subsequent inactive login attempt, got %v", err)
	}
}

