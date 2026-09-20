package config

import (
	"fmt"
	"os"

	"github.com/joho/godotenv"
)

// Config holds all application configuration values.
type Config struct {
	AppEnv  string
	AppPort string

	DBHost     string
	DBPort     string
	DBUser     string
	DBPassword string
	DBName     string

	JWTSecret string
	JWTExpiry string

	FrontendURL string

	// Google OAuth
	GoogleClientID     string
	GoogleClientSecret string
	GoogleRedirectURL  string

	// Facebook OAuth
	FacebookClientID     string
	FacebookClientSecret string
	FacebookRedirectURL  string

	// TikTok OAuth
	TikTokClientKey    string
	TikTokClientSecret string
	TikTokRedirectURL  string

	// Midtrans Payment Gateway
	MidtransServerKey    string
	MidtransClientKey    string
	MidtransIsProduction bool

	// SMTP / Email Notification
	SMTPHost     string
	SMTPPort     string
	SMTPUser     string
	SMTPPassword string
	SMTPFrom     string

	// Gemini AI Chatbot & Customer Service WhatsApp
	GeminiAPIKey     string
	WhatsAppCSNumber string
}

// Load reads the .env file and returns a populated Config struct.
func Load() (*Config, error) {
	// Load .env file if it exists (ignore error if not found — env vars may be set directly)
	_ = godotenv.Load()

	cfg := &Config{
		AppEnv:  getEnv("APP_ENV", "development"),
		AppPort: getEnv("APP_PORT", "8080"),

		DBHost:     getEnv("DB_HOST", "127.0.0.1"),
		DBPort:     getEnv("DB_PORT", "3306"),
		DBUser:     getEnv("DB_USER", "root"),
		DBPassword: getEnv("DB_PASSWORD", ""),
		DBName:     getEnv("DB_NAME", "ramai_kan"),

		JWTSecret: getEnv("JWT_SECRET", ""),
		JWTExpiry: getEnv("JWT_EXPIRY", "3600"),

		FrontendURL: getEnv("FRONTEND_URL", "http://localhost:5173"),

		// Google OAuth
		GoogleClientID:     getEnv("GOOGLE_CLIENT_ID", ""),
		GoogleClientSecret: getEnv("GOOGLE_CLIENT_SECRET", ""),
		GoogleRedirectURL:  getEnv("GOOGLE_REDIRECT_URL", "http://localhost:8080/api/v1/auth/oauth/google/callback"),

		// Facebook OAuth
		FacebookClientID:     getEnv("FACEBOOK_CLIENT_ID", ""),
		FacebookClientSecret: getEnv("FACEBOOK_CLIENT_SECRET", ""),
		FacebookRedirectURL:  getEnv("FACEBOOK_REDIRECT_URL", "http://localhost:8080/api/v1/auth/oauth/facebook/callback"),

		// TikTok OAuth
		TikTokClientKey:    getEnv("TIKTOK_CLIENT_KEY", ""),
		TikTokClientSecret: getEnv("TIKTOK_CLIENT_SECRET", ""),
		TikTokRedirectURL:  getEnv("TIKTOK_REDIRECT_URL", "http://localhost:8080/api/v1/auth/oauth/tiktok/callback"),

		// Midtrans
		MidtransServerKey:    getEnv("MIDTRANS_SERVER_KEY", ""),
		MidtransClientKey:    getEnv("MIDTRANS_CLIENT_KEY", ""),
		MidtransIsProduction: getEnv("MIDTRANS_IS_PRODUCTION", "false") == "true",

		// SMTP
		SMTPHost:     getEnv("SMTP_HOST", ""),
		SMTPPort:     getEnv("SMTP_PORT", "587"),
		SMTPUser:     getEnv("SMTP_USER", ""),
		SMTPPassword: getEnv("SMTP_PASSWORD", ""),
		SMTPFrom:     getEnv("SMTP_FROM", "RamaiKan Tiket <tiket@ramaikan.com>"),

		// Gemini AI & WhatsApp CS
		GeminiAPIKey:     getEnv("GEMINI_API_KEY", ""),
		WhatsAppCSNumber: getEnv("WHATSAPP_CS_NUMBER", ""),
	}

	if cfg.DBName == "" {
		return nil, fmt.Errorf("DB_NAME is required")
	}

	return cfg, nil
}

// DSN returns the MariaDB/MySQL Data Source Name for GORM.
func (c *Config) DSN() string {
	return fmt.Sprintf(
		"%s:%s@tcp(%s:%s)/%s?charset=utf8mb4&parseTime=True&loc=Local&maxAllowedPacket=67108864",
		c.DBUser,
		c.DBPassword,
		c.DBHost,
		c.DBPort,
		c.DBName,
	)
}

// getEnv reads an environment variable or returns a default value.
func getEnv(key, fallback string) string {
	if value, ok := os.LookupEnv(key); ok {
		return value
	}
	return fallback
}
