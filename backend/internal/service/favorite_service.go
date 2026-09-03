package service

import (
	"context"

	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/repository"
)

// ErrEventNotFound is reused from event_service.go

type FavoriteService interface {
	ToggleFavorite(ctx context.Context, tenantID, userID, eventID string) (isFavorited bool, err error)
	ListFavorites(ctx context.Context, userID string, page, limit int) ([]model.Favorite, int64, error)
	GetFavoriteEventIDs(ctx context.Context, userID string) ([]string, error)
	RemoveFavorite(ctx context.Context, userID, eventID string) error
	IsFavorited(ctx context.Context, userID, eventID string) (bool, error)
}

type favoriteService struct {
	favoriteRepo repository.FavoriteRepository
	eventRepo    repository.EventRepository
}

func NewFavoriteService(favoriteRepo repository.FavoriteRepository, eventRepo repository.EventRepository) FavoriteService {
	return &favoriteService{
		favoriteRepo: favoriteRepo,
		eventRepo:    eventRepo,
	}
}

func (s *favoriteService) ToggleFavorite(ctx context.Context, tenantID, userID, eventID string) (bool, error) {
	// 1. Verify event exists
	event, err := s.eventRepo.FindPublicByID(eventID)
	if err != nil {
		return false, err
	}
	if event == nil {
		return false, ErrEventNotFound
	}

	// 2. Check if already favorited
	existing, err := s.favoriteRepo.FindByUserAndEvent(userID, eventID)
	if err != nil {
		return false, err
	}

	if existing != nil {
		// Already favorited, remove it
		if err := s.favoriteRepo.Delete(userID, eventID); err != nil {
			return false, err
		}
		return false, nil
	}

	// Not favorited, create new favorite
	if tenantID == "" {
		tenantID = event.TenantID
	}
	fav := model.Favorite{
		ID:       uuid.New().String(),
		TenantID: tenantID,
		UserID:   userID,
		EventID:  eventID,
	}
	if err := s.favoriteRepo.Create(&fav); err != nil {
		return false, err
	}

	return true, nil
}

func (s *favoriteService) ListFavorites(ctx context.Context, userID string, page, limit int) ([]model.Favorite, int64, error) {
	return s.favoriteRepo.ListByUser(userID, page, limit)
}

func (s *favoriteService) GetFavoriteEventIDs(ctx context.Context, userID string) ([]string, error) {
	return s.favoriteRepo.GetFavoriteEventIDs(userID)
}

func (s *favoriteService) RemoveFavorite(ctx context.Context, userID, eventID string) error {
	return s.favoriteRepo.Delete(userID, eventID)
}

func (s *favoriteService) IsFavorited(ctx context.Context, userID, eventID string) (bool, error) {
	fav, err := s.favoriteRepo.FindByUserAndEvent(userID, eventID)
	if err != nil {
		return false, err
	}
	return fav != nil, nil
}
