package cache

import (
	"context"
	"errors"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

type fakePersistent struct {
	gets atomic.Int32
	sets atomic.Int32
	mu   sync.Mutex
	data []byte
}

func (f *fakePersistent) CacheGet(_ context.Context, _ string) ([]byte, time.Time, bool, error) {
	f.gets.Add(1)
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.data == nil {
		return nil, time.Time{}, false, nil
	}
	return f.data, time.Now().Add(time.Hour), true, nil
}

func (f *fakePersistent) CacheSet(_ context.Context, _ string, data []byte, _ time.Time) error {
	f.sets.Add(1)
	f.mu.Lock()
	defer f.mu.Unlock()
	f.data = data
	return nil
}

func TestFetchMemanggilFnSekaliLaluDariMemory(t *testing.T) {
	c := New(nil)
	calls := 0
	fn := func(context.Context) ([]byte, error) {
		calls++
		return []byte(`{"ok":true}`), nil
	}
	for i := 0; i < 3; i++ {
		b, err := c.Fetch(context.Background(), "k", time.Minute, fn)
		if err != nil || string(b) != `{"ok":true}` {
			t.Fatalf("fetch ke-%d gagal: %v %s", i, err, b)
		}
	}
	if calls != 1 {
		t.Errorf("fn harus dipanggil 1 kali, dipanggil %d", calls)
	}
}

func TestFetchErrorTidakMeracuniCache(t *testing.T) {
	c := New(nil)
	if _, err := c.Fetch(context.Background(), "k", time.Minute, func(context.Context) ([]byte, error) {
		return nil, errors.New("upstream mati")
	}); err == nil {
		t.Fatal("harus error")
	}
	// Berikutnya harus mencoba lagi, bukan mengembalikan error dari cache.
	b, err := c.Fetch(context.Background(), "k", time.Minute, func(context.Context) ([]byte, error) {
		return []byte("pulih"), nil
	})
	if err != nil || string(b) != "pulih" {
		t.Errorf("percobaan kedua harus sukses, dapat %s %v", b, err)
	}
}

func TestKedaluwarsaDanLapisanPersisten(t *testing.T) {
	fake := &fakePersistent{}
	c := New(fake)

	// Kedaluwarsa memory: TTL sangat pendek.
	c.SetMemory("pendek", []byte("x"), 10*time.Millisecond)
	time.Sleep(30 * time.Millisecond)
	if _, ok := c.Get(context.Background(), "pendek"); ok {
		t.Error("entri kedaluwarsa harus miss")
	}

	// Miss memory → hit persisten → hangat memory.
	fake.data = []byte(`{"dari":"db"}`)
	got, ok := c.Get(context.Background(), "kunci")
	if !ok || string(got) != `{"dari":"db"}` {
		t.Fatalf("harus hit dari persisten, dapat %s ok=%v", got, ok)
	}
	getsAfterDB := fake.gets.Load()
	if _, ok := c.Get(context.Background(), "kunci"); !ok {
		t.Fatal("harus hit memory setelah hangat")
	}
	if fake.gets.Load() != getsAfterDB {
		t.Error("bacaan kedua tidak boleh ke DB lagi")
	}
}

func TestFetchSingleflightKonkurensiSekaliHitung(t *testing.T) {
	c := New(nil)
	var calls atomic.Int32
	fn := func(context.Context) ([]byte, error) {
		calls.Add(1)
		time.Sleep(50 * time.Millisecond)
		return []byte("hasil"), nil
	}
	var wg sync.WaitGroup
	for i := 0; i < 8; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			b, err := c.Fetch(context.Background(), "k", time.Minute, fn)
			if err != nil || string(b) != "hasil" {
				t.Errorf("fetch konkuren gagal: %s %v", b, err)
			}
		}()
	}
	wg.Wait()
	if calls.Load() != 1 {
		t.Errorf("fn harus dipanggil sekali (singleflight), terpanggil %d", calls.Load())
	}
}

func TestCacheMengembalikanSalinanBukanAlias(t *testing.T) {
	c := New(nil)
	c.SetMemory("k", []byte("asli"), time.Minute)
	b1, _ := c.Get(context.Background(), "k")
	b1[0] = 'X'
	b2, _ := c.Get(context.Background(), "k")
	if string(b2) != "asli" {
		t.Errorf("mutasi hasil Get tidak boleh merusak isi cache, dapat %s", b2)
	}
}

func TestFetchPanicFnTidakMeracuniKey(t *testing.T) {
	c := New(nil)
	// Panic pada pengisian pertama harus propagate ke pemanggil leader...
	func() {
		defer func() {
			if recover() == nil {
				t.Error("panic fn harus propagate ke pemanggil")
			}
		}()
		_, _ = c.Fetch(context.Background(), "k", time.Minute, func(context.Context) ([]byte, error) {
			panic("boom")
		})
	}()
	// ...dan key TIDAK boleh menggantung: fetch berikutnya harus berjalan normal.
	b, err := c.Fetch(context.Background(), "k", time.Minute, func(context.Context) ([]byte, error) {
		return []byte("pulih"), nil
	})
	if err != nil || string(b) != "pulih" {
		t.Errorf("setelah panic, key harus bisa diisi lagi: %s %v", b, err)
	}
}

// GetMemory tidak boleh menyentuh penyimpan persisten: penanda neg-cache
// hanya ditulis via SetMemory, jadi query api_cache per pengecekan neg
// adalah pekerjaan mubazir yang harus terkunci oleh test ini.
func TestGetMemoryTidakQueryPersisten(t *testing.T) {
	f := &fakePersistent{}
	c := New(f)
	c.SetMemory("neg:devto:articles", []byte("1"), time.Minute)
	if _, ok := c.GetMemory("neg:devto:articles"); !ok {
		t.Fatal("penanda neg yang baru ditulis harus terbaca via GetMemory")
	}
	if _, ok := c.GetMemory("neg:tidak-ada"); ok {
		t.Fatal("key absen harus miss")
	}
	if f.gets.Load() != 0 {
		t.Errorf("GetMemory memanggil CacheGet %d kali — harus 0 (memory-only)", f.gets.Load())
	}
}
