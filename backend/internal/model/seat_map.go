package model

import "time"

// SeatMap represents the physical seat map layout configuration for a venue.
type SeatMap struct {
	ID          string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	VenueID     string    `gorm:"column:venue_id;type:varchar(36);not null" json:"venueId"`
	Name        string    `gorm:"type:varchar(100);not null" json:"name"`
	Description *string   `gorm:"type:text" json:"description,omitempty"`
	RowCount    int       `gorm:"column:row_count;type:int;not null;default:0" json:"rowCount"`
	ColCount    int       `gorm:"column:col_count;type:int;not null;default:0" json:"colCount"`
	LayoutURL   *string   `gorm:"column:layout_url;type:varchar(255)" json:"layoutUrl,omitempty"`
	CreatedAt   time.Time `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	UpdatedAt   time.Time `gorm:"column:updated_at;autoUpdateTime" json:"updatedAt"`
}
