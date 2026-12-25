package ipregion

import (
	"fmt"
	"path/filepath"
	"slices"
	"strings"
	"sync"

	ipdb "github.com/ipipdotnet/ipdb-go"
	"github.com/lionsoul2014/ip2region/binding/golang/xdb"
)

type regionSearcher interface {
	Search(ip string) (region, error)
}

func newSearcher(dbPath string) (regionSearcher, error) {
	if strings.EqualFold(filepath.Ext(dbPath), ".ipdb") {
		return newIPDBSearcher(dbPath)
	}
	return newXDBSearcher(dbPath)
}

type xdbSearcher struct {
	mu sync.Mutex
	db *xdb.Searcher
}

func newXDBSearcher(dbPath string) (*xdbSearcher, error) {
	content, err := xdb.LoadContentFromFile(dbPath)
	if err != nil {
		return nil, err
	}
	header, err := xdb.LoadHeaderFromBuff(content)
	if err != nil {
		return nil, err
	}
	version, err := xdb.VersionFromHeader(header)
	if err != nil {
		return nil, err
	}
	db, err := xdb.NewWithBuffer(version, content)
	if err != nil {
		return nil, err
	}
	return &xdbSearcher{db: db}, nil
}

func (s *xdbSearcher) Search(ip string) (region, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	raw, err := s.db.Search(ip)
	return parseXDBRegion(raw), err
}

type ipdbSearcher struct {
	db       *ipdb.City
	language string
}

func newIPDBSearcher(dbPath string) (*ipdbSearcher, error) {
	db, err := ipdb.NewCity(dbPath)
	if err != nil {
		return nil, err
	}
	for _, field := range []string{"country_name", "region_name", "city_name"} {
		if !slices.Contains(db.Fields(), field) {
			return nil, fmt.Errorf("IPDB is missing field %q; use a standard city database", field)
		}
	}
	for _, language := range []string{"CN", "EN"} {
		if slices.Contains(db.Languages(), language) {
			return &ipdbSearcher{db: db, language: language}, nil
		}
	}
	return nil, fmt.Errorf("IPDB has no supported language (CN or EN)")
}

func (s *ipdbSearcher) Search(ip string) (region, error) {
	fields, err := s.db.FindMap(ip, s.language)
	if err != nil {
		return region{}, err
	}
	return region{
		country:  fields["country_name"],
		province: fields["region_name"],
		city:     fields["city_name"],
	}, nil
}
