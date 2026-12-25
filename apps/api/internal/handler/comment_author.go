package handler

import (
	"strings"

	"github.com/gin-gonic/gin"

	"marku/api/internal/model"
	"marku/api/internal/service"
)

type resolvedCommentAuthor struct {
	User       *model.User
	Name       string
	Email      string
	Website    string
	Role       string
	BadgeName  string
	BadgeColor string
	IsAdmin    bool
	IsVerified bool
}

func resolveCommentAuthor(comment *model.Comment) resolvedCommentAuthor {
	if comment.User != nil {
		badgeName, badgeColor := comment.User.Badge()
		return resolvedCommentAuthor{
			User:       comment.User,
			Name:       comment.User.Nickname,
			Email:      comment.User.Email,
			Website:    comment.User.Website,
			Role:       comment.User.Role,
			BadgeName:  badgeName,
			BadgeColor: badgeColor,
			IsAdmin:    comment.User.IsAdmin(),
			IsVerified: comment.User.IsVerified(),
		}
	}
	return resolvedCommentAuthor{}
}

func commentUserID(comment *model.Comment) *uint {
	if comment == nil || comment.UserID == 0 {
		return nil
	}
	id := comment.UserID
	return &id
}

func optionalBearerUser(c *gin.Context, services *service.Service) (*model.User, error) {
	header := strings.TrimSpace(c.GetHeader("Authorization"))
	if header == "" {
		return nil, nil
	}
	parts := strings.Fields(header)
	if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") {
		return nil, service.ErrInvalidToken
	}
	user, err := services.Authenticate(parts[1])
	if err != nil {
		return nil, err
	}
	if user.Role == model.RoleGuest {
		return nil, service.ErrInvalidToken
	}
	return user, nil
}
