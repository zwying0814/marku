package handler

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"

	"marku/api/internal/middleware"
	"marku/api/internal/model"
	"marku/api/internal/response"
	"marku/api/internal/service"
)

type userResponse struct {
	ID          uint       `json:"id"`
	Email       string     `json:"email"`
	AvatarURL   string     `json:"avatarUrl"`
	Nickname    string     `json:"nickname"`
	Website     string     `json:"website"`
	BadgeName   string     `json:"badgeName"`
	BadgeColor  string     `json:"badgeColor"`
	Role        string     `json:"role"`
	Status      string     `json:"status"`
	LastLoginAt *time.Time `json:"lastLoginAt"`
	CreatedAt   time.Time  `json:"createdAt"`
	UpdatedAt   time.Time  `json:"updatedAt"`
}

type loginRequest struct {
	Email    string `json:"email" binding:"required"`
	Password string `json:"password" binding:"required"`
}

type changePasswordRequest struct {
	CurrentPassword string `json:"currentPassword" binding:"required"`
	NewPassword     string `json:"newPassword" binding:"required"`
}

type updateProfileRequest struct {
	CurrentPassword string `json:"currentPassword" binding:"required"`
	Username        string `json:"username"`
	NewPassword     string `json:"newPassword"`
}

func AdminLogin(services *service.Service) gin.HandlerFunc {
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
		if !user.IsAdmin() {
			response.Abort(c, response.New(http.StatusForbidden, response.CodeForbidden, "admin role required"))
			return
		}

		response.OK(c, gin.H{
			"token":     token,
			"expiresAt": expiresAt,
			"admin":     newUserResponse(user, services.AvatarURL(user.Email)),
		})
	}
}

func AdminMe(services *service.Service) gin.HandlerFunc {
	return func(c *gin.Context) {
		user := middleware.GetUser(c)
		if user == nil {
			response.Abort(c, response.New(http.StatusInternalServerError, response.CodeInternal, "user context missing"))
			return
		}
		response.OK(c, newUserResponse(user, services.AvatarURL(user.Email)))
	}
}

func AdminChangePassword(services *service.Service) gin.HandlerFunc {
	return func(c *gin.Context) {
		var request changePasswordRequest
		if err := c.ShouldBindJSON(&request); err != nil {
			writeBadRequest(c, "invalid request body")
			return
		}

		user := middleware.GetUser(c)
		if user == nil {
			response.Abort(c, response.New(http.StatusInternalServerError, response.CodeInternal, "user context missing"))
			return
		}
		if err := services.ChangePassword(user, request.CurrentPassword, request.NewPassword); err != nil {
			writeServiceError(c, err)
			return
		}

		c.Status(http.StatusNoContent)
	}
}

func AdminUpdateProfile(services *service.Service) gin.HandlerFunc {
	return func(c *gin.Context) {
		var request updateProfileRequest
		if err := c.ShouldBindJSON(&request); err != nil {
			writeBadRequest(c, "invalid request body")
			return
		}

		user := middleware.GetUser(c)
		if user == nil {
			response.Abort(c, response.New(http.StatusInternalServerError, response.CodeInternal, "user context missing"))
			return
		}

		updated, err := services.UpdateUserProfile(user, service.UpdateUserProfileInput{
			CurrentPassword: request.CurrentPassword,
			Username:        request.Username,
			NewPassword:     request.NewPassword,
		})
		if err != nil {
			writeServiceError(c, err)
			return
		}

		response.OK(c, newUserResponse(updated, services.AvatarURL(updated.Email)))
	}
}

func newUserResponse(user *model.User, avatarURL string) userResponse {
	badgeName, badgeColor := user.Badge()
	return userResponse{
		ID:          user.ID,
		Email:       user.Email,
		AvatarURL:   avatarURL,
		Nickname:    user.Nickname,
		Website:     user.Website,
		BadgeName:   badgeName,
		BadgeColor:  badgeColor,
		Role:        user.Role,
		Status:      user.Status,
		LastLoginAt: user.LastLoginAt,
		CreatedAt:   user.CreatedAt,
		UpdatedAt:   user.UpdatedAt,
	}
}
