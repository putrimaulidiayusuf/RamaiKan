package service_test

import (
	"context"
	"testing"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/service"
	"github.com/stretchr/testify/assert"
)

func TestChatbotService_LocalFallbackEngine(t *testing.T) {
	cfg := &config.Config{
		GeminiAPIKey:     "", // Empty key to trigger local engine
		WhatsAppCSNumber: "6281234567890",
	}

	svc := service.NewChatbotService(cfg)
	assert.NotNil(t, svc)

	// Test Config
	botCfg := svc.GetConfig()
	assert.Equal(t, "6281234567890", botCfg.WhatsAppNumber)
	assert.False(t, botCfg.HasAPIKey)
	assert.NotEmpty(t, botCfg.DefaultGreeting)
	assert.NotEmpty(t, botCfg.SuggestedQuestions)

	// Test Greeting Question
	ctx := context.Background()
	respGreeting, err := svc.Ask(ctx, "Halo", nil)
	assert.NoError(t, err)
	assert.NotNil(t, respGreeting)
	assert.Contains(t, respGreeting.Reply, "RamaiKan")
	assert.False(t, respGreeting.IsAIPowered)

	// Test Category Question
	respCat, err := svc.Ask(ctx, "Apa saja kategori event yang ada?", nil)
	assert.NoError(t, err)
	assert.NotNil(t, respCat)
	assert.Contains(t, respCat.Reply, "CONCERT")
	assert.Contains(t, respCat.Reply, "CULINARY")

	// Test Payment & Midtrans Question
	respPay, err := svc.Ask(ctx, "Bagaimana cara bayar tiket dan saldo?", nil)
	assert.NoError(t, err)
	assert.NotNil(t, respPay)
	assert.Contains(t, respPay.Reply, "Midtrans")
	assert.Contains(t, respPay.Reply, "Under Development")

	// Test WhatsApp CS Question
	respCS, err := svc.Ask(ctx, "Saya butuh nomor CS WhatsApp", nil)
	assert.NoError(t, err)
	assert.NotNil(t, respCS)
	assert.Contains(t, respCS.Reply, "WhatsApp")
	assert.Contains(t, respCS.Reply, "6281234567890")
}
