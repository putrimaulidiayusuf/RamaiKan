package handler

import (
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

// UserHandler handles authenticated user profile and settings management.
type UserHandler struct {
	db *gorm.DB
}

// NewUserHandler creates a new UserHandler.
func NewUserHandler(db *gorm.DB) *UserHandler {
	return &UserHandler{db: db}
}

func (h *UserHandler) respondError(c *gin.Context, status int, code, message string) {
	reqID := c.GetHeader("X-Request-ID")
	if reqID == "" {
		reqID = uuid.New().String()
	}
	c.JSON(status, gin.H{
		"success": false,
		"error": gin.H{
			"code":    code,
			"message": message,
		},
		"requestId": reqID,
	})
}

// VerifyAccessCodeRequest defines payload to verify access code before opening settings.
type VerifyAccessCodeRequest struct {
	AccessCode string `json:"accessCode" binding:"required"`
}

// VerifyPasswordRequest defines payload to verify password before opening settings (e.g. for Visitor).
type VerifyPasswordRequest struct {
	Password string `json:"password" binding:"required"`
}

// VerifyPassword checks whether the password entered matches user's password.
// POST /api/v1/users/verify-password
func (h *UserHandler) VerifyPassword(c *gin.Context) {
	userIDVal, exists := c.Get("userId")
	if !exists {
		h.respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "Sesi tidak valid.")
		return
	}
	userID := userIDVal.(string)

	var req VerifyPasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "INVALID_REQUEST", "Kata sandi wajib diisi.")
		return
	}

	var user model.User
	if err := h.db.Where("id = ? AND deleted_at IS NULL", userID).First(&user).Error; err != nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Pengguna tidak ditemukan.")
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(req.Password)); err != nil {
		h.respondError(c, http.StatusUnauthorized, "INVALID_PASSWORD", "Kata sandi yang Anda masukkan salah. Silakan coba lagi.")
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success":  true,
		"unlocked": true,
		"message":  "Kata sandi berhasil diverifikasi. Halaman pengaturan terbuka.",
	})
}

// VerifyAccessCode checks whether the access code given by Super Admin matches the user's assigned code.
// If the user has VISITOR role, password verification is also accepted.
// POST /api/v1/users/verify-access-code
func (h *UserHandler) VerifyAccessCode(c *gin.Context) {
	userIDVal, exists := c.Get("userId")
	if !exists {
		h.respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "Sesi tidak valid.")
		return
	}
	userID := userIDVal.(string)

	var req VerifyAccessCodeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "INVALID_REQUEST", "Kode akses wajib diisi.")
		return
	}

	var user model.User
	if err := h.db.Where("id = ? AND deleted_at IS NULL", userID).First(&user).Error; err != nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Pengguna tidak ditemukan.")
		return
	}

	// For Visitor role, check if the input matches their password
	if user.Role == model.RoleVisitor {
		if err := bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(req.AccessCode)); err == nil {
			c.JSON(http.StatusOK, gin.H{
				"success":  true,
				"unlocked": true,
				"message":  "Kata sandi berhasil diverifikasi. Halaman pengaturan terbuka.",
			})
			return
		}
	}

	if user.AccessCode == nil || strings.TrimSpace(*user.AccessCode) == "" {
		h.respondError(c, http.StatusForbidden, "NO_ACCESS_CODE", "Akun Anda belum memiliki kode akses dari Admin. Silakan hubungi Super Admin untuk meminta kode akses pengaturan Anda.")
		return
	}

	inputCode := strings.ToUpper(strings.TrimSpace(req.AccessCode))
	actualCode := strings.ToUpper(strings.TrimSpace(*user.AccessCode))

	if inputCode != actualCode {
		h.respondError(c, http.StatusUnauthorized, "INVALID_ACCESS_CODE", "Kode akses yang Anda masukkan salah. Silakan periksa kembali kode yang diberikan oleh Admin.")
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success":  true,
		"unlocked": true,
		"message":  "Kode akses berhasil diverifikasi. Halaman pengaturan terbuka.",
	})
}

// UserSettingsResponse defines full personal and entity profile returned to client.
type UserSettingsResponse struct {
	ID        string           `json:"id"`
	Name      string           `json:"name"`
	Email     string           `json:"email"`
	Phone     *string          `json:"phone"`
	Role      string           `json:"role"`
	Status    string           `json:"status"`
	AvatarURL *string          `json:"avatarUrl"`
	CreatedAt time.Time        `json:"createdAt"`
	Organizer *model.Organizer `json:"organizer,omitempty"`
	Vendor    *model.Vendor    `json:"vendor,omitempty"`
}

// GetSettings fetches user personal info along with linked entity info for Organizer/Vendor.
// GET /api/v1/users/settings
func (h *UserHandler) GetSettings(c *gin.Context) {
	userIDVal, exists := c.Get("userId")
	if !exists {
		h.respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "Sesi tidak valid.")
		return
	}
	userID := userIDVal.(string)

	var user model.User
	if err := h.db.Where("id = ? AND deleted_at IS NULL", userID).First(&user).Error; err != nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Pengguna tidak ditemukan.")
		return
	}

	resp := UserSettingsResponse{
		ID:        user.ID,
		Name:      user.Name,
		Email:     user.Email,
		Phone:     user.Phone,
		Role:      user.Role,
		Status:    user.Status,
		AvatarURL: user.AvatarURL,
		CreatedAt: user.CreatedAt,
	}

	switch user.Role {
	case model.RoleOrganizer:
		var org model.Organizer
		if err := h.db.Where("user_id = ?", user.ID).First(&org).Error; err == nil {
			resp.Organizer = &org
		}
	case model.RoleVendor:
		var ven model.Vendor
		if err := h.db.Where("owner_id = ?", user.ID).First(&ven).Error; err == nil {
			resp.Vendor = &ven
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    resp,
	})
}

// UpdateSettingsRequest defines fields that can be edited by the user.
type UpdateSettingsRequest struct {
	Name      *string `json:"name"`
	Email     *string `json:"email"`
	Phone     *string `json:"phone"`
	AvatarURL *string `json:"avatarUrl"`

	// Organizer Profile Fields
	CompanyName        *string `json:"companyName"`
	CompanyDescription *string `json:"companyDescription"`
	CompanyPhone       *string `json:"companyPhone"`
	CompanyAddress     *string `json:"companyAddress"`
	CompanyLogoURL     *string `json:"companyLogoUrl"`

	// Vendor Profile Fields
	StoreName        *string `json:"storeName"`
	StoreLocation    *string `json:"storeLocation"`
	StorePhone       *string `json:"storePhone"`
	StoreEmail       *string `json:"storeEmail"`
	StoreType        *string `json:"storeType"`
	StoreBankAccount *string `json:"storeBankAccount"`
}

// UpdateSettings updates user's personal details and associated organization/vendor profile.
// PATCH /api/v1/users/settings
func (h *UserHandler) UpdateSettings(c *gin.Context) {
	userIDVal, exists := c.Get("userId")
	if !exists {
		h.respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "Sesi tidak valid.")
		return
	}
	userID := userIDVal.(string)

	var req UpdateSettingsRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	var user model.User
	if err := h.db.Where("id = ? AND deleted_at IS NULL", userID).First(&user).Error; err != nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Pengguna tidak ditemukan.")
		return
	}

	// Email update uniqueness check
	if req.Email != nil && strings.TrimSpace(*req.Email) != "" && *req.Email != user.Email {
		newEmail := strings.TrimSpace(*req.Email)
		var existingCount int64
		h.db.Model(&model.User{}).Where("email = ? AND id != ?", newEmail, user.ID).Count(&existingCount)
		if existingCount > 0 {
			h.respondError(c, http.StatusConflict, "EMAIL_EXISTS", "Alamat email baru sudah digunakan oleh akun lain.")
			return
		}
		user.Email = newEmail
	}

	if req.Name != nil && strings.TrimSpace(*req.Name) != "" {
		user.Name = strings.TrimSpace(*req.Name)
	}

	if req.Phone != nil {
		user.Phone = req.Phone
	}

	if req.AvatarURL != nil {
		user.AvatarURL = req.AvatarURL
	}

	user.UpdatedAt = time.Now()
	if err := h.db.Save(&user).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal menyimpan informasi profil: "+err.Error())
		return
	}

	var updatedOrg *model.Organizer
	var updatedVen *model.Vendor

	// Update Organizer linked entity if user is ORGANIZER
	if user.Role == model.RoleOrganizer {
		var org model.Organizer
		if err := h.db.Where("user_id = ?", user.ID).First(&org).Error; err == nil {
			if req.CompanyName != nil && strings.TrimSpace(*req.CompanyName) != "" {
				org.CompanyName = strings.TrimSpace(*req.CompanyName)
			}
			if req.CompanyDescription != nil {
				org.Description = req.CompanyDescription
			}
			if req.CompanyPhone != nil {
				org.Phone = req.CompanyPhone
			}
			if req.CompanyAddress != nil {
				org.Address = req.CompanyAddress
			}
			if req.CompanyLogoURL != nil {
				org.LogoURL = req.CompanyLogoURL
			}
			org.UpdatedAt = time.Now()
			_ = h.db.Save(&org).Error
			updatedOrg = &org
		} else {
			tid := ""
			if user.TenantID != nil {
				tid = *user.TenantID
			}
			compName := user.Name
			if req.CompanyName != nil && strings.TrimSpace(*req.CompanyName) != "" {
				compName = strings.TrimSpace(*req.CompanyName)
			}
			newOrg := model.Organizer{
				ID:          uuid.New().String(),
				TenantID:    tid,
				UserID:      user.ID,
				CompanyName: compName,
				Description: req.CompanyDescription,
				Phone:       req.CompanyPhone,
				Address:     req.CompanyAddress,
				LogoURL:     req.CompanyLogoURL,
				Status:      "ACTIVE",
				CreatedAt:   time.Now(),
				UpdatedAt:   time.Now(),
			}
			_ = h.db.Create(&newOrg).Error
			updatedOrg = &newOrg
		}
	}

	// Update Vendor linked entity if user is VENDOR
	if user.Role == model.RoleVendor {
		var ven model.Vendor
		if err := h.db.Where("owner_id = ?", user.ID).First(&ven).Error; err == nil {
			if req.StoreName != nil && strings.TrimSpace(*req.StoreName) != "" {
				ven.Name = strings.TrimSpace(*req.StoreName)
			}
			if req.StoreLocation != nil {
				ven.Location = req.StoreLocation
			}
			if req.StorePhone != nil {
				ven.Phone = req.StorePhone
			}
			if req.StoreEmail != nil {
				ven.Email = req.StoreEmail
			}
			if req.StoreBankAccount != nil {
				ven.BankAccount = req.StoreBankAccount
			}
			if req.StoreType != nil && strings.TrimSpace(*req.StoreType) != "" {
				ven.Type = strings.TrimSpace(*req.StoreType)
			}
			ven.UpdatedAt = time.Now()
			_ = h.db.Save(&ven).Error
			updatedVen = &ven
		} else {
			var masterTenant model.Tenant
			_ = h.db.Order("created_at ASC").First(&masterTenant).Error
			var masterOrganizer model.Organizer
			_ = h.db.Order("created_at ASC").First(&masterOrganizer).Error
			storeName := user.Name
			if req.StoreName != nil && strings.TrimSpace(*req.StoreName) != "" {
				storeName = strings.TrimSpace(*req.StoreName)
			}
			storeType := "FOOD"
			if req.StoreType != nil && strings.TrimSpace(*req.StoreType) != "" {
				storeType = strings.TrimSpace(*req.StoreType)
			}
			newVen := model.Vendor{
				ID:          uuid.New().String(),
				TenantID:    masterTenant.ID,
				OrganizerID: masterOrganizer.ID,
				OwnerID:     &user.ID,
				Name:        storeName,
				Location:    req.StoreLocation,
				Phone:       req.StorePhone,
				Email:       req.StoreEmail,
				Type:        storeType,
				BankAccount: req.StoreBankAccount,
				Status:      "ACTIVE",
				CreatedAt:   time.Now(),
				UpdatedAt:   time.Now(),
			}
			_ = h.db.Create(&newVen).Error
			updatedVen = &newVen
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Informasi profil berhasil diperbarui!",
		"data": UserSettingsResponse{
			ID:        user.ID,
			Name:      user.Name,
			Email:     user.Email,
			Phone:     user.Phone,
			Role:      user.Role,
			Status:    user.Status,
			AvatarURL: user.AvatarURL,
			CreatedAt: user.CreatedAt,
			Organizer: updatedOrg,
			Vendor:    updatedVen,
		},
	})
}

// ChangePasswordRequest defines parameters for updating password.
type ChangePasswordRequest struct {
	CurrentPassword *string `json:"currentPassword"`
	NewPassword     string  `json:"newPassword" binding:"required,min=6"`
	ConfirmPassword string  `json:"confirmPassword" binding:"required"`
	AccessCode      *string `json:"accessCode"`
}

// ChangePassword allows the user to change password after verifying current credentials or access code.
// PATCH /api/v1/users/settings/password
func (h *UserHandler) ChangePassword(c *gin.Context) {
	userIDVal, exists := c.Get("userId")
	if !exists {
		h.respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "Sesi tidak valid.")
		return
	}
	userID := userIDVal.(string)

	var req ChangePasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "INVALID_REQUEST", "Kata sandi baru minimal 6 karakter dan konfirmasi kata sandi wajib diisi.")
		return
	}

	if req.NewPassword != req.ConfirmPassword {
		h.respondError(c, http.StatusBadRequest, "PASSWORDS_DO_NOT_MATCH", "Konfirmasi kata sandi baru tidak cocok.")
		return
	}

	var user model.User
	if err := h.db.Where("id = ? AND deleted_at IS NULL", userID).First(&user).Error; err != nil {
		h.respondError(c, http.StatusNotFound, "NOT_FOUND", "Pengguna tidak ditemukan.")
		return
	}

	// Wajibkan dan verifikasi kata sandi saat ini (password lama)
	if req.CurrentPassword == nil || strings.TrimSpace(*req.CurrentPassword) == "" {
		h.respondError(c, http.StatusBadRequest, "CURRENT_PASSWORD_REQUIRED", "Kata sandi saat ini wajib diisi untuk verifikasi keamanan.")
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(*req.CurrentPassword)); err != nil {
		h.respondError(c, http.StatusUnauthorized, "INVALID_CURRENT_PASSWORD", "Kata sandi saat ini salah. Pastikan Anda memasukkan kata sandi lama yang benar.")
		return
	}

	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.NewPassword), bcrypt.DefaultCost)
	if err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal mengenkripsi kata sandi baru.")
		return
	}

	user.Password = string(hashedPassword)
	user.UpdatedAt = time.Now()
	if err := h.db.Save(&user).Error; err != nil {
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Gagal menyimpan kata sandi baru: "+err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Kata sandi berhasil diubah! Silakan gunakan kata sandi baru untuk login berikutnya.",
	})
}
