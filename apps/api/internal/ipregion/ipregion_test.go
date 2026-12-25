package ipregion

import (
	"encoding/binary"
	"encoding/json"
	"io"
	"log/slog"
	"net"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/lionsoul2014/ip2region/binding/golang/xdb"

	"marku/api/internal/config"
)

func TestNormalizeIP(t *testing.T) {
	ipv4 := net.IPv4(192, 0, 2, 10).String()
	ipv6 := "2001:db8::1"

	for input, want := range map[string]string{
		"  " + ipv4 + "  ": ipv4,
		ipv4 + ", " + ipv6: ipv4,
		ipv6:               "2001:db8::1",
		"not-an-ip":        "",
		"":                 "",
		", " + ipv4:        "",
	} {
		if got := normalizeIP(input); got != want {
			t.Errorf("normalizeIP(%q) = %q, want %q", input, got, want)
		}
	}
}

func TestParseXDBRegionAndFormat(t *testing.T) {
	tests := []struct {
		raw       string
		precision string
		want      string
	}{
		{"0|0|0|0|0", config.IPRegionPrecisionCountry, ""},
		{"中国|0|上海市|上海市|电信", config.IPRegionPrecisionProvince, "上海"},
		{"中国|0|上海市|上海市|电信", config.IPRegionPrecisionCity, "上海"},
		{"中国|0|浙江省|杭州市|电信", config.IPRegionPrecisionProvince, "浙江"},
		{"中国|0|四川省|泸州市|电信", config.IPRegionPrecisionCity, "四川泸州"},
		{"美国|0|0|0|微软云", config.IPRegionPrecisionCity, "美国"},
		{"中国|福建省|福州市|中国电信|CN", config.IPRegionPrecisionProvince, "福建"},
		{"中国|福建省|福州市|中国电信|CN", config.IPRegionPrecisionCity, "福建福州"},
		{"中国|重庆市|重庆市|中国电信|CN", config.IPRegionPrecisionCity, "重庆"},
		{"中国|福建省|0|中国电信|CN", config.IPRegionPrecisionCity, "福建"},
		{"中国|0|0|阿里|CN", config.IPRegionPrecisionProvince, "中国"},
		{"United States|California|Los Angeles|0|US", config.IPRegionPrecisionProvince, "California"},
		{"中国|||中国电信|CN", config.IPRegionPrecisionProvince, "中国"},
		{"", config.IPRegionPrecisionProvince, ""},
		{"中国|福建省|福州市", config.IPRegionPrecisionProvince, ""},
		{"中国|福建省|福州市|中国电信|CN", "invalid", ""},
	}

	for _, test := range tests {
		if got := parseXDBRegion(test.raw).format(test.precision); got != test.want {
			t.Errorf("parseXDBRegion(%q).format(%q) = %q, want %q", test.raw, test.precision, got, test.want)
		}
	}
}

func TestResolverLoadsXDB(t *testing.T) {
	testIP := net.IPv4(192, 0, 2, 42)
	path := filepath.Join(t.TempDir(), "ip2region.xdb")
	writeDatabase(t, path, xdbFixture(testIP, "中国|福建省|福州市|中国电信|CN", false))

	tests := map[string]string{
		config.IPRegionPrecisionCountry:  "中国",
		config.IPRegionPrecisionProvince: "福建",
		config.IPRegionPrecisionCity:     "福建福州",
	}
	for precision, want := range tests {
		resolver := New(config.IPRegionConfig{
			Enabled:   true,
			DBPath:    path,
			Precision: precision,
		})
		if got := resolver.Lookup(" " + testIP.String() + ", " + net.IPv4(198, 51, 100, 20).String()); got != want {
			t.Errorf("precision %s: got %q, want %q", precision, got, want)
		}
	}
}

func TestResolverLoadsIPDB(t *testing.T) {
	path := filepath.Join(t.TempDir(), "qqwry.ipdb")
	writeDatabase(t, path, ipdbFixture(
		[]string{"city_name", "country_name", "isp_domain", "region_name", "country_code"},
		[]string{"福州市", "中国", "中国电信", "福建省", "CN"},
		map[string]int{"CN": 0},
	))

	resolver := New(config.IPRegionConfig{
		Enabled:   true,
		DBPath:    path,
		Precision: config.IPRegionPrecisionCity,
	})
	if got := resolver.Lookup("2001:db8::1"); got != "福建福州" {
		t.Fatalf("Lookup = %q, want 福建福州", got)
	}
}

func TestResolverDisablesMissingDatabase(t *testing.T) {
	previousLogger := slog.Default()
	slog.SetDefault(slog.New(slog.NewTextHandler(io.Discard, nil)))
	t.Cleanup(func() { slog.SetDefault(previousLogger) })

	resolver := New(config.IPRegionConfig{
		Enabled:   true,
		DBPath:    filepath.Join(t.TempDir(), "missing.xdb"),
		Precision: config.IPRegionPrecisionProvince,
	})
	if got := resolver.Lookup("2001:db8::1"); got != "" {
		t.Fatalf("Lookup = %q, want empty", got)
	}
}

func TestResolverDisablesCorruptDatabase(t *testing.T) {
	previousLogger := slog.Default()
	slog.SetDefault(slog.New(slog.NewTextHandler(io.Discard, nil)))
	t.Cleanup(func() { slog.SetDefault(previousLogger) })

	path := filepath.Join(t.TempDir(), "corrupt.xdb")
	writeDatabase(t, path, []byte("not an ip database"))
	resolver := New(config.IPRegionConfig{
		Enabled:   true,
		DBPath:    path,
		Precision: config.IPRegionPrecisionProvince,
	})
	if got := resolver.Lookup("2001:db8::1"); got != "" {
		t.Fatalf("Lookup = %q, want empty", got)
	}
}

func writeDatabase(t *testing.T, path string, body []byte) {
	t.Helper()
	if err := os.WriteFile(path, body, 0o600); err != nil {
		t.Fatal(err)
	}
}

func xdbFixture(address net.IP, raw string, legacy bool) []byte {
	encodedAddress := address.To4()
	version := xdb.IPv4
	if encodedAddress == nil {
		encodedAddress = address.To16()
		version = xdb.IPv6
	}

	index := xdb.HeaderInfoLength + xdb.VectorIndexRows*xdb.VectorIndexCols*xdb.VectorIndexSize
	data := index + version.SegmentIndexSize
	body := make([]byte, data+len(raw))
	structure := uint16(xdb.Structure30)
	if legacy {
		structure = xdb.Structure20
	}
	binary.LittleEndian.PutUint16(body, structure)
	binary.LittleEndian.PutUint16(body[2:], uint16(xdb.VectorIndexPolicy))
	binary.LittleEndian.PutUint32(body[8:], uint32(index))
	binary.LittleEndian.PutUint32(body[12:], uint32(index))
	binary.LittleEndian.PutUint16(body[16:], uint16(version.Id))
	binary.LittleEndian.PutUint16(body[18:], 4)

	vector := xdb.HeaderInfoLength + (int(encodedAddress[0])*256+int(encodedAddress[1]))*8
	binary.LittleEndian.PutUint32(body[vector:], uint32(index))
	binary.LittleEndian.PutUint32(body[vector+4:], uint32(index))

	encoded := append([]byte(nil), encodedAddress...)
	if version == xdb.IPv4 {
		encoded[0], encoded[1], encoded[2], encoded[3] = encodedAddress[3], encodedAddress[2], encodedAddress[1], encodedAddress[0]
	}
	copy(body[index:], encoded)
	copy(body[index+len(encoded):], encoded)
	binary.LittleEndian.PutUint16(body[index+2*len(encoded):], uint16(len(raw)))
	binary.LittleEndian.PutUint32(body[index+2*len(encoded)+2:], uint32(data))
	copy(body[data:], raw)
	return body
}

func ipdbFixture(fields, values []string, languages map[string]int) []byte {
	record := strings.Join(values, "\t")
	data := make([]byte, 11+len(record))
	binary.BigEndian.PutUint32(data, 2)
	binary.BigEndian.PutUint32(data[4:], 2)
	binary.BigEndian.PutUint16(data[9:], uint16(len(record)))
	copy(data[11:], record)
	meta, _ := json.Marshal(map[string]any{
		"ip_version": 3,
		"node_count": 1,
		"total_size": len(data),
		"fields":     fields,
		"languages":  languages,
	})
	body := make([]byte, 4)
	binary.BigEndian.PutUint32(body, uint32(len(meta)))
	return append(append(body, meta...), data...)
}
