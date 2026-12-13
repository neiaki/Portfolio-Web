package supabase

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"ekiportfolio/backend/internal/config"
)

func testClient(url string) *Client {
	cfg := config.Config{SupabaseURL: url, SupabaseAnonKey: "anon", SupabaseServiceRoleKey: "svc"}
	return New(cfg, nil)
}

func TestParseRPCNumber(t *testing.T) {
	cases := map[string]int64{
		`42`:     42,
		`"42"`:   42,
		`42.9`:   42,
		"  7\n":  7,
		`123456`: 123456,
	}
	for raw, want := range cases {
		got, err := parseRPCNumber([]byte(raw))
		if err != nil || got != want {
			t.Errorf("parseRPCNumber(%q) = %d, %v; want %d", raw, got, err, want)
		}
	}
	if _, err := parseRPCNumber([]byte(`bukan-angka`)); err == nil {
		t.Error("input sampah harus error")
	}
}

func TestIncrementViewsPakaiServiceRoleDanBodyBenar(t *testing.T) {
	var sawAuth, sawKey string
	var payload map[string]any
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		sawAuth = r.Header.Get("Authorization")
		sawKey = r.Header.Get("apikey")
		if r.URL.Path != "/rest/v1/rpc/increment_post_views" {
			http.NotFound(w, r)
			return
		}
		_ = json.NewDecoder(r.Body).Decode(&payload)
		_, _ = w.Write([]byte(`17`))
	}))
	defer mock.Close()

	n, err := testClient(mock.URL).IncrementViews(context.Background(), "artikel-uji")
	if err != nil {
		t.Fatal(err)
	}
	if n != 17 || sawAuth != "Bearer svc" || sawKey != "svc" {
		t.Errorf("salah: n=%d auth=%q key=%q", n, sawAuth, sawKey)
	}
	if payload["post_slug"] != "artikel-uji" {
		t.Errorf("body RPC salah: %v", payload)
	}
}

func TestCacheGetSetRoundTrip(t *testing.T) {
	store := map[string]json.RawMessage{}
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("apikey") != "svc" {
			http.Error(w, "harus service role", 401)
			return
		}
		switch r.Method {
		case http.MethodPost:
			var row struct {
				Key  string          `json:"key"`
				Data json.RawMessage `json:"data"`
			}
			_ = json.NewDecoder(r.Body).Decode(&row)
			if !strings.Contains(r.URL.RawQuery, "on_conflict=key") {
				http.Error(w, "on_conflict hilang", 400)
				return
			}
			store[row.Key] = row.Data
			w.WriteHeader(201)
		case http.MethodGet:
			key := strings.TrimPrefix(r.URL.Query().Get("key"), "eq.")
			data, ok := store[key]
			if !ok {
				_, _ = w.Write([]byte(`[]`))
				return
			}
			exp := time.Now().Add(time.Hour).UTC().Format(time.RFC3339Nano)
			_, _ = w.Write([]byte(`[{"data":` + string(data) + `,"expires_at":"` + exp + `"}]`))
		}
	}))
	defer mock.Close()

	c := testClient(mock.URL)
	ctx := context.Background()

	if _, _, ok, err := c.CacheGet(ctx, "belum-ada"); err != nil || ok {
		t.Fatalf("key kosong harus miss tanpa error: ok=%v err=%v", ok, err)
	}
	if err := c.CacheSet(ctx, "k1", []byte(`{"a":1}`), time.Now().Add(time.Hour)); err != nil {
		t.Fatal(err)
	}
	data, exp, ok, err := c.CacheGet(ctx, "k1")
	if err != nil || !ok || string(data) != `{"a":1}` || !exp.After(time.Now()) {
		t.Errorf("roundtrip gagal: %s ok=%v exp=%v err=%v", data, ok, exp, err)
	}
}

func TestQueryProjectsMengirimOrderDanAnonKey(t *testing.T) {
	var sawQuery, sawKey string
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		sawQuery = r.URL.RawQuery
		sawKey = r.Header.Get("apikey")
		_, _ = w.Write([]byte(`[]`))
	}))
	defer mock.Close()

	rows, err := testClient(mock.URL).Projects(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if rows == nil || len(rows) != 0 {
		t.Errorf("harus slice kosong non-nil, dapat %#v", rows)
	}
	if sawKey != "anon" || !strings.Contains(sawQuery, "created_at") {
		t.Errorf("query salah: key=%q query=%s", sawKey, sawQuery)
	}
}

func TestWrapperQueriesMengirimParameterBenar(t *testing.T) {
	var sawProfile, sawSlug, sawCerts, sawViews string
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch r.URL.Path {
		case "/rest/v1/profile":
			sawProfile = r.URL.RawQuery
			_, _ = w.Write([]byte(`[{"id":"1","username":"neki"}]`))
		case "/rest/v1/projects":
			sawSlug = r.URL.RawQuery
			_, _ = w.Write([]byte(`[{"id":"2","slug":"abc"}]`))
		case "/rest/v1/certificates":
			sawCerts = r.URL.RawQuery
			_, _ = w.Write([]byte(`[{"id":"3"}]`))
		case "/rest/v1/post_views":
			sawViews = r.URL.RawQuery
			_, _ = w.Write([]byte(`[{"views":9}]`))
		default:
			http.NotFound(w, r)
		}
	}))
	defer mock.Close()

	c := testClient(mock.URL)
	ctx := context.Background()

	if _, found, err := c.Profile(ctx); err != nil || !found {
		t.Fatalf("Profile gagal: %v found=%v", err, found)
	}
	if !strings.Contains(sawProfile, "updated_at.desc") {
		t.Errorf("Profile harus order updated_at.desc: %s", sawProfile)
	}
	if _, found, err := c.ProjectBySlug(ctx, "abc"); err != nil || !found {
		t.Fatalf("ProjectBySlug gagal: %v found=%v", err, found)
	}
	if !strings.Contains(sawSlug, "slug=eq.abc") {
		t.Errorf("ProjectBySlug harus slug=eq.abc: %s", sawSlug)
	}
	if _, err := c.Certificates(ctx); err != nil {
		t.Fatalf("Certificates gagal: %v", err)
	}
	if !strings.Contains(sawCerts, "issued_date.desc") {
		t.Errorf("Certificates harus order issued_date.desc: %s", sawCerts)
	}
	v, found, err := c.PostViews(ctx, "artikel-uji")
	if err != nil || !found || v != 9 {
		t.Fatalf("PostViews salah: v=%d found=%v err=%v", v, found, err)
	}
	if !strings.Contains(sawViews, "slug=eq.artikel-uji") {
		t.Errorf("PostViews harus slug=eq.: %s", sawViews)
	}
}
