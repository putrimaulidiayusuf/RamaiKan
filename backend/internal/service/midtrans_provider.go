package service

import (
	"bytes"
	"crypto/sha512"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
)

// Midtrans Snap API URLs
const (
	MidtransSandboxSnapURL    = "https://app.sandbox.midtrans.com/snap/v1/transactions"
	MidtransProductionSnapURL = "https://app.midtrans.com/snap/v1/transactions"
)

type MidtransSnapItem struct {
	ID       string `json:"id"`
	Price    int64  `json:"price"`
	Quantity int    `json:"quantity"`
	Name     string `json:"name"`
}

type MidtransCustomerDetails struct {
	FirstName string `json:"first_name"`
	LastName  string `json:"last_name,omitempty"`
	Email     string `json:"email"`
	Phone     string `json:"phone,omitempty"`
}

type MidtransTransactionDetails struct {
	OrderID     string `json:"order_id"`
	GrossAmount int64  `json:"gross_amount"`
}

type MidtransCallbacks struct {
	Finish string `json:"finish,omitempty"`
}

type MidtransSnapRequest struct {
	TransactionDetails MidtransTransactionDetails `json:"transaction_details"`
	CustomerDetails    *MidtransCustomerDetails    `json:"customer_details,omitempty"`
	ItemDetails        []MidtransSnapItem          `json:"item_details,omitempty"`
	Callbacks          *MidtransCallbacks          `json:"callbacks,omitempty"`
}

type MidtransSnapResponse struct {
	Token       string   `json:"token"`
	RedirectURL string   `json:"redirect_url"`
	ErrorMsg    []string `json:"error_messages,omitempty"`
}

type MidtransNotificationPayload struct {
	TransactionTime   string `json:"transaction_time"`
	TransactionStatus string `json:"transaction_status"`
	TransactionID     string `json:"transaction_id"`
	StatusMessage     string `json:"status_message"`
	StatusCode        string `json:"status_code"`
	SignatureKey      string `json:"signature_key"`
	PaymentType       string `json:"payment_type"`
	OrderID           string `json:"order_id"`
	MerchantID        string `json:"merchant_id"`
	GrossAmount       string `json:"gross_amount"`
	FraudStatus       string `json:"fraud_status"`
	Currency          string `json:"currency"`
}

type PaymentProvider interface {
	CreateSnapTransaction(req *MidtransSnapRequest) (*MidtransSnapResponse, error)
	GetTransactionStatus(orderID string) (*MidtransNotificationPayload, error)
	VerifySignature(orderID, statusCode, grossAmount, signatureKey string) bool
	MapStatus(transactionStatus, fraudStatus string) string
	MapPaymentMethod(paymentType string) string
}

type midtransProvider struct {
	serverKey    string
	isProduction bool
	httpClient   *http.Client
}

func NewMidtransProvider(cfg *config.Config) PaymentProvider {
	return &midtransProvider{
		serverKey:    cfg.MidtransServerKey,
		isProduction: cfg.MidtransIsProduction,
		httpClient: &http.Client{
			Timeout: 15 * time.Second,
		},
	}
}

// CreateSnapTransaction calls the Midtrans Snap API to get a payment token.
func (p *midtransProvider) CreateSnapTransaction(req *MidtransSnapRequest) (*MidtransSnapResponse, error) {
	// Fallback/Mock mode when Midtrans credentials are placeholder, test, or empty
	if p.serverKey == "" || strings.HasPrefix(p.serverKey, "SB-Mid-server-YOUR_SERVER_KEY") || strings.HasPrefix(p.serverKey, "SB-Mid-server-your-server-key") || strings.HasPrefix(p.serverKey, "test") {
		mockToken := fmt.Sprintf("mock-snap-%s", req.TransactionDetails.OrderID)
		mockRedirect := fmt.Sprintf("https://app.sandbox.midtrans.com/snap/v2/vtweb/%s", mockToken)
		return &MidtransSnapResponse{
			Token:       mockToken,
			RedirectURL: mockRedirect,
		}, nil
	}

	snapURL := MidtransSandboxSnapURL
	if p.isProduction {
		snapURL = MidtransProductionSnapURL
	}

	payloadBytes, err := json.Marshal(req)
	if err != nil {
		return nil, fmt.Errorf("failed to marshal snap request: %w", err)
	}

	httpReq, err := http.NewRequest(http.MethodPost, snapURL, bytes.NewBuffer(payloadBytes))
	if err != nil {
		return nil, fmt.Errorf("failed to create http request: %w", err)
	}

	authHeader := "Basic " + base64.StdEncoding.EncodeToString([]byte(p.serverKey+":"))
	httpReq.Header.Set("Authorization", authHeader)
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("Accept", "application/json")

	resp, err := p.httpClient.Do(httpReq)
	if err != nil {
		return nil, fmt.Errorf("midtrans snap request failed: %w", err)
	}
	defer resp.Body.Close()

	respBody, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, fmt.Errorf("failed to read midtrans snap response: %w", err)
	}

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return nil, fmt.Errorf("midtrans snap returned status %d: %s", resp.StatusCode, string(respBody))
	}

	var snapResp MidtransSnapResponse
	if err := json.Unmarshal(respBody, &snapResp); err != nil {
		return nil, fmt.Errorf("failed to parse midtrans snap response: %w", err)
	}

	if snapResp.Token == "" {
		return nil, errors.New("midtrans snap response did not contain token")
	}

	return &snapResp, nil
}

// VerifySignature validates that a webhook notification genuinely originated from Midtrans.
// Midtrans signature: SHA512(order_id + status_code + gross_amount + ServerKey)
func (p *midtransProvider) VerifySignature(orderID, statusCode, grossAmount, signatureKey string) bool {
	if p.serverKey == "" {
		return false
	}

	// Midtrans signature calculation
	hasher := sha512.New()
	hasher.Write([]byte(orderID + statusCode + grossAmount + p.serverKey))
	expectedSignature := hex.EncodeToString(hasher.Sum(nil))

	return strings.EqualFold(expectedSignature, signatureKey)
}

// MapStatus maps Midtrans transaction_status and fraud_status to internal RamaiKan status constants.
func (p *midtransProvider) MapStatus(transactionStatus, fraudStatus string) string {
	switch strings.ToLower(transactionStatus) {
	case "capture":
		if strings.ToLower(fraudStatus) == "challenge" {
			return model.PaymentStatusPending
		}
		return model.PaymentStatusSettled
	case "settlement":
		return model.PaymentStatusSettled
	case "pending":
		return model.PaymentStatusPending
	case "deny", "cancel":
		return model.PaymentStatusFailed
	case "expire":
		return model.PaymentStatusExpired
	default:
		return model.PaymentStatusPending
	}
}

// MapPaymentMethod maps Midtrans payment_type to internal enum (VIRTUAL_ACCOUNT, CREDIT_CARD, QRIS).
func (p *midtransProvider) MapPaymentMethod(paymentType string) string {
	pt := strings.ToLower(paymentType)
	switch {
	case strings.Contains(pt, "credit") || strings.Contains(pt, "card"):
		return model.PaymentMethodCreditCard
	case strings.Contains(pt, "qris") || strings.Contains(pt, "gopay") || strings.Contains(pt, "shopeepay"):
		return model.PaymentMethodQris
	default:
		return model.PaymentMethodVirtualAccount
	}
}

// GetTransactionStatus fetches real-time transaction status from Midtrans API.
func (p *midtransProvider) GetTransactionStatus(orderID string) (*MidtransNotificationPayload, error) {
	if p.serverKey == "" {
		return nil, errors.New("midtrans server key is not configured")
	}

	baseURL := "https://api.sandbox.midtrans.com/v2"
	if p.isProduction {
		baseURL = "https://api.midtrans.com/v2"
	}

	statusURL := fmt.Sprintf("%s/%s/status", baseURL, orderID)
	httpReq, err := http.NewRequest(http.MethodGet, statusURL, nil)
	if err != nil {
		return nil, fmt.Errorf("failed to create http request for midtrans status: %w", err)
	}

	authHeader := "Basic " + base64.StdEncoding.EncodeToString([]byte(p.serverKey+":"))
	httpReq.Header.Set("Authorization", authHeader)
	httpReq.Header.Set("Accept", "application/json")

	resp, err := p.httpClient.Do(httpReq)
	if err != nil {
		return nil, fmt.Errorf("midtrans status request failed: %w", err)
	}
	defer resp.Body.Close()

	respBody, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, fmt.Errorf("failed to read midtrans status response: %w", err)
	}

	var payload MidtransNotificationPayload
	if err := json.Unmarshal(respBody, &payload); err != nil {
		return nil, fmt.Errorf("failed to parse midtrans status response: %w", err)
	}

	if payload.StatusCode == "404" {
		return nil, fmt.Errorf("transaction not found on midtrans for order %s", orderID)
	}

	return &payload, nil
}

