// Package cache meniru lib/api-cache.ts versi TypeScript:
// cache dua lapis — in-memory (Map) di proses Go, lalu tabel `api_cache`
// di Supabase (hanya bila service role tersedia; tabel itu server-only
// sejak migration 004).
//
// Nilai yang disimpan adalah JSON mentah ([]byte) apa adanya, supaya
// handler bisa langsung menulis byte yang sama ke response tanpa
// marshal ulang.
package cache

import (
	"context"
	"sync"
	"time"
)

// PersistentStore adalah kontrak tabel api_cache di Supabase.
// Diimplementasikan oleh internal/supabase.Client.
type PersistentStore interface {
	CacheGet(ctx context.Context, key string) (data []byte, expiresAt time.Time, ok bool, err error)
	CacheSet(ctx context.Context, key string, data []byte, expiresAt time.Time) error
}

type entry struct {
	data      []byte
	expiresAt time.Time
}

// Cache adalah cache in-memory dengan lapisan persisten opsional.
type Cache struct {
	mu        sync.Mutex
	store     map[string]entry
	persisten PersistentStore // boleh nil → hanya in-memory
}

// New membuat cache. Beri nil bila service role Supabase tidak tersedia.
func New(persisten PersistentStore) *Cache {
	return &Cache{
		store:     make(map[string]entry),
		persisten: persisten,
	}
}

// Get mengambil data dari cache. Mengembalikan (nil, false) bila miss/kedaluwarsa.
func (c *Cache) Get(ctx context.Context, key string) ([]byte, bool) {
	now := time.Now()

	c.mu.Lock()
	if e, ok := c.store[key]; ok {
		if now.Before(e.expiresAt) {
			c.mu.Unlock()
			return e.data, true
		}
		delete(c.store, key)
	}
	c.mu.Unlock()

	if c.persisten == nil {
		return nil, false
	}

	// Baca tabel api_cache lewat service role, lalu hangatkan memory cache.
	data, expiresAt, ok, err := c.persisten.CacheGet(ctx, key)
	if err != nil || !ok || !now.Before(expiresAt) {
		return nil, false
	}
	c.SetMemory(key, data, time.Until(expiresAt))
	return data, true
}

// SetMemory menyimpan ke in-memory saja (dipakai juga setelah hit dari DB).
func (c *Cache) SetMemory(key string, data []byte, ttl time.Duration) {
	c.mu.Lock()
	c.store[key] = entry{data: data, expiresAt: time.Now().Add(ttl)}
	c.mu.Unlock()
}

// Set menyimpan ke memory + (bila ada) ke tabel api_cache. Kegagalan tulis
// ke Supabase ditelan diam-diam — sama seperti versi TS, memory cache
// tetap bekerja.
func (c *Cache) Set(ctx context.Context, key string, data []byte, ttl time.Duration) {
	expiresAt := time.Now().Add(ttl)
	c.SetMemory(key, data, ttl)

	if c.persisten == nil {
		return
	}
	_ = c.persisten.CacheSet(ctx, key, data, expiresAt)
}

// Fetch mengembalikan data cache bila ada, atau menjalankan fn, menyimpan
// hasilnya, lalu mengembalikan hasil fn. Bila fn error, tidak ada yang
// disimpan — sehingga request berikutnya mencoba lagi (menghindari
// "meracuni" cache dengan respons error, meniru perilaku Data Cache Next.js).
func (c *Cache) Fetch(ctx context.Context, key string, ttl time.Duration, fn func() ([]byte, error)) ([]byte, error) {
	if data, ok := c.Get(ctx, key); ok {
		return data, nil
	}
	data, err := fn()
	if err != nil {
		return nil, err
	}
	c.Set(ctx, key, data, ttl)
	return data, nil
}
