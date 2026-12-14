package ratelimit

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestAllowBatasDanReset(t *testing.T) {
	l := New()
	defer l.Close()

	if !l.Allow("k", 2, 40*time.Millisecond) {
		t.Fatal("request pertama harus lolos")
	}
	if !l.Allow("k", 2, 40*time.Millisecond) {
		t.Fatal("request kedua harus lolos")
	}
	if l.Allow("k", 2, 40*time.Millisecond) {
		t.Fatal("request ketiga harus ditolak")
	}

	// Key lain tidak terpengaruh.
	if !l.Allow("lain", 2, time.Minute) {
		t.Fatal("key lain harus lolos")
	}

	time.Sleep(60 * time.Millisecond)
	if !l.Allow("k", 2, time.Minute) {
		t.Fatal("setelah window lewat harus lolos lagi")
	}
}

func TestClientIPTabel(t *testing.T) {
	cases := []struct {
		name    string
		headers map[string]string
		want    string
	}{
		{"xff entri terakhir (append proxy)", map[string]string{"X-Forwarded-For": "1.2.3.4, 5.6.7.8"}, "5.6.7.8"},
		{"xff spasi", map[string]string{"X-Forwarded-For": "  10.0.0.1 "}, "10.0.0.1"},
		{"xff sampah di akhir dilewati", map[string]string{"X-Forwarded-For": "1.2.3.4, bukan-ip"}, "1.2.3.4"},
		{"xff sampah semua -> peer tepercaya", map[string]string{"X-Forwarded-For": "bukan-ip!"}, "192.0.2.1"},
		{"ipv6", map[string]string{"X-Forwarded-For": "2001:db8::1"}, "2001:db8::1"},
		{"tanpa header pakai remote", map[string]string{}, "192.0.2.1"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, "/", nil)
			for k, v := range tc.headers {
				req.Header.Set(k, v)
			}
			// Peer httptest default 192.0.2.1 — nyatakan sebagai proxy tepercaya.
			got := NewWithTrusted([]string{"192.0.2.0/24"}).ClientIP(req)
			defer New().Close()
			if got != tc.want {
				t.Errorf("ClientIP = %q, want %q", got, tc.want)
			}
		})
	}
}

func TestClientIPTanpaTrustedProxyMengabaikanXFF(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.Header.Set("X-Forwarded-For", "1.2.3.4")
	limiter := NewWithTrusted(nil)
	defer limiter.Close()
	if got := limiter.ClientIP(req); got != "192.0.2.1" {
		t.Errorf("tanpa trusted proxy, XFF harus diabaikan -> RemoteAddr, dapat %q", got)
	}
}

func TestTrustedProxyPrefixMappedDinormalisasi(t *testing.T) {
	// CIDR bentuk IPv4-mapped harus cocok dengan peer IPv4 (setelah Unmap).
	limiter := NewWithTrusted([]string{"::ffff:192.0.2.0/120"})
	defer limiter.Close()
	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.RemoteAddr = "[::ffff:192.0.2.1]:1234"
	req.Header.Set("X-Forwarded-For", "203.0.113.9")
	if got := limiter.ClientIP(req); got != "203.0.113.9" {
		t.Errorf("prefix mapped harus match peer mapped -> XFF dipakai, dapat %q", got)
	}
}
