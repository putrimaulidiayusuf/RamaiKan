package repository

import (
	"errors"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
)

type TicketRepository interface {
	Create(tickets []model.Ticket) error
	FindByID(id string, userID string) (*model.Ticket, error)
	FindAllByUserID(userID string, page, limit int) ([]model.Ticket, int64, error)
	FindAllByOrderID(orderID string) ([]model.Ticket, error)
	Update(ticket *model.Ticket) error
	FindByToken(token string) (*model.Ticket, error)
	FindByCode(code string) (*model.Ticket, error)
}

type ticketRepository struct {
	db *gorm.DB
}

func NewTicketRepository(db *gorm.DB) TicketRepository {
	return &ticketRepository{db: db}
}

func (r *ticketRepository) Create(tickets []model.Ticket) error {
	if len(tickets) == 0 {
		return nil
	}
	return r.db.Create(&tickets).Error
}

func (r *ticketRepository) FindByID(id string, userID string) (*model.Ticket, error) {
	var ticket model.Ticket
	// Tickets table does not have direct user_id, but orders table does.
	// So we join orders table to verify user ownership.
	err := r.db.Table("tickets").
		Select(`
			tickets.*,
			COALESCE(NULLIF(e.barcode_type, ''), NULLIF(tickets.barcode_type, ''), 'DYNAMIC') as barcode_type,
			tc.name as category_name,
			tc.description as category_desc,
			tc.price as price,
			tc.is_refundable as is_refundable,
			tc.whats_included as whats_included,
			s.row_label as seat_row,
			s.seat_number as seat_number,
			e.id as event_id,
			e.title as event_title,
			e.banner_url as event_banner_url,
			v.name as venue_name,
			v.address as venue_address,
			e.start_at as event_start_at,
			e.end_at as event_end_at,
			org.id as organizer_id,
			org.company_name as organizer_name,
			org.logo_url as organizer_logo_url,
			org.phone as organizer_phone,
			COALESCE((SELECT AVG(rating) FROM organizer_ratings WHERE organizer_id = e.organizer_id), 4.9) as organizer_rating
		`).
		Joins("JOIN orders ON orders.id = tickets.order_id").
		Joins("LEFT JOIN ticket_categories tc ON tc.id = tickets.ticket_category_id").
		Joins("LEFT JOIN seats s ON s.id = tickets.seat_id").
		Joins("LEFT JOIN events e ON e.id = orders.event_id").
		Joins("LEFT JOIN venues v ON v.id = e.venue_id").
		Joins("LEFT JOIN organizers org ON org.id = e.organizer_id").
		Where("tickets.id = ? AND orders.user_id = ?", id, userID).
		First(&ticket).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &ticket, nil
}

func (r *ticketRepository) FindAllByUserID(userID string, page, limit int) ([]model.Ticket, int64, error) {
	var tickets []model.Ticket
	var total int64

	// Count first
	err := r.db.Table("tickets").
		Joins("JOIN orders ON orders.id = tickets.order_id").
		Where("orders.user_id = ?", userID).
		Count(&total).Error
	if err != nil {
		return nil, 0, err
	}

	offset := (page - 1) * limit
	err = r.db.Table("tickets").
		Select(`
			tickets.*,
			COALESCE(NULLIF(e.barcode_type, ''), NULLIF(tickets.barcode_type, ''), 'DYNAMIC') as barcode_type,
			tc.name as category_name,
			tc.description as category_desc,
			tc.price as price,
			tc.is_refundable as is_refundable,
			tc.whats_included as whats_included,
			s.row_label as seat_row,
			s.seat_number as seat_number,
			e.id as event_id,
			e.title as event_title,
			e.banner_url as event_banner_url,
			v.name as venue_name,
			v.address as venue_address,
			e.start_at as event_start_at,
			e.end_at as event_end_at,
			org.id as organizer_id,
			org.company_name as organizer_name,
			org.logo_url as organizer_logo_url,
			org.phone as organizer_phone,
			COALESCE((SELECT AVG(rating) FROM organizer_ratings WHERE organizer_id = e.organizer_id), 4.9) as organizer_rating
		`).
		Joins("JOIN orders ON orders.id = tickets.order_id").
		Joins("LEFT JOIN ticket_categories tc ON tc.id = tickets.ticket_category_id").
		Joins("LEFT JOIN seats s ON s.id = tickets.seat_id").
		Joins("LEFT JOIN events e ON e.id = orders.event_id").
		Joins("LEFT JOIN venues v ON v.id = e.venue_id").
		Joins("LEFT JOIN organizers org ON org.id = e.organizer_id").
		Where("orders.user_id = ?", userID).
		Order("tickets.created_at DESC").
		Limit(limit).
		Offset(offset).
		Find(&tickets).Error
	if err != nil {
		return nil, 0, err
	}

	return tickets, total, nil
}

func (r *ticketRepository) FindAllByOrderID(orderID string) ([]model.Ticket, error) {
	var tickets []model.Ticket
	err := r.db.Table("tickets").
		Select(`
			tickets.*,
			COALESCE(NULLIF(e.barcode_type, ''), NULLIF(tickets.barcode_type, ''), 'DYNAMIC') as barcode_type,
			tc.name as category_name,
			tc.description as category_desc,
			tc.price as price,
			tc.is_refundable as is_refundable,
			tc.whats_included as whats_included,
			s.row_label as seat_row,
			s.seat_number as seat_number,
			e.id as event_id,
			e.title as event_title,
			e.banner_url as event_banner_url,
			e.category as event_category,
			v.name as venue_name,
			v.address as venue_address,
			e.start_at as event_start_at,
			e.end_at as event_end_at,
			org.id as organizer_id,
			org.company_name as organizer_name,
			org.logo_url as organizer_logo_url,
			org.phone as organizer_phone,
			COALESCE((SELECT AVG(rating) FROM organizer_ratings WHERE organizer_id = e.organizer_id), 4.9) as organizer_rating
		`).
		Joins("JOIN orders o ON o.id = tickets.order_id").
		Joins("JOIN events e ON e.id = o.event_id").
		Joins("LEFT JOIN venues v ON v.id = e.venue_id").
		Joins("LEFT JOIN organizers org ON org.id = e.organizer_id").
		Joins("LEFT JOIN ticket_categories tc ON tc.id = tickets.ticket_category_id").
		Joins("LEFT JOIN seats s ON s.id = tickets.seat_id").
		Where("tickets.order_id = ?", orderID).
		Find(&tickets).Error
	return tickets, err
}

func (r *ticketRepository) Update(ticket *model.Ticket) error {
	return r.db.Save(ticket).Error
}

func (r *ticketRepository) FindByToken(token string) (*model.Ticket, error) {
	var ticket model.Ticket
	err := r.db.Select("tickets.*, tc.event_id as event_id, COALESCE(NULLIF(e.barcode_type, ''), NULLIF(tickets.barcode_type, ''), 'DYNAMIC') as barcode_type").
		Joins("LEFT JOIN ticket_categories tc ON tc.id = tickets.ticket_category_id").
		Joins("LEFT JOIN events e ON e.id = tc.event_id").
		Where("tickets.dynamic_qr_token = ?", token).First(&ticket).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &ticket, nil
}

func (r *ticketRepository) FindByCode(code string) (*model.Ticket, error) {
	var ticket model.Ticket
	err := r.db.Select("tickets.*, tc.event_id as event_id, COALESCE(NULLIF(e.barcode_type, ''), NULLIF(tickets.barcode_type, ''), 'DYNAMIC') as barcode_type").
		Joins("LEFT JOIN ticket_categories tc ON tc.id = tickets.ticket_category_id").
		Joins("LEFT JOIN events e ON e.id = tc.event_id").
		Where("tickets.ticket_code = ?", code).First(&ticket).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &ticket, nil
}
