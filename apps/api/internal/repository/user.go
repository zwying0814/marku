package repository

import (
	"strings"
	"time"

	"gorm.io/gorm"

	"marku/api/internal/model"
)

func (s *Store) FindUserByEmail(email string) (*model.User, error) {
	var user model.User
	normalized := strings.ToLower(strings.TrimSpace(email))
	if err := s.db.Where("email = ?", normalized).First(&user).Error; err != nil {
		return nil, err
	}
	return &user, nil
}

func (s *Store) FindUserByID(id uint) (*model.User, error) {
	var user model.User
	if err := s.db.First(&user, id).Error; err != nil {
		return nil, err
	}
	return &user, nil
}

func (s *Store) CreateUser(user *model.User) error {
	return s.db.Create(user).Error
}

func (s *Store) UpdateGuestUserProfile(id uint, nickname, website string) error {
	result := s.db.Model(&model.User{}).
		Where("id = ? AND role = ?", id, model.RoleGuest).
		Updates(map[string]any{
			"nickname": nickname,
			"website":  website,
		})
	if result.Error != nil {
		return result.Error
	}
	if result.RowsAffected == 0 {
		return gorm.ErrRecordNotFound
	}
	return nil
}

func (s *Store) CountUsers() (int64, error) {
	var count int64
	if err := s.db.Model(&model.User{}).Count(&count).Error; err != nil {
		return 0, err
	}
	return count, nil
}

func (s *Store) UpdateUserProfile(id uint, email, passwordHash string) error {
	result := s.db.Model(&model.User{}).Where("id = ?", id).Updates(map[string]any{
		"email":         email,
		"password_hash": passwordHash,
	})
	if result.Error != nil {
		return result.Error
	}
	if result.RowsAffected == 0 {
		return gorm.ErrRecordNotFound
	}
	return nil
}

func (s *Store) UpdateUserPassword(id uint, hash string) error {
	result := s.db.Model(&model.User{}).Where("id = ?", id).Update("password_hash", hash)
	if result.Error != nil {
		return result.Error
	}
	if result.RowsAffected == 0 {
		return gorm.ErrRecordNotFound
	}
	return nil
}

func (s *Store) TouchUserLogin(id uint, at time.Time) error {
	result := s.db.Model(&model.User{}).Where("id = ?", id).Update("last_login_at", at)
	if result.Error != nil {
		return result.Error
	}
	if result.RowsAffected == 0 {
		return gorm.ErrRecordNotFound
	}
	return nil
}
