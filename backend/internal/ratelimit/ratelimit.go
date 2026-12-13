// Package ratelimit meniru lib/rate-limit.ts: fixed-window counter
// in-memory per key, dengan purge berkala agar memori tidak tumbuh
// tanpa batas saat banyak IP unik datang (mis. traffic spike / scan).
package ratelimit

import (
	"net"
	"net/http"
	"regexp"
	"strings"
	"sync"
	"time"
)

type entry struct {
	count int
	reset time.Time
}

// Limiter menyimpan counter rate-limit. Aman dipakai bersamaan (goroutine-safe).
type Limiter struct {
	mu    sync.Mutex
	store map[string]*entry
	done  chan struct{}
}

// New membuat limiter dan menjalankan goroutine purge tiap 5 menit.
func New() *Limiter {
	l := &Limiter{
		store: make(map[string]*entry),
		done:  make(chan struct{}),
	}
	go func() {
		ticker := time.NewTicker(5 * time.Minute)
		defer ticker.Stop()
		for {
			select {
			case <-l.done:
				return
			case now := <-ticker.C:
				l.mu.Lock()
				for k, e := range l.store {
					if now.After(e.reset) {
						delete(l.store, k)
					}
				}
				l.mu.Unlock()
			}
		}
	}()
	return l
}

// Close menghentikan goroutine purge.
func (l *Limiter) Close() {
	select {
	case <-l.done:
	default:
		close(l.done)
	}
}

// Allow mencatat satu percobaan dan melaporkan apakah masih diizinkan.
// Semantik sama persis dengan versi TS: request pertama dalam window
// selalu lolos dan mengisi count=1.
func (l *Limiter) Allow(key string, limit int, window time.Duration) bool {
	now := time.Now()
	l.mu.Lock()
	defer l.mu.Unlock()

	e, ok := l.store[key]
	if !ok || now.After(e.reset) {
		l.store[key] = &entry{count: 1, reset: now.Add(window)}
		return true
	}
	if e.count >= limit {
		return false
	}
	e.count++
	return true
}

// IP_RE sama dengan versi TS: hanya terima nilai berbentuk IP (IPv4/IPv6).
// Mencegah key rate-limit dipenuhi string sembarang dari header palsu.
var ipRe = regexp.MustCompile(`^[0-9a-fA-F:.]{3,45}$`)

// ClientIP mengekstrak IP klien dari header proxy, dengan validasi ketat.
// Catatan: X-Forwarded-For tetap bisa dipalsukan tanpa proxy tepercaya yang
// menimpanya; saat di VPS, andalkan reverse proxy (Coolify/Caddy/Nginx)
// yang menormalisasi header ini — sama seperti catatan di versi TS.
func ClientIP(r *http.Request) string {
	if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
		first := strings.TrimSpace(strings.Split(xff, ",")[0])
		if ipRe.MatchString(first) {
			return first
		}
	}
	if real := strings.TrimSpace(r.Header.Get("X-Real-IP")); real != "" && ipRe.MatchString(real) {
		return real
	}
	// Fallback: alamat TCP langsung (RemoteAddr).
	if host, _, err := net.SplitHostPort(r.RemoteAddr); err == nil && ipRe.MatchString(host) {
		return host
	}
	if ipRe.MatchString(r.RemoteAddr) {
		return r.RemoteAddr
	}
	return "unknown"
}
