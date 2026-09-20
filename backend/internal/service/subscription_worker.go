package service

import (
	"log"
	"time"

	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
)

// ReconcileExpiredSubscriptions checks active subscriptions whose end_date has passed,
// transitions them to EXPIRED, and sets the associated user account to INACTIVE.
func ReconcileExpiredSubscriptions(db *gorm.DB) error {
	today := time.Now().Format("2006-01-02")

	var expiredSubs []model.Subscription
	err := db.Where("status = ? AND end_date IS NOT NULL AND end_date < ?", model.SubscriptionStatusActive, today).
		Find(&expiredSubs).Error
	if err != nil {
		return err
	}

	for _, sub := range expiredSubs {
		// Update subscription status to EXPIRED
		db.Model(&model.Subscription{}).Where("id = ?", sub.ID).Update("status", model.SubscriptionStatusExpired)

		// Deactivate associated user and organizer/vendor
		if sub.UserID != nil && *sub.UserID != "" {
			db.Model(&model.User{}).Where("id = ?", *sub.UserID).Update("status", model.StatusInactive)
			db.Model(&model.Organizer{}).Where("user_id = ?", *sub.UserID).Update("status", "INACTIVE")
			db.Model(&model.Vendor{}).Where("owner_id = ?", *sub.UserID).Update("status", "INACTIVE")

			// Record audit log
			desc := "Subscription contract expired automatically. User account set to INACTIVE."
			audit := model.AuditLog{
				ID:          uuid.New().String(),
				UserID:      sub.UserID,
				Action:      "SUBSCRIPTION_EXPIRED",
				EntityType:  "SUBSCRIPTION",
				EntityID:    &sub.ID,
				Description: &desc,
			}
			db.Create(&audit)
		}
	}

	if len(expiredSubs) > 0 {
		log.Printf("[SubscriptionWorker] Reconciled %d expired subscriptions.", len(expiredSubs))
	}

	return nil
}

// PurgeExpiredSoftDeletedUsers permanently deletes users that were soft-deleted over 7 days ago.
func PurgeExpiredSoftDeletedUsers(db *gorm.DB) error {
	sevenDaysAgo := time.Now().Add(-7 * 24 * time.Hour)
	var expiredUsers []model.User
	err := db.Where("deleted_at IS NOT NULL AND deleted_at < ?", sevenDaysAgo).Find(&expiredUsers).Error
	if err != nil {
		return err
	}

	for _, user := range expiredUsers {
		_ = PermanentlyCascadeDeleteUser(db, user.ID)
	}

	if len(expiredUsers) > 0 {
		log.Printf("[SubscriptionWorker] Permanently purged %d users soft-deleted over 7 days ago.", len(expiredUsers))
	}
	return nil
}

// ReconcileEndedEvents checks published events whose end_at has passed and marks them as COMPLETED.
func ReconcileEndedEvents(db *gorm.DB) error {
	now := time.Now()
	res := db.Model(&model.Event{}).
		Where("status = ? AND end_at < ?", model.EventStatusPublished, now).
		Update("status", model.EventStatusCompleted)
	if res.Error != nil {
		return res.Error
	}
	if res.RowsAffected > 0 {
		log.Printf("[EventWorker] Reconciled %d ended events to COMPLETED status.", res.RowsAffected)
	}
	return nil
}

// StartSubscriptionWorker initializes a recurring reconciliation job.
func StartSubscriptionWorker(db *gorm.DB, interval time.Duration) {
	// Run reconciliation on initial startup
	if err := ReconcileExpiredSubscriptions(db); err != nil {
		log.Printf("[SubscriptionWorker] Initial reconcile error: %v", err)
	}
	if err := PurgeExpiredSoftDeletedUsers(db); err != nil {
		log.Printf("[SubscriptionWorker] Initial purge error: %v", err)
	}
	if err := ReconcileEndedEvents(db); err != nil {
		log.Printf("[EventWorker] Initial ended events reconcile error: %v", err)
	}

	ticker := time.NewTicker(interval)
	go func() {
		for range ticker.C {
			if err := ReconcileExpiredSubscriptions(db); err != nil {
				log.Printf("[SubscriptionWorker] Periodic reconcile error: %v", err)
			}
			if err := PurgeExpiredSoftDeletedUsers(db); err != nil {
				log.Printf("[SubscriptionWorker] Periodic purge error: %v", err)
			}
			if err := ReconcileEndedEvents(db); err != nil {
				log.Printf("[EventWorker] Periodic ended events reconcile error: %v", err)
			}
		}
	}()
}
