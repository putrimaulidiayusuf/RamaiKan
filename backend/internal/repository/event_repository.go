package repository

import (
	"errors"
	"fmt"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
)

// EventRepository defines the interface for database operations on events.
type EventRepository interface {
	Create(event *model.Event) error
	FindByID(id string, tenantID string) (*model.Event, error)
	FindAllByTenant(tenantID string, page, limit int) ([]model.Event, int64, error)
	FindAllByOrganizer(tenantID string, organizerID string, page, limit int) ([]model.Event, int64, error)
	FindPublicByID(id string) (*model.Event, error)
	FindAllPublic(page, limit int) ([]model.Event, int64, error)
	Update(event *model.Event) error
	Delete(id string, tenantID string) error
	CheckVenueExists(venueID string, tenantID string) (bool, error)
	GetSalesReport(eventID string) (totalSales float64, ticketsSold int, targetCapacity int, err error)
	GetAttendees(eventID string, page, limit int) ([]model.Ticket, int64, error)
	GetAnalytics(eventID string) (ticketsSold int, checkInCount int, vendorGross float64, err error)
}

type eventRepository struct {
	db *gorm.DB
}

// NewEventRepository creates a new EventRepository instance.
func NewEventRepository(db *gorm.DB) EventRepository {
	return &eventRepository{db: db}
}

// Create inserts a new event record.
func (r *eventRepository) Create(event *model.Event) error {
	return r.db.Create(event).Error
}

// FindByID searches for an event by ID and tenant ID (with preloaded Venue details).
func (r *eventRepository) FindByID(id string, tenantID string) (*model.Event, error) {
	var event model.Event
	err := r.db.Preload("Venue").Where("id = ? AND tenant_id = ?", id, tenantID).First(&event).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &event, nil
}

// FindAllByTenant retrieves a paginated list of events for a specific tenant ID.
func (r *eventRepository) FindAllByTenant(tenantID string, page, limit int) ([]model.Event, int64, error) {
	var events []model.Event
	var total int64

	// Base query
	query := r.db.Model(&model.Event{}).Where("tenant_id = ?", tenantID)

	// Count total
	if err := query.Count(&total).Error; err != nil {
		return nil, 0, err
	}

	// Fetch paginated
	offset := (page - 1) * limit
	err := query.Preload("Venue").Limit(limit).Offset(offset).Order("created_at DESC").Find(&events).Error
	if err != nil {
		return nil, 0, err
	}

	return events, total, nil
}

// FindAllByOrganizer retrieves a paginated list of events belonging exclusively to a specific organizer.
func (r *eventRepository) FindAllByOrganizer(tenantID string, organizerID string, page, limit int) ([]model.Event, int64, error) {
	var events []model.Event
	var total int64

	query := r.db.Model(&model.Event{}).Where("tenant_id = ? AND organizer_id = ?", tenantID, organizerID)

	if err := query.Count(&total).Error; err != nil {
		return nil, 0, err
	}

	offset := (page - 1) * limit
	err := query.Preload("Venue").Limit(limit).Offset(offset).Order("created_at DESC").Find(&events).Error
	if err != nil {
		return nil, 0, err
	}

	return events, total, nil
}

// FindPublicByID searches for an event by ID (published or pending review).
func (r *eventRepository) FindPublicByID(id string) (*model.Event, error) {
	var event model.Event
	err := r.db.Preload("Venue").Where("id = ? AND status IN ?", id, []string{model.EventStatusPublished, model.EventStatusPendingReview}).First(&event).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &event, nil
}

// FindAllPublic retrieves a paginated list of events available for public viewing (published or pending review).
func (r *eventRepository) FindAllPublic(page, limit int) ([]model.Event, int64, error) {
	var events []model.Event
	var total int64

	// Include both published and pending review events so visitors can see upcoming curated events
	query := r.db.Model(&model.Event{}).Where("status IN ?", []string{model.EventStatusPublished, model.EventStatusPendingReview})

	if err := query.Count(&total).Error; err != nil {
		return nil, 0, err
	}

	offset := (page - 1) * limit
	err := query.Preload("Venue").Limit(limit).Offset(offset).Order("created_at DESC").Find(&events).Error
	if err != nil {
		return nil, 0, err
	}

	return events, total, nil
}

// Update saves modification to an event record.
func (r *eventRepository) Update(event *model.Event) error {
	return r.db.Save(event).Error
}

// Delete removes an event and its dependent records (schedules, categories, seats, holds, payouts, gates, booths, etc.) safely.
func (r *eventRepository) Delete(id string, tenantID string) error {
	tx := r.db.Begin()
	defer func() {
		if rec := recover(); rec != nil {
			tx.Rollback()
		}
	}()

	// 1. Delete promotions, shares, favorites safely
	safeDeleteTableByEventID(tx, "banner_promotions", "event_id", id)
	safeDeleteTableByEventID(tx, "event_shares", "event_id", id)
	safeDeleteTableByEventID(tx, "favorites", "event_id", id)

	// 2. Clear booths and vendor transactions
	tx.Exec("DELETE FROM booth_transactions WHERE booth_id IN (SELECT id FROM booths WHERE event_id = ?)", id)
	tx.Exec("DELETE FROM pos_orders WHERE booth_id IN (SELECT id FROM booths WHERE event_id = ?)", id)
	tx.Exec("UPDATE products SET booth_id = NULL WHERE booth_id IN (SELECT id FROM booths WHERE event_id = ?)", id)
	tx.Exec("DELETE FROM event_vendors WHERE event_id = ?", id)
	tx.Exec("DELETE FROM booths WHERE event_id = ?", id)

	// 3. Clear ticket holds, payouts, seats
	tx.Exec("DELETE FROM ticket_holds WHERE event_id = ?", id)
	tx.Exec("DELETE FROM event_payouts WHERE event_id = ?", id)
	tx.Exec("DELETE FROM seats WHERE event_id = ?", id)

	// 4. Clear orders, payments, order items, and tickets associated with this event
	var evOrderIDs []string
	tx.Table("orders").Where("event_id = ?", id).Pluck("id", &evOrderIDs)
	if len(evOrderIDs) > 0 {
		tx.Exec("DELETE FROM payments WHERE order_id IN (?)", evOrderIDs)
		tx.Exec("DELETE FROM tickets WHERE order_id IN (?)", evOrderIDs)
		tx.Exec("DELETE FROM order_items WHERE order_id IN (?)", evOrderIDs)
		tx.Exec("DELETE FROM orders WHERE id IN (?)", evOrderIDs)
	}

	// 5. Clear tickets, ticket categories, event schedules
	tx.Exec("DELETE FROM tickets WHERE ticket_category_id IN (SELECT id FROM ticket_categories WHERE event_id = ?)", id)
	tx.Exec("DELETE FROM ticket_categories WHERE event_id = ?", id)
	tx.Exec("DELETE FROM event_schedules WHERE event_id = ?", id)

	// 6. Clear gates and logs
	tx.Exec("DELETE FROM gate_logs WHERE gate_id IN (SELECT id FROM gates WHERE event_id = ?)", id)
	tx.Exec("DELETE FROM gates WHERE event_id = ?", id)
	safeDeleteTableByEventID(tx, "event_layouts", "event_id", id)

	// 7. Delete event record
	if err := tx.Exec("DELETE FROM events WHERE id = ? AND tenant_id = ?", id, tenantID).Error; err != nil {
		tx.Rollback()
		return err
	}

	return tx.Commit().Error
}

// CheckVenueExists verifies that a venue exists and belongs to the given tenant or is an active platform master venue.
func (r *eventRepository) CheckVenueExists(venueID string, tenantID string) (bool, error) {
	var count int64
	err := r.db.Model(&model.Venue{}).Where("id = ? AND (tenant_id = ? OR status = 'ACTIVE')", venueID, tenantID).Count(&count).Error
	if err != nil {
		return false, err
	}
	return count > 0, nil
}

// GetSalesReport calculates the sales report metrics.
func (r *eventRepository) GetSalesReport(eventID string) (totalSales float64, ticketsSold int, targetCapacity int, err error) {
	err = r.db.Model(&model.Order{}).
		Where("event_id = ? AND status = 'PAID'", eventID).
		Select("COALESCE(SUM(total_amount), 0)").
		Row().Scan(&totalSales)
	if err != nil {
		return
	}

	var tSold int64
	err = r.db.Model(&model.Ticket{}).
		Joins("JOIN ticket_categories ON tickets.ticket_category_id = ticket_categories.id").
		Where("ticket_categories.event_id = ?", eventID).
		Count(&tSold).Error
	if err != nil {
		return
	}
	ticketsSold = int(tSold)

	var tCap int64
	err = r.db.Model(&model.TicketCategory{}).
		Where("event_id = ?", eventID).
		Select("COALESCE(SUM(capacity), 0)").
		Row().Scan(&tCap)
	if err != nil {
		return
	}
	targetCapacity = int(tCap)

	return
}

// GetAttendees retrieves the list of event attendees (tickets).
func (r *eventRepository) GetAttendees(eventID string, page, limit int) ([]model.Ticket, int64, error) {
	var tickets []model.Ticket
	var total int64

	query := r.db.Table("tickets").
		Joins("JOIN ticket_categories ON tickets.ticket_category_id = ticket_categories.id").
		Where("ticket_categories.event_id = ?", eventID)

	if err := query.Count(&total).Error; err != nil {
		return nil, 0, err
	}

	offset := (page - 1) * limit
	err := r.db.Table("tickets").
		Select(`
			tickets.*,
			ticket_categories.event_id as event_id,
			ticket_categories.name as category_name,
			ticket_categories.price as price,
			ticket_categories.is_refundable as is_refundable,
			ticket_categories.whats_included as whats_included,
			seats.row_label as seat_row,
			seats.seat_number as seat_number
		`).
		Joins("JOIN ticket_categories ON tickets.ticket_category_id = ticket_categories.id").
		Joins("LEFT JOIN seats ON seats.id = tickets.seat_id").
		Where("ticket_categories.event_id = ?", eventID).
		Limit(limit).Offset(offset).Order("tickets.created_at DESC").Find(&tickets).Error
	if err != nil {
		return nil, 0, err
	}

	return tickets, total, nil
}

// GetAnalytics calculates the real-time event analytics.
func (r *eventRepository) GetAnalytics(eventID string) (ticketsSold int, checkInCount int, vendorGross float64, err error) {
	var tSold int64
	err = r.db.Model(&model.Ticket{}).
		Joins("JOIN ticket_categories ON tickets.ticket_category_id = ticket_categories.id").
		Where("ticket_categories.event_id = ?", eventID).
		Count(&tSold).Error
	if err != nil {
		return
	}
	ticketsSold = int(tSold)

	var cIn int64
	err = r.db.Model(&model.Ticket{}).
		Joins("JOIN ticket_categories ON tickets.ticket_category_id = ticket_categories.id").
		Where("ticket_categories.event_id = ? AND tickets.status = 'USED'", eventID).
		Count(&cIn).Error
	if err != nil {
		return
	}
	checkInCount = int(cIn)

	err = r.db.Model(&model.BoothTransaction{}).
		Joins("JOIN booths ON booth_transactions.booth_id = booths.id").
		Where("booths.event_id = ? AND booth_transactions.type = 'PURCHASE' AND booth_transactions.status = 'COMPLETED'", eventID).
		Select("COALESCE(SUM(amount), 0)").
		Row().Scan(&vendorGross)
	if err != nil {
		return
	}

	return
}

func safeDeleteTableByEventID(tx *gorm.DB, tableName, col, id string) {
	var count int64
	_ = tx.Raw("SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?", tableName).Scan(&count)
	if count > 0 {
		_ = tx.Exec(fmt.Sprintf("DELETE FROM `%s` WHERE `%s` = ?", tableName, col), id)
	}
}
