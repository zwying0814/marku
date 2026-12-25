package avatar

import "testing"

func TestBuilderURL(t *testing.T) {
	tests := []struct {
		name   string
		mirror string
		params string
		email  string
		want   string
	}{
		{
			name:   "default sha256 gravatar",
			mirror: "https://www.gravatar.com/avatar/",
			params: "sha256=1&d=mp&s=240",
			email:  " Alice@Example.com ",
			want:   "https://www.gravatar.com/avatar/ff8d9819fc0e12bf0d24892e45987e249a28dce836a85cad60e28eaaa8c6d976?sha256=1&d=mp&s=240",
		},
		{
			name:   "md5 fallback when sha256 disabled",
			mirror: "https://weavatar.com/avatar",
			params: "d=mp&s=80",
			email:  "Alice@Example.com",
			want:   "https://weavatar.com/avatar/c160f8cc69a4f0bf2b0362752353d060?d=mp&s=80",
		},
		{
			name:   "strip leading question mark",
			mirror: "https://cravatar.cn/avatar/",
			params: "?d=identicon&sha256=1",
			email:  "alice@example.com",
			want:   "https://cravatar.cn/avatar/ff8d9819fc0e12bf0d24892e45987e249a28dce836a85cad60e28eaaa8c6d976?d=identicon&sha256=1",
		},
		{
			name:   "empty params",
			mirror: "https://example.com/avatar/",
			params: "",
			email:  "alice@example.com",
			want:   "https://example.com/avatar/c160f8cc69a4f0bf2b0362752353d060",
		},
		{
			name:   "empty email",
			mirror: "https://example.com/avatar/",
			params: "d=mp",
			email:  "",
			want:   "https://example.com/avatar/d41d8cd98f00b204e9800998ecf8427e?d=mp",
		},
		{
			name:   "missing mirror",
			mirror: "",
			params: "d=mp",
			email:  "alice@example.com",
			want:   "",
		},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			got := New(test.mirror, test.params).URL(test.email)
			if got != test.want {
				t.Fatalf("URL(%q) = %q, want %q", test.email, got, test.want)
			}
		})
	}
}
