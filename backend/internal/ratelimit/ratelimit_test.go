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
		{"xff sampah lalu real", map[string]string{"X-Forwarded-For": "bukan-ip!", "X-Real-IP": "9.9.9.9"}, "9.9.9.9"},
		{"ipv6", map[string]string{"X-Forwarded-For": "2001:db8::1"}, "2001:db8::1"},
		{"tanpa header pakai remote", map[string]string{}, "192.0.2.1"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, "/", nil)
			for k, v := range tc.headers {
				req.Header.Set(k, v)
			}
			if got := ClientIP(req); got != tc.want {
				t.Errorf("ClientIP = %q, want %q", got, tc.want)
			}
		})
	}
}
