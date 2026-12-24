package middleware

import (
	"errors"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"

	"marku/api/internal/model"
	"marku/api/internal/response"
	"marku/api/internal/service"
)

const userContextKey = "marku.user"

func AdminAuth(services *service.Service) gin.HandlerFunc {
	return func(c *gin.Context) {
		header := strings.TrimSpace(c.GetHeader("Authorization"))
		parts := strings.Fields(header)
		if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") {
			abortUnauthorized(c, "authorization token required")
			return
		}

		user, err := services.Authenticate(parts[1])
		switch {
		case errors.Is(err, service.ErrAuthNotConfigured):
			response.Abort(c, response.New(http.StatusServiceUnavailable, response.CodeUnavailable, service.ErrAuthNotConfigured.Error()))
			return
		case errors.Is(err, service.ErrUserDisabled):
			response.Abort(c, response.New(http.StatusForbidden, response.CodeForbidden, "user account is disabled"))
			return
		case errors.Is(err, service.ErrInvalidToken):
			abortUnauthorized(c, "invalid or expired token")
			return
		case err != nil:
			response.Abort(c, response.Wrap(err, http.StatusInternalServerError, response.CodeInternal, "internal server error"))
			return
		}

		if !user.IsAdmin() {
			response.Abort(c, response.New(http.StatusForbidden, response.CodeForbidden, "admin role required"))
			return
		}

		c.Set(userContextKey, user)
		c.Next()
	}
}

func GetUser(c *gin.Context) *model.User {
	value, ok := c.Get(userContextKey)
	if !ok {
		return nil
	}
	user, _ := value.(*model.User)
	return user
}

func abortUnauthorized(c *gin.Context, message string) {
	c.Header("WWW-Authenticate", "Bearer")
	response.Abort(c, response.New(http.StatusUnauthorized, response.CodeUnauthorized, message))
}
