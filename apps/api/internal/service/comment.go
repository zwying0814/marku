package service

import (
	"errors"
	"fmt"
	"net/mail"
	"net/url"
	"regexp"
	"sort"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"gorm.io/gorm"

	"marku/api/internal/model"
	"marku/api/internal/repository"
	"marku/api/internal/security"
	"marku/api/internal/timeutil"
)

var (
	commentLinkPattern = regexp.MustCompile(`(?i)https?://`)
	validCommentStatus = map[string]struct{}{
		model.CommentStatusPending:  {},
		model.CommentStatusApproved: {},
		model.CommentStatusRejected: {},
		model.CommentStatusSpam:     {},
	}
)

type CreatePublicCommentInput struct {
	Path          string
	ParentID      *uint
	AuthorName    string
	AuthorEmail   string
	AuthorWebsite string
	Content       string
	Honeypot      string
	FormStartedAt int64
}

type CommentNode struct {
	Comment model.Comment
	Replies []CommentNode
}

type CommentPage struct {
	Items    []CommentNode
	Total    int64
	Page     int
	PageSize int
}

type CommentTrendPoint struct {
	Date     string `json:"date"`
	Comments int64  `json:"comments"`
	Pending  int64  `json:"pending"`
}

type SiteCommentStats struct {
	Total    int64               `json:"total"`
	Pending  int64               `json:"pending"`
	Approved int64               `json:"approved"`
	Trend    []CommentTrendPoint `json:"trend"`
}

type AdminCommentFilters struct {
	SiteID   uint
	Status   string
	Path     string
	Search   string
	From     *time.Time
	To       *time.Time
	Page     int
	PageSize int
	Sort     string
}

func (s *Service) GetSiteCommentStats(siteID uint, days int) (*SiteCommentStats, error) {
	if _, err := s.GetSite(siteID); err != nil {
		return nil, err
	}
	if days < 1 {
		days = 7
	}
	if days > 365 {
		days = 365
	}

	totals, err := s.repository.GetSiteCommentTotals(siteID)
	if err != nil {
		return nil, fmt.Errorf("get site comment totals: %w", err)
	}

	now := timeutil.Now()
	since := now.AddDate(0, 0, -(days - 1))
	rows, err := s.repository.ListDailyCommentCounts(siteID, since)
	if err != nil {
		return nil, fmt.Errorf("list daily comment counts: %w", err)
	}
	byDate := make(map[string]CommentTrendPoint, len(rows))
	for _, row := range rows {
		byDate[row.Date] = CommentTrendPoint{
			Date:     row.Date,
			Comments: row.Comments,
			Pending:  row.Pending,
		}
	}

	trend := make([]CommentTrendPoint, 0, days)
	for offset := days - 1; offset >= 0; offset-- {
		date := now.AddDate(0, 0, -offset).Format("2006-01-02")
		if point, ok := byDate[date]; ok {
			trend = append(trend, point)
		} else {
			trend = append(trend, CommentTrendPoint{Date: date})
		}
	}

	return &SiteCommentStats{
		Total:    totals.Total,
		Pending:  totals.Pending,
		Approved: totals.Approved,
		Trend:    trend,
	}, nil
}

func (s *Service) CreatePublicComment(site *model.Site, actor *model.User, input CreatePublicCommentInput, clientIP, userAgent string) (*model.Comment, error) {
	if site == nil {
		return nil, fmt.Errorf("%w: site is required", ErrInvalidCommentInput)
	}
	if site.Status != model.SiteStatusActive {
		return nil, ErrSiteDisabled
	}

	now := timeutil.Now()
	isAdmin := actor != nil && actor.IsAdmin()
	if !isAdmin {
		if err := s.validateCommentSubmission(input, now); err != nil {
			return nil, err
		}
	}

	path, err := normalizePagePath(input.Path)
	if err != nil {
		return nil, err
	}
	content, err := normalizeCommentContent(input.Content, s.comment.MaxLength, s.comment.MaxLinks)
	if err != nil {
		return nil, err
	}

	ipHash := security.HashIP(clientIP, s.comment.IPHashSalt)
	if ipHash != "" && !isAdmin {
		count, err := s.repository.CountCommentsByIP(site.ID, ipHash, now.Add(-s.comment.RateLimitWindow))
		if err != nil {
			return nil, fmt.Errorf("count comments by ip: %w", err)
		}
		if count >= int64(s.comment.RateLimitMax) {
			return nil, ErrCommentRateLimited
		}
	}

	contentHash := security.HashContent(content)
	if !isAdmin {
		duplicate, err := s.repository.CommentExistsSince(
			site.ID,
			path,
			ipHash,
			contentHash,
			now.Add(-s.comment.DuplicateWindow),
		)
		if err != nil {
			return nil, fmt.Errorf("check duplicate comment: %w", err)
		}
		if duplicate {
			return nil, ErrDuplicateComment
		}
	}

	if input.ParentID != nil {
		parent, err := s.repository.FindCommentByIDAndSite(*input.ParentID, site.ID)
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrInvalidParent
		}
		if err != nil {
			return nil, fmt.Errorf("find parent comment: %w", err)
		}
		if parent.Path != path || parent.Status != model.CommentStatusApproved {
			return nil, ErrInvalidParent
		}
		depth, err := s.commentDepth(parent, site.ID)
		if err != nil {
			return nil, err
		}
		if depth >= s.comment.MaxDepth {
			return nil, ErrCommentDepthExceeded
		}
	}

	author, err := s.resolveCommentAuthor(actor, input)
	if err != nil {
		return nil, err
	}

	status := model.CommentStatusPending
	if site.CommentModeration == model.CommentModerationApproved {
		status = model.CommentStatusApproved
	}
	if isAdmin {
		status = model.CommentStatusApproved
	}

	comment := &model.Comment{
		SiteID:      site.ID,
		Path:        path,
		ParentID:    input.ParentID,
		UserID:      author.ID,
		Content:     content,
		ContentHash: contentHash,
		Status:      status,
		IPHash:      ipHash,
		IPRegion:    s.ipRegion.Lookup(clientIP),
		UserAgent:   normalizeUserAgent(userAgent),
	}
	if err := s.repository.CreateComment(comment); err != nil {
		return nil, fmt.Errorf("create comment: %w", err)
	}
	comment.User = author
	return comment, nil
}

func (s *Service) validateCommentSubmission(input CreatePublicCommentInput, now time.Time) error {
	if strings.TrimSpace(input.Honeypot) != "" {
		return fmt.Errorf("%w: invalid submission", ErrInvalidCommentInput)
	}
	if input.FormStartedAt > 0 {
		startedAt := time.UnixMilli(input.FormStartedAt)
		elapsed := now.Sub(startedAt)
		if elapsed < 0 {
			return fmt.Errorf("%w: invalid form timestamp", ErrInvalidCommentInput)
		}
		if elapsed < s.comment.MinSubmitDuration {
			return ErrCommentTooFast
		}
		if elapsed > 24*time.Hour {
			return fmt.Errorf("%w: form expired", ErrInvalidCommentInput)
		}
	}
	return nil
}

func (s *Service) resolveCommentAuthor(actor *model.User, input CreatePublicCommentInput) (*model.User, error) {
	if actor != nil {
		return actor, nil
	}

	name, err := normalizeAuthorName(input.AuthorName)
	if err != nil {
		return nil, err
	}
	email, err := normalizeAuthorEmail(input.AuthorEmail)
	if err != nil {
		return nil, err
	}
	website, err := normalizeAuthorWebsite(input.AuthorWebsite)
	if err != nil {
		return nil, err
	}
	return s.findOrCreateGuestUser(name, email, website)
}

func (s *Service) findOrCreateGuestUser(name, email, website string) (*model.User, error) {
	normalizedEmail := strings.ToLower(strings.TrimSpace(email))
	user, err := s.repository.FindUserByEmail(normalizedEmail)
	if err == nil {
		if user.Role != model.RoleGuest {
			return nil, ErrCommentIdentityProtected
		}
		if user.Status != model.UserStatusActive {
			return nil, ErrUserDisabled
		}
		if user.Nickname != name || user.Website != website {
			if err := s.repository.UpdateGuestUserProfile(user.ID, name, website); err != nil {
				return nil, fmt.Errorf("update guest user profile: %w", err)
			}
			user.Nickname = name
			user.Website = website
		}
		return user, nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, fmt.Errorf("find user by email: %w", err)
	}

	guest := &model.User{
		Email:        normalizedEmail,
		PasswordHash: model.UnusablePasswordHash,
		Nickname:     name,
		Website:      website,
		Role:         model.RoleGuest,
		Status:       model.UserStatusActive,
	}
	if err := s.repository.CreateUser(guest); err != nil {
		existing, findErr := s.repository.FindUserByEmail(normalizedEmail)
		if findErr != nil {
			return nil, fmt.Errorf("create guest user: %w", err)
		}
		if existing.Role != model.RoleGuest {
			return nil, ErrCommentIdentityProtected
		}
		if existing.Status != model.UserStatusActive {
			return nil, ErrUserDisabled
		}
		return existing, nil
	}
	return guest, nil
}

func (s *Service) ListPublicComments(siteID uint, rawPath string, page, pageSize int, sortOrder string) (CommentPage, error) {
	path, err := normalizePagePath(rawPath)
	if err != nil {
		return CommentPage{}, err
	}
	page, pageSize = normalizePage(page, pageSize)
	if sortOrder != "desc" {
		sortOrder = "asc"
	}

	comments, err := s.repository.ListApprovedCommentsByPath(siteID, path)
	if err != nil {
		return CommentPage{}, fmt.Errorf("list approved comments: %w", err)
	}

	roots := buildCommentTree(comments, s.comment.MaxDepth, sortOrder)
	total := int64(len(roots))
	start := (page - 1) * pageSize
	if start > len(roots) {
		start = len(roots)
	}
	end := start + pageSize
	if end > len(roots) {
		end = len(roots)
	}

	return CommentPage{
		Items:    roots[start:end],
		Total:    total,
		Page:     page,
		PageSize: pageSize,
	}, nil
}

func (s *Service) CountApprovedComments(siteID uint, rawPath string) (int64, error) {
	path, err := normalizePagePath(rawPath)
	if err != nil {
		return 0, err
	}
	comments, err := s.repository.ListApprovedCommentsByPath(siteID, path)
	if err != nil {
		return 0, fmt.Errorf("list approved comments: %w", err)
	}
	roots := buildCommentTree(comments, s.comment.MaxDepth, "asc")
	return countCommentNodes(roots), nil
}

func (s *Service) ListAdminComments(filters AdminCommentFilters) ([]model.Comment, int64, error) {
	if _, err := s.GetSite(filters.SiteID); err != nil {
		return nil, 0, err
	}

	status := strings.TrimSpace(filters.Status)
	if status != "" {
		if err := validateCommentStatus(status); err != nil {
			return nil, 0, err
		}
	}

	path := ""
	if strings.TrimSpace(filters.Path) != "" {
		normalized, err := normalizePagePath(filters.Path)
		if err != nil {
			return nil, 0, err
		}
		path = normalized
	}

	page, pageSize := normalizePage(filters.Page, filters.PageSize)
	sortOrder := "desc"
	if filters.Sort == "asc" {
		sortOrder = "asc"
	}

	comments, total, err := s.repository.ListComments(repository.CommentListFilter{
		SiteID:   filters.SiteID,
		Status:   status,
		Path:     path,
		Search:   strings.TrimSpace(filters.Search),
		From:     filters.From,
		To:       filters.To,
		Page:     page,
		PageSize: pageSize,
		Sort:     sortOrder,
	})
	if err != nil {
		return nil, 0, fmt.Errorf("list comments: %w", err)
	}
	return comments, total, nil
}

func (s *Service) UpdateCommentStatus(id uint, status string) (*model.Comment, error) {
	if err := validateCommentStatus(status); err != nil {
		return nil, err
	}
	updated, err := s.repository.UpdateCommentStatus(id, status)
	if err != nil {
		return nil, fmt.Errorf("update comment status: %w", err)
	}
	if updated == 0 {
		return nil, ErrCommentNotFound
	}
	comment, err := s.repository.FindCommentByID(id)
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, ErrCommentNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("find comment: %w", err)
	}
	return comment, nil
}

func (s *Service) DeleteComment(id uint) error {
	deleted, err := s.repository.DeleteComment(id)
	if err != nil {
		return fmt.Errorf("delete comment: %w", err)
	}
	if deleted == 0 {
		return ErrCommentNotFound
	}
	return nil
}

func (s *Service) ReplyComment(commentID uint, user *model.User, content, clientIP, userAgent string) (*model.Comment, error) {
	if user == nil {
		return nil, ErrInvalidToken
	}
	if !user.IsAdmin() {
		return nil, ErrAdminRequired
	}

	parent, err := s.repository.FindCommentByID(commentID)
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, ErrCommentNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("find parent comment: %w", err)
	}

	normalizedContent, err := normalizeCommentContent(content, s.comment.MaxLength, s.comment.MaxLinks)
	if err != nil {
		return nil, err
	}
	depth, err := s.commentDepth(parent, parent.SiteID)
	if err != nil {
		return nil, err
	}
	if depth >= s.comment.MaxDepth {
		return nil, ErrCommentDepthExceeded
	}

	reply := &model.Comment{
		SiteID:      parent.SiteID,
		Path:        parent.Path,
		ParentID:    &commentID,
		UserID:      user.ID,
		Content:     normalizedContent,
		ContentHash: security.HashContent(normalizedContent),
		Status:      model.CommentStatusApproved,
		IPHash:      security.HashIP(clientIP, s.comment.IPHashSalt),
		IPRegion:    s.ipRegion.Lookup(clientIP),
		UserAgent:   normalizeUserAgent(userAgent),
	}
	if err := s.repository.CreateComment(reply); err != nil {
		return nil, fmt.Errorf("create admin reply: %w", err)
	}
	reply.User = user
	return reply, nil
}

func (s *Service) BulkCommentAction(siteID uint, ids []uint, action string) (int64, error) {
	if _, err := s.GetSite(siteID); err != nil {
		return 0, err
	}
	if len(ids) == 0 || len(ids) > 100 {
		return 0, fmt.Errorf("%w: ids must contain between 1 and 100 items", ErrInvalidCommentInput)
	}

	switch action {
	case "approve", "approved":
		return s.repository.UpdateCommentsStatusInSite(siteID, ids, model.CommentStatusApproved)
	case "reject", "rejected":
		return s.repository.UpdateCommentsStatusInSite(siteID, ids, model.CommentStatusRejected)
	case "spam":
		return s.repository.UpdateCommentsStatusInSite(siteID, ids, model.CommentStatusSpam)
	case "delete":
		return s.repository.DeleteCommentsInSite(siteID, ids)
	default:
		return 0, ErrInvalidCommentAction
	}
}

func buildCommentTree(comments []model.Comment, maxDepth int, sortOrder string) []CommentNode {
	children := make(map[uint][]*model.Comment)
	roots := make([]*model.Comment, 0)
	for index := range comments {
		comment := &comments[index]
		if comment.ParentID == nil {
			roots = append(roots, comment)
			continue
		}
		children[*comment.ParentID] = append(children[*comment.ParentID], comment)
	}

	sort.SliceStable(roots, func(i, j int) bool {
		if sortOrder == "desc" {
			return roots[i].CreatedAt.After(roots[j].CreatedAt)
		}
		return roots[i].CreatedAt.Before(roots[j].CreatedAt)
	})

	var build func(comment *model.Comment, depth int) CommentNode
	build = func(comment *model.Comment, depth int) CommentNode {
		node := CommentNode{Comment: *comment}
		if depth >= maxDepth {
			return node
		}
		for _, child := range children[comment.ID] {
			node.Replies = append(node.Replies, build(child, depth+1))
		}
		return node
	}

	nodes := make([]CommentNode, 0, len(roots))
	for _, root := range roots {
		nodes = append(nodes, build(root, 1))
	}
	return nodes
}

func countCommentNodes(nodes []CommentNode) int64 {
	var count int64
	for _, node := range nodes {
		count++
		count += countCommentNodes(node.Replies)
	}
	return count
}

func (s *Service) commentDepth(comment *model.Comment, siteID uint) (int, error) {
	depth := 1
	current := comment
	for current.ParentID != nil {
		if depth > 100 {
			return 0, fmt.Errorf("%w: comment chain too deep", ErrInvalidParent)
		}
		parent, err := s.repository.FindCommentByIDAndSite(*current.ParentID, siteID)
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return 0, ErrInvalidParent
		}
		if err != nil {
			return 0, fmt.Errorf("find parent comment: %w", err)
		}
		depth++
		current = parent
	}
	return depth, nil
}

func normalizeAuthorName(raw string) (string, error) {
	name := strings.TrimSpace(raw)
	length := utf8.RuneCountInString(name)
	if length < 1 || length > 100 {
		return "", fmt.Errorf("%w: author name must be between 1 and 100 characters", ErrInvalidCommentInput)
	}
	return name, nil
}

func normalizeAuthorEmail(raw string) (string, error) {
	email := strings.TrimSpace(raw)
	if email == "" {
		return "", fmt.Errorf("%w: author email is required", ErrInvalidCommentInput)
	}
	if len(email) > 255 {
		return "", fmt.Errorf("%w: author email is too long", ErrInvalidCommentInput)
	}
	address, err := mail.ParseAddress(email)
	if err != nil || address.Address != email {
		return "", fmt.Errorf("%w: author email is invalid", ErrInvalidCommentInput)
	}
	return email, nil
}

func normalizeAuthorWebsite(raw string) (string, error) {
	website := strings.TrimSpace(raw)
	if website == "" {
		return "", nil
	}
	if len(website) > 255 {
		return "", fmt.Errorf("%w: author website is too long", ErrInvalidCommentInput)
	}
	parsed, err := url.Parse(website)
	if err != nil || (parsed.Scheme != "http" && parsed.Scheme != "https") || parsed.Host == "" {
		return "", fmt.Errorf("%w: author website must be a valid http(s) URL", ErrInvalidCommentInput)
	}
	return website, nil
}

func normalizeCommentContent(raw string, maxLength, maxLinks int) (string, error) {
	content := strings.ReplaceAll(raw, "\r\n", "\n")
	content = strings.ReplaceAll(content, "\r", "\n")
	content = strings.TrimSpace(content)
	if content == "" {
		return "", fmt.Errorf("%w: content is required", ErrInvalidCommentInput)
	}
	if utf8.RuneCountInString(content) > maxLength {
		return "", fmt.Errorf("%w: content must be at most %d characters", ErrInvalidCommentInput, maxLength)
	}
	for _, char := range content {
		if char == 0 || (char < 32 && char != '\n' && char != '\t') {
			return "", fmt.Errorf("%w: content contains invalid characters", ErrInvalidCommentInput)
		}
	}
	if len(commentLinkPattern.FindAllString(content, -1)) > maxLinks {
		return "", fmt.Errorf("%w: content contains too many links", ErrInvalidCommentInput)
	}
	return content, nil
}

func validateCommentStatus(status string) error {
	if _, ok := validCommentStatus[status]; !ok {
		return fmt.Errorf("%w: status must be pending, approved, rejected or spam", ErrInvalidCommentInput)
	}
	return nil
}

func normalizePage(page, pageSize int) (int, int) {
	if page < 1 {
		page = 1
	}
	if pageSize < 1 {
		pageSize = 20
	}
	if pageSize > 100 {
		pageSize = 100
	}
	return page, pageSize
}

func normalizeUserAgent(raw string) string {
	value := strings.Map(func(r rune) rune {
		if unicode.IsControl(r) {
			return -1
		}
		return r
	}, strings.ToValidUTF8(raw, ""))
	value = strings.Join(strings.Fields(value), " ")
	if len(value) <= 512 {
		return value
	}
	value = value[:512]
	for len(value) > 0 && !utf8.ValidString(value) {
		value = value[:len(value)-1]
	}
	return strings.TrimSpace(value)
}
