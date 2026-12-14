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
	"fmt"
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

// call adalah pengisian cache yang sedang berjalan untuk satu key
// (singleflight): request lain dengan key sama menunggu hasil ini
// alih-alih menembak upstream masing-masing (cache stampede).
type call struct {
	done chan struct{}
	data []byte
	err  error
}

// Cache adalah cache in-memory dengan lapisan persisten opsional.
type Cache struct {
	mu        sync.Mutex
	store     map[string]entry
	inflight  map[string]*call
	persisten PersistentStore // boleh nil → hanya in-memory
}

// New membuat cache. Beri nil bila service role Supabase tidak tersedia.
func New(persisten PersistentStore) *Cache {
	return &Cache{
		store:     make(map[string]entry),
		inflight:  make(map[string]*call),
		persisten: persisten,
	}
}

func copyBytes(b []byte) []byte {
	if b == nil {
		return nil
	}
	out := make([]byte, len(b))
	copy(out, b)
	return out
}

// Get mengambil data dari cache. Mengembalikan (nil, false) bila miss/kedaluwarsa.
// Byte yang dikembalikan adalah salinan — pemanggil boleh memutasinya dengan aman.
func (c *Cache) Get(ctx context.Context, key string) ([]byte, bool) {
	now := time.Now()

	c.mu.Lock()
	if e, ok := c.store[key]; ok {
		if now.Before(e.expiresAt) {
			data := copyBytes(e.data)
			c.mu.Unlock()
			return data, true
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
	return copyBytes(data), true
}

// GetMemory membaca HANYA in-memory cache (tanpa query DB persisten).
// Untuk penanda neg-cache yang memang hanya pernah ditulis via SetMemory —
// memakai Get biasa akan membayar satu query api_cache ekstra per request
// pada setiap memory-miss, padahal penanda itu tidak akan pernah ada di DB.
func (c *Cache) GetMemory(key string) ([]byte, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.memoryEntryLocked(key)
}

// SetMemory menyimpan ke in-memory saja (dipakai juga setelah hit dari DB).
func (c *Cache) SetMemory(key string, data []byte, ttl time.Duration) {
	c.mu.Lock()
	c.store[key] = entry{data: copyBytes(data), expiresAt: time.Now().Add(ttl)}
	c.mu.Unlock()
}

// Set menyimpan ke memory secara sinkron, lalu menulis ke tabel api_cache
// secara ASINKRON dengan context terlepas — latensi tulis PostgREST tidak
// lagi menahan respons, dan disconnect klien tidak membatalkannya.
func (c *Cache) Set(ctx context.Context, key string, data []byte, ttl time.Duration) {
	expiresAt := time.Now().Add(ttl)
	c.SetMemory(key, data, ttl)

	if c.persisten == nil {
		return
	}
	go func() {
		bg, cancel := context.WithTimeout(context.WithoutCancel(ctx), 15*time.Second)
		defer cancel()
		_ = c.persisten.CacheSet(bg, key, data, expiresAt)
	}()
}

// Fetch mengembalikan data cache bila ada, atau menjalankan fn, menyimpan
// hasilnya, lalu mengembalikan hasil fn. Bila fn error, tidak ada yang
// disimpan — sehingga request berikutnya mencoba lagi (menghindari
// "meracuni" cache dengan respons error, meniru perilaku Data Cache Next.js).
//
// Pengisian berjalan dengan singleflight per key: request konkuren dengan
// key sama menunggu satu hasil yang sama. fn menerima context yang
// TERLEPAS dari request pemicu pertama (WithoutCancel + timeout 2 menit),
// sehingga satu klien yang disconnect tidak menggagalkan pengisian untuk
// semua orang; follower yang context-nya batal berhenti menunggu saja.
func (c *Cache) Fetch(ctx context.Context, key string, ttl time.Duration, fn func(context.Context) ([]byte, error)) ([]byte, error) {
	if data, ok := c.Get(ctx, key); ok {
		return data, nil
	}

	c.mu.Lock()
	if existing, ok := c.inflight[key]; ok {
		c.mu.Unlock()
		select {
		case <-existing.done:
			return copyBytes(existing.data), existing.err
		case <-ctx.Done():
			return nil, ctx.Err()
		}
	}
	// Cek ulang memory di bawah lock: leader sebelumnya mungkin baru saja
	// selesai mengisi antara Get kita dan lock ini (cegah hitungan ganda).
	if mem, nowHit := c.memoryEntryLocked(key); nowHit {
		c.mu.Unlock()
		return mem, nil
	}
	leader := &call{done: make(chan struct{})}
	c.inflight[key] = leader
	c.mu.Unlock()

	var data []byte
	var err error
	// Defer cleanup SELALU berjalan — termasuk saat fn panic — supaya key
	// tidak pernah teracuni entri inflight yatim yang menggantung selamanya.
	// Panic diteruskan ke pemanggil (middleware recover yang menangani),
	// follower menerima err-nya lewat call.
	defer func() {
		r := recover()
		if r != nil {
			err = fmt.Errorf("cache fill panic: %v", r)
			data = nil
		}
		c.mu.Lock()
		leader.data = data
		leader.err = err
		delete(c.inflight, key)
		c.mu.Unlock()
		close(leader.done)
		if r != nil {
			panic(r)
		}
	}()

	detached, cancel := context.WithTimeout(context.WithoutCancel(ctx), 2*time.Minute)
	data, err = fn(detached)
	cancel()
	if err == nil {
		c.Set(detached, key, data, ttl)
	}
	return copyBytes(data), err
}

// memoryEntryLocked membaca memory cache saja (tanpa DB). Dipakai untuk
// recheck di bawah lock pada Fetch. Caller wajib memegang c.mu.
func (c *Cache) memoryEntryLocked(key string) ([]byte, bool) {
	e, ok := c.store[key]
	if !ok {
		return nil, false
	}
	if !time.Now().Before(e.expiresAt) {
		delete(c.store, key)
		return nil, false
	}
	return copyBytes(e.data), true
}
