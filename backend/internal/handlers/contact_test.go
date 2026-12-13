package handlers

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"ekiportfolio/backend/internal/config"
)

func contactBody(name, email, message string) []byte {
	b, _ := json.Marshal(map[string]string{"name": name, "email": email, "message": message})
	return b
}

func web3Mock(t *testing.T, success bool, status int, seen map[string]any) *httptest.Server {
	t.Helper()
	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		if seen != nil {
			_ = json.Unmarshal(body, &seen)
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(status)
		ok := "false"
		if success {
			ok = "true"
		}
		_, _ = w.Write([]byte(`{"success":` + ok + `}`))
	}))
}

func TestContactSuksesDanPayloadKeWeb3Forms(t *testing.T) {
	seen := map[string]any{}
	mock := web3Mock(t, true, 200, seen)
	defer mock.Close()

	srv := newTestServer(t, config.Config{Web3FormsAccessKey: "kunci-uji"})
	srv.web3FormsURL = mock.URL + "/submit"

	rec := do(t, srv, http.MethodPost, "/api/contact",
		contactBody(" Budi ", "  BUDI@Example.COM ", " halo "),
		map[string]string{"Content-Type": "application/json", "X-Forwarded-For": "1.1.1.1"})

	if rec.Code != 200 {
		t.Fatalf("status harus 200, dapat %d body=%s", rec.Code, rec.Body.String())
	}
	if got := decodeJSON[map[string]any](t, rec); got["success"] != true {
		t.Errorf("harus success=true, dapat %v", got)
	}
	if cc := rec.Header().Get("Cache-Control"); cc != "no-store" {
		t.Errorf("Cache-Control harus no-store, dapat %q", cc)
	}
	// Payload ke upstream: trim + email lowercase + subject tersusun.
	if seen["access_key"] != "kunci-uji" || seen["name"] != "Budi" ||
		seen["email"] != "budi@example.com" || seen["message"] != "halo" ||
		seen["subject"] != "Portfolio Contact from Budi" {
		t.Errorf("payload upstream salah: %v", seen)
	}
}

func TestContactTabelValidasi(t *testing.T) {
	cases := []struct {
		name    string
		headers map[string]string
		body    []byte
		want    int
	}{
		{
			"content-type salah",
			map[string]string{"Content-Type": "text/plain"},
			contactBody("A", "a@b.co", "halo"), http.StatusUnsupportedMediaType,
		},
		{
			"body bukan json",
			map[string]string{"Content-Type": "application/json"},
			[]byte("bukan-json"), http.StatusBadRequest,
		},
		{
			"body array",
			map[string]string{"Content-Type": "application/json"},
			[]byte(`[1,2]`), http.StatusBadRequest,
		},
		{
			"field hilang",
			map[string]string{"Content-Type": "application/json"},
			contactBody("", "a@b.co", "halo"), http.StatusBadRequest,
		},
		{
			"pesan kepanjangan",
			map[string]string{"Content-Type": "application/json"},
			contactBody("A", "a@b.co", strings.Repeat("x", 5001)), http.StatusBadRequest,
		},
		{
			"nama ada newline",
			map[string]string{"Content-Type": "application/json; charset=utf-8"},
			contactBody("Budi\nBcc: x@y.z", "a@b.co", "halo"), http.StatusBadRequest,
		},
		{
			"email rusak",
			map[string]string{"Content-Type": "application/json"},
			contactBody("A", "bukan-email", "halo"), http.StatusBadRequest,
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			mock := web3Mock(t, true, 200, nil)
			defer mock.Close()
			srv := newTestServer(t, config.Config{Web3FormsAccessKey: "k"})
			srv.web3FormsURL = mock.URL
			rec := do(t, srv, http.MethodPost, "/api/contact", tc.body, tc.headers)
			if rec.Code != tc.want {
				t.Errorf("status = %d, want %d (body %s)", rec.Code, tc.want, rec.Body.String())
			}
		})
	}
}

func TestContactBodyTerlaluBesar(t *testing.T) {
	mock := web3Mock(t, true, 200, nil)
	defer mock.Close()
	srv := newTestServer(t, config.Config{Web3FormsAccessKey: "k"})
	srv.web3FormsURL = mock.URL

	big := contactBody("A", "a@b.co", strings.Repeat("x", 20000))
	rec := do(t, srv, http.MethodPost, "/api/contact", big,
		map[string]string{"Content-Type": "application/json"})
	if rec.Code != http.StatusRequestEntityTooLarge {
		t.Errorf("harus 413, dapat %d", rec.Code)
	}
}

func TestContactTanpaAccessKey503DanUpstreamGagal502(t *testing.T) {
	// Tanpa key → 503 sebelum memanggil upstream.
	srv := newTestServer(t, config.Config{})
	rec := do(t, srv, http.MethodPost, "/api/contact",
		contactBody("A", "a@b.co", "halo"), map[string]string{"Content-Type": "application/json"})
	if rec.Code != http.StatusServiceUnavailable {
		t.Errorf("tanpa key harus 503, dapat %d", rec.Code)
	}

	// Upstream success=false → 502.
	mock := web3Mock(t, false, 200, nil)
	defer mock.Close()
	srv2 := newTestServer(t, config.Config{Web3FormsAccessKey: "k"})
	srv2.web3FormsURL = mock.URL
	rec2 := do(t, srv2, http.MethodPost, "/api/contact",
		contactBody("A", "a@b.co", "halo"), map[string]string{"Content-Type": "application/json"})
	if rec2.Code != http.StatusBadGateway {
		t.Errorf("upstream gagal harus 502, dapat %d", rec2.Code)
	}
}

func TestContactRateLimitTigaPerIP(t *testing.T) {
	mock := web3Mock(t, true, 200, nil)
	defer mock.Close()
	srv := newTestServer(t, config.Config{Web3FormsAccessKey: "k"})
	srv.web3FormsURL = mock.URL

	headers := map[string]string{"Content-Type": "application/json", "X-Forwarded-For": "2.2.2.2"}
	for i := 1; i <= 3; i++ {
		rec := do(t, srv, http.MethodPost, "/api/contact", contactBody("A", "a@b.co", "halo"), headers)
		if rec.Code != 200 {
			t.Fatalf("request %d harus 200, dapat %d", i, rec.Code)
		}
	}
	rec := do(t, srv, http.MethodPost, "/api/contact", contactBody("A", "a@b.co", "halo"), headers)
	if rec.Code != http.StatusTooManyRequests {
		t.Errorf("request ke-4 harus 429, dapat %d", rec.Code)
	}
}
