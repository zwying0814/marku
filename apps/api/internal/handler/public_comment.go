package handler

import (
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"

	"marku/api/internal/middleware"
	"marku/api/internal/response"
	"marku/api/internal/service"
)

type createCommentRequest struct {
	Path          string `json:"path" binding:"required"`
	ParentID      *uint  `json:"parentId"`
	AuthorName    string `json:"authorName"`
	AuthorEmail   string `json:"authorEmail"`
	AuthorWebsite string `json:"authorWebsite"`
	Content       string `json:"content" binding:"required"`
	Honeypot      string `json:"honeypot"`
	FormStartedAt int64  `json:"formStartedAt"`
	UA            string `json:"ua"`
}

type publicCommentsQuery struct {
	Path     string `form:"path" binding:"required"`
	Page     int    `form:"page"`
	PageSize int    `form:"pageSize"`
	Sort     string `form:"sort"`
}

type publicCommentCountQuery struct {
	Path string `form:"path" binding:"required"`
}

type publicCommentResponse struct {
	ID            uint                    `json:"id"`
	ParentID      *uint                   `json:"parentId"`
	UserID        *uint                   `json:"userId,omitempty"`
	AuthorName    string                  `json:"authorName"`
	AvatarURL     string                  `json:"avatarUrl"`
	AuthorWebsite string                  `json:"authorWebsite"`
	AuthorRole    string                  `json:"authorRole"`
	BadgeName     string                  `json:"badgeName,omitempty"`
	BadgeColor    string                  `json:"badgeColor,omitempty"`
	Content       string                  `json:"content"`
	IsAdmin       bool                    `json:"isAdmin"`
	IsVerified    bool                    `json:"isVerified"`
	IPRegion      string                  `json:"ipRegion,omitempty"`
	UA            string                  `json:"ua,omitempty"`
	CreatedAt     time.Time               `json:"createdAt"`
	Replies       []publicCommentResponse `json:"replies,omitempty"`
}

func CreatePublicComment(services *service.Service) gin.HandlerFunc {
	return func(c *gin.Context) {
		site := middleware.GetSite(c)
		if site == nil {
			response.Abort(c, response.New(http.StatusInternalServerError, response.CodeInternal, "site context missing"))
			return
		}

		var request createCommentRequest
		if err := c.ShouldBindJSON(&request); err != nil {
			writeBadRequest(c, "invalid request body")
			return
		}

		userAgent := strings.TrimSpace(request.UA)
		if userAgent == "" {
			userAgent = c.Request.UserAgent()
		}

		actor, err := optionalBearerUser(c, services)
		if err != nil {
			writeServiceError(c, err)
			return
		}

		comment, err := services.CreatePublicComment(site, actor, service.CreatePublicCommentInput{
			Path:          request.Path,
			ParentID:      request.ParentID,
			AuthorName:    request.AuthorName,
			AuthorEmail:   request.AuthorEmail,
			AuthorWebsite: request.AuthorWebsite,
			Content:       request.Content,
			Honeypot:      request.Honeypot,
			FormStartedAt: request.FormStartedAt,
		}, c.ClientIP(), userAgent)
		if err != nil {
			writeServiceError(c, err)
			return
		}

		response.Created(c, gin.H{
			"id":        comment.ID,
			"status":    comment.Status,
			"createdAt": comment.CreatedAt,
		})
	}
}

func ListPublicComments(services *service.Service) gin.HandlerFunc {
	return func(c *gin.Context) {
		site := middleware.GetSite(c)
		if site == nil {
			response.Abort(c, response.New(http.StatusInternalServerError, response.CodeInternal, "site context missing"))
			return
		}

		var query publicCommentsQuery
		if err := c.ShouldBindQuery(&query); err != nil {
			writeBadRequest(c, "path is required")
			return
		}

		page, err := services.ListPublicComments(site.ID, query.Path, query.Page, query.PageSize, query.Sort)
		if err != nil {
			writeServiceError(c, err)
			return
		}

		items := make([]publicCommentResponse, 0, len(page.Items))
		for _, item := range page.Items {
			items = append(items, newPublicCommentResponse(item, services.AvatarURL))
		}

		response.OK(c, gin.H{
			"items":    items,
			"total":    page.Total,
			"page":     page.Page,
			"pageSize": page.PageSize,
		})
	}
}

func PublicCommentCount(services *service.Service) gin.HandlerFunc {
	return func(c *gin.Context) {
		site := middleware.GetSite(c)
		if site == nil {
			response.Abort(c, response.New(http.StatusInternalServerError, response.CodeInternal, "site context missing"))
			return
		}

		var query publicCommentCountQuery
		if err := c.ShouldBindQuery(&query); err != nil {
			writeBadRequest(c, "path is required")
			return
		}

		count, err := services.CountApprovedComments(site.ID, query.Path)
		if err != nil {
			writeServiceError(c, err)
			return
		}
		response.OK(c, gin.H{"count": count})
	}
}

func newPublicCommentResponse(node service.CommentNode, avatarURL func(string) string) publicCommentResponse {
	author := resolveCommentAuthor(&node.Comment)
	result := publicCommentResponse{
		ID:            node.Comment.ID,
		ParentID:      node.Comment.ParentID,
		UserID:        commentUserID(&node.Comment),
		AuthorName:    author.Name,
		AvatarURL:     avatarURL(author.Email),
		AuthorWebsite: author.Website,
		AuthorRole:    author.Role,
		BadgeName:     author.BadgeName,
		BadgeColor:    author.BadgeColor,
		Content:       node.Comment.Content,
		IsAdmin:       author.IsAdmin,
		IsVerified:    author.IsVerified,
		IPRegion:      node.Comment.IPRegion,
		UA:            node.Comment.UserAgent,
		CreatedAt:     node.Comment.CreatedAt,
	}
	if len(node.Replies) > 0 {
		result.Replies = make([]publicCommentResponse, 0, len(node.Replies))
		for _, reply := range node.Replies {
			result.Replies = append(result.Replies, newPublicCommentResponse(reply, avatarURL))
		}
	}
	return result
}
