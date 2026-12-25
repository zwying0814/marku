package model

import (
	"strings"
	"time"
)

const (
	UserStatusActive   = "active"
	UserStatusDisabled = "disabled"
)

const (
	RoleAdmin = "admin"
	RoleUser  = "user"
	RoleGuest = "guest"
)

const (
	DefaultAdminBadgeName  = "管理员"
	DefaultAdminBadgeColor = "#0083FF"
	UnusablePasswordHash   = "!"
)

type User struct {
	Base
	Email        string     `gorm:"uniqueIndex;size:255;not null" json:"email"`
	PasswordHash string     `gorm:"size:255;not null" json:"-"`
	Nickname     string     `gorm:"size:100;not null" json:"nickname"`
	Website      string     `gorm:"size:255" json:"website"`
	BadgeName    string     `gorm:"size:50" json:"badgeName"`
	BadgeColor   string     `gorm:"size:20" json:"badgeColor"`
	Role         string     `gorm:"size:20;not null;default:user" json:"role"`
	Status       string     `gorm:"size:20;not null;default:active" json:"status"`
	LastLoginAt  *time.Time `json:"lastLoginAt"`
}

func (User) TableName() string {
	return "users"
}

func (u *User) IsAdmin() bool {
	return u != nil && u.Role == RoleAdmin
}

func (u *User) IsVerified() bool {
	return u != nil && u.Role != RoleGuest
}

func (u *User) Badge() (string, string) {
	if u == nil {
		return "", ""
	}
	name := strings.TrimSpace(u.BadgeName)
	color := strings.TrimSpace(u.BadgeColor)
	if name == "" && u.IsAdmin() {
		name = DefaultAdminBadgeName
	}
	if name != "" && color == "" {
		color = DefaultAdminBadgeColor
	}
	return name, color
}
