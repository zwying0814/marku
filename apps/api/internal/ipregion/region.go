package ipregion

import (
	"strings"

	"golang.org/x/text/language"

	"marku/api/internal/config"
)

type region struct {
	country  string
	province string
	city     string
}

func parseXDBRegion(raw string) region {
	fields := strings.Split(raw, "|")
	if len(fields) < 5 {
		return region{}
	}

	// Legacy: country|area|province|city|isp.
	// Current: country|province|city|isp|ISO country code.
	province, city := fields[2], fields[3]
	if len(fields[4]) == 2 {
		if code, err := language.ParseRegion(fields[4]); err == nil && code.IsCountry() {
			province, city = fields[1], fields[2]
		}
	}
	return region{country: fields[0], province: province, city: city}
}

func (r region) format(precision string) string {
	if precision == "" {
		precision = config.IPRegionPrecisionProvince
	}

	country, province, city := r.country, r.province, r.city
	if country == "" || country == "0" {
		return ""
	}
	if province == "0" {
		province = ""
	}
	if city == "0" {
		city = ""
	}
	province = strings.TrimSuffix(strings.TrimSuffix(province, "省"), "市")
	city = strings.TrimSuffix(city, "市")

	switch precision {
	case config.IPRegionPrecisionCountry:
		return country
	case config.IPRegionPrecisionProvince:
		if province == "" {
			return country
		}
		return province
	case config.IPRegionPrecisionCity:
		if province == "" && city == "" {
			return country
		}
		if city == province {
			return province
		}
		return province + city
	default:
		return ""
	}
}
