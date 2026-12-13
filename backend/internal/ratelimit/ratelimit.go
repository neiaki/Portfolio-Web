// Package ratelimit meniru lib/rate-limit.ts: fixed-window counter
// in-memory per key, dengan purge berkala agar memori tidak tumbuh
// tanpa batas saat banyak IP unik datang (mis. traffic spike / scan).
package ratelimit

import (
	"net"
	"net/http"
	"strings"
	"sync"
	"time"
)

const maxEntries = 10000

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
		if !ok && len(l.store) >= maxEntries {
			// Batas memori: buang yang kedaluwarsa; bila tetap penuh,
			// fail-open untuk key baru (jangan menumbuhkan map tanpa batas).
			for k, ent := range l.store {
				if now.After(ent.reset) {
					delete(l.store, k)
				}
			}
			if len(l.store) >= maxEntries {
				return true
			}
		}
		l.store[key] = &entry{count: 1, reset: now.Add(window)}
		return true
	}
	if e.count >= limit {
		return false
	}
	e.count++
	return true
}

// ClientIP mengekstrak IP klien untuk rate-limit.
//
// X-Forwarded-For diambil dari entri TERAKHIR yang valid: proxy yang
// menambahkan (append) XFF menaruh IP asli klien di akhir daftar, sedangkan
// entri awal bisa dipalsukan klien. Di belakang proxy yang MENIMPA XFF,
// entri terakhir tetap IP klien sebenarnya. Validasi memakai net.ParseIP
// (ketat), bukan regex bentuk.
// Catatan: tanpa daftar trusted-proxy eksplisit ini tetap heuristik —
// di VPS andalkan reverse proxy yang menormalisasi header (sama seperti
// catatan di versi TS).
func ClientIP(r *http.Request) string {
	if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
		parts := strings.Split(xff, ",")
		for i := len(parts) - 1; i >= 0; i-- {
			if ip := net.ParseIP(strings.TrimSpace(parts[i])); ip != nil {
				return ip.String()
			}
		}
	}
	if real := strings.TrimSpace(r.Header.Get("X-Real-IP")); real != "" {
		if ip := net.ParseIP(real); ip != nil {
			return ip.String()
		}
	}
	// Fallback: alamat TCP langsung (RemoteAddr).
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		host = r.RemoteAddr
	}
	if ip := net.ParseIP(host); ip != nil {
		return ip.String()
	}
	return "unknown"
}
