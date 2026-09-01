package service

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/repository"
)

var (
	ErrNotTicketBuyer     = errors.New("hanya pengunjung yang telah membeli tiket acara ini yang dapat memberikan rating")
	ErrRatingTooEarly     = errors.New("rating dan ulasan hanya dapat diberikan mulai 1 hari (24 jam) setelah event dilaksanakan")
	ErrRatingExpired      = errors.New("batas waktu pemberian rating telah berakhir (maksimal 7 hari setelah event diselenggarakan)")
	ErrAlreadyRated       = errors.New("anda sudah memberikan rating dan ulasan untuk acara/penyelenggara ini")
	ErrInvalidRatingScore = errors.New("rating harus bernilai antara 1 sampai 5 bintang")
	ErrMaxPinnedReached   = errors.New("maksimal 3 ulasan yang dapat disematkan (pin) oleh penyelenggara")
)

type OrganizerWithStats struct {
	Organizer     model.Organizer         `json:"organizer"`
	AverageRating float64                 `json:"averageRating"`
	TotalRatings  int64                   `json:"totalRatings"`
	TotalEvents   int                     `json:"totalEvents"`
	Events        []model.Event           `json:"events,omitempty"`
	PinnedReviews []model.OrganizerRating `json:"pinnedReviews,omitempty"`
}

type RatingEligibility struct {
	IsEligible bool   `json:"isEligible"`
	Reason     string `json:"reason,omitempty"`
	CanRateAt  *time.Time `json:"canRateAt,omitempty"`
	ExpiresAt  *time.Time `json:"expiresAt,omitempty"`
}

type OrganizerRatingService interface {
	SubmitRating(ctx context.Context, tenantID, visitorID, organizerID, eventID string, rating int, feedback string) (*model.OrganizerRating, error)
	GetOrganizerProfile(ctx context.Context, organizerID string) (*OrganizerWithStats, error)
	ListOrganizers(ctx context.Context, page, limit int) ([]OrganizerWithStats, int64, error)
	CheckRatingEligibility(ctx context.Context, visitorID, organizerID, eventID string) (*RatingEligibility, error)
	TogglePinReview(ctx context.Context, organizerUserID, ratingID string, isPinned bool) error
}

type organizerRatingService struct {
	ratingRepo    repository.OrganizerRatingRepository
	eventRepo     repository.EventRepository
	organizerRepo repository.OrganizerRepository
}

func NewOrganizerRatingService(
	ratingRepo repository.OrganizerRatingRepository,
	eventRepo repository.EventRepository,
	organizerRepo repository.OrganizerRepository,
) OrganizerRatingService {
	return &organizerRatingService{
		ratingRepo:    ratingRepo,
		eventRepo:     eventRepo,
		organizerRepo: organizerRepo,
	}
}

func (s *organizerRatingService) SubmitRating(ctx context.Context, tenantID, visitorID, organizerID, eventID string, rating int, feedback string) (*model.OrganizerRating, error) {
	if rating < 1 || rating > 5 {
		return nil, ErrInvalidRatingScore
	}
	if feedback == "" {
		return nil, errors.New("ulasan/feedback tidak boleh kosong")
	}

	// 1. Verify Event exists
	event, err := s.eventRepo.FindPublicByID(eventID)
	if err != nil || event == nil {
		return nil, errors.New("event tidak ditemukan")
	}

	// 2. Verify User bought ticket for this event
	hasBought, err := s.ratingRepo.CheckUserBoughtTicketForEvent(visitorID, eventID)
	if err != nil || !hasBought {
		return nil, ErrNotTicketBuyer
	}

	// 3. Verify 1 review per visitor per event
	existing, err := s.ratingRepo.FindByUserAndEvent(visitorID, eventID)
	if err != nil {
		return nil, err
	}
	if existing != nil {
		return nil, ErrAlreadyRated
	}

	// 4. Verify Time Window:
	// Rule: Min 1 day (24h) after event start/end, and Max 7 days after event
	now := time.Now()
	eventStartTime := event.StartAt
	canRateTime := eventStartTime.Add(24 * time.Hour)
	expireTime := eventStartTime.Add(7 * 24 * time.Hour)
	if !event.EndAt.IsZero() {
		expireTime = event.EndAt.Add(7 * 24 * time.Hour)
	}

	if now.Before(canRateTime) {
		return nil, fmt.Errorf("%w (dapat memberikan rating mulai %s)", ErrRatingTooEarly, canRateTime.Format("02 Jan 2006 15:04"))
	}
	if now.After(expireTime) {
		return nil, ErrRatingExpired
	}

	// 5. Create rating
	newRating := &model.OrganizerRating{
		ID:          uuid.NewString(),
		TenantID:    tenantID,
		OrganizerID: organizerID,
		UserID:      visitorID,
		EventID:     eventID,
		Rating:      rating,
		Feedback:    feedback,
		IsPinned:    false,
	}

	if err := s.ratingRepo.Create(newRating); err != nil {
		return nil, err
	}

	return newRating, nil
}

func (s *organizerRatingService) GetOrganizerProfile(ctx context.Context, organizerID string) (*OrganizerWithStats, error) {
	organizer, err := s.ratingRepo.FindOrganizerByID(organizerID)
	if err != nil || organizer == nil {
		return nil, errors.New("penyelenggara tidak ditemukan")
	}

	avgRating, totalRatings, _ := s.ratingRepo.GetOrganizerStats(organizer.ID)
	events, _ := s.ratingRepo.GetOrganizerEvents(organizer.ID)
	pinnedReviews, _ := s.ratingRepo.GetPinnedReviews(organizer.ID, 3)

	return &OrganizerWithStats{
		Organizer:     *organizer,
		AverageRating: avgRating,
		TotalRatings:  totalRatings,
		TotalEvents:   len(events),
		Events:        events,
		PinnedReviews: pinnedReviews,
	}, nil
}

func (s *organizerRatingService) ListOrganizers(ctx context.Context, page, limit int) ([]OrganizerWithStats, int64, error) {
	organizers, total, err := s.ratingRepo.ListOrganizers(page, limit)
	if err != nil {
		return nil, 0, err
	}

	var results []OrganizerWithStats
	for _, org := range organizers {
		avg, count, _ := s.ratingRepo.GetOrganizerStats(org.ID)
		events, _ := s.ratingRepo.GetOrganizerEvents(org.ID)
		results = append(results, OrganizerWithStats{
			Organizer:     org,
			AverageRating: avg,
			TotalRatings:  count,
			TotalEvents:   len(events),
		})
	}

	return results, total, nil
}

func (s *organizerRatingService) CheckRatingEligibility(ctx context.Context, visitorID, organizerID, eventID string) (*RatingEligibility, error) {
	event, err := s.eventRepo.FindPublicByID(eventID)
	if err != nil || event == nil {
		return &RatingEligibility{IsEligible: false, Reason: "Event tidak ditemukan"}, nil
	}

	// 1. Check ticket ownership
	hasBought, err := s.ratingRepo.CheckUserBoughtTicketForEvent(visitorID, eventID)
	if err != nil || !hasBought {
		return &RatingEligibility{IsEligible: false, Reason: "Anda belum pernah membeli tiket untuk acara ini"}, nil
	}

	// 2. Check if already rated
	existing, err := s.ratingRepo.FindByUserAndEvent(visitorID, eventID)
	if err != nil {
		return nil, err
	}
	if existing != nil {
		return &RatingEligibility{IsEligible: false, Reason: "Anda sudah memberikan ulasan untuk acara ini"}, nil
	}

	// 3. Check time window
	now := time.Now()
	canRateAt := event.StartAt.Add(24 * time.Hour)
	expiresAt := event.StartAt.Add(7 * 24 * time.Hour)
	if !event.EndAt.IsZero() {
		expiresAt = event.EndAt.Add(7 * 24 * time.Hour)
	}

	if now.Before(canRateAt) {
		return &RatingEligibility{
			IsEligible: false,
			Reason:     fmt.Sprintf("Rating baru dibuka 1 hari setelah event (mulai %s)", canRateAt.Format("02 Jan 2006")),
			CanRateAt:  &canRateAt,
			ExpiresAt:  &expiresAt,
		}, nil
	}

	if now.After(expiresAt) {
		return &RatingEligibility{
			IsEligible: false,
			Reason:     "Batas waktu pemberian rating (maksimal 7 hari setelah event) telah berakhir",
			CanRateAt:  &canRateAt,
			ExpiresAt:  &expiresAt,
		}, nil
	}

	return &RatingEligibility{
		IsEligible: true,
		CanRateAt:  &canRateAt,
		ExpiresAt:  &expiresAt,
	}, nil
}

func (s *organizerRatingService) TogglePinReview(ctx context.Context, organizerUserID, ratingID string, isPinned bool) error {
	organizer, err := s.organizerRepo.FindContextByUserID(organizerUserID)
	if err != nil || organizer == nil {
		return errors.New("organizer tidak ditemukan")
	}

	if isPinned {
		count, err := s.ratingRepo.CountPinnedReviews(organizer.ID)
		if err != nil {
			return err
		}
		if count >= 3 {
			return ErrMaxPinnedReached
		}
	}

	return s.ratingRepo.SetReviewPinned(ratingID, organizer.ID, isPinned)
}
