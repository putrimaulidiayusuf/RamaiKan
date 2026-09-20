package service

import (
	"bytes"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/repository"
	"golang.org/x/crypto/bcrypt"
)

var (
	ErrOAuthProviderUnsupported = errors.New("unsupported OAuth provider")
	ErrOAuthNotConfigured       = errors.New("OAuth provider credentials not configured in environment")
	ErrOAuthExchangeFailed      = errors.New("failed to exchange authorization code with provider")
	ErrOAuthProfileFailed       = errors.New("failed to retrieve user profile from provider")
)

type OAuthUserProfile struct {
	ID        string
	Name      string
	Email     string
	AvatarURL *string
	Provider  string
}

type OAuthService interface {
	GetAuthURL(provider string) (string, string, error)
	HandleCallback(provider, code, state string) (*LoginResponse, error)
}

type oauthService struct {
	repo    repository.UserRepository
	cfg     *config.Config
	authSvc AuthService
	client  *http.Client
}

func NewOAuthService(repo repository.UserRepository, cfg *config.Config, authSvc AuthService) OAuthService {
	return &oauthService{
		repo:    repo,
		cfg:     cfg,
		authSvc: authSvc,
		client:  &http.Client{Timeout: 30 * time.Second},
	}
}

// GenerateRandomState generates a secure random string for CSRF state parameter.
func GenerateRandomState() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

func (s *oauthService) GetAuthURL(provider string) (string, string, error) {
	state := GenerateRandomState()
	providerLower := strings.ToLower(provider)

	switch providerLower {
	case "google":
		if s.cfg.GoogleClientID == "" {
			return "", "", fmt.Errorf("%w: GOOGLE_CLIENT_ID is not configured", ErrOAuthNotConfigured)
		}
		authURL := fmt.Sprintf(
			"https://accounts.google.com/o/oauth2/v2/auth?client_id=%s&redirect_uri=%s&response_type=code&scope=%s&state=%s&access_type=offline&prompt=select_account",
			url.QueryEscape(s.cfg.GoogleClientID),
			url.QueryEscape(s.cfg.GoogleRedirectURL),
			url.QueryEscape("openid email profile"),
			url.QueryEscape(state),
		)
		return authURL, state, nil

	case "facebook":
		if s.cfg.FacebookClientID == "" {
			return "", "", fmt.Errorf("%w: FACEBOOK_CLIENT_ID is not configured", ErrOAuthNotConfigured)
		}
		authURL := fmt.Sprintf(
			"https://www.facebook.com/v19.0/dialog/oauth?client_id=%s&redirect_uri=%s&state=%s&scope=%s",
			url.QueryEscape(s.cfg.FacebookClientID),
			url.QueryEscape(s.cfg.FacebookRedirectURL),
			url.QueryEscape(state),
			url.QueryEscape("email,public_profile"),
		)
		return authURL, state, nil

	case "tiktok":
		if s.cfg.TikTokClientKey == "" {
			return "", "", fmt.Errorf("%w: TIKTOK_CLIENT_KEY is not configured", ErrOAuthNotConfigured)
		}
		authURL := fmt.Sprintf(
			"https://www.tiktok.com/v2/auth/authorize/?client_key=%s&redirect_uri=%s&response_type=code&scope=%s&state=%s",
			url.QueryEscape(s.cfg.TikTokClientKey),
			url.QueryEscape(s.cfg.TikTokRedirectURL),
			url.QueryEscape("user.info.basic,user.info.profile"),
			url.QueryEscape(state),
		)
		return authURL, state, nil

	default:
		return "", "", ErrOAuthProviderUnsupported
	}
}

func (s *oauthService) HandleCallback(provider, code, state string) (*LoginResponse, error) {
	providerLower := strings.ToLower(provider)

	var profile *OAuthUserProfile
	var err error

	switch providerLower {
	case "google":
		profile, err = s.exchangeGoogle(code)
	case "facebook":
		profile, err = s.exchangeFacebook(code)
	case "tiktok":
		profile, err = s.exchangeTikTok(code)
	default:
		return nil, ErrOAuthProviderUnsupported
	}

	if err != nil {
		return nil, err
	}

	// Find or register user
	user, err := s.repo.FindByEmail(profile.Email)
	if err != nil {
		return nil, fmt.Errorf("failed to lookup user: %w", err)
	}

	if user == nil {
		// Auto-register visitor user
		randomPasswordBytes := make([]byte, 24)
		_, _ = rand.Read(randomPasswordBytes)
		hashedPassword, err := bcrypt.GenerateFromPassword(randomPasswordBytes, bcrypt.DefaultCost)
		if err != nil {
			return nil, fmt.Errorf("failed to hash generated password: %w", err)
		}

		user = &model.User{
			ID:         uuid.New().String(),
			Name:       profile.Name,
			Email:      profile.Email,
			Password:   string(hashedPassword),
			Role:       model.RoleVisitor,
			Provider:   strings.ToUpper(provider),
			ProviderID: &profile.ID,
			AvatarURL:  profile.AvatarURL,
			Status:     model.StatusActive,
		}

		if err := s.repo.Create(user); err != nil {
			// In case of duplicate key or concurrent requests, re-fetch the existing user
			if existingUser, lookupErr := s.repo.FindByEmail(profile.Email); lookupErr == nil && existingUser != nil {
				user = existingUser
			} else {
				return nil, fmt.Errorf("failed to create oauth user: %w", err)
			}
		}
	} else {
		// Update user provider metadata if not set
		if user.Provider == "LOCAL" || user.Provider == "" {
			user.Provider = strings.ToUpper(provider)
			user.ProviderID = &profile.ID
			if profile.AvatarURL != nil {
				user.AvatarURL = profile.AvatarURL
			}
			_ = s.repo.Update(user)
		}
	}

	if user.Status != model.StatusActive {
		return nil, fmt.Errorf("user account status is %s", user.Status)
	}

	// Direct token generation
	accessToken, err := s.generateToken(user, time.Hour)
	if err != nil {
		return nil, fmt.Errorf("failed to generate access token: %w", err)
	}

	refreshToken, err := s.generateToken(user, 7*24*time.Hour)
	if err != nil {
		return nil, fmt.Errorf("failed to generate refresh token: %w", err)
	}

	return &LoginResponse{
		AccessToken:  accessToken,
		RefreshToken: refreshToken,
		User:         user,
	}, nil
}

func (s *oauthService) exchangeGoogle(code string) (*OAuthUserProfile, error) {
	if s.cfg.GoogleClientID == "" || s.cfg.GoogleClientSecret == "" {
		return nil, fmt.Errorf("%w: GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET is missing", ErrOAuthNotConfigured)
	}

	// 1. Exchange code for access token
	tokenURL := "https://oauth2.googleapis.com/token"
	form := url.Values{
		"code":          {code},
		"client_id":     {s.cfg.GoogleClientID},
		"client_secret": {s.cfg.GoogleClientSecret},
		"redirect_uri":  {s.cfg.GoogleRedirectURL},
		"grant_type":    {"authorization_code"},
	}

	resp, err := s.client.PostForm(tokenURL, form)
	if err != nil {
		return nil, fmt.Errorf("%w: %v", ErrOAuthExchangeFailed, err)
	}
	defer resp.Body.Close()

	bodyBytes, _ := io.ReadAll(resp.Body)
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("%w: google token error %s: %s", ErrOAuthExchangeFailed, resp.Status, string(bodyBytes))
	}

	var tokenData struct {
		AccessToken string `json:"access_token"`
		IDToken     string `json:"id_token"`
	}
	if err := json.Unmarshal(bodyBytes, &tokenData); err != nil {
		return nil, fmt.Errorf("failed to parse google token response: %w", err)
	}

	// 2. Direct fast-path: Decode id_token JWT claims if present (0ms latency, eliminates userinfo timeout)
	if tokenData.IDToken != "" {
		if profile, err := parseGoogleIDToken(tokenData.IDToken); err == nil && profile != nil && profile.Email != "" {
			return profile, nil
		}
	}

	// Fallback: Fetch User Profile via HTTP if id_token was absent or failed to parse
	userInfoURL := "https://www.googleapis.com/oauth2/v3/userinfo"
	req, err := http.NewRequest("GET", userInfoURL, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+tokenData.AccessToken)

	userResp, err := s.client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("%w: %v", ErrOAuthProfileFailed, err)
	}
	defer userResp.Body.Close()

	userBody, _ := io.ReadAll(userResp.Body)
	if userResp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("%w: google userinfo error %s: %s", ErrOAuthProfileFailed, userResp.Status, string(userBody))
	}

	var googleUser struct {
		Sub     string `json:"sub"`
		Name    string `json:"name"`
		Email   string `json:"email"`
		Picture string `json:"picture"`
	}
	if err := json.Unmarshal(userBody, &googleUser); err != nil {
		return nil, fmt.Errorf("failed to parse google userinfo: %w", err)
	}

	if googleUser.Email == "" {
		return nil, errors.New("google account did not return a verified email address")
	}

	var avatar *string
	if googleUser.Picture != "" {
		avatar = &googleUser.Picture
	}

	name := googleUser.Name
	if name == "" {
		name = strings.Split(googleUser.Email, "@")[0]
	}

	return &OAuthUserProfile{
		ID:        googleUser.Sub,
		Name:      name,
		Email:     googleUser.Email,
		AvatarURL: avatar,
		Provider:  "GOOGLE",
	}, nil
}

// parseGoogleIDToken safely extracts claims from Google's signed ID Token JWT payload without network calls
func parseGoogleIDToken(idToken string) (*OAuthUserProfile, error) {
	if idToken == "" {
		return nil, errors.New("empty id_token")
	}
	parts := strings.Split(idToken, ".")
	if len(parts) < 2 {
		return nil, errors.New("invalid jwt format in id_token")
	}

	payloadPart := parts[1]
	// Handle URL-safe base64 encoding (with or without padding)
	payloadBytes, err := base64.RawURLEncoding.DecodeString(payloadPart)
	if err != nil {
		payloadBytes, err = base64.URLEncoding.DecodeString(payloadPart)
		if err != nil {
			return nil, fmt.Errorf("failed to base64 decode id_token payload: %w", err)
		}
	}

	var claims struct {
		Sub     string `json:"sub"`
		Name    string `json:"name"`
		Email   string `json:"email"`
		Picture string `json:"picture"`
	}
	if err := json.Unmarshal(payloadBytes, &claims); err != nil {
		return nil, fmt.Errorf("failed to unmarshal id_token claims: %w", err)
	}

	if claims.Email == "" {
		return nil, errors.New("id_token missing email claim")
	}

	name := claims.Name
	if name == "" {
		name = strings.Split(claims.Email, "@")[0]
	}

	var avatar *string
	if claims.Picture != "" {
		avatar = &claims.Picture
	}

	return &OAuthUserProfile{
		ID:        claims.Sub,
		Name:      name,
		Email:     claims.Email,
		AvatarURL: avatar,
		Provider:  "GOOGLE",
	}, nil
}


func (s *oauthService) exchangeFacebook(code string) (*OAuthUserProfile, error) {
	if s.cfg.FacebookClientID == "" || s.cfg.FacebookClientSecret == "" {
		return nil, fmt.Errorf("%w: FACEBOOK_CLIENT_ID / FACEBOOK_CLIENT_SECRET is missing", ErrOAuthNotConfigured)
	}

	// 1. Exchange code for access token
	tokenURL := fmt.Sprintf(
		"https://graph.facebook.com/v19.0/oauth/access_token?client_id=%s&redirect_uri=%s&client_secret=%s&code=%s",
		url.QueryEscape(s.cfg.FacebookClientID),
		url.QueryEscape(s.cfg.FacebookRedirectURL),
		url.QueryEscape(s.cfg.FacebookClientSecret),
		url.QueryEscape(code),
	)

	resp, err := s.client.Get(tokenURL)
	if err != nil {
		return nil, fmt.Errorf("%w: %v", ErrOAuthExchangeFailed, err)
	}
	defer resp.Body.Close()

	bodyBytes, _ := io.ReadAll(resp.Body)
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("%w: facebook token error %s: %s", ErrOAuthExchangeFailed, resp.Status, string(bodyBytes))
	}

	var tokenData struct {
		AccessToken string `json:"access_token"`
	}
	if err := json.Unmarshal(bodyBytes, &tokenData); err != nil {
		return nil, fmt.Errorf("failed to parse facebook token response: %w", err)
	}

	// 2. Fetch User Profile
	userInfoURL := fmt.Sprintf(
		"https://graph.facebook.com/me?fields=id,name,email,picture.type(large)&access_token=%s",
		url.QueryEscape(tokenData.AccessToken),
	)

	userResp, err := s.client.Get(userInfoURL)
	if err != nil {
		return nil, fmt.Errorf("%w: %v", ErrOAuthProfileFailed, err)
	}
	defer userResp.Body.Close()

	userBody, _ := io.ReadAll(userResp.Body)
	if userResp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("%w: facebook me error %s: %s", ErrOAuthProfileFailed, userResp.Status, string(userBody))
	}

	var fbUser struct {
		ID      string `json:"id"`
		Name    string `json:"name"`
		Email   string `json:"email"`
		Picture struct {
			Data struct {
				URL string `json:"url"`
			} `json:"data"`
		} `json:"picture"`
	}
	if err := json.Unmarshal(userBody, &fbUser); err != nil {
		return nil, fmt.Errorf("failed to parse facebook user profile: %w", err)
	}

	email := fbUser.Email
	if email == "" {
		email = fmt.Sprintf("fb.%s@user.ramaikan.com", fbUser.ID)
	}

	var avatar *string
	if fbUser.Picture.Data.URL != "" {
		avatar = &fbUser.Picture.Data.URL
	}

	name := fbUser.Name
	if name == "" {
		name = "Facebook User " + fbUser.ID[:4]
	}

	return &OAuthUserProfile{
		ID:        fbUser.ID,
		Name:      name,
		Email:     email,
		AvatarURL: avatar,
		Provider:  "FACEBOOK",
	}, nil
}

func (s *oauthService) exchangeTikTok(code string) (*OAuthUserProfile, error) {
	if s.cfg.TikTokClientKey == "" || s.cfg.TikTokClientSecret == "" {
		return nil, fmt.Errorf("%w: TIKTOK_CLIENT_KEY / TIKTOK_CLIENT_SECRET is missing", ErrOAuthNotConfigured)
	}

	// 1. Exchange code for access token
	tokenURL := "https://open.tiktokapis.com/v2/oauth/token/"
	form := url.Values{
		"client_key":    {s.cfg.TikTokClientKey},
		"client_secret": {s.cfg.TikTokClientSecret},
		"code":          {code},
		"grant_type":    {"authorization_code"},
		"redirect_uri":  {s.cfg.TikTokRedirectURL},
	}

	req, err := http.NewRequest("POST", tokenURL, strings.NewReader(form.Encode()))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	resp, err := s.client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("%w: %v", ErrOAuthExchangeFailed, err)
	}
	defer resp.Body.Close()

	bodyBytes, _ := io.ReadAll(resp.Body)
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("%w: tiktok token error %s: %s", ErrOAuthExchangeFailed, resp.Status, string(bodyBytes))
	}

	var tokenData struct {
		Data struct {
			AccessToken string `json:"access_token"`
			OpenID      string `json:"open_id"`
		} `json:"data"`
		Error struct {
			Code    string `json:"code"`
			Message string `json:"message"`
		} `json:"error"`
	}
	if err := json.Unmarshal(bodyBytes, &tokenData); err != nil {
		return nil, fmt.Errorf("failed to parse tiktok token response: %w", err)
	}

	accessToken := tokenData.Data.AccessToken
	openID := tokenData.Data.OpenID
	if accessToken == "" || openID == "" {
		return nil, fmt.Errorf("%w: tiktok token response missing access_token/open_id: %s", ErrOAuthExchangeFailed, string(bodyBytes))
	}

	// 2. Fetch User Profile
	userInfoURL := "https://open.tiktokapis.com/v2/user/info/?fields=open_id,union_id,avatar_url,display_name"
	userReq, err := http.NewRequest("GET", userInfoURL, nil)
	if err != nil {
		return nil, err
	}
	userReq.Header.Set("Authorization", "Bearer "+accessToken)

	userResp, err := s.client.Do(userReq)
	if err != nil {
		return nil, fmt.Errorf("%w: %v", ErrOAuthProfileFailed, err)
	}
	defer userResp.Body.Close()

	userBody, _ := io.ReadAll(userResp.Body)
	var ttUser struct {
		Data struct {
			User struct {
				OpenID      string `json:"open_id"`
				DisplayName string `json:"display_name"`
				AvatarURL   string `json:"avatar_url"`
			} `json:"user"`
		} `json:"data"`
	}
	_ = json.Unmarshal(userBody, &ttUser)

	name := ttUser.Data.User.DisplayName
	if name == "" {
		name = "TikTok User " + openID[:min(6, len(openID))]
	}

	email := fmt.Sprintf("tiktok.%s@user.ramaikan.com", openID)

	var avatar *string
	if ttUser.Data.User.AvatarURL != "" {
		avatar = &ttUser.Data.User.AvatarURL
	}

	return &OAuthUserProfile{
		ID:        openID,
		Name:      name,
		Email:     email,
		AvatarURL: avatar,
		Provider:  "TIKTOK",
	}, nil
}

func (s *oauthService) generateToken(user *model.User, duration time.Duration) (string, error) {
	return s.authSvc.GenerateToken(user, duration)
}

// Ensure bytes buffer doesn't cause unused imports
var _ = bytes.Buffer{}
