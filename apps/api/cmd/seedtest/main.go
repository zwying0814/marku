package main

import (
	"errors"
	"fmt"
	"log/slog"
	"os"
	"strings"
	"time"

	"gorm.io/gorm"

	"marku/api/internal/config"
	"marku/api/internal/database"
	"marku/api/internal/logging"
	"marku/api/internal/model"
	"marku/api/internal/repository"
	"marku/api/internal/security"
	"marku/api/internal/service"
	"marku/api/internal/timeutil"
)

const (
	testPassword   = "marku-test-password"
	testAdminEmail = "marku-admin@marku.test"
	noParent       = -1
)

func main() {
	if err := run(); err != nil {
		slog.Error("seed test data", "error", err)
		os.Exit(1)
	}
}

func run() error {
	cfg, err := config.Load()
	if err != nil {
		return fmt.Errorf("load config: %w", err)
	}
	slog.SetDefault(logging.New(cfg.Log.Level, cfg.Log.Format))

	db, err := database.Open(cfg)
	if err != nil {
		return fmt.Errorf("open database: %w", err)
	}
	defer func() {
		if err := database.Close(db); err != nil {
			slog.Error("close database", "error", err)
		}
	}()

	if err := database.AutoMigrate(db, model.MigrationModels()...); err != nil {
		return fmt.Errorf("run migrations: %w", err)
	}

	store := repository.New(db)
	services := service.New(store, cfg)
	if created, err := services.SeedUser(); err != nil {
		return fmt.Errorf("seed default password: %w", err)
	} else if created {
		slog.Info("default admin created", "email", service.DefaultUserEmail)
	}

	now := timeutil.Now()
	usersCreated, err := seedUsers(store, now)
	if err != nil {
		return fmt.Errorf("seed test users: %w", err)
	}

	sitesCreated := 0
	commentsCreated := 0
	for _, fixture := range testSites {
		site, key, err := ensureSite(store, services, fixture)
		if err != nil {
			return err
		}
		if key != "" {
			sitesCreated++
			slog.Info("test site created", "slug", site.Slug, "site_key", key)
		} else {
			slog.Info("test site exists", "slug", site.Slug, "site_key_prefix", site.SiteKeyPrefix)
		}

		created, err := seedSiteComments(db, store, cfg, site, fixture.Threads, now)
		if err != nil {
			return fmt.Errorf("seed comments for %s: %w", site.Slug, err)
		}
		commentsCreated += created

		if err := seedViews(db, store, site, fixture.Paths, now); err != nil {
			return fmt.Errorf("seed views for %s: %w", site.Slug, err)
		}
		if err := seedLikes(store, site, fixture.Paths, now); err != nil {
			return fmt.Errorf("seed likes for %s: %w", site.Slug, err)
		}
	}

	slog.Info("test data seeded",
		"users_created", usersCreated,
		"sites_created", sitesCreated,
		"comments_created", commentsCreated,
		"login_email", testAdminEmail,
		"login_password", testPassword,
	)
	return nil
}

func seedUsers(store *repository.Store, now time.Time) (int, error) {
	hash, err := security.HashPassword(testPassword)
	if err != nil {
		return 0, fmt.Errorf("hash test password: %w", err)
	}

	created := 0
	for index, fixture := range testUsers {
		if _, err := store.FindUserByEmail(fixture.Email); err == nil {
			continue
		} else if !errors.Is(err, gorm.ErrRecordNotFound) {
			return created, fmt.Errorf("find user %s: %w", fixture.Email, err)
		}

		user := &model.User{
			Email:        fixture.Email,
			PasswordHash: hash,
			Nickname:     fixture.Nickname,
			Role:         fixture.Role,
			Status:       fixture.Status,
		}
		if fixture.Role != model.RoleGuest && fixture.Status == model.UserStatusActive {
			lastLogin := now.Add(-time.Duration(index+1) * 7 * time.Hour)
			user.LastLoginAt = &lastLogin
		}

		if err := store.CreateUser(user); err != nil {
			return created, fmt.Errorf("create user %s: %w", fixture.Email, err)
		}
		created++
	}
	return created, nil
}

func ensureSite(store *repository.Store, services *service.Service, fixture testSite) (*model.Site, string, error) {
	site, err := store.FindSiteBySlug(fixture.Slug)
	if err == nil {
		return site, "", nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, "", fmt.Errorf("find site %s: %w", fixture.Slug, err)
	}

	site, key, err := services.CreateSite(service.CreateSiteInput{
		Name:              fixture.Name,
		Slug:              fixture.Slug,
		Domain:            fixture.Domain,
		AllowedOrigins:    fixture.AllowedOrigins,
		CommentModeration: fixture.CommentModeration,
	})
	if err != nil {
		return nil, "", fmt.Errorf("create site %s: %w", fixture.Slug, err)
	}
	return site, key, nil
}

func seedSiteComments(db *gorm.DB, store *repository.Store, cfg config.Config, site *model.Site, threads []pathComments, now time.Time) (int, error) {
	created := 0
	for _, thread := range threads {
		ids := make([]uint, len(thread.Comments))
		for index, fixture := range thread.Comments {
			contentHash := security.HashContent(fixture.Content)
			existing, found, err := findSeededComment(db, site.ID, thread.Path, contentHash)
			if err != nil {
				return created, err
			}
			if found {
				ids[index] = existing.ID
				continue
			}

			author, err := ensureSeedCommentUser(store, fixture)
			if err != nil {
				return created, err
			}
			comment := &model.Comment{
				SiteID:      site.ID,
				Path:        thread.Path,
				UserID:      author.ID,
				Content:     fixture.Content,
				ContentHash: contentHash,
				Status:      fixture.Status,
				IPHash:      security.HashIP(fixture.IP, cfg.Comment.IPHashSalt),
				IPRegion:    fixture.IPRegion,
				UserAgent:   fixture.UserAgent,
			}
			createdAt := now.Add(-time.Duration(fixture.DaysAgo)*24*time.Hour - time.Duration(fixture.HoursAgo)*time.Hour)
			comment.CreatedAt = createdAt
			comment.UpdatedAt = createdAt

			if fixture.Parent != noParent {
				if fixture.Parent < 0 || fixture.Parent >= index {
					return created, fmt.Errorf("invalid parent index %d for comment %q", fixture.Parent, fixture.Content)
				}
				parentID := ids[fixture.Parent]
				comment.ParentID = &parentID
			}

			if err := db.Create(comment).Error; err != nil {
				return created, fmt.Errorf("create comment: %w", err)
			}
			ids[index] = comment.ID
			created++
		}
	}
	return created, nil
}

func ensureSeedCommentUser(store *repository.Store, fixture commentSeed) (*model.User, error) {
	user, err := store.FindUserByEmail(fixture.AuthorEmail)
	if err == nil {
		return user, nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, fmt.Errorf("find comment user %s: %w", fixture.AuthorEmail, err)
	}

	role := model.RoleGuest
	if fixture.IsAdmin {
		return nil, fmt.Errorf("admin user %s not found", fixture.AuthorEmail)
	}
	user = &model.User{
		Email:        strings.ToLower(strings.TrimSpace(fixture.AuthorEmail)),
		PasswordHash: model.UnusablePasswordHash,
		Nickname:     fixture.AuthorName,
		Website:      fixture.AuthorWebsite,
		Role:         role,
		Status:       model.UserStatusActive,
	}
	if err := store.CreateUser(user); err != nil {
		return nil, fmt.Errorf("create comment user %s: %w", fixture.AuthorEmail, err)
	}
	return user, nil
}

func findSeededComment(db *gorm.DB, siteID uint, path, contentHash string) (*model.Comment, bool, error) {
	var comment model.Comment
	err := db.Unscoped().
		Where("site_id = ? AND path = ? AND content_hash = ?", siteID, path, contentHash).
		Order("id ASC").
		First(&comment).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, false, nil
	}
	if err != nil {
		return nil, false, fmt.Errorf("find seeded comment: %w", err)
	}
	return &comment, true, nil
}

func seedViews(db *gorm.DB, store *repository.Store, site *model.Site, paths []string, now time.Time) error {
	for pathIndex, path := range paths {
		for daysAgo := 13; daysAgo >= 0; daysAgo-- {
			day := now.AddDate(0, 0, -daysAgo)
			date := day.Format("2006-01-02")

			var existing int64
			if err := db.Model(&model.PageViewDaily{}).
				Where("site_id = ? AND path = ? AND date = ?", site.ID, path, date).
				Count(&existing).Error; err != nil {
				return fmt.Errorf("check daily views: %w", err)
			}
			if existing > 0 {
				continue
			}

			views := 15 + (int(site.ID)+pathIndex)*5 + (daysAgo*7)%23
			unique := views*2/3 + 1
			for index := 0; index < views; index++ {
				visitorID := ""
				dedupe := false
				if index < unique {
					visitorID = fmt.Sprintf("seedtest-view-%d-%d-%s-%d", site.ID, pathIndex, date, index)
					dedupe = true
				}
				if _, _, err := store.RecordPageView(site.ID, path, date, visitorID, dedupe, day); err != nil {
					return fmt.Errorf("record page view: %w", err)
				}
			}
		}
	}
	return nil
}

func seedLikes(store *repository.Store, site *model.Site, paths []string, now time.Time) error {
	for pathIndex, path := range paths {
		count := 4 + (pathIndex+int(site.ID))%6
		for index := 0; index < count; index++ {
			visitorID := fmt.Sprintf("seedtest-like-%d-%d-%d", site.ID, pathIndex, index)
			day := now.AddDate(0, 0, -(index % 10))
			if _, _, err := store.SetLike(site.ID, path, visitorID, true, day.Format("2006-01-02"), day); err != nil {
				return fmt.Errorf("set like: %w", err)
			}
		}
	}
	return nil
}
