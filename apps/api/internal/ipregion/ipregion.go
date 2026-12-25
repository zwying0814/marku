package ipregion

import (
	"fmt"
	"log/slog"
	"net"
	"os"
	"strings"
	"sync"

	"marku/api/internal/config"
)

type Resolver struct {
	enabled   bool
	dbPath    string
	precision string
	once      sync.Once
	searcher  regionSearcher
	initErr   error
}

func New(cfg config.IPRegionConfig) *Resolver {
	resolver := &Resolver{
		enabled:   cfg.Enabled,
		dbPath:    strings.TrimSpace(cfg.DBPath),
		precision: strings.ToLower(strings.TrimSpace(cfg.Precision)),
	}
	if resolver.precision == "" {
		resolver.precision = config.IPRegionPrecisionProvince
	}
	if resolver.enabled {
		resolver.once.Do(resolver.initialize)
	}
	return resolver
}

func (r *Resolver) Lookup(rawIP string) (result string) {
	if r == nil || !r.enabled {
		return ""
	}
	ip := normalizeIP(rawIP)
	if ip == "" {
		return ""
	}

	r.once.Do(r.initialize)
	if r.initErr != nil {
		return ""
	}

	defer func() {
		if recovered := recover(); recovered != nil {
			result = ""
		}
	}()

	located, err := r.searcher.Search(ip)
	if err != nil {
		return ""
	}
	return located.format(r.precision)
}

func (r *Resolver) initialize() {
	defer func() {
		if recovered := recover(); recovered != nil {
			r.disable(fmt.Errorf("invalid IP region database: %v", recovered))
		}
	}()

	info, err := os.Stat(r.dbPath)
	if err != nil {
		r.disable(err)
		return
	}
	if info.IsDir() {
		r.disable(fmt.Errorf("path is a directory"))
		return
	}

	searcher, err := newSearcher(r.dbPath)
	if err != nil {
		r.disable(err)
		return
	}
	r.searcher = searcher
}

func (r *Resolver) disable(err error) {
	r.initErr = err
	slog.Warn("IP region lookup disabled",
		"path", r.dbPath,
		"error", err,
		"fix", "place an ip2region .xdb or standard .ipdb database at MARKU_IP_REGION_DB_PATH or disable MARKU_IP_REGION_ENABLED",
	)
}

func normalizeIP(raw string) string {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return ""
	}
	if comma := strings.IndexByte(raw, ','); comma >= 0 {
		raw = strings.TrimSpace(raw[:comma])
	}
	ip := net.ParseIP(raw)
	if ip == nil {
		return ""
	}
	return ip.String()
}
