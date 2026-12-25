package avatar

import (
	"crypto/md5"
	"crypto/sha256"
	"encoding/hex"
	"strings"
)

// Builder generates Gravatar-compatible avatar URLs from email addresses.
//
// The hash algorithm follows the Artalk convention: SHA-256 is used when the
// query parameters contain "sha256=1", otherwise MD5 is used for compatibility
// with classic Gravatar mirrors.
type Builder struct {
	mirror string
	params string
	hash   func(string) string
}

func New(mirror, params string) *Builder {
	normalizedParams := strings.TrimLeft(strings.TrimSpace(params), "?")
	hash := md5Hash
	if strings.Contains(normalizedParams, "sha256=1") {
		hash = sha256Hash
	}
	return &Builder{
		mirror: strings.TrimRight(strings.TrimSpace(mirror), "/"),
		params: normalizedParams,
		hash:   hash,
	}
}

func (b *Builder) URL(email string) string {
	if b == nil || b.mirror == "" {
		return ""
	}
	hash := b.hash(strings.ToLower(strings.TrimSpace(email)))
	if b.params == "" {
		return b.mirror + "/" + hash
	}
	return b.mirror + "/" + hash + "?" + b.params
}

func md5Hash(value string) string {
	sum := md5.Sum([]byte(value))
	return hex.EncodeToString(sum[:])
}

func sha256Hash(value string) string {
	sum := sha256.Sum256([]byte(value))
	return hex.EncodeToString(sum[:])
}
