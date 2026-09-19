package repository

import (
	"errors"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"gorm.io/gorm"
)

// SeatMapRepository defines operations for the seat_maps table.
type SeatMapRepository interface {
	Create(seatMap *model.SeatMap) error
	Update(seatMap *model.SeatMap) error
	FindByID(id string) (*model.SeatMap, error)
	FindAllByVenue(venueID string) ([]model.SeatMap, error)
}

type seatMapRepository struct {
	db *gorm.DB
}

// NewSeatMapRepository creates a new SeatMapRepository instance.
func NewSeatMapRepository(db *gorm.DB) SeatMapRepository {
	return &seatMapRepository{db: db}
}

func (r *seatMapRepository) Create(seatMap *model.SeatMap) error {
	return r.db.Create(seatMap).Error
}

func (r *seatMapRepository) Update(seatMap *model.SeatMap) error {
	return r.db.Save(seatMap).Error
}

func (r *seatMapRepository) FindByID(id string) (*model.SeatMap, error) {
	var seatMap model.SeatMap
	err := r.db.Where("id = ?", id).First(&seatMap).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &seatMap, nil
}

func (r *seatMapRepository) FindAllByVenue(venueID string) ([]model.SeatMap, error) {
	var seatMaps []model.SeatMap
	err := r.db.Where("venue_id = ?", venueID).Order("created_at DESC").Find(&seatMaps).Error
	if err != nil {
		return nil, err
	}
	return seatMaps, nil
}
