package main

import (
	"fmt"
	"log"

	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/database"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/repository"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/service"
	"golang.org/x/crypto/bcrypt"
)

type AccountSeed struct {
	Name     string
	Email    string
	Phone    string
	Password string
	Role     string
}

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("Failed to load config: %v", err)
	}
	db, err := database.Connect(cfg)
	if err != nil {
		log.Fatalf("Failed to connect to database: %v", err)
	}

	defaultTenantID := "a0000000-0000-0000-0000-000000000001"
	defaultOrganizerID := "c0000000-0000-0000-0000-000000000001"

	accounts := []AccountSeed{
		{
			Name:     "Visitor",
			Email:    "visitor@gmail.com",
			Phone:    "081234567890",
			Password: "password",
			Role:     model.RoleVisitor,
		},
		{
			Name:     "Organizer",
			Email:    "organizer@gmail.com",
			Phone:    "081234567890",
			Password: "password",
			Role:     model.RoleOrganizer,
		},
		{
			Name:     "Staff",
			Email:    "staff@gmail.com",
			Phone:    "081234567890",
			Password: "password",
			Role:     model.RoleGateStaff,
		},
		{
			Name:     "Vendor",
			Email:    "vendor@gmail.com",
			Phone:    "081234567890",
			Password: "password",
			Role:     model.RoleVendor,
		},
		{
			Name:     "Admin",
			Email:    "admin@gmail.com",
			Phone:    "081234567890",
			Password: "password",
			Role:     model.RoleSuperAdmin,
		},
	}

	userRepo := repository.NewUserRepository(db)
	authSvc := service.NewAuthService(userRepo, cfg)

	fmt.Println("==================================================")
	fmt.Println("  SEEDING & VERIFYING E2E TEST ACCOUNTS (RAMAIKAN)")
	fmt.Println("==================================================")

	for _, acc := range accounts {
		phone := acc.Phone
		var tenantID *string
		if acc.Role != model.RoleSuperAdmin {
			tenantID = &defaultTenantID
		}

		hashedPassword, err := bcrypt.GenerateFromPassword([]byte(acc.Password), bcrypt.DefaultCost)
		if err != nil {
			log.Fatalf("Failed to hash password for %s: %v", acc.Email, err)
		}

		existingUser, err := userRepo.FindByEmail(acc.Email)
		if err != nil {
			log.Fatalf("Error checking existing user %s: %v", acc.Email, err)
		}

		var targetUser *model.User
		if existingUser != nil {
			// Update existing user ensuring exact fields
			existingUser.Name = acc.Name
			existingUser.Phone = &phone
			existingUser.Password = string(hashedPassword)
			existingUser.Role = acc.Role
			existingUser.Status = model.StatusActive
			existingUser.DeletedAt = nil
			existingUser.TenantID = tenantID

			if err := db.Save(existingUser).Error; err != nil {
				log.Fatalf("Failed to update user %s: %v", acc.Email, err)
			}
			db.Exec("UPDATE users SET deleted_at = NULL, status = 'ACTIVE' WHERE id = ?", existingUser.ID)
			targetUser = existingUser
			fmt.Printf("[UPDATED]  User %-15s | Email: %-20s | Role: %-12s\n", acc.Name, acc.Email, acc.Role)
		} else {
			// Create new user
			newUser := &model.User{
				ID:       uuid.New().String(),
				TenantID: tenantID,
				Name:     acc.Name,
				Email:    acc.Email,
				Password: string(hashedPassword),
				Phone:    &phone,
				Role:     acc.Role,
				Status:   model.StatusActive,
			}
			if err := userRepo.Create(newUser); err != nil {
				log.Fatalf("Failed to create user %s: %v", acc.Email, err)
			}
			targetUser = newUser
			fmt.Printf("[CREATED]  User %-15s | Email: %-20s | Role: %-12s\n", acc.Name, acc.Email, acc.Role)
		}

		// Domain setup for specific roles if needed
		if acc.Role == model.RoleOrganizer {
			var orgCount int64
			db.Table("organizers").Where("user_id = ?", targetUser.ID).Count(&orgCount)
			if orgCount == 0 {
				orgID := uuid.New().String()
				db.Exec("INSERT INTO organizers (id, tenant_id, user_id, company_name, phone, status) VALUES (?, ?, ?, ?, ?, ?)",
					orgID, defaultTenantID, targetUser.ID, acc.Name+" Company", acc.Phone, "ACTIVE")
				fmt.Printf("           -> Linked Organizer profile (%s)\n", orgID)
			}
		} else if acc.Role == model.RoleVendor {
			var vendorCount int64
			db.Table("vendors").Where("owner_id = ?", targetUser.ID).Count(&vendorCount)
			if vendorCount == 0 {
				var org model.Organizer
				orgID := defaultOrganizerID
				if err := db.First(&org).Error; err == nil {
					orgID = org.ID
				}
				vID := uuid.New().String()
				db.Exec("INSERT INTO vendors (id, tenant_id, organizer_id, owner_id, name, type, status) VALUES (?, ?, ?, ?, ?, ?, ?)",
					vID, defaultTenantID, orgID, targetUser.ID, acc.Name+" Stall", "FOOD", "ACTIVE")
				fmt.Printf("           -> Linked Vendor profile (%s)\n", vID)
			}
		} else if acc.Role == model.RoleGateStaff {
			var staffCount int64
			db.Table("organizer_staffs").Where("user_id = ?", targetUser.ID).Count(&staffCount)
			if staffCount == 0 {
				var org model.Organizer
				if err := db.First(&org).Error; err == nil {
					sID := uuid.New().String()
					db.Exec("INSERT INTO organizer_staffs (id, organizer_id, user_id, staff_code, position, status) VALUES (?, ?, ?, 'STAFF-001', 'Gate Staff', 'ACTIVE')",
						sID, org.ID, targetUser.ID)
					fmt.Printf("           -> Linked Gate Staff profile (%s)\n", sID)
				}
			} else {
				db.Exec("UPDATE organizer_staffs SET staff_code = 'STAFF-001', status = 'ACTIVE' WHERE user_id = ?", targetUser.ID)
			}
		}

		// Ensure active subscription for Organizer and Vendor
		if acc.Role == model.RoleOrganizer || acc.Role == model.RoleVendor {
			var subCount int64
			db.Table("subscriptions").Where("user_id = ? AND status = 'ACTIVE'", targetUser.ID).Count(&subCount)
			if subCount == 0 {
				subID := uuid.New().String()
				db.Exec("INSERT INTO subscriptions (id, tenant_id, user_id, account_type, plan, status, start_date, end_date, created_at, updated_at) VALUES (?, ?, ?, ?, 'ENTERPRISE', 'ACTIVE', NOW(), DATE_ADD(NOW(), INTERVAL 1 YEAR), NOW(), NOW())",
					subID, defaultTenantID, targetUser.ID, acc.Role)
				fmt.Printf("           -> Activated Enterprise Subscription (%s)\n", subID)
			} else {
				db.Exec("UPDATE subscriptions SET status = 'ACTIVE', end_date = DATE_ADD(NOW(), INTERVAL 1 YEAR) WHERE user_id = ?", targetUser.ID)
			}
		}

		// Verify Auth Login via AuthService
		var staffCode *string
		if acc.Role == model.RoleGateStaff {
			code := "STAFF-001"
			staffCode = &code
		}
		loginResp, err := authSvc.Login(&service.LoginRequest{
			Email:     acc.Email,
			Password:  acc.Password,
			StaffCode: staffCode,
		})
		if err != nil {
			log.Fatalf("FAILED Login Verification for %s: %v", acc.Email, err)
		}
		if loginResp.User.Role != acc.Role {
			log.Fatalf("ROLE MISMATCH for %s: expected %s, got %s", acc.Email, acc.Role, loginResp.User.Role)
		}

		fmt.Printf("           -> [LOGIN VERIFIED OK] JWT generated, User ID: %s, Role: %s\n\n", loginResp.User.ID, loginResp.User.Role)
	}

	fmt.Println("==================================================")
	fmt.Println("  ALL 5 E2E TEST ACCOUNTS VERIFIED SUCCESSFULLY!")
	fmt.Println("==================================================")
}
