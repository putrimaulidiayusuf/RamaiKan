package model

import "time"

// GateLog actions
const (
	ActionScanIn  = "SCAN_IN"
	ActionScanOut = "SCAN_OUT"
	ActionReject  = "REJECT"
)

// GateLog results
const (
	ResultSuccess = "SUCCESS"
	ResultFailed  = "FAILED"
	ResultInvalid = "INVALID"
)

// GateLog represents a log entry of ticket scan attempts at entry gates.
type GateLog struct {
	ID           string    `gorm:"primaryKey;type:varchar(36)" json:"id"`
	TicketID     string    `gorm:"column:ticket_id;type:varchar(36);not null" json:"ticketId"`
	GateDeviceID string    `gorm:"column:gate_device_id;type:varchar(36);not null" json:"gateDeviceId"`
	GateID       string    `gorm:"column:gate_id;type:varchar(36);not null" json:"gateId"`
	UserID       *string   `gorm:"column:user_id;type:varchar(36)" json:"userId,omitempty"`
	Action       string    `gorm:"type:enum('SCAN_IN','SCAN_OUT','REJECT');not null" json:"action"`
	Result       string    `gorm:"type:enum('SUCCESS','FAILED','INVALID');not null" json:"result"`
	ScannedAt    time.Time `gorm:"column:scanned_at;type:datetime;not null" json:"scannedAt"`
	CreatedAt    time.Time `gorm:"column:created_at;autoCreateTime" json:"createdAt"`
	Ticket       *Ticket   `gorm:"foreignKey:TicketID" json:"ticket,omitempty"`
	GateDevice   *GateDevice `gorm:"foreignKey:GateDeviceID" json:"gateDevice,omitempty"`
	Gate         *Gate     `gorm:"foreignKey:GateID" json:"gate,omitempty"`
	User         *User     `gorm:"foreignKey:UserID" json:"user,omitempty"`
}
