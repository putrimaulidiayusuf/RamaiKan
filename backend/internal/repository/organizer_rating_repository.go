package repository

import (
	"errors"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
)

type OrganizerRatingRepository interface {
	Create(rating *model.OrganizerRating) error
	FindByUserAndEvent(userID, eventID string) (*model.OrganizerRating, error)
	GetOrganizerStats(organizerID string) (avgRating float64, totalRatings int64, err error)
	GetPinnedReviews(organizerID string, limit int) ([]model.OrganizerRating, error)
	ListOrganizers(page, limit int) ([]model.Organizer, int64, error)
	FindOrganizerByID(id string) (*model.Organizer, error)
	GetOrganizerEvents(organizerID string) ([]model.Event, error)
	SetReviewPinned(ratingID, organizerID string, isPinned bool) error
	CountPinnedReviews(organizerID string) (int64, error)
	CheckUserBoughtTicketForEvent(userID, eventID string) (bool, error)
}

type organizerRatingRepository struct {
	db *gorm.DB
}

func NewOrganizerRatingRepository(db *gorm.DB) OrganizerRatingRepository {
	return &organizerRatingRepository{db: db}
}

func (r *organizerRatingRepository) Create(rating *model.OrganizerRating) error {
	return r.db.Create(rating).Error
}

func (r *organizerRatingRepository) FindByUserAndEvent(userID, eventID string) (*model.OrganizerRating, error) {
	var rating model.OrganizerRating
	err := r.db.Where("user_id = ? AND event_id = ?", userID, eventID).First(&rating).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &rating, nil
}

func (r *organizerRatingRepository) GetOrganizerStats(organizerID string) (float64, int64, error) {
	type Result struct {
		AvgRating    float64
		TotalRatings int64
	}
	var res Result
	err := r.db.Table("organizer_ratings").
		Select("COALESCE(AVG(rating), 0) as avg_rating, COUNT(*) as total_ratings").
		Where("organizer_id = ?", organizerID).
		Scan(&res).Error
	if err != nil {
		return 0, 0, err
	}
	return res.AvgRating, res.TotalRatings, nil
}

func (r *organizerRatingRepository) GetPinnedReviews(organizerID string, limit int) ([]model.OrganizerRating, error) {
	if limit <= 0 {
		limit = 3
	}
	var reviews []model.OrganizerRating
	err := r.db.Preload("User").
		Preload("Event").
		Where("organizer_id = ? AND is_pinned = ?", organizerID, true).
		Order("rating DESC, created_at DESC").
		Limit(limit).
		Find(&reviews).Error
	if err != nil {
		return nil, err
	}

	// If fewer than limit pinned, fetch highest ratings to fill up to limit
	if len(reviews) < limit {
		var remaining []model.OrganizerRating
		var existingIDs []string
		for _, r := range reviews {
			existingIDs = append(existingIDs, r.ID)
		}

		q := r.db.Preload("User").Preload("Event").Where("organizer_id = ?", organizerID)
		if len(existingIDs) > 0 {
			q = q.Where("id NOT IN ?", existingIDs)
		}
		err = q.Order("rating DESC, created_at DESC").Limit(limit - len(reviews)).Find(&remaining).Error
		if err == nil {
			reviews = append(reviews, remaining...)
		}
	}

	return reviews, nil
}

func (r *organizerRatingRepository) ListOrganizers(page, limit int) ([]model.Organizer, int64, error) {
	var organizers []model.Organizer
	var total int64

	err := r.db.Model(&model.Organizer{}).Where("status = ?", "ACTIVE").Count(&total).Error
	if err != nil {
		return nil, 0, err
	}

	offset := (page - 1) * limit
	err = r.db.Where("status = ?", "ACTIVE").
		Order("created_at ASC").
		Limit(limit).
		Offset(offset).
		Find(&organizers).Error
	if err != nil {
		return nil, 0, err
	}

	return organizers, total, nil
}

func (r *organizerRatingRepository) FindOrganizerByID(id string) (*model.Organizer, error) {
	var organizer model.Organizer
	err := r.db.Where("id = ? OR user_id = ?", id, id).First(&organizer).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &organizer, nil
}

func (r *organizerRatingRepository) GetOrganizerEvents(organizerID string) ([]model.Event, error) {
	var events []model.Event
	err := r.db.Preload("Venue").
		Where("organizer_id = ? AND status = ?", organizerID, model.EventStatusPublished).
		Order("start_at DESC").
		Find(&events).Error
	return events, err
}

func (r *organizerRatingRepository) SetReviewPinned(ratingID, organizerID string, isPinned bool) error {
	return r.db.Model(&model.OrganizerRating{}).
		Where("id = ? AND organizer_id = ?", ratingID, organizerID).
		Update("is_pinned", isPinned).Error
}

func (r *organizerRatingRepository) CountPinnedReviews(organizerID string) (int64, error) {
	var count int64
	err := r.db.Model(&model.OrganizerRating{}).
		Where("organizer_id = ? AND is_pinned = ?", organizerID, true).
		Count(&count).Error
	return count, err
}

func (r *organizerRatingRepository) CheckUserBoughtTicketForEvent(userID, eventID string) (bool, error) {
	var count int64
	err := r.db.Table("tickets").
		Joins("JOIN orders ON orders.id = tickets.order_id").
		Joins("JOIN ticket_categories ON ticket_categories.id = tickets.ticket_category_id").
		Where("orders.user_id = ? AND ticket_categories.event_id = ?", userID, eventID).
		Count(&count).Error
	if err != nil {
		return false, err
	}
	return count > 0, nil
}
