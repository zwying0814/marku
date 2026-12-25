package service

import (
	"strings"
	"testing"
	"unicode/utf8"
)

func TestCommentValidationHelpers(t *testing.T) {
	if _, err := normalizeAuthorName(""); err == nil {
		t.Fatal("empty author name should fail")
	}
	if got, err := normalizeAuthorEmail("alice@example.com"); err != nil || got != "alice@example.com" {
		t.Fatalf("email = %q err=%v", got, err)
	}
	if _, err := normalizeAuthorEmail(""); err == nil {
		t.Fatal("empty email should fail")
	}
	if _, err := normalizeAuthorEmail("not-an-email"); err == nil {
		t.Fatal("invalid email should fail")
	}
	if _, err := normalizeAuthorWebsite("javascript:alert(1)"); err == nil {
		t.Fatal("javascript URL should fail")
	}

	content, err := normalizeCommentContent(" hello ", 20, 1)
	if err != nil || content != "hello" {
		t.Fatalf("content = %q err=%v", content, err)
	}
	if _, err := normalizeCommentContent("https://a.example https://b.example", 100, 1); err == nil {
		t.Fatal("too many links should fail")
	}
	if err := validateCommentStatus("approved"); err != nil {
		t.Fatalf("valid status: %v", err)
	}
	if err := validateCommentStatus("unknown"); err == nil {
		t.Fatal("invalid status should fail")
	}
	if _, err := normalizeRequiredVisitorID(""); err == nil {
		t.Fatal("required visitor ID should fail when empty")
	}

	if got := normalizeUserAgent("  Mozilla/5.0\n  Chrome/131.0  "); got != "Mozilla/5.0 Chrome/131.0" {
		t.Fatalf("normalized user agent = %q", got)
	}
	truncated := normalizeUserAgent(strings.Repeat("中", 200))
	if len(truncated) > 512 || !utf8.ValidString(truncated) {
		t.Fatalf("truncated user agent is invalid: len=%d valid=%t", len(truncated), utf8.ValidString(truncated))
	}
}
