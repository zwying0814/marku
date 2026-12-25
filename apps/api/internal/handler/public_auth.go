package handler

import (
	"github.com/gin-gonic/gin"

	"marku/api/internal/model"
	"marku/api/internal/response"
	"marku/api/internal/service"
)

type publicUserResponse struct {
	ID         uint   `json:"id"`
	Email      string `json:"email"`
	Nickname   string `json:"nickname"`
	AvatarURL  string `json:"avatarUrl"`
	Website    string `json:"website"`
	Role       string `json:"role"`
	BadgeName  string `json:"badgeName,omitempty"`
	BadgeColor string `json:"badgeColor,omitempty"`
	IsAdmin    bool   `json:"isAdmin"`
	IsVerified bool   `json:"isVerified"`
}

func PublicLogin(services *service.Service) gin.HandlerFunc {
	return func(c *gin.Context) {
		var request loginRequest
		if err := c.ShouldBindJSON(&request); err != nil {
			writeBadRequest(c, "invalid request body")
			return
		}

		user, token, expiresAt, err := services.Login(request.Email, request.Password)
		if err != nil {
			writeServiceError(c, err)
			return
		}
		if user.Role == model.RoleGuest {
			writeServiceError(c, service.ErrInvalidCredentials)
			return
		}

		response.OK(c, gin.H{
			"token":     token,
			"expiresAt": expiresAt,
			"user":      newPublicUserResponse(user, services.AvatarURL(user.Email)),
		})
	}
}

func PublicMe(services *service.Service) gin.HandlerFunc {
	return func(c *gin.Context) {
		user, err := optionalBearerUser(c, services)
		if err != nil {
			writeServiceError(c, err)
			return
		}
		if user == nil {
			writeServiceError(c, service.ErrInvalidToken)
			return
		}
		response.OK(c, newPublicUserResponse(user, services.AvatarURL(user.Email)))
	}
}

func newPublicUserResponse(user *model.User, avatarURL string) publicUserResponse {
	badgeName, badgeColor := user.Badge()
	return publicUserResponse{
		ID:         user.ID,
		Email:      user.Email,
		Nickname:   user.Nickname,
		AvatarURL:  avatarURL,
		Website:    user.Website,
		Role:       user.Role,
		BadgeName:  badgeName,
		BadgeColor: badgeColor,
		IsAdmin:    user.IsAdmin(),
		IsVerified: user.IsVerified(),
	}
}
