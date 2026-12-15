package handlers

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"sync/atomic"
	"testing"

	"ekiportfolio/backend/internal/config"
)

// yahooMock membalas chart dengan pola tetap untuk semua simbol.
func yahooMock(t *testing.T) *httptest.Server {
	t.Helper()
	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Path: /v8/finance/chart/<symbol>
		parts := strings.Split(r.URL.Path, "/")
		symbol := parts[len(parts)-1]
		w.Header().Set("Content-Type", "application/json")
		// closes ala Yahoo asli: elemen terakhir ≈ harga hari ini (121),
		// sehingga "hari sebelumnya" (elemen kedua-terakhir) = 110.
		fmt.Fprintf(w, `{"chart":{"result":[{"meta":{"regularMarketPrice":121,"currency":"USD","symbol":%q,"shortName":"DAX           P"},"indicators":{"quote":[{"close":[100,null,110,121]}]}}],"error":null}}`, symbol)
	}))
}

func TestFetchQuoteHitunganDanNamaBersih(t *testing.T) {
	mock := yahooMock(t)
	defer mock.Close()

	srv := newTestServer(t, config.Config{})
	srv.yahooBase = mock.URL

	q := srv.fetchQuote(context.Background(), "AAPL", "Apple", false)
	if q == nil {
		t.Fatal("quote tidak boleh nil")
	}
	// closes [100, 110, 121] (null dibuang), price 121 → 7d +21%, 24h vs 110 → +10%
	if q.Price != 121 || q.Change7d != 21 || q.Change24h != 10 {
		t.Errorf("hitungan salah: %+v", *q)
	}
	if q.Name != "DAX" {
		t.Errorf("nama junk harus dipotong menjadi DAX, dapat %q", q.Name)
	}
	// Spark TS = [...closes, price] — price sengaja ditambahkan lagi di akhir.
	if len(q.Spark) != 4 || q.Spark[0] != 100 || q.Spark[3] != 121 {
		t.Errorf("spark harus [100 110 121 121], dapat %v", q.Spark)
	}

	// preferProvidedName → nama bawaan tidak peduli shortName Yahoo.
	q2 := srv.fetchQuote(context.Background(), "AAPL", "Apple Inc.", true)
	if q2 == nil || q2.Name != "Apple Inc." {
		t.Errorf("prefer nama gagal: %+v", q2)
	}
}

func TestFetchQuoteHargaNegatifDitolak(t *testing.T) {
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, _ = w.Write([]byte(`{"chart":{"result":[{"meta":{"regularMarketPrice":-5,"currency":"USD","symbol":"AAPL"},"indicators":{"quote":[{"close":[100,110]}]}}],"error":null}}`))
	}))
	defer mock.Close()

	srv := newTestServer(t, config.Config{})
	srv.yahooBase = mock.URL
	if q := srv.fetchQuote(context.Background(), "AAPL", "Apple", false); q != nil {
		t.Errorf("harga negatif tidak boleh menjadi Quote valid: %+v", *q)
	}
}

// Closes non-positif dibuang dari spark (harga negatif tidak masuk seri).
func TestFetchQuoteClosesNegatifDibuang(t *testing.T) {
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, _ = w.Write([]byte(`{"chart":{"result":[{"meta":{"regularMarketPrice":121,"currency":"USD","symbol":"AAPL"},"indicators":{"quote":[{"close":[-5,100,110,121]}]}}],"error":null}}`))
	}))
	defer mock.Close()
	srv := newTestServer(t, config.Config{})
	srv.yahooBase = mock.URL
	q := srv.fetchQuote(context.Background(), "AAPL", "Apple", false)
	if q == nil {
		t.Fatal("quote valid tidak boleh nil")
	}
	// closes efektif [100,110,121] + price di akhir → spark [100 110 121 121]
	if len(q.Spark) == 0 || q.Spark[0] != 100 {
		t.Errorf("closes -5 harus dibuang dari spark: %v", q.Spark)
	}
}

func TestMarketUSEndpointLogo(t *testing.T) {
	mock := yahooMock(t)
	defer mock.Close()

	srv := newTestServer(t, config.Config{})
	srv.yahooBase = mock.URL

	rec := do(t, srv, http.MethodGet, "/api/market/us", nil, nil)
	got := decodeJSON[map[string]any](t, rec)
	indices, _ := got["indices"].([]any)
	stocks, _ := got["stocks"].([]any)
	if len(indices) != 2 || len(stocks) != 10 {
		t.Fatalf("harus 2 indeks & 10 saham: %s", rec.Body.String())
	}
	first := indices[0].(map[string]any)
	if first["logo"] != "https://flagcdn.com/w40/us.png" {
		t.Errorf("logo indeks harus bendera AS: %v", first["logo"])
	}
	aapl := stocks[0].(map[string]any)
	wantLogo := "https://www.google.com/s2/favicons?domain=apple.com&sz=64"
	if aapl["logo"] != wantLogo {
		t.Errorf("logo AAPL salah: %v", aapl["logo"])
	}
}

func TestMarketCommoditiesEmoji(t *testing.T) {
	mock := yahooMock(t)
	defer mock.Close()
	srv := newTestServer(t, config.Config{})
	srv.yahooBase = mock.URL

	rec := do(t, srv, http.MethodGet, "/api/market/commodities", nil, nil)
	got := decodeJSON[map[string]any](t, rec)
	items, _ := got["items"].([]any)
	if len(items) != 6 {
		t.Fatalf("harus 6 komoditas: %s", rec.Body.String())
	}
	if items[0].(map[string]any)["emoji"] != "🥇" {
		t.Errorf("emoji emas salah: %v", items[0])
	}
}

// ---------------------------------------------------------------------
// crypto
// ---------------------------------------------------------------------

func cryptoMock(t *testing.T, marketsStatus int) *httptest.Server {
	t.Helper()
	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch {
		case strings.Contains(r.URL.Path, "/coins/markets"):
			if marketsStatus != 200 {
				w.WriteHeader(marketsStatus)
				return
			}
			_, _ = w.Write([]byte(`[
				{"id":"tether","symbol":"usdt","name":"Tether","image":"img-t","current_price":1,"market_cap":100,"market_cap_rank":3,"price_change_percentage_24h_in_currency":0.1,"price_change_percentage_7d_in_currency":0.1,"sparkline_in_7d":{"price":[1,1]}},
				{"id":"bitcoin","symbol":"btc","name":"Bitcoin","image":"img-b","current_price":100,"market_cap":1000,"market_cap_rank":1,"price_change_percentage_24h_in_currency":10,"price_change_percentage_7d_in_currency":20,"sparkline_in_7d":{"price":[90,100]}},
				{"id":"ethereum","symbol":"eth","name":"Ethereum","image":"img-e","current_price":50,"market_cap":500,"market_cap_rank":2,"price_change_percentage_24h_in_currency":-5,"price_change_percentage_7d_in_currency":null,"sparkline_in_7d":null}
			]`))
		case strings.Contains(r.URL.Path, "/search/trending"):
			_, _ = w.Write([]byte(`{"coins":[{"item":{"id":"sol","name":"Solana","symbol":"sol","thumb":"t","market_cap_rank":6,"data":{"price":150.5,"market_cap":"$49,989,433","price_change_percentage_24h":{"usd":3.5}}}}]}`))
		case strings.Contains(r.URL.Path, "/global"):
			_, _ = w.Write([]byte(`{"data":{"total_market_cap":{"usd":2000},"total_volume":{"usd":200},"market_cap_percentage":{"btc":54,"eth":12},"market_cap_change_percentage_24h_usd":2.5,"active_cryptocurrencies":9000}}`))
		case strings.Contains(r.URL.Path, "/fng"):
			_, _ = w.Write([]byte(`{"data":[{"value":"25","value_classification":"Fear"}]}`))
		default:
			http.NotFound(w, r)
		}
	}))
}

func TestCryptoTransformDanExcludeStablecoin(t *testing.T) {
	mock := cryptoMock(t, 200)
	defer mock.Close()

	srv := newTestServer(t, config.Config{})
	srv.coinGeckoBase = mock.URL
	srv.fngBase = mock.URL

	rec := do(t, srv, http.MethodGet, "/api/market/crypto", nil, nil)
	if rec.Code != 200 {
		t.Fatalf("status %d body=%s", rec.Code, rec.Body.String())
	}
	got := decodeJSON[cryptoResponse](t, rec)
	if len(got.Top) != 2 || got.Top[0].ID != "bitcoin" {
		t.Fatalf("top harus tanpa stablecoin, bitcoin pertama: %+v", got.Top)
	}
	if got.Top[1].Change7d != 0 || len(got.Top[1].Spark) != 0 {
		t.Errorf("ethereum 7d null → 0 & spark []: %+v", got.Top[1])
	}
	if len(got.Gainers) == 0 || got.Gainers[0].Symbol != "BTC" {
		t.Errorf("gainers salah: %+v", got.Gainers)
	}
	if len(got.Losers) == 0 || got.Losers[0].Symbol != "ETH" {
		t.Errorf("losers salah: %+v", got.Losers)
	}
	if len(got.Trending) != 1 || got.Trending[0].MarketCap == nil || *got.Trending[0].MarketCap != 49989433 {
		t.Errorf("trending parse mcap salah: %+v", got.Trending)
	}
	if got.Global == nil || got.Global.TotalMcap != 2000 || got.Global.BtcDom != 54 {
		t.Errorf("global salah: %+v", got.Global)
	}
	if got.FearGreed == nil || got.FearGreed.Value != 25 || got.FearGreed.Classification != "Fear" {
		t.Errorf("fearGreed salah: %+v", got.FearGreed)
	}
}

// Divergensi #9 (README): global CoinGecko parsial (satu field hilang)
// membalas 200 dengan global:null dan bagian lain utuh — versi TS 503 total.
func TestCryptoGlobalParsialGlobalNull(t *testing.T) {
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch {
		case strings.Contains(r.URL.Path, "/coins/markets"):
			_, _ = w.Write([]byte(`[
				{"id":"bitcoin","symbol":"btc","name":"Bitcoin","image":"img-b","current_price":100,"market_cap":1000,"market_cap_rank":1,"price_change_percentage_24h_in_currency":10,"price_change_percentage_7d_in_currency":20,"sparkline_in_7d":{"price":[90,100]}},
				{"id":"ethereum","symbol":"eth","name":"Ethereum","image":"img-e","current_price":50,"market_cap":500,"market_cap_rank":2,"price_change_percentage_24h_in_currency":-5,"price_change_percentage_7d_in_currency":null,"sparkline_in_7d":null}
			]`))
		case strings.Contains(r.URL.Path, "/search/trending"):
			_, _ = w.Write([]byte(`{"coins":[]}`))
		case strings.Contains(r.URL.Path, "/global"):
			// total_volume hilang → global parsial.
			_, _ = w.Write([]byte(`{"data":{"total_market_cap":{"usd":2000},"market_cap_percentage":{"btc":54,"eth":12},"market_cap_change_percentage_24h_usd":2.5,"active_cryptocurrencies":9000}}`))
		case strings.Contains(r.URL.Path, "/fng"):
			_, _ = w.Write([]byte(`{"data":[{"value":"25","value_classification":"Fear"}]}`))
		default:
			http.NotFound(w, r)
		}
	}))
	defer mock.Close()

	srv := newTestServer(t, config.Config{})
	srv.coinGeckoBase = mock.URL
	srv.fngBase = mock.URL

	rec := do(t, srv, http.MethodGet, "/api/market/crypto", nil, nil)
	if rec.Code != 200 {
		t.Fatalf("global parsial harus tetap 200 (bukan 503), dapat %d %s", rec.Code, rec.Body.String())
	}
	got := decodeJSON[cryptoResponse](t, rec)
	if got.Global != nil {
		t.Errorf("global parsial harus null (all-or-nothing), dapat %+v", got.Global)
	}
	if len(got.Top) != 2 {
		t.Errorf("bagian lain harus utuh: top=%d", len(got.Top))
	}
	if got.FearGreed == nil || got.FearGreed.Value != 25 || got.FearGreed.Classification != "Fear" {
		t.Errorf("fearGreed harus utuh saat global parsial: %+v", got.FearGreed)
	}
}

func TestCryptoMarketsGagal503ShapeTestap(t *testing.T) {
	mock := cryptoMock(t, 500)
	defer mock.Close()

	srv := newTestServer(t, config.Config{})
	srv.coinGeckoBase = mock.URL
	srv.fngBase = mock.URL

	rec := do(t, srv, http.MethodGet, "/api/market/crypto", nil, nil)
	if rec.Code != 503 {
		t.Fatalf("harus 503, dapat %d", rec.Code)
	}
	if !strings.Contains(rec.Body.String(), `"top":[]`) || !strings.Contains(rec.Body.String(), `"error":"unavailable"`) {
		t.Errorf("shape 503 salah (array harus [] bukan null): %s", rec.Body.String())
	}
}

// ---------------------------------------------------------------------
// etf
// ---------------------------------------------------------------------

func etfMock(t *testing.T) *httptest.Server {
	t.Helper()
	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		if strings.Contains(r.URL.Path, "/stable/profile") {
			sym := r.URL.Query().Get("symbol")
			aum := 10.0
			if sym == "SPY" {
				aum = 500
			} else if sym == "VOO" {
				aum = 400
			}
			fmt.Fprintf(w, `[{"symbol":%q,"marketCap":%s}]`, sym, strconv.FormatFloat(aum, 'f', -1, 64))
			return
		}
		parts := strings.Split(r.URL.Path, "/")
		symbol := parts[len(parts)-1]
		fmt.Fprintf(w, `{"chart":{"result":[{"meta":{"regularMarketPrice":100,"currency":"USD","symbol":%q},"indicators":{"quote":[{"close":[100]}]}}],"error":null}}`, symbol)
	}))
}

func TestETFTopAUMDanKategori(t *testing.T) {
	mock := etfMock(t)
	defer mock.Close()

	srv := newTestServer(t, config.Config{FMPAPIKey: "fmp-uji"})
	srv.yahooBase = mock.URL
	srv.fmpBase = mock.URL

	rec := do(t, srv, http.MethodGet, "/api/market/etf", nil, nil)
	if rec.Code != 200 {
		t.Fatalf("status %d body=%s", rec.Code, rec.Body.String())
	}
	var got struct {
		Top        []etfItem `json:"top"`
		Categories []struct {
			Key   string    `json:"key"`
			Items []etfItem `json:"items"`
		} `json:"categories"`
	}
	got = decodeJSON[struct {
		Top        []etfItem `json:"top"`
		Categories []struct {
			Key   string    `json:"key"`
			Items []etfItem `json:"items"`
		} `json:"categories"`
	}](t, rec)

	if len(got.Categories) != 4 {
		t.Fatalf("harus 4 kategori, dapat %d", len(got.Categories))
	}
	if len(got.Top) == 0 || got.Top[0].Symbol != "SPY" {
		t.Fatalf("top[0] harus SPY (AUM terbesar): %+v", got.Top)
	}
	if got.Top[0].AUM == nil || *got.Top[0].AUM != 500 {
		t.Errorf("AUM SPY harus 500: %v", got.Top[0].AUM)
	}
	if got.Top[0].Logo == nil || !strings.Contains(*got.Top[0].Logo, "ssga.com") {
		t.Errorf("logo top harus domain penerbit SPY, dapat %v", got.Top[0].Logo)
	}
	// Di kategori, logo item adalah bendera listing, bukan logo penerbit.
	sp500 := got.Categories[1]
	if sp500.Key != "sp500" || len(sp500.Items) != 4 {
		t.Fatalf("kategori sp500 salah: %+v", sp500)
	}
	if sp500.Items[1].Logo == nil || !strings.Contains(*sp500.Items[1].Logo, "flagcdn") {
		t.Errorf("logo kategori harus bendera: %v", sp500.Items[1].Logo)
	}
}

func TestMarketSemuaQuoteGagal200Kosong(t *testing.T) {
	var hits atomic.Int32
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		w.WriteHeader(503)
	}))
	defer mock.Close()

	srv := newTestServer(t, config.Config{})
	srv.yahooBase = mock.URL

	rec := do(t, srv, http.MethodGet, "/api/market/us", nil, nil)
	if rec.Code != 200 {
		t.Fatalf("semua quote gagal harus 200 kosong (paritas TS), dapat %d %s", rec.Code, rec.Body.String())
	}
	got := decodeJSON[map[string]any](t, rec)
	if idx, _ := got["indices"].([]any); len(idx) != 0 {
		t.Errorf("indices harus kosong saat semua quote gagal: %v", got["indices"])
	}
	if st, _ := got["stocks"].([]any); len(st) != 0 {
		t.Errorf("stocks harus kosong saat semua quote gagal: %v", got["stocks"])
	}
	first := hits.Load()
	rec2 := do(t, srv, http.MethodGet, "/api/market/us", nil, nil)
	if rec2.Code != 200 {
		t.Fatalf("call kedua harus 200 kosong lagi, dapat %d", rec2.Code)
	}
	if hits.Load() != first {
		t.Errorf("hasil gagal-total harus neg-cache (burst berikutnya tanpa upstream), hits %d -> %d", first, hits.Load())
	}
}

func TestMarketIDGlobalRatesForexEndpoints(t *testing.T) {
	mock := yahooMock(t)
	defer mock.Close()
	srv := newTestServer(t, config.Config{})
	srv.yahooBase = mock.URL

	// ID: indices berlogo bendera id, saham result semua simbol dimock sama.
	rec := do(t, srv, http.MethodGet, "/api/market/id", nil, nil)
	gotID := decodeJSON[map[string]any](t, rec)
	indices, _ := gotID["indices"].([]any)
	if len(indices) != 2 || indices[0].(map[string]any)["logo"] != "https://flagcdn.com/w40/id.png" {
		t.Errorf("market/id indices/logo salah: %s", rec.Body.String()[:200])
	}

	// Global: asia + europe dengan flag per simbol (mock mengembalikan
	// symbol persis seperti diminta sehingga mapping flag cocok).
	rec = do(t, srv, http.MethodGet, "/api/market/global", nil, nil)
	gotG := decodeJSON[map[string]any](t, rec)
	asia, _ := gotG["asia"].([]any)
	europe, _ := gotG["europe"].([]any)
	if len(asia) != 5 || len(europe) != 4 {
		t.Errorf("market/global harus 5 asia + 4 europe: %s", rec.Body.String()[:200])
	}

	// Rates: treasury berlogo US + vix ada.
	rec = do(t, srv, http.MethodGet, "/api/market/rates", nil, nil)
	gotR := decodeJSON[map[string]any](t, rec)
	treasury, _ := gotR["treasury"].([]any)
	if len(treasury) != 4 || gotR["vix"] == nil {
		t.Errorf("market/rates salah: %s", rec.Body.String()[:200])
	}

	// Forex: pairs dengan flag.
	rec = do(t, srv, http.MethodGet, "/api/market/forex", nil, nil)
	gotF := decodeJSON[map[string]any](t, rec)
	pairs, _ := gotF["pairs"].([]any)
	if len(pairs) != 6 {
		t.Errorf("market/forex harus 6 pairs: %s", rec.Body.String()[:200])
	}
}
