package service

import (
	"marku/api/internal/avatar"
	"marku/api/internal/config"
	"marku/api/internal/ipregion"
	"marku/api/internal/repository"
	"marku/api/internal/security"
)

type Service struct {
	repository *repository.Store
	tokens     *security.TokenManager
	auth       config.AuthConfig
	avatar     *avatar.Builder
	comment    config.CommentConfig
	ipRegion   *ipregion.Resolver
	view       config.ViewConfig
}

func New(store *repository.Store, cfg config.Config) *Service {
	return &Service{
		repository: store,
		tokens:     security.NewTokenManager(cfg.Auth.JWTSecret, cfg.Auth.TokenTTL),
		auth:       cfg.Auth,
		avatar:     avatar.New(cfg.Avatar.Mirror, cfg.Avatar.Params),
		comment:    cfg.Comment,
		ipRegion:   ipregion.New(cfg.IPRegion),
		view:       cfg.View,
	}
}

func (s *Service) Store() *repository.Store {
	return s.repository
}

func (s *Service) Tokens() *security.TokenManager {
	return s.tokens
}

func (s *Service) AvatarURL(email string) string {
	if s == nil || s.avatar == nil {
		return ""
	}
	return s.avatar.URL(email)
}
