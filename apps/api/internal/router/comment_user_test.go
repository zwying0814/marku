package router

import (
	"encoding/json"
	"net/http"
	"net/url"
	"strings"
	"testing"

	"marku/api/internal/model"
	"marku/api/internal/security"
	"marku/api/internal/service"
)

func TestCommentAuthorResolvesFromUser(t *testing.T) {
	app := newAdminTestApp(t)
	token := login(t, app, testAdminEmail, testAdminPassword)
	siteID, key := createSite(t, app, token, "Site A", "site-a", nil)
	enableAutoApprove(t, app, token, siteID)

	status, root, body := submitComment(t, app, key, commentPayload("/user-links", "First comment"))
	if status != http.StatusCreated || root.ID == 0 {
		t.Fatalf("submit comment = status %d body %s", status, body)
	}
	second := commentPayload("/user-links", "Second comment")
	second["authorName"] = "Alice Updated"
	if status, _, body := submitComment(t, app, key, second); status != http.StatusCreated {
		t.Fatalf("submit second comment = status %d body %s", status, body)
	}

	var users []model.User
	if err := app.db.Where("email = ?", "alice@example.com").Find(&users).Error; err != nil {
		t.Fatalf("list guest users: %v", err)
	}
	if len(users) != 1 || users[0].Role != model.RoleGuest || users[0].Nickname != "Alice Updated" {
		t.Fatalf("unexpected guest users: %+v", users)
	}

	_, adminItems, total := listAdminComments(t, app, token, siteID, "")
	if total != 2 || len(adminItems) != 2 {
		t.Fatalf("admin comments = total %d items %d", total, len(adminItems))
	}
	rootDTO := adminItems[1]
	if rootDTO.UserID == nil || *rootDTO.UserID != users[0].ID {
		t.Fatalf("root userId = %v, want %d", rootDTO.UserID, users[0].ID)
	}
	if rootDTO.AuthorRole != model.RoleGuest || rootDTO.IsAdmin || rootDTO.IsVerified || rootDTO.BadgeName != "" {
		t.Fatalf("unexpected guest identity: %+v", rootDTO)
	}

	replyStatus, reply := replyComment(t, app, token, root.ID, "Admin reply")
	if replyStatus != http.StatusCreated || reply.ID == 0 {
		t.Fatalf("admin reply = status %d dto %+v", replyStatus, reply)
	}
	if reply.AuthorRole != model.RoleAdmin || !reply.IsAdmin || !reply.IsVerified ||
		reply.BadgeName != model.DefaultAdminBadgeName || reply.BadgeColor != model.DefaultAdminBadgeColor {
		t.Fatalf("unexpected admin identity: %+v", reply)
	}
	var admin model.User
	if err := app.db.Where("email = ?", testAdminEmail).First(&admin).Error; err != nil {
		t.Fatalf("find admin user: %v", err)
	}
	if reply.UserID == nil || *reply.UserID != admin.ID {
		t.Fatalf("reply userId = %v, want %d", reply.UserID, admin.ID)
	}

	_, items, _ := listPublicComments(t, app, key, "/user-links")
	if len(items) != 2 {
		t.Fatalf("unexpected public comments: %+v", items)
	}
	var publicRoot *publicCommentDTO
	for index := range items {
		if items[index].ID == root.ID {
			publicRoot = &items[index]
			break
		}
	}
	if publicRoot == nil || publicRoot.AuthorRole != model.RoleGuest || publicRoot.IsAdmin || publicRoot.IsVerified {
		t.Fatalf("unexpected public root comment: %+v", items)
	}
	if len(publicRoot.Replies) != 1 {
		t.Fatalf("public replies = %d, want 1", len(publicRoot.Replies))
	}
	publicReply := publicRoot.Replies[0]
	if publicReply.AuthorRole != model.RoleAdmin || !publicReply.IsAdmin || !publicReply.IsVerified ||
		publicReply.BadgeName != model.DefaultAdminBadgeName || publicReply.BadgeColor != model.DefaultAdminBadgeColor {
		t.Fatalf("unexpected public admin reply: %+v", publicReply)
	}
}

func TestPublicAuthAndAuthenticatedAdminComment(t *testing.T) {
	app := newAdminTestApp(t)
	token := login(t, app, testAdminEmail, testAdminPassword)
	_, key := createSite(t, app, token, "Site A", "site-a", nil)

	loginRecorder := perform(app.engine, http.MethodPost, "/api/v1/public/auth/login",
		strings.NewReader(loginJSON(testAdminEmail, testAdminPassword)),
		map[string]string{
			"Content-Type": "application/json",
			"X-Site-Key":   key,
		},
	)
	if loginRecorder.Code != http.StatusOK {
		t.Fatalf("public login = status %d body %s", loginRecorder.Code, loginRecorder.Body.String())
	}
	var loginBody struct {
		Data struct {
			Token string `json:"token"`
			User  struct {
				Email      string `json:"email"`
				Role       string `json:"role"`
				BadgeName  string `json:"badgeName"`
				BadgeColor string `json:"badgeColor"`
				IsAdmin    bool   `json:"isAdmin"`
				IsVerified bool   `json:"isVerified"`
			} `json:"user"`
		} `json:"data"`
	}
	if err := json.Unmarshal(loginRecorder.Body.Bytes(), &loginBody); err != nil {
		t.Fatalf("decode public login: %v", err)
	}
	if loginBody.Data.Token == "" || loginBody.Data.User.Email != testAdminEmail ||
		loginBody.Data.User.Role != model.RoleAdmin || !loginBody.Data.User.IsAdmin ||
		!loginBody.Data.User.IsVerified || loginBody.Data.User.BadgeName != model.DefaultAdminBadgeName ||
		loginBody.Data.User.BadgeColor != model.DefaultAdminBadgeColor {
		t.Fatalf("unexpected public login response: %+v", loginBody.Data)
	}

	meRecorder := perform(app.engine, http.MethodGet, "/api/v1/public/auth/me", nil, map[string]string{
		"Authorization": "Bearer " + loginBody.Data.Token,
		"X-Site-Key":    key,
	})
	if meRecorder.Code != http.StatusOK {
		t.Fatalf("public me = status %d body %s", meRecorder.Code, meRecorder.Body.String())
	}

	payload, err := json.Marshal(map[string]any{
		"path":    "/admin-public-comment",
		"content": "Comment from logged-in admin",
	})
	if err != nil {
		t.Fatalf("encode comment: %v", err)
	}
	commentRecorder := perform(app.engine, http.MethodPost, "/api/v1/public/comments",
		strings.NewReader(string(payload)),
		map[string]string{
			"Authorization": "Bearer " + loginBody.Data.Token,
			"Content-Type":  "application/json",
			"X-Site-Key":    key,
		},
	)
	if commentRecorder.Code != http.StatusCreated {
		t.Fatalf("authenticated comment = status %d body %s", commentRecorder.Code, commentRecorder.Body.String())
	}
	var submitted submittedComment
	var commentBody struct {
		Data submittedComment `json:"data"`
	}
	if err := json.Unmarshal(commentRecorder.Body.Bytes(), &commentBody); err != nil {
		t.Fatalf("decode authenticated comment: %v", err)
	}
	submitted = commentBody.Data
	if submitted.Status != model.CommentStatusApproved {
		t.Fatalf("admin public comment status = %q, want approved", submitted.Status)
	}

	_, items, _ := listPublicComments(t, app, key, "/admin-public-comment")
	if len(items) != 1 || items[0].AuthorName != "Admin" || items[0].AuthorRole != model.RoleAdmin ||
		!items[0].IsAdmin || !items[0].IsVerified || items[0].BadgeName != model.DefaultAdminBadgeName {
		t.Fatalf("unexpected authenticated public comment: %+v", items)
	}
	if items[0].UserID == nil {
		t.Fatal("authenticated public comment is missing userId")
	}
}

func TestAnonymousCommentCannotClaimAdminEmail(t *testing.T) {
	app := newAdminTestApp(t)
	token := login(t, app, testAdminEmail, testAdminPassword)
	siteID, key := createSite(t, app, token, "Site A", "site-a", nil)
	enableAutoApprove(t, app, token, siteID)

	payload := commentPayload("/impersonate", "Trying to impersonate")
	payload["authorName"] = "Admin"
	payload["authorEmail"] = testAdminEmail
	status, _, body := submitComment(t, app, key, payload)
	if status != http.StatusForbidden {
		t.Fatalf("impersonating comment status = %d, want 403 (body=%s)", status, body)
	}

	_, _, total := listAdminComments(t, app, token, siteID, "")
	if total != 0 {
		t.Fatalf("admin comments after rejected impersonation = %d, want 0", total)
	}

	badLogin := perform(app.engine, http.MethodPost, "/api/v1/public/auth/login",
		strings.NewReader(loginJSON(testAdminEmail, testWrongPassword)),
		map[string]string{
			"Content-Type": "application/json",
			"X-Site-Key":   key,
		},
	)
	if badLogin.Code != http.StatusUnauthorized {
		t.Fatalf("bad public login = status %d, want 401", badLogin.Code)
	}

	missing := perform(app.engine, http.MethodGet, "/api/v1/public/auth/me", nil, map[string]string{
		"X-Site-Key": key,
	})
	if missing.Code != http.StatusUnauthorized {
		t.Fatalf("public me without token = status %d, want 401", missing.Code)
	}
	if !strings.Contains(missing.Body.String(), service.ErrInvalidToken.Error()) {
		t.Fatalf("public me error body = %s", missing.Body.String())
	}
}

func TestRegisteredUserPublicLoginAndComment(t *testing.T) {
	app := newAdminTestApp(t)
	adminToken := login(t, app, testAdminEmail, testAdminPassword)
	_, key := createSite(t, app, adminToken, "Site A", "site-a", nil)

	userPassword := strings.Repeat("u", 16)
	hash, err := security.HashPassword(userPassword)
	if err != nil {
		t.Fatalf("hash user password: %v", err)
	}
	user := model.User{
		Email:        "reader@example.test",
		PasswordHash: hash,
		Nickname:     "Reader",
		Website:      "https://reader.example.test",
		Role:         model.RoleUser,
		Status:       model.UserStatusActive,
	}
	if err := app.db.Create(&user).Error; err != nil {
		t.Fatalf("create user: %v", err)
	}

	loginRecorder := perform(app.engine, http.MethodPost, "/api/v1/public/auth/login",
		strings.NewReader(loginJSON(user.Email, userPassword)),
		map[string]string{
			"Content-Type": "application/json",
			"X-Site-Key":   key,
		},
	)
	if loginRecorder.Code != http.StatusOK {
		t.Fatalf("user public login = status %d body %s", loginRecorder.Code, loginRecorder.Body.String())
	}
	var loginBody struct {
		Data struct {
			Token string `json:"token"`
			User  struct {
				Role       string `json:"role"`
				IsAdmin    bool   `json:"isAdmin"`
				IsVerified bool   `json:"isVerified"`
			} `json:"user"`
		} `json:"data"`
	}
	if err := json.Unmarshal(loginRecorder.Body.Bytes(), &loginBody); err != nil {
		t.Fatalf("decode user login: %v", err)
	}
	if loginBody.Data.Token == "" || loginBody.Data.User.Role != model.RoleUser ||
		loginBody.Data.User.IsAdmin || !loginBody.Data.User.IsVerified {
		t.Fatalf("unexpected user login response: %+v", loginBody.Data)
	}

	payload, _ := json.Marshal(map[string]any{
		"path":          "/registered-user",
		"authorName":    "Spoofed Name",
		"authorWebsite": "https://spoofed.example.test",
		"content":       "Comment as registered user",
	})
	commentRecorder := perform(app.engine, http.MethodPost, "/api/v1/public/comments",
		strings.NewReader(string(payload)),
		map[string]string{
			"Authorization": "Bearer " + loginBody.Data.Token,
			"Content-Type":  "application/json",
			"X-Site-Key":    key,
		},
	)
	if commentRecorder.Code != http.StatusCreated {
		t.Fatalf("user comment = status %d body %s", commentRecorder.Code, commentRecorder.Body.String())
	}
	var submitted struct {
		Data submittedComment `json:"data"`
	}
	if err := json.Unmarshal(commentRecorder.Body.Bytes(), &submitted); err != nil {
		t.Fatalf("decode user comment: %v", err)
	}
	if submitted.Data.Status != model.CommentStatusPending {
		t.Fatalf("user comment status = %q, want pending", submitted.Data.Status)
	}

	approve := perform(app.engine, http.MethodPatch, "/api/v1/admin/comments/"+itoa(submitted.Data.ID),
		strings.NewReader(`{"status":"approved"}`),
		withJSON(authHeaders(adminToken)),
	)
	if approve.Code != http.StatusOK {
		t.Fatalf("approve user comment = status %d body %s", approve.Code, approve.Body.String())
	}

	_, items, _ := listPublicComments(t, app, key, "/registered-user")
	if len(items) != 1 {
		t.Fatalf("public user comments = %d, want 1", len(items))
	}
	if items[0].AuthorName != "Reader" || items[0].AuthorWebsite != user.Website ||
		items[0].AuthorRole != model.RoleUser || items[0].IsAdmin || !items[0].IsVerified ||
		items[0].UserID == nil || *items[0].UserID != user.ID {
		t.Fatalf("unexpected registered user comment: %+v", items[0])
	}
	raw := perform(app.engine, http.MethodGet,
		"/api/v1/public/comments?path="+url.QueryEscape("/registered-user"), nil,
		map[string]string{"X-Site-Key": key},
	)
	if strings.Contains(raw.Body.String(), "authorEmail") {
		t.Fatal("public comment leaked authorEmail")
	}
}
