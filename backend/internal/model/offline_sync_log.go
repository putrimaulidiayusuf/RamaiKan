package model

import "time"

// OfflineSyncLog statuses
const (
	SyncStatusSuccess            = "SUCCESS"
	SyncStatusDuplicate          = "DUPLICATE"
	SyncStatusAnomalyDoubleScan  = "ANOMALY_DOUBLE_SCAN"
)

// OfflineSyncLog represents the logs synchronization status for offline scanner devices.
type OfflineSyncLog struct {
	ID           string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	GateDeviceID string    `gorm:"column:gate_device_id;type:varchar(36);not null" json:"gateDeviceId"`
	GateLogID    string    `gorm:"column:gate_log_id;type:varchar(36);not null" json:"gateLogId"`
	Status       string    `gorm:"type:enum('SUCCESS','DUPLICATE','ANOMALY_DOUBLE_SCAN');not null" json:"status"`
	SyncedAt     time.Time `gorm:"column:synced_at;type:datetime;not null" json:"syncedAt"`
	CreatedAt    time.Time `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	GateDevice   *GateDevice `gorm:"foreignKey:GateDeviceID" json:"gateDevice,omitempty"`
	GateLog      *GateLog  `gorm:"foreignKey:GateLogID" json:"gateLog,omitempty"`
}
