package service

import (
	"crypto/sha512"
	"encoding/hex"
	"testing"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
)

func TestMidtransProvider_VerifySignature(t *testing.T) {
	cfg := &config.Config{
		MidtransServerKey: "SB-Mid-server-testkey123",
	}
	provider := NewMidtransProvider(cfg)

	orderID := "ORD-20260907-001"
	statusCode := "200"
	grossAmount := "150000.00"

	// Calculate valid signature
	hasher := sha512.New()
	hasher.Write([]byte(orderID + statusCode + grossAmount + cfg.MidtransServerKey))
	validSig := hex.EncodeToString(hasher.Sum(nil))

	// Test valid signature
	if !provider.VerifySignature(orderID, statusCode, grossAmount, validSig) {
		t.Errorf("Expected valid signature to verify successfully")
	}

	// Test invalid signature
	if provider.VerifySignature(orderID, statusCode, grossAmount, "invalid-signature") {
		t.Errorf("Expected invalid signature to fail verification")
	}

	// Test mismatched amount
	if provider.VerifySignature(orderID, statusCode, "999999.00", validSig) {
		t.Errorf("Expected signature verification to fail on mismatched amount")
	}
}

func TestMidtransProvider_MapStatus(t *testing.T) {
	cfg := &config.Config{MidtransServerKey: "test"}
	provider := NewMidtransProvider(cfg)

	tests := []struct {
		txStatus string
		fraud    string
		expected string
	}{
		{"settlement", "", model.PaymentStatusSettled},
		{"capture", "accept", model.PaymentStatusSettled},
		{"capture", "challenge", model.PaymentStatusPending},
		{"pending", "", model.PaymentStatusPending},
		{"expire", "", model.PaymentStatusExpired},
		{"deny", "", model.PaymentStatusFailed},
		{"cancel", "", model.PaymentStatusFailed},
	}

	for _, tc := range tests {
		actual := provider.MapStatus(tc.txStatus, tc.fraud)
		if actual != tc.expected {
			t.Errorf("For txStatus %s, fraud %s: expected %s, got %s", tc.txStatus, tc.fraud, tc.expected, actual)
		}
	}
}

func TestMidtransProvider_MapPaymentMethod(t *testing.T) {
	cfg := &config.Config{MidtransServerKey: "test"}
	provider := NewMidtransProvider(cfg)

	if m := provider.MapPaymentMethod("credit_card"); m != model.PaymentMethodCreditCard {
		t.Errorf("Expected CREDIT_CARD, got %s", m)
	}
	if m := provider.MapPaymentMethod("qris"); m != model.PaymentMethodQris {
		t.Errorf("Expected QRIS, got %s", m)
	}
	if m := provider.MapPaymentMethod("gopay"); m != model.PaymentMethodQris {
		t.Errorf("Expected QRIS, got %s", m)
	}
	if m := provider.MapPaymentMethod("bank_transfer"); m != model.PaymentMethodVirtualAccount {
		t.Errorf("Expected VIRTUAL_ACCOUNT, got %s", m)
	}
}
