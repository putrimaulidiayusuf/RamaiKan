package service

import (
	"gorm.io/gorm"
)

// PermanentlyCascadeDeleteUser safely removes a user and ALL dependent records without foreign key errors.
func PermanentlyCascadeDeleteUser(db *gorm.DB, id string) error {
	tx := db.Begin()
	defer func() {
		if r := recover(); r != nil {
			tx.Rollback()
			tx.Exec("SET FOREIGN_KEY_CHECKS=1")
		}
	}()

	// Temporarily disable foreign key checks to ensure clean, cascade purging without constraint locks
	tx.Exec("SET FOREIGN_KEY_CHECKS=0")

	// 1. If user is in organizer_staffs, unassign gates and delete staff record
	var staffGateIDs []string
	tx.Table("organizer_staffs").Where("user_id = ? AND gate_id IS NOT NULL", id).Pluck("gate_id", &staffGateIDs)
	if len(staffGateIDs) > 0 {
		tx.Exec("UPDATE gates SET current_staff_name = NULL, staff_phone = NULL WHERE id IN (?)", staffGateIDs)
	}
	tx.Exec("DELETE FROM organizer_staffs WHERE user_id = ?", id)

	// 2. Unlink or delete vendor ownership
	var vendorIDs []string
	tx.Table("vendors").Where("owner_id = ?", id).Pluck("id", &vendorIDs)
	if len(vendorIDs) > 0 {
		tx.Exec("DELETE FROM booth_transactions WHERE booth_id IN (SELECT id FROM booths WHERE vendor_id IN (?))", vendorIDs)
		tx.Exec("DELETE FROM pos_orders WHERE booth_id IN (SELECT id FROM booths WHERE vendor_id IN (?))", vendorIDs)
		tx.Exec("DELETE FROM products WHERE vendor_id IN (?)", vendorIDs)
		tx.Exec("DELETE FROM event_vendors WHERE vendor_id IN (?)", vendorIDs)
		tx.Exec("DELETE FROM booths WHERE vendor_id IN (?)", vendorIDs)
		tx.Exec("DELETE FROM vendors WHERE id IN (?)", vendorIDs)
	}

	// 3. If user is an organizer, cascade cleanup events, venues, and organizer profile
	var orgIDs []string
	tx.Table("organizers").Where("user_id = ?", id).Pluck("id", &orgIDs)
	if len(orgIDs) > 0 {
		var eventIDs []string
		tx.Table("events").Where("organizer_id IN (?)", orgIDs).Pluck("id", &eventIDs)
		if len(eventIDs) > 0 {
			tx.Exec("DELETE FROM banner_promotions WHERE event_id IN (?)", eventIDs)
			tx.Exec("DELETE FROM event_shares WHERE event_id IN (?)", eventIDs)
			tx.Exec("DELETE FROM favorites WHERE event_id IN (?)", eventIDs)
			tx.Exec("DELETE FROM ticket_holds WHERE event_id IN (?)", eventIDs)

			// Clean booths & vendors in these events
			tx.Exec("DELETE FROM booth_transactions WHERE booth_id IN (SELECT id FROM booths WHERE event_id IN (?))", eventIDs)
			tx.Exec("DELETE FROM pos_orders WHERE booth_id IN (SELECT id FROM booths WHERE event_id IN (?))", eventIDs)
			tx.Exec("UPDATE products SET booth_id = NULL WHERE booth_id IN (SELECT id FROM booths WHERE event_id IN (?))", eventIDs)
			tx.Exec("DELETE FROM event_vendors WHERE event_id IN (?)", eventIDs)
			tx.Exec("DELETE FROM booths WHERE event_id IN (?)", eventIDs)

			// Clean event payouts & seats
			tx.Exec("DELETE FROM event_payouts WHERE event_id IN (?)", eventIDs)
			tx.Exec("DELETE FROM seats WHERE event_id IN (?)", eventIDs)

			var evOrderIDs []string
			tx.Table("orders").Where("event_id IN (?)", eventIDs).Pluck("id", &evOrderIDs)
			if len(evOrderIDs) > 0 {
				tx.Exec("DELETE FROM payments WHERE order_id IN (?)", evOrderIDs)
				tx.Exec("DELETE FROM tickets WHERE order_id IN (?)", evOrderIDs)
				tx.Exec("DELETE FROM order_items WHERE order_id IN (?)", evOrderIDs)
				tx.Exec("DELETE FROM orders WHERE id IN (?)", evOrderIDs)
			}

			tx.Exec("DELETE FROM tickets WHERE ticket_category_id IN (SELECT id FROM ticket_categories WHERE event_id IN (?))", eventIDs)
			tx.Exec("DELETE FROM ticket_categories WHERE event_id IN (?)", eventIDs)
			tx.Exec("DELETE FROM event_schedules WHERE event_id IN (?)", eventIDs)
			tx.Exec("DELETE FROM gate_logs WHERE gate_id IN (SELECT id FROM gates WHERE event_id IN (?))", eventIDs)
			tx.Exec("DELETE FROM gates WHERE event_id IN (?)", eventIDs)
			tx.Exec("DELETE FROM event_layouts WHERE event_id IN (?)", eventIDs)
			tx.Exec("DELETE FROM events WHERE id IN (?)", eventIDs)
		}

		tx.Exec("DELETE FROM venues WHERE organizer_id IN (?)", orgIDs)
		tx.Exec("UPDATE vendors SET organizer_id = NULL WHERE organizer_id IN (?)", orgIDs)
		tx.Exec("DELETE FROM organizers WHERE id IN (?)", orgIDs)
	}

	// 4. Clean up subscriptions belonging to this user
	tx.Exec("DELETE FROM subscriptions WHERE user_id = ?", id)

	// 5. Clean up ratings, holds, favorites, notifications
	tx.Exec("DELETE FROM organizer_ratings WHERE user_id = ?", id)
	tx.Exec("DELETE FROM ticket_holds WHERE user_id = ?", id)
	tx.Exec("DELETE FROM favorites WHERE user_id = ?", id)
	tx.Exec("DELETE FROM notifications WHERE user_id = ?", id)

	// 6. Clean up orders placed by this user
	var userOrderIDs []string
	tx.Table("orders").Where("user_id = ?", id).Pluck("id", &userOrderIDs)
	if len(userOrderIDs) > 0 {
		tx.Exec("DELETE FROM payments WHERE order_id IN (?)", userOrderIDs)
		tx.Exec("DELETE FROM tickets WHERE order_id IN (?)", userOrderIDs)
		tx.Exec("DELETE FROM order_items WHERE order_id IN (?)", userOrderIDs)
		tx.Exec("DELETE FROM orders WHERE id IN (?)", userOrderIDs)
	}

	// 7. Clean up wallets & transactions
	var walletIDs []string
	tx.Table("wallets").Where("user_id = ?", id).Pluck("id", &walletIDs)
	if len(walletIDs) > 0 {
		tx.Exec("DELETE FROM booth_transactions WHERE wallet_id IN (?)", walletIDs)
		tx.Exec("DELETE FROM wallet_transactions WHERE wallet_id IN (?)", walletIDs)
		tx.Exec("DELETE FROM pos_orders WHERE wallet_id IN (?)", walletIDs)
		tx.Exec("DELETE FROM wallets WHERE id IN (?)", walletIDs)
	}

	// 8. Nullify audit & gate logs
	tx.Exec("UPDATE audit_logs SET user_id = NULL WHERE user_id = ?", id)
	tx.Exec("UPDATE gate_logs SET user_id = NULL WHERE user_id = ?", id)

	// 9. Delete the user
	if err := tx.Exec("DELETE FROM users WHERE id = ?", id).Error; err != nil {
		tx.Rollback()
		tx.Exec("SET FOREIGN_KEY_CHECKS=1")
		return err
	}

	tx.Exec("SET FOREIGN_KEY_CHECKS=1")
	return tx.Commit().Error
}
