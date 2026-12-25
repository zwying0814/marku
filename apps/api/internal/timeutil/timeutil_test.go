package timeutil

import (
	"testing"
	"time"
)

func TestLocationIsUTCPlusEight(t *testing.T) {
	value := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC).In(Location)
	if _, offset := value.Zone(); offset != 8*60*60 {
		t.Fatalf("offset = %d, want %d", offset, 8*60*60)
	}
}

func TestDateUsesUTCPlusEight(t *testing.T) {
	value := time.Date(2026, 12, 24, 16, 0, 0, 0, time.UTC)
	if got := Date(value); got != "2026-12-25" {
		t.Fatalf("Date = %q, want %q", got, "2026-12-25")
	}
}

func TestParseDateUsesUTCPlusEight(t *testing.T) {
	value, err := ParseDate("2026-12-25")
	if err != nil {
		t.Fatalf("ParseDate: %v", err)
	}
	if _, offset := value.Zone(); offset != 8*60*60 {
		t.Fatalf("offset = %d, want %d", offset, 8*60*60)
	}
	if value.Hour() != 0 || value.Minute() != 0 || value.Second() != 0 {
		t.Fatalf("time = %s, want midnight", value)
	}
}
