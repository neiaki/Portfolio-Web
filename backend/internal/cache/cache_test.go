package cache

import (
	"context"
	"errors"
	"testing"
	"time"
)

type fakePersistent struct {
	gets int
	sets int
	data []byte
}

func (f *fakePersistent) CacheGet(_ context.Context, _ string) ([]byte, time.Time, bool, error) {
	f.gets++
	if f.data == nil {
		return nil, time.Time{}, false, nil
	}
	return f.data, time.Now().Add(time.Hour), true, nil
}

func (f *fakePersistent) CacheSet(_ context.Context, _ string, data []byte, _ time.Time) error {
	f.sets++
	f.data = data
	return nil
}

func TestFetchMemanggilFnSekaliLaluDariMemory(t *testing.T) {
	c := New(nil)
	calls := 0
	fn := func() ([]byte, error) {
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
	if _, err := c.Fetch(context.Background(), "k", time.Minute, func() ([]byte, error) {
		return nil, errors.New("upstream mati")
	}); err == nil {
		t.Fatal("harus error")
	}
	// Berikutnya harus mencoba lagi, bukan mengembalikan error dari cache.
	b, err := c.Fetch(context.Background(), "k", time.Minute, func() ([]byte, error) {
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
	getsAfterDB := fake.gets
	if _, ok := c.Get(context.Background(), "kunci"); !ok {
		t.Fatal("harus hit memory setelah hangat")
	}
	if fake.gets != getsAfterDB {
		t.Error("bacaan kedua tidak boleh ke DB lagi")
	}
}
