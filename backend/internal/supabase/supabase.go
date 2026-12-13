// Package supabase adalah klien PostgREST yang sangat tipis.
//
// Supabase-js di versi TypeScript pada dasarnya memanggil endpoint yang
// sama (GET /rest/v1/<tabel>, POST /rest/v1/rpc/<fungsi>), jadi klien ini
// mereplikasi persis itu dengan net/http bawaan Go — tanpa SDK tambahan.
//
// Aturan key:
//   - anon key  → baca publik (profile, projects, certificates, post_views)
//   - service role → tulis api_cache + RPC increment_post_views
//     (sejak migration 004 RPC itu dicabut dari anon)
package supabase

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"ekiportfolio/backend/internal/config"
)

// Client adalah klien PostgREST untuk satu project Supabase.
type Client struct {
	baseURL string
	anonKey string
	svcKey  string
	http    *http.Client
}

// New membuat klien dari config. Bila Supabase belum dikonfigurasi,
// klien tetap dibuat tetapi pemanggil harus mengecek Configured() dulu.
func New(cfg config.Config, httpClient *http.Client) *Client {
	if httpClient == nil {
		httpClient = &http.Client{Timeout: 20 * time.Second}
	}
	return &Client{
		baseURL: strings.TrimRight(cfg.SupabaseURL, "/"),
		anonKey: cfg.SupabaseAnonKey,
		svcKey:  cfg.SupabaseServiceRoleKey,
		http:    httpClient,
	}
}

// Configured: URL + anon key terisi nyata (bukan placeholder).
func (c *Client) Configured() bool {
	return c.baseURL != "" && c.anonKey != "" && c.baseURL != "https://placeholder.supabase.co"
}

// AdminConfigured: service role tersedia.
func (c *Client) AdminConfigured() bool {
	return c.Configured() && c.svcKey != ""
}

// do menjalankan satu request PostgREST dan mengembalikan body mentah.
// key kosong → error, supaya tidak pernah mengirim request tanpa auth.
func (c *Client) do(ctx context.Context, method, path string, query url.Values, key string, body []byte) ([]byte, error) {
	if key == "" {
		return nil, fmt.Errorf("supabase: API key kosong untuk %s %s", method, path)
	}
	u := c.baseURL + path
	if len(query) > 0 {
		u += "?" + query.Encode()
	}

	var reader io.Reader
	if body != nil {
		reader = bytes.NewReader(body)
	}
	req, err := http.NewRequestWithContext(ctx, method, u, reader)
	if err != nil {
		return nil, err
	}
	req.Header.Set("apikey", key)
	req.Header.Set("Authorization", "Bearer "+key)
	req.Header.Set("Accept", "application/json")
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}

	resp, err := c.http.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	// Batasi ukuran respons agar tidak membaca tak terbatas dari upstream.
	out, err := io.ReadAll(io.LimitReader(resp.Body, 10<<20))
	if err != nil {
		return nil, err
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return nil, fmt.Errorf("supabase: %s %s → HTTP %d", method, path, resp.StatusCode)
	}
	return out, nil
}

// QueryTable menjalankan GET /rest/v1/<table>?<query> dengan anon key
// dan mengembalikan JSON mentah (biasanya array baris).
func (c *Client) QueryTable(ctx context.Context, table string, query url.Values) ([]byte, error) {
	return c.do(ctx, http.MethodGet, "/rest/v1/"+table, query, c.anonKey, nil)
}

// firstRow menjalankan query limit=1 dan mengembalikan baris pertama
// sebagai JSON mentah. found=false bila hasil kosong.
func (c *Client) firstRow(ctx context.Context, table string, query url.Values) (json.RawMessage, bool, error) {
	raw, err := c.QueryTable(ctx, table, query)
	if err != nil {
		return nil, false, err
	}
	var rows []json.RawMessage
	if err := json.Unmarshal(raw, &rows); err != nil {
		return nil, false, err
	}
	if len(rows) == 0 {
		return nil, false, nil
	}
	return rows[0], true, nil
}

// Profile mengambil baris pertama tabel profile.
func (c *Client) Profile(ctx context.Context) (json.RawMessage, bool, error) {
	q := url.Values{}
	q.Set("select", "*")
	q.Set("order", "updated_at.desc")
	q.Set("limit", "1")
	return c.firstRow(ctx, "profile", q)
}

// Projects mengambil semua project, terbaru dulu.
func (c *Client) Projects(ctx context.Context) ([]json.RawMessage, error) {
	q := url.Values{}
	q.Set("select", "*")
	q.Set("order", "created_at.desc")
	raw, err := c.QueryTable(ctx, "projects", q)
	if err != nil {
		return nil, err
	}
	var rows []json.RawMessage
	if err := json.Unmarshal(raw, &rows); err != nil {
		return nil, err
	}
	if rows == nil {
		rows = []json.RawMessage{}
	}
	return rows, nil
}

// ProjectBySlug mengambil satu project berdasarkan slug.
func (c *Client) ProjectBySlug(ctx context.Context, slug string) (json.RawMessage, bool, error) {
	q := url.Values{}
	q.Set("select", "*")
	q.Set("slug", "eq."+slug)
	q.Set("limit", "1")
	return c.firstRow(ctx, "projects", q)
}

// Certificates mengambil semua sertifikat, tanggal terbit terbaru dulu.
func (c *Client) Certificates(ctx context.Context) ([]json.RawMessage, error) {
	q := url.Values{}
	q.Set("select", "*")
	q.Set("order", "issued_date.desc")
	raw, err := c.QueryTable(ctx, "certificates", q)
	if err != nil {
		return nil, err
	}
	var rows []json.RawMessage
	if err := json.Unmarshal(raw, &rows); err != nil {
		return nil, err
	}
	if rows == nil {
		rows = []json.RawMessage{}
	}
	return rows, nil
}

// PostViews membaca jumlah view untuk satu slug.
func (c *Client) PostViews(ctx context.Context, slug string) (int64, bool, error) {
	q := url.Values{}
	q.Set("select", "views")
	q.Set("slug", "eq."+slug)
	q.Set("limit", "1")
	raw, err := c.QueryTable(ctx, "post_views", q)
	if err != nil {
		return 0, false, err
	}
	var rows []struct {
		Views int64 `json:"views"`
	}
	if err := json.Unmarshal(raw, &rows); err != nil {
		return 0, false, err
	}
	if len(rows) == 0 {
		return 0, false, nil
	}
	return rows[0].Views, true, nil
}

// IncrementViews memanggil RPC increment_post_views memakai service role.
// Mengembalikan nilai view terbaru (bigint dari Postgres).
func (c *Client) IncrementViews(ctx context.Context, slug string) (int64, error) {
	body, _ := json.Marshal(map[string]string{"post_slug": slug})
	raw, err := c.do(ctx, http.MethodPost, "/rest/v1/rpc/increment_post_views", nil, c.svcKey, body)
	if err != nil {
		return 0, err
	}
	return parseRPCNumber(raw)
}

// parseRPCNumber mengurai respons RPC yang bisa berupa angka polos,
// string angka, atau float — semuanya ditoleransi.
func parseRPCNumber(raw []byte) (int64, error) {
	s := strings.TrimSpace(string(raw))
	// Bentuk string JSON: "123"
	if len(s) >= 2 && s[0] == '"' {
		var str string
		if err := json.Unmarshal(raw, &str); err == nil {
			s = str
		}
	}
	if n, err := strconv.ParseInt(s, 10, 64); err == nil {
		return n, nil
	}
	if f, err := strconv.ParseFloat(s, 64); err == nil {
		return int64(f), nil
	}
	return 0, fmt.Errorf("supabase: respons RPC tidak dikenal: %s", truncate(s, 60))
}

func truncate(s string, n int) string {
	if len(s) > n {
		return s[:n]
	}
	return s
}

// ---- Lapisan persisten untuk internal/cache (tabel api_cache) ----

// CacheGet membaca satu entri api_cache memakai service role.
func (c *Client) CacheGet(ctx context.Context, key string) ([]byte, time.Time, bool, error) {
	q := url.Values{}
	q.Set("select", "data,expires_at")
	q.Set("key", "eq."+key)
	q.Set("limit", "1")

	u := c.baseURL + "/rest/v1/api_cache?" + q.Encode()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, u, nil)
	if err != nil {
		return nil, time.Time{}, false, err
	}
	req.Header.Set("apikey", c.svcKey)
	req.Header.Set("Authorization", "Bearer "+c.svcKey)
	req.Header.Set("Accept", "application/json")

	resp, err := c.http.Do(req)
	if err != nil {
		return nil, time.Time{}, false, err
	}
	defer resp.Body.Close()
	raw, err := io.ReadAll(io.LimitReader(resp.Body, 10<<20))
	if err != nil {
		return nil, time.Time{}, false, err
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return nil, time.Time{}, false, fmt.Errorf("supabase api_cache read: HTTP %d", resp.StatusCode)
	}

	var rows []struct {
		Data      json.RawMessage `json:"data"`
		ExpiresAt string          `json:"expires_at"`
	}
	if err := json.Unmarshal(raw, &rows); err != nil {
		return nil, time.Time{}, false, err
	}
	if len(rows) == 0 {
		return nil, time.Time{}, false, nil
	}
	expiresAt, err := time.Parse(time.RFC3339Nano, rows[0].ExpiresAt)
	if err != nil {
		return nil, time.Time{}, false, err
	}
	return rows[0].Data, expiresAt, true, nil
}

// CacheSet melakukan upsert ke api_cache (onConflict=key), meniru
// supabase-js .upsert(..., { onConflict: "key" }) di versi TS.
func (c *Client) CacheSet(ctx context.Context, key string, data []byte, expiresAt time.Time) error {
	payload, err := json.Marshal(map[string]any{
		"key":        key,
		"data":       json.RawMessage(data),
		"expires_at": expiresAt.UTC().Format(time.RFC3339Nano),
	})
	if err != nil {
		return err
	}
	q := url.Values{}
	q.Set("on_conflict", "key")
	u := c.baseURL + "/rest/v1/api_cache?" + q.Encode()
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, u, bytes.NewReader(payload))
	if err != nil {
		return err
	}
	req.Header.Set("apikey", c.svcKey)
	req.Header.Set("Authorization", "Bearer "+c.svcKey)
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Prefer", "resolution=merge-duplicates,return=minimal")

	resp, err := c.http.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 1<<20))
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("supabase api_cache write: HTTP %d", resp.StatusCode)
	}
	return nil
}
