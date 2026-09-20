package service

import (
	"errors"
	"fmt"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/repository"
	"gorm.io/gorm"
)

// WarQueueStatusResponse represents the queue status returned to client.
type WarQueueStatusResponse struct {
	QueueID                    string     `json:"queueId"`
	Status                     string     `json:"status"` // WAITING, ACTIVE, COMPLETED, EXPIRED, CANCELLED
	QueuePosition              int        `json:"queuePosition"` // 0 if ACTIVE
	TotalWaiting               int        `json:"totalWaiting"`
	RemainingSeconds           int        `json:"remainingSeconds"` // Only for ACTIVE
	EstimatedWaitSeconds       int        `json:"estimatedWaitSeconds"` // For WAITING
	SessionExpiresAt           *time.Time `json:"sessionExpiresAt,omitempty"`
	ActiveUserRemainingSeconds int        `json:"activeUserRemainingSeconds"`
	ClientLatencyMs            int64      `json:"clientLatencyMs"`
	ServerTimestamp            int64      `json:"serverTimestamp"`
}

type WarQueueService interface {
	EnterQueue(userID, holdID string, clientTimestamp int64) (*WarQueueStatusResponse, error)
	GetQueueStatus(userID, holdID string) (*WarQueueStatusResponse, error)
	CompleteQueue(userID, holdID, orderID string) error
	LeaveQueue(userID, holdID string) error
}

type warQueueService struct {
	db       *gorm.DB
	seatRepo repository.SeatRepository
	mu       sync.Mutex
}

func NewWarQueueService(db *gorm.DB, seatRepo repository.SeatRepository) WarQueueService {
	return &warQueueService{
		db:       db,
		seatRepo: seatRepo,
	}
}

// EnterQueue registers a user into the fair concurrency queue.
func (s *warQueueService) EnterQueue(userID, holdID string, clientTimestamp int64) (*WarQueueStatusResponse, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	// 1. Validate hold
	hold, err := s.seatRepo.FindHoldByID(holdID)
	if err != nil || hold == nil {
		return nil, errors.New("HOLD_NOT_FOUND: Reservasi tiket tidak ditemukan")
	}
	if hold.UserID != userID {
		return nil, errors.New("UNAUTHORIZED: Reservasi tiket bukan milik Anda")
	}
	if hold.Status != model.HoldStatusHeld {
		return nil, errors.New("HOLD_INVALID: Reservasi tiket sudah tidak aktif")
	}

	// 2. Fetch event ID from schedule
	var sched model.EventSchedule
	if err := s.db.Where("id = ?", hold.ScheduleID).First(&sched).Error; err != nil {
		return nil, errors.New("SCHEDULE_NOT_FOUND: Jadwal acara tidak ditemukan")
	}
	eventID := sched.EventID

	now := time.Now()
	nowMs := now.UnixNano() / 1e6
	var clientLatency int64 = 0
	if clientTimestamp > 0 && clientTimestamp <= nowMs {
		clientLatency = nowMs - clientTimestamp
	}

	// 3. Auto-expire any stale active session for this event
	s.advanceQueueLocked(eventID)

	// 4. Check if this user already has an active or waiting record for this hold
	var existing model.WarTicketQueue
	err = s.db.Where("hold_id = ? AND user_id = ? AND status IN ('ACTIVE', 'WAITING')", holdID, userID).First(&existing).Error
	if err == nil && existing.ID != "" {
		return s.buildStatusResponseLocked(&existing, clientLatency)
	}

	// 5. Check if there is currently an ACTIVE paying user for this event
	var activeSession model.WarTicketQueue
	errActive := s.db.Where("event_id = ? AND status = 'ACTIVE'", eventID).First(&activeSession).Error

	var newQueue model.WarTicketQueue
	if errors.Is(errActive, gorm.ErrRecordNotFound) || activeSession.ID == "" {
		// No active user: this user gets the ACTIVE payment slot with strict 3-minute timer (180s)
		expiresAt := now.Add(3 * time.Minute)
		newQueue = model.WarTicketQueue{
			ID:               uuid.New().String(),
			EventID:          eventID,
			ScheduleID:       hold.ScheduleID,
			TicketCategoryID: &hold.TicketCategoryID,
			UserID:           userID,
			HoldID:           holdID,
			ClientTimestamp:  clientTimestamp,
			ArrivalTimestamp: nowMs,
			PriorityScore:    nowMs,
			Status:           model.WarQueueStatusActive,
			ExpiresAt:        &expiresAt,
			CreatedAt:        now,
			UpdatedAt:        now,
		}
	} else {
		// Slot is occupied: user enters WAITING queue
		newQueue = model.WarTicketQueue{
			ID:               uuid.New().String(),
			EventID:          eventID,
			ScheduleID:       hold.ScheduleID,
			TicketCategoryID: &hold.TicketCategoryID,
			UserID:           userID,
			HoldID:           holdID,
			ClientTimestamp:  clientTimestamp,
			ArrivalTimestamp: nowMs,
			PriorityScore:    nowMs,
			Status:           model.WarQueueStatusWaiting,
			CreatedAt:        now,
			UpdatedAt:        now,
		}
	}

	if err := s.db.Create(&newQueue).Error; err != nil {
		return nil, fmt.Errorf("failed to create queue entry: %w", err)
	}

	return s.buildStatusResponseLocked(&newQueue, clientLatency)
}

// GetQueueStatus returns the current status and auto-promotes waiting users if active expired.
func (s *warQueueService) GetQueueStatus(userID, holdID string) (*WarQueueStatusResponse, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	var q model.WarTicketQueue
	if err := s.db.Where("hold_id = ? AND user_id = ?", holdID, userID).Order("created_at DESC").First(&q).Error; err != nil {
		return nil, errors.New("QUEUE_NOT_FOUND: Antrean tidak ditemukan")
	}

	// Advance queue for event if needed
	s.advanceQueueLocked(q.EventID)

	// Reload current record after advancement
	_ = s.db.Where("id = ?", q.ID).First(&q)

	return s.buildStatusResponseLocked(&q, 0)
}

// CompleteQueue marks the session completed and advances the next waiting user.
func (s *warQueueService) CompleteQueue(userID, holdID, orderID string) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	var q model.WarTicketQueue
	if err := s.db.Where("hold_id = ? AND user_id = ?", holdID, userID).First(&q).Error; err != nil {
		return nil // already completed or removed
	}

	now := time.Now()
	updates := map[string]interface{}{
		"status":     model.WarQueueStatusCompleted,
		"updated_at": now,
	}
	if orderID != "" {
		updates["order_id"] = orderID
	}
	s.db.Model(&q).Updates(updates)

	// Promote next user in line
	s.advanceQueueLocked(q.EventID)
	return nil
}

// LeaveQueue cancels the queue entry and frees the slot for the next user.
func (s *warQueueService) LeaveQueue(userID, holdID string) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	var q model.WarTicketQueue
	if err := s.db.Where("hold_id = ? AND user_id = ?", holdID, userID).First(&q).Error; err != nil {
		return nil
	}

	s.db.Model(&q).Updates(map[string]interface{}{
		"status":     model.WarQueueStatusCancelled,
		"updated_at": time.Now(),
	})

	if q.Status == model.WarQueueStatusActive {
		s.advanceQueueLocked(q.EventID)
	}
	return nil
}

// advanceQueueLocked checks if active session expired and promotes the next waiting user.
func (s *warQueueService) advanceQueueLocked(eventID string) {
	now := time.Now()

	// 1. Check if there is an active session
	var active model.WarTicketQueue
	err := s.db.Where("event_id = ? AND status = 'ACTIVE'", eventID).First(&active).Error
	if err == nil && active.ID != "" {
		// Check expiration (3 minutes timer)
		if active.ExpiresAt != nil && now.After(*active.ExpiresAt) {
			// Mark expired
			s.db.Model(&active).Updates(map[string]interface{}{
				"status":     model.WarQueueStatusExpired,
				"updated_at": now,
			})
			active.ID = "" // Slot is now free
		}
	}

	// 2. If slot is free, promote next in line
	if active.ID == "" {
		var nextWaiting model.WarTicketQueue
		errNext := s.db.Where("event_id = ? AND status = 'WAITING'", eventID).
			Order("arrival_timestamp ASC").
			First(&nextWaiting).Error

		if errNext == nil && nextWaiting.ID != "" {
			newExpires := now.Add(3 * time.Minute)
			s.db.Model(&nextWaiting).Updates(map[string]interface{}{
				"status":     model.WarQueueStatusActive,
				"expires_at": newExpires,
				"updated_at": now,
			})
		}
	}
}

// buildStatusResponseLocked calculates queue metrics.
func (s *warQueueService) buildStatusResponseLocked(q *model.WarTicketQueue, clientLatency int64) (*WarQueueStatusResponse, error) {
	now := time.Now()
	nowMs := now.UnixNano() / 1e6

	var totalWaiting int64
	s.db.Model(&model.WarTicketQueue{}).Where("event_id = ? AND status = 'WAITING'", q.EventID).Count(&totalWaiting)

	resp := &WarQueueStatusResponse{
		QueueID:          q.ID,
		Status:           q.Status,
		TotalWaiting:     int(totalWaiting),
		ClientLatencyMs:  clientLatency,
		ServerTimestamp:  nowMs,
		SessionExpiresAt: q.ExpiresAt,
	}

	// Find active session to get active remaining seconds
	var activeSession model.WarTicketQueue
	_ = s.db.Where("event_id = ? AND status = 'ACTIVE'", q.EventID).First(&activeSession)

	activeSecs := 0
	if activeSession.ExpiresAt != nil {
		diff := int(activeSession.ExpiresAt.Sub(now).Seconds())
		if diff > 0 {
			activeSecs = diff
		}
	}
	resp.ActiveUserRemainingSeconds = activeSecs

	switch q.Status {
	case model.WarQueueStatusActive:
		resp.QueuePosition = 0
		if q.ExpiresAt != nil {
			rem := int(q.ExpiresAt.Sub(now).Seconds())
			if rem < 0 {
				rem = 0
			}
			resp.RemainingSeconds = rem
		} else {
			resp.RemainingSeconds = 180
		}
		resp.EstimatedWaitSeconds = 0
	case model.WarQueueStatusWaiting:
		// Calculate position: how many waiting users have arrival_timestamp <= this user
		var aheadCount int64
		s.db.Model(&model.WarTicketQueue{}).
			Where("event_id = ? AND status = 'WAITING' AND arrival_timestamp < ?", q.EventID, q.ArrivalTimestamp).
			Count(&aheadCount)

		pos := int(aheadCount) + 1
		resp.QueuePosition = pos
		// Estimated wait: active user remaining seconds + (pos - 1) * 180 seconds
		resp.EstimatedWaitSeconds = activeSecs + (pos-1)*180
	}

	return resp, nil
}
