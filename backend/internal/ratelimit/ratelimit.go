// Package ratelimit meniru lib/rate-limit.ts: fixed-window counter
// in-memory per key, dengan purge berkala agar memori tidak tumbuh
// tanpa batas saat banyak IP unik datang (mis. traffic spike / scan).
package ratelimit

import (
	"net"
	"net/http"
	"net/netip"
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
	mu      sync.Mutex
	store   map[string]*entry
	done    chan struct{}
	trusted []netip.Prefix
}

// New membuat limiter tanpa trusted proxy (XFF diabaikan).
func New() *Limiter {
	return NewWithTrusted(nil)
}

// NewWithTrusted membuat limiter dengan daftar CIDR proxy tepercaya.
// Hanya bila peer adalah proxy tepercaya, X-Forwarded-For yang dihormati.
func NewWithTrusted(cidrs []string) *Limiter {
	var trusted []netip.Prefix
	for _, c := range cidrs {
		p, err := netip.ParsePrefix(c)
		if err != nil {
			continue
		}
		// CIDR bentuk IPv4-mapped (::ffff:172.16.0.0/104) dinormalisasi ke
		// IPv4 polos (/8) supaya cocok dengan peer yang sudah di-Unmap.
		if p.Addr().Is4In6() && p.Bits() >= 96 {
			p = netip.PrefixFrom(p.Addr().Unmap(), p.Bits()-96)
		}
		trusted = append(trusted, p)
	}
	l := &Limiter{
		store:   make(map[string]*entry),
		done:    make(chan struct{}),
		trusted: trusted,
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
				// Tetap penuh: keluarkan entri yang paling cepat
				// kedaluwarsa, lalu catat key baru di bawah. Fail-open
				// (return true tanpa mencatat) membiarkan rotasi IP
				// melewati limit begitu map penuh — bypass IPv6 /64
				// yang murah dibuat penyerang.
				var oldestKey string
				var oldestReset time.Time
				found := false
				for k, ent := range l.store {
					if !found || ent.reset.Before(oldestReset) {
						oldestKey, oldestReset, found = k, ent.reset, true
					}
				}
				if found {
					delete(l.store, oldestKey)
				}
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

func (l *Limiter) isTrusted(ip netip.Addr) bool {
	for _, p := range l.trusted {
		if p.Contains(ip) {
			return true
		}
	}
	return false
}

func parseForwardedFor(xff string) []netip.Addr {
	parts := strings.Split(xff, ",")
	out := make([]netip.Addr, 0, len(parts))
	for _, part := range parts {
		if ip, err := netip.ParseAddr(strings.TrimSpace(part)); err == nil {
			out = append(out, ip.Unmap())
		}
	}
	return out
}

func parsePeerIP(r *http.Request) (netip.Addr, bool) {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		host = r.RemoteAddr
	}
	ip, err := netip.ParseAddr(host)
	if err == nil {
		ip = ip.Unmap()
	}
	return ip, err == nil
}

// ClientIP mengekstrak IP klien untuk rate-limit dengan model trusted-proxy:
//
//   - Tanpa trusted proxy terkonfigurasi, header forwarded DIABAIKAN dan
//     RemoteAddr dipakai (aman untuk ekspos langsung).
//   - Bila peer adalah proxy tepercaya, rantai XFF ditelusuri dari kanan:
//     entri pertama dari kanan yang BUKAN proxy tepercaya adalah klien.
//     Ini tahan terhadap XFF palsu di awal daftar (mode append) maupun
//     proxy overwrite.
//
// Di Docker/VPS, Next (rewrite) atau reverse proxy adalah peer-nya —
// set TRUSTED_PROXY_CIDRS berisi CIDR jaringan proxy tersebut.
func (l *Limiter) ClientIP(r *http.Request) string {
	peer, peerOK := parsePeerIP(r)
	chain := parseForwardedFor(r.Header.Get("X-Forwarded-For"))

	if len(l.trusted) == 0 {
		if peerOK {
			return peer.String()
		}
		return "unknown"
	}
	if !peerOK || !l.isTrusted(peer) {
		if peerOK {
			return peer.String()
		}
		return "unknown"
	}
	for i := len(chain) - 1; i >= 0; i-- {
		if !l.isTrusted(chain[i]) {
			return chain[i].String()
		}
	}
	if len(chain) > 0 {
		return chain[0].String()
	}
	return peer.String()
}

// ClientIP adalah wrapper tanpa trusted proxy (compat untuk pemanggil lama).
func ClientIP(r *http.Request) string {
	return (&Limiter{}).ClientIP(r)
}
