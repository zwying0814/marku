package service

import (
	"errors"
	"fmt"
	"strings"
	"time"

	"gorm.io/gorm"

	"marku/api/internal/model"
	"marku/api/internal/security"
	"marku/api/internal/timeutil"
)

const (
	DefaultUserEmail    = "marku@admin.com"
	DefaultUserPassword = "123456"
)

type UpdateUserProfileInput struct {
	CurrentPassword string
	Username        string
	NewPassword     string
}

func (s *Service) SeedUser() (bool, error) {
	count, err := s.repository.CountUsers()
	if err != nil {
		return false, fmt.Errorf("count users: %w", err)
	}
	if count > 0 {
		return false, nil
	}

	hash, err := security.HashPassword(DefaultUserPassword)
	if err != nil {
		return false, fmt.Errorf("hash initial user password: %w", err)
	}

	user := &model.User{
		Email:        normalizeEmail(DefaultUserEmail),
		PasswordHash: hash,
		Nickname:     "Admin",
		Role:         model.RoleAdmin,
		Status:       model.UserStatusActive,
	}
	if err := s.repository.CreateUser(user); err != nil {
		return false, fmt.Errorf("create initial user: %w", err)
	}
	return true, nil
}

func (s *Service) Login(email, password string) (*model.User, string, time.Time, error) {
	if !s.tokens.Configured() {
		return nil, "", time.Time{}, ErrAuthNotConfigured
	}

	user, err := s.repository.FindUserByEmail(normalizeEmail(email))
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, "", time.Time{}, ErrInvalidCredentials
	}
	if err != nil {
		return nil, "", time.Time{}, fmt.Errorf("find user: %w", err)
	}
	if user.Status != model.UserStatusActive {
		return nil, "", time.Time{}, ErrUserDisabled
	}
	if !security.CheckPassword(user.PasswordHash, password) {
		return nil, "", time.Time{}, ErrInvalidCredentials
	}

	token, expiresAt, err := s.tokens.Issue(user.ID, user.Email)
	if err != nil {
		return nil, "", time.Time{}, fmt.Errorf("issue token: %w", err)
	}

	now := timeutil.Now()
	if err := s.repository.TouchUserLogin(user.ID, now); err == nil {
		user.LastLoginAt = &now
	}

	return user, token, expiresAt, nil
}

func (s *Service) Authenticate(token string) (*model.User, error) {
	if !s.tokens.Configured() {
		return nil, ErrAuthNotConfigured
	}

	claims, err := s.tokens.Parse(strings.TrimSpace(token))
	if err != nil {
		return nil, ErrInvalidToken
	}

	userID, err := claims.UserID()
	if err != nil {
		return nil, ErrInvalidToken
	}

	user, err := s.repository.FindUserByID(userID)
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, ErrInvalidToken
	}
	if err != nil {
		return nil, fmt.Errorf("find user: %w", err)
	}
	if user.Status != model.UserStatusActive {
		return nil, ErrUserDisabled
	}
	return user, nil
}

func (s *Service) ChangePassword(user *model.User, currentPassword, newPassword string) error {
	if user == nil {
		return ErrInvalidToken
	}
	if !security.CheckPassword(user.PasswordHash, currentPassword) {
		return ErrInvalidCurrentPassword
	}
	if len(newPassword) < 8 {
		return ErrWeakPassword
	}

	hash, err := security.HashPassword(newPassword)
	if err != nil {
		return fmt.Errorf("hash new password: %w", err)
	}
	if err := s.repository.UpdateUserPassword(user.ID, hash); err != nil {
		return fmt.Errorf("update user password: %w", err)
	}
	user.PasswordHash = hash
	return nil
}

func (s *Service) UpdateUserProfile(user *model.User, input UpdateUserProfileInput) (*model.User, error) {
	if user == nil {
		return nil, ErrInvalidToken
	}
	if !security.CheckPassword(user.PasswordHash, input.CurrentPassword) {
		return nil, ErrInvalidCurrentPassword
	}

	username := normalizeEmail(input.Username)
	if username == "" {
		username = user.Email
	}
	if username != user.Email {
		if err := validateUsername(username); err != nil {
			return nil, err
		}
		existing, err := s.repository.FindUserByEmail(username)
		switch {
		case err == nil && existing.ID != user.ID:
			return nil, ErrUsernameTaken
		case err != nil && !errors.Is(err, gorm.ErrRecordNotFound):
			return nil, fmt.Errorf("find user by username: %w", err)
		}
	}

	passwordHash := user.PasswordHash
	if input.NewPassword != "" {
		if len(input.NewPassword) < 8 {
			return nil, ErrWeakPassword
		}
		hash, err := security.HashPassword(input.NewPassword)
		if err != nil {
			return nil, fmt.Errorf("hash new password: %w", err)
		}
		passwordHash = hash
	}

	if err := s.repository.UpdateUserProfile(user.ID, username, passwordHash); err != nil {
		return nil, fmt.Errorf("update user profile: %w", err)
	}

	user.Email = username
	user.PasswordHash = passwordHash
	return user, nil
}

func validateUsername(username string) error {
	if username == "" || len([]rune(username)) > 64 || strings.ContainsAny(username, " \t\r\n") {
		return ErrInvalidUsername
	}
	return nil
}

func normalizeEmail(email string) string {
	return strings.ToLower(strings.TrimSpace(email))
}
