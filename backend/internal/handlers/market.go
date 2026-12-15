package handlers

import (
	"context"
	"encoding/json"
	"fmt"
	"math"
	"net/http"
	"net/url"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

// Quote adalah satu baris harga pasar — padanan type Quote di lib/market.ts.
type Quote struct {
	Symbol    string    `json:"symbol"`
	Name      string    `json:"name"`
	Price     float64   `json:"price"`
	Change7d  float64   `json:"change7d"`
	Change24h float64   `json:"change24h"`
	Currency  string    `json:"currency"`
	Spark     []float64 `json:"spark"`
	Logo      *string   `json:"logo,omitempty"`
}

func flagURL(cc string) string {
	return "https://flagcdn.com/w40/" + cc + ".png"
}

func logoURL(domain string) string {
	return "https://www.google.com/s2/favicons?domain=" + domain + "&sz=64"
}

type quoteEntry struct {
	Symbol string
	Name   string
	CC     string // kode negara untuk bendera (global/forex/etf)
	Domain string // domain perusahaan untuk logo (us/id)
	Emoji  string // ikon komoditas
	Issuer string // domain penerbit ETF (logo Top 10)
}

// nameJunkRe meniru replace(/\s{2,}.*$/, "") — nama Yahoo kadang punya
// spasi panjang + sisa junk ("DAX           P") yang harus dipotong.
var nameJunkRe = regexp.MustCompile(`\s{2,}.*$`)

type yahooChart struct {
	Chart struct {
		Result []struct {
			Meta struct {
				RegularMarketPrice float64 `json:"regularMarketPrice"`
				Currency           string  `json:"currency"`
				Symbol             string  `json:"symbol"`
				ShortName          *string `json:"shortName"`
				LongName           *string `json:"longName"`
			} `json:"meta"`
			Indicators struct {
				Quote []struct {
					Close []*float64 `json:"close"`
				} `json:"quote"`
			} `json:"indicators"`
		} `json:"result"`
	} `json:"chart"`
}

func cleanYahooName(raw, fallback string) string {
	name := strings.TrimSpace(nameJunkRe.ReplaceAllString(raw, ""))
	if name == "" {
		return fallback
	}
	return name
}

// fetchQuote mengambil satu simbol dari Yahoo Finance chart API.
// Mengembalikan (nil, nil) bila upstream tidak memberi data — pemanggil
// cukup melewati simbol itu, persis seperti versi TS.
func (s *Server) fetchQuote(ctx context.Context, symbol, fallbackName string, preferProvidedName bool) *Quote {
	u := fmt.Sprintf("%s/v8/finance/chart/%s?interval=1d&range=7d",
		strings.TrimRight(s.yahooBase, "/"), url.PathEscape(symbol))

	cctx, cancel := withTimeout(ctx, 10*time.Second)
	defer cancel()
	status, body, err := s.doUpstream(cctx, http.MethodGet, u,
		map[string]string{"User-Agent": "Mozilla/5.0"}, nil)
	if err != nil || !is2xx(status) {
		return nil
	}

	var chart yahooChart
	if err := json.Unmarshal(body, &chart); err != nil || len(chart.Chart.Result) == 0 {
		return nil
	}
	result := chart.Chart.Result[0]
	meta := result.Meta
	// Harga nol/negatif/NaN/Inf = meta kosong/malformed — buang seperti
	// TS yang throw. Harga negatif tidak boleh lolos sebagai Quote valid.
	if meta.RegularMarketPrice <= 0 || math.IsNaN(meta.RegularMarketPrice) || math.IsInf(meta.RegularMarketPrice, 0) {
		return nil
	}

	closes := []float64{}
	if len(result.Indicators.Quote) > 0 {
		for _, c := range result.Indicators.Quote[0].Close {
			if c != nil && *c > 0 && !math.IsNaN(*c) && !math.IsInf(*c, 0) {
				closes = append(closes, *c)
			}
		}
	}

	price := meta.RegularMarketPrice
	first := price
	if len(closes) > 0 {
		first = closes[0]
	}
	change7d := 0.0
	if first != 0 {
		change7d = (price - first) / first * 100
	}

	prevDay := first
	if len(closes) >= 2 {
		prevDay = closes[len(closes)-2]
	}
	change24h := 0.0
	if prevDay != 0 {
		change24h = (price - prevDay) / prevDay * 100
	}

	rawName := fallbackName
	if !preferProvidedName {
		if meta.ShortName != nil {
			rawName = *meta.ShortName
		} else if meta.LongName != nil {
			rawName = *meta.LongName
		}
	}
	name := cleanYahooName(rawName, fallbackName)

	outSymbol := meta.Symbol
	if outSymbol == "" {
		outSymbol = symbol
	}
	currency := meta.Currency
	if currency == "" {
		currency = "USD"
	}

	spark := []float64{}
	if len(closes) > 0 {
		spark = append(spark, closes...)
	}
	spark = append(spark, price)

	return &Quote{
		Symbol:    outSymbol,
		Name:      name,
		Price:     price,
		Change7d:  change7d,
		Change24h: change24h,
		Currency:  currency,
		Spark:     spark,
	}
}

// fetchQuotes mengambil banyak simbol dengan konkurensi terbatas (5),
// meniru mapLimit di lib/market.ts agar tidak burst ke Yahoo.
// Nilai kedua true bila SEMUA simbol gagal (upstream down/429): hasil seperti
// itu tidak boleh masuk cache sebagai sukses kosong selama TTL.
func (s *Server) fetchQuotes(ctx context.Context, entries []quoteEntry, preferProvidedName bool) ([]Quote, bool) {
	results := make([]*Quote, len(entries))
	sem := make(chan struct{}, 5)
	var wg sync.WaitGroup
	for i, e := range entries {
		wg.Add(1)
		go func(idx int, ent quoteEntry) {
			defer wg.Done()
			sem <- struct{}{}
			defer func() { <-sem }()
			results[idx] = s.fetchQuote(ctx, ent.Symbol, ent.Name, preferProvidedName)
		}(i, e)
	}
	wg.Wait()

	out := []Quote{}
	for _, q := range results {
		if q != nil {
			out = append(out, *q)
		}
	}
	return out, len(entries) > 0 && len(out) == 0
}

func withLogo(q Quote, logo string) Quote {
	q.Logo = &logo
	return q
}

// marketCached adalah pola umum endpoint market versi Yahoo: hasil
// dihitung dengan fetchQuotes lalu di-cache 120 dtk (revalidate versi TS).
// Pada gagal total semua quote, versi TS tetap menjawab 200 dengan
// array kosong (fetchQuotes-nya tidak pernah throw) — emptyBody
// meniru payload kosong per endpoint agar kontrak identik.
func (s *Server) marketCached(w http.ResponseWriter, r *http.Request, key string, emptyBody []byte, compute func(ctx context.Context) ([]byte, error)) {
	if s.negHit(r.Context(), key) {
		writeBytes(w, http.StatusOK, emptyBody, publicCacheHeaders(120))
		return
	}
	body, err := s.cached(r.Context(), key, 120*time.Second, compute)
	if err != nil {
		s.markNeg(key, err)
		writeBytes(w, http.StatusOK, emptyBody, publicCacheHeaders(120))
		return
	}
	writeBytes(w, http.StatusOK, body, publicCacheHeaders(120))
}

// ---- /api/market/us ----

var usIndices = []quoteEntry{
	{Symbol: "^GSPC", Name: "S&P 500"},
	{Symbol: "^NDX", Name: "Nasdaq 100"},
}

var usStocks = []quoteEntry{
	{Symbol: "AAPL", Name: "Apple", Domain: "apple.com"},
	{Symbol: "MSFT", Name: "Microsoft", Domain: "microsoft.com"},
	{Symbol: "NVDA", Name: "NVIDIA", Domain: "nvidia.com"},
	{Symbol: "GOOGL", Name: "Alphabet (Google)", Domain: "abc.xyz"},
	{Symbol: "AMZN", Name: "Amazon", Domain: "amazon.com"},
	{Symbol: "META", Name: "Meta Platforms", Domain: "meta.com"},
	{Symbol: "AVGO", Name: "Broadcom", Domain: "broadcom.com"},
	{Symbol: "TSLA", Name: "Tesla", Domain: "tesla.com"},
	{Symbol: "BRK-B", Name: "Berkshire Hathaway", Domain: "berkshirehathaway.com"},
	{Symbol: "LLY", Name: "Eli Lilly", Domain: "lilly.com"},
}

func (s *Server) marketUS(w http.ResponseWriter, r *http.Request) {
	s.marketCached(w, r, "market:us", []byte(`{"indices":[],"stocks":[]}`), func(ctx context.Context) ([]byte, error) {
		indexQuotes, idxFail := s.fetchQuotes(ctx, usIndices, false)
		quotes, stocksFail := s.fetchQuotes(ctx, usStocks, false)
		if idxFail && stocksFail {
			return nil, fmt.Errorf("yahoo: semua quote US gagal")
		}

		domainBySymbol := map[string]string{}
		for _, st := range usStocks {
			domainBySymbol[st.Symbol] = st.Domain
		}

		indices := []Quote{}
		for _, q := range indexQuotes {
			indices = append(indices, withLogo(q, flagURL("us")))
		}
		stocks := []Quote{}
		for _, q := range quotes {
			if d, ok := domainBySymbol[q.Symbol]; ok && d != "" {
				stocks = append(stocks, withLogo(q, logoURL(d)))
			} else {
				stocks = append(stocks, q) // logo dihilangkan (semantik sama dengan null di JS)
			}
		}
		return marshalJSON(map[string]any{"indices": indices, "stocks": stocks})
	})
}

// ---- /api/market/id ----

var idIndices = []quoteEntry{
	{Symbol: "^JKSE", Name: "IHSG (Composite)"},
	{Symbol: "^JKLQ45", Name: "LQ45 (45 saham likuid)"},
}

var idStocks = []quoteEntry{
	{Symbol: "BBCA.JK", Name: "Bank Central Asia", Domain: "bca.co.id"},
	{Symbol: "BBRI.JK", Name: "Bank Rakyat Indonesia", Domain: "bri.co.id"},
	{Symbol: "BMRI.JK", Name: "Bank Mandiri", Domain: "bankmandiri.co.id"},
	{Symbol: "TLKM.JK", Name: "Telkom Indonesia", Domain: "telkom.co.id"},
	{Symbol: "ASII.JK", Name: "Astra International", Domain: "astra.co.id"},
	{Symbol: "BBNI.JK", Name: "Bank Negara Indonesia", Domain: "bni.co.id"},
	{Symbol: "TPIA.JK", Name: "Chandra Asri", Domain: "chandra-asri.com"},
	{Symbol: "ICBP.JK", Name: "Indofood CBP", Domain: "indofoodcbp.com"},
	{Symbol: "BRIS.JK", Name: "Bank Syariah Indonesia", Domain: "bankbsi.co.id"},
	{Symbol: "ANTM.JK", Name: "Aneka Tambang", Domain: "antam.com"},
}

func (s *Server) marketID(w http.ResponseWriter, r *http.Request) {
	s.marketCached(w, r, "market:id", []byte(`{"indices":[],"stocks":[]}`), func(ctx context.Context) ([]byte, error) {
		indexQuotes, idxFail := s.fetchQuotes(ctx, idIndices, true)
		quotes, stocksFail := s.fetchQuotes(ctx, idStocks, false)
		if idxFail && stocksFail {
			return nil, fmt.Errorf("yahoo: semua quote ID gagal")
		}

		domainBySymbol := map[string]string{}
		for _, st := range idStocks {
			domainBySymbol[st.Symbol] = st.Domain
		}

		indices := []Quote{}
		for _, q := range indexQuotes {
			indices = append(indices, withLogo(q, flagURL("id")))
		}
		stocks := []Quote{}
		for _, q := range quotes {
			if d, ok := domainBySymbol[q.Symbol]; ok && d != "" {
				stocks = append(stocks, withLogo(q, logoURL(d)))
			} else {
				stocks = append(stocks, q)
			}
		}
		return marshalJSON(map[string]any{"indices": indices, "stocks": stocks})
	})
}

// ---- /api/market/global ----

var asiaIndices = []quoteEntry{
	{Symbol: "^N225", Name: "Nikkei 225 (JP)", CC: "jp"},
	{Symbol: "^HSI", Name: "Hang Seng (HK)", CC: "hk"},
	{Symbol: "^KS11", Name: "KOSPI (KR)", CC: "kr"},
	{Symbol: "^STI", Name: "Straits Times (SG)", CC: "sg"},
	{Symbol: "^NSEI", Name: "Nifty 50 (IN)", CC: "in"},
}

var europeIndices = []quoteEntry{
	{Symbol: "^FTSE", Name: "FTSE 100 (UK)", CC: "gb"},
	{Symbol: "^GDAXI", Name: "DAX (DE)", CC: "de"},
	{Symbol: "^FCHI", Name: "CAC 40 (FR)", CC: "fr"},
	{Symbol: "^STOXX50E", Name: "Euro Stoxx 50", CC: "eu"},
}

func withFlags(quotes []Quote, entries []quoteEntry) []Quote {
	ccBySymbol := map[string]string{}
	for _, e := range entries {
		ccBySymbol[e.Symbol] = e.CC
	}
	out := []Quote{}
	for _, q := range quotes {
		if cc, ok := ccBySymbol[q.Symbol]; ok {
			out = append(out, withLogo(q, flagURL(cc)))
		} else {
			out = append(out, q)
		}
	}
	return out
}

func (s *Server) marketGlobal(w http.ResponseWriter, r *http.Request) {
	s.marketCached(w, r, "market:global", []byte(`{"asia":[],"europe":[]}`), func(ctx context.Context) ([]byte, error) {
		asia, asiaFail := s.fetchQuotes(ctx, asiaIndices, true)
		europe, europeFail := s.fetchQuotes(ctx, europeIndices, true)
		if asiaFail && europeFail {
			return nil, fmt.Errorf("yahoo: semua quote global gagal")
		}
		return marshalJSON(map[string]any{
			"asia":   withFlags(asia, asiaIndices),
			"europe": withFlags(europe, europeIndices),
		})
	})
}

// ---- /api/market/rates ----

var treasuryYields = []quoteEntry{
	{Symbol: "^IRX", Name: "US 13-Week T-Bill"},
	{Symbol: "^FVX", Name: "US 5-Year Treasury"},
	{Symbol: "^TNX", Name: "US 10-Year Treasury"},
	{Symbol: "^TYX", Name: "US 30-Year Treasury"},
}

func (s *Server) marketRates(w http.ResponseWriter, r *http.Request) {
	s.marketCached(w, r, "market:rates", []byte(`{"treasury":[],"vix":null}`), func(ctx context.Context) ([]byte, error) {
		treasuryQuotes, treasuryFail := s.fetchQuotes(ctx, treasuryYields, true)
		vixQuotes, vixFail := s.fetchQuotes(ctx, []quoteEntry{{Symbol: "^VIX", Name: "VIX (Volatility)"}}, true)
		if treasuryFail && vixFail {
			return nil, fmt.Errorf("yahoo: semua quote rates gagal")
		}

		treasury := []Quote{}
		for _, q := range treasuryQuotes {
			treasury = append(treasury, withLogo(q, flagURL("us")))
		}
		var vix *Quote
		if len(vixQuotes) > 0 {
			q := withLogo(vixQuotes[0], flagURL("us"))
			vix = &q
		}
		return marshalJSON(map[string]any{"treasury": treasury, "vix": vix})
	})
}

// ---- /api/market/forex ----

var forexPairs = []quoteEntry{
	{Symbol: "IDR=X", Name: "USD / IDR", CC: "id"},
	{Symbol: "EURUSD=X", Name: "EUR / USD", CC: "eu"},
	{Symbol: "USDJPY=X", Name: "USD / JPY", CC: "jp"},
	{Symbol: "GBPUSD=X", Name: "GBP / USD", CC: "gb"},
	{Symbol: "USDCNY=X", Name: "USD / CNY", CC: "cn"},
	{Symbol: "SGDIDR=X", Name: "SGD / IDR", CC: "sg"},
}

func (s *Server) marketForex(w http.ResponseWriter, r *http.Request) {
	s.marketCached(w, r, "market:forex", []byte(`{"pairs":[]}`), func(ctx context.Context) ([]byte, error) {
		quotes, allFail := s.fetchQuotes(ctx, forexPairs, true)
		if allFail {
			return nil, fmt.Errorf("yahoo: semua quote forex gagal")
		}
		return marshalJSON(map[string]any{"pairs": withFlags(quotes, forexPairs)})
	})
}

// ---- /api/market/commodities ----

type commodityQuote struct {
	Quote
	Emoji *string `json:"emoji"`
}

var commodityDefs = []quoteEntry{
	{Symbol: "GC=F", Name: "Gold (Emas)", Emoji: "🥇"},
	{Symbol: "SI=F", Name: "Silver (Perak)", Emoji: "🥈"},
	{Symbol: "PL=F", Name: "Platinum", Emoji: "⚪"},
	{Symbol: "CL=F", Name: "Crude Oil WTI", Emoji: "🛢️"},
	{Symbol: "BZ=F", Name: "Brent Crude Oil", Emoji: "🛢️"},
	{Symbol: "NG=F", Name: "Natural Gas", Emoji: "🔥"},
}

func (s *Server) marketCommodities(w http.ResponseWriter, r *http.Request) {
	s.marketCached(w, r, "market:commodities", []byte(`{"items":[]}`), func(ctx context.Context) ([]byte, error) {
		quotes, allFail := s.fetchQuotes(ctx, commodityDefs, true)
		if allFail {
			return nil, fmt.Errorf("yahoo: semua quote komoditas gagal")
		}
		emojiBySymbol := map[string]string{}
		for _, c := range commodityDefs {
			emojiBySymbol[c.Symbol] = c.Emoji
		}
		items := []commodityQuote{}
		for _, q := range quotes {
			item := commodityQuote{Quote: q}
			if e, ok := emojiBySymbol[q.Symbol]; ok {
				item.Emoji = &e
			}
			items = append(items, item)
		}
		return marshalJSON(map[string]any{"items": items})
	})
}

// ---- /api/market/crypto ----

var stablecoinIDs = map[string]bool{
	"tether": true, "usd-coin": true, "dai": true, "first-digital-usd": true,
	"ethena-usde": true, "binance-usd": true, "true-usd": true, "usdd": true,
	"frax": true, "paxos-standard": true, "gemini-dollar": true, "paypal-usd": true,
	"ripple-usd": true, "usds": true,
	"blackrock-usd-institutional-digital-liquidity-fund": true,
}

type cgMarket struct {
	ID                          string   `json:"id"`
	Symbol                      string   `json:"symbol"`
	Name                        string   `json:"name"`
	Image                       string   `json:"image"`
	CurrentPrice                float64  `json:"current_price"`
	MarketCap                   *float64 `json:"market_cap"`
	MarketCapRank               *int     `json:"market_cap_rank"`
	PriceChangePct24hInCurrency *float64 `json:"price_change_percentage_24h_in_currency"`
	PriceChangePct7dInCurrency  *float64 `json:"price_change_percentage_7d_in_currency"`
	SparklineIn7d               *struct {
		Price []float64 `json:"price"`
	} `json:"sparkline_in_7d"`
}

type cgTrendingCoin struct {
	Item struct {
		ID            string `json:"id"`
		Name          string `json:"name"`
		Symbol        string `json:"symbol"`
		Thumb         string `json:"thumb"`
		MarketCapRank *int   `json:"market_cap_rank"`
		Data          *struct {
			Price                    *float64 `json:"price"`
			MarketCap                *string  `json:"market_cap"`
			PriceChangePercentage24h *struct {
				USD *float64 `json:"usd"`
			} `json:"price_change_percentage_24h"`
		} `json:"data"`
	} `json:"item"`
}

type cryptoTop struct {
	ID        string    `json:"id"`
	Symbol    string    `json:"symbol"`
	Name      string    `json:"name"`
	Image     string    `json:"image"`
	Price     float64   `json:"price"`
	Change7d  float64   `json:"change7d"`
	MarketCap *float64  `json:"marketCap"`
	Spark     []float64 `json:"spark"`
}

type cryptoMover struct {
	ID        string  `json:"id"`
	Symbol    string  `json:"symbol"`
	Name      string  `json:"name"`
	Image     string  `json:"image"`
	Price     float64 `json:"price"`
	Change24h float64 `json:"change24h"`
	Rank      *int    `json:"rank"`
}

type cryptoTrending struct {
	ID        string   `json:"id"`
	Symbol    string   `json:"symbol"`
	Name      string   `json:"name"`
	Thumb     string   `json:"thumb"`
	Rank      *int     `json:"rank"`
	Price     *float64 `json:"price"`
	Change24h float64  `json:"change24h"`
	MarketCap *float64 `json:"marketCap"`
}

type cryptoGlobal struct {
	TotalMcap     float64 `json:"totalMcap"`
	Vol24h        float64 `json:"vol24h"`
	BtcDom        float64 `json:"btcDom"`
	EthDom        float64 `json:"ethDom"`
	McapChange24h float64 `json:"mcapChange24h"`
	ActiveCoins   float64 `json:"activeCoins"`
}

type fearGreed struct {
	Value          float64 `json:"value"`
	Classification string  `json:"classification"`
}

type cryptoResponse struct {
	Top       []cryptoTop      `json:"top"`
	Trending  []cryptoTrending `json:"trending"`
	Gainers   []cryptoMover    `json:"gainers"`
	Losers    []cryptoMover    `json:"losers"`
	Global    *cryptoGlobal    `json:"global"`
	FearGreed *fearGreed       `json:"fearGreed"`
	Error     string           `json:"error,omitempty"`
}

var nonDigitDotRe = regexp.MustCompile(`[^0-9.]+`)

// parseMcap meniru parseMcap di TS: "$49,989,433" → 49989433, kosong → null.
func parseMcap(s *string) *float64 {
	if s == nil {
		return nil
	}
	cleaned := nonDigitDotRe.ReplaceAllString(*s, "")
	if cleaned == "" {
		return nil
	}
	n, err := strconv.ParseFloat(cleaned, 64)
	if err != nil || !(n > 0) {
		return nil
	}
	return &n
}

func pctOr0(p *float64) float64 {
	if p == nil {
		return 0
	}
	return *p
}

func toMover(c cgMarket) cryptoMover {
	return cryptoMover{
		ID:        c.ID,
		Symbol:    strings.ToUpper(c.Symbol),
		Name:      c.Name,
		Image:     c.Image,
		Price:     c.CurrentPrice,
		Change24h: pctOr0(c.PriceChangePct24hInCurrency),
		Rank:      c.MarketCapRank,
	}
}

func (s *Server) marketCrypto(w http.ResponseWriter, r *http.Request) {
	// Negative-cache singkat: saat CoinGecko down, jangan buat setiap
	// pengunjung menunggu timeout upstream 15 dtk berulang-ulang.
	if s.negHit(r.Context(), "market:crypto") {
		writeBytes(w, http.StatusServiceUnavailable, mustJSON(cryptoResponse{
			Top: []cryptoTop{}, Trending: []cryptoTrending{},
			Gainers: []cryptoMover{}, Losers: []cryptoMover{},
			Global: nil, FearGreed: nil, Error: "unavailable",
		}), noStore)
		return
	}
	body, err := s.cached(r.Context(), "market:crypto", 60*time.Second, func(ctx context.Context) ([]byte, error) {
		return s.computeCrypto(ctx)
	})
	if err != nil {
		s.markNeg("market:crypto", err)
		writeBytes(w, http.StatusServiceUnavailable, mustJSON(cryptoResponse{
			Top: []cryptoTop{}, Trending: []cryptoTrending{},
			Gainers: []cryptoMover{}, Losers: []cryptoMover{},
			Global: nil, FearGreed: nil, Error: "unavailable",
		}), noStore)
		return
	}
	writeBytes(w, http.StatusOK, body, publicCacheHeaders(60))
}

func (s *Server) computeCrypto(ctx context.Context) ([]byte, error) {
	type fetched struct {
		status int
		body   []byte
		err    error
	}
	fetch := func(url string) fetched {
		cctx, cancel := withTimeout(ctx, 15*time.Second)
		defer cancel()
		st, b, err := s.doUpstream(cctx, http.MethodGet, url, nil, nil)
		return fetched{st, b, err}
	}

	marketsURL := strings.TrimRight(s.coinGeckoBase, "/") + "/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&sparkline=true&price_change_percentage=24h,7d"
	trendingURL := strings.TrimRight(s.coinGeckoBase, "/") + "/api/v3/search/trending"
	globalURL := strings.TrimRight(s.coinGeckoBase, "/") + "/api/v3/global"
	fngURL := strings.TrimRight(s.fngBase, "/") + "/fng/?limit=1"

	var marketsRes, trendingRes, globalRes, fngRes fetched
	var wg sync.WaitGroup
	wg.Add(4)
	go func() { defer wg.Done(); marketsRes = fetch(marketsURL) }()
	go func() { defer wg.Done(); trendingRes = fetch(trendingURL) }()
	go func() { defer wg.Done(); globalRes = fetch(globalURL) }()
	go func() { defer wg.Done(); fngRes = fetch(fngURL) }()
	wg.Wait()

	if marketsRes.err != nil || !is2xx(marketsRes.status) {
		return nil, fmt.Errorf("CoinGecko markets tidak tersedia")
	}
	var markets []cgMarket
	if err := json.Unmarshal(marketsRes.body, &markets); err != nil {
		return nil, err
	}

	nonStable := []cgMarket{}
	for _, c := range markets {
		if !stablecoinIDs[c.ID] {
			nonStable = append(nonStable, c)
		}
	}

	top := []cryptoTop{}
	topCount := len(nonStable)
	if topCount > 10 {
		topCount = 10
	}
	for _, c := range nonStable[:topCount] {
		spark := []float64{}
		if c.SparklineIn7d != nil && c.SparklineIn7d.Price != nil {
			spark = c.SparklineIn7d.Price
		}
		top = append(top, cryptoTop{
			ID: c.ID, Symbol: strings.ToUpper(c.Symbol), Name: c.Name, Image: c.Image,
			Price: c.CurrentPrice, Change7d: pctOr0(c.PriceChangePct7dInCurrency),
			MarketCap: c.MarketCap, Spark: spark,
		})
	}

	byChange := []cgMarket{}
	for _, c := range nonStable {
		if c.PriceChangePct24hInCurrency != nil {
			byChange = append(byChange, c)
		}
	}
	gainersSorted := append([]cgMarket(nil), byChange...)
	sort.SliceStable(gainersSorted, func(i, j int) bool {
		return pctOr0(gainersSorted[i].PriceChangePct24hInCurrency) > pctOr0(gainersSorted[j].PriceChangePct24hInCurrency)
	})
	losersSorted := append([]cgMarket(nil), byChange...)
	sort.SliceStable(losersSorted, func(i, j int) bool {
		return pctOr0(losersSorted[i].PriceChangePct24hInCurrency) < pctOr0(losersSorted[j].PriceChangePct24hInCurrency)
	})
	gainers := []cryptoMover{}
	for _, c := range gainersSorted {
		if len(gainers) >= 5 {
			break
		}
		gainers = append(gainers, toMover(c))
	}
	losers := []cryptoMover{}
	for _, c := range losersSorted {
		if len(losers) >= 5 {
			break
		}
		losers = append(losers, toMover(c))
	}

	trending := []cryptoTrending{}
	if trendingRes.err == nil && is2xx(trendingRes.status) {
		var t struct {
			Coins []cgTrendingCoin `json:"coins"`
		}
		if err := json.Unmarshal(trendingRes.body, &t); err == nil {
			for _, x := range t.Coins {
				if len(trending) >= 10 {
					break
				}
				entry := cryptoTrending{
					ID: x.Item.ID, Symbol: strings.ToUpper(x.Item.Symbol), Name: x.Item.Name,
					Thumb: x.Item.Thumb, Rank: x.Item.MarketCapRank,
				}
				if x.Item.Data != nil {
					entry.Price = x.Item.Data.Price
					entry.MarketCap = parseMcap(x.Item.Data.MarketCap)
					if x.Item.Data.PriceChangePercentage24h != nil {
						entry.Change24h = pctOr0(x.Item.Data.PriceChangePercentage24h.USD)
					}
				}
				trending = append(trending, entry)
			}
		}
	}

	var global *cryptoGlobal
	if globalRes.err == nil && is2xx(globalRes.status) {
		var g struct {
			Data struct {
				TotalMarketCap struct {
					USD *float64 `json:"usd"`
				} `json:"total_market_cap"`
				TotalVolume struct {
					USD *float64 `json:"usd"`
				} `json:"total_volume"`
				MarketCapPercentage struct {
					BTC *float64 `json:"btc"`
					ETH *float64 `json:"eth"`
				} `json:"market_cap_percentage"`
				MarketCapChangePercentage24hUSD *float64 `json:"market_cap_change_percentage_24h_usd"`
				ActiveCryptocurrencies          *float64 `json:"active_cryptocurrencies"`
			} `json:"data"`
		}
		if err := json.Unmarshal(globalRes.body, &g); err == nil &&
			g.Data.TotalMarketCap.USD != nil && g.Data.TotalVolume.USD != nil &&
			g.Data.MarketCapPercentage.BTC != nil && g.Data.MarketCapPercentage.ETH != nil &&
			g.Data.MarketCapChangePercentage24hUSD != nil && g.Data.ActiveCryptocurrencies != nil {
			global = &cryptoGlobal{
				TotalMcap:     *g.Data.TotalMarketCap.USD,
				Vol24h:        *g.Data.TotalVolume.USD,
				BtcDom:        *g.Data.MarketCapPercentage.BTC,
				EthDom:        *g.Data.MarketCapPercentage.ETH,
				McapChange24h: *g.Data.MarketCapChangePercentage24hUSD,
				ActiveCoins:   *g.Data.ActiveCryptocurrencies,
			}
		}
	}

	var fg *fearGreed
	if fngRes.err == nil && is2xx(fngRes.status) {
		var f struct {
			Data []struct {
				Value               string `json:"value"`
				ValueClassification string `json:"value_classification"`
			} `json:"data"`
		}
		if err := json.Unmarshal(fngRes.body, &f); err == nil && len(f.Data) > 0 {
			if v, err := strconv.ParseFloat(f.Data[0].Value, 64); err == nil {
				fg = &fearGreed{Value: v, Classification: f.Data[0].ValueClassification}
			}
		}
	}

	return marshalJSON(cryptoResponse{
		Top: top, Trending: trending, Gainers: gainers, Losers: losers,
		Global: global, FearGreed: fg,
	})
}

// ---- /api/market/etf ----

type etfCategoryDef struct {
	Key   string
	En    string
	ID    string
	Items []quoteEntry
}

var etfCategoriesDef = []etfCategoryDef{
	{
		Key: "halal", En: "Halal ETF", ID: "ETF Halal",
		Items: []quoteEntry{
			{Symbol: "SPUS", Name: "SP Funds S&P 500 Sharia", CC: "us", Issuer: "spfunds.us"},
			{Symbol: "HLAL", Name: "Wahed FTSE USA Shariah", CC: "us", Issuer: "wahedinvest.com"},
			{Symbol: "IGDA.L", Name: "Invesco Dow Jones Islamic Global", CC: "ie", Issuer: "invesco.com"},
			{Symbol: "ISDU.L", Name: "iShares MSCI USA Islamic", CC: "ie", Issuer: "ishares.com"},
		},
	},
	{
		Key: "sp500", En: "S&P 500 ETF", ID: "ETF S&P 500",
		Items: []quoteEntry{
			{Symbol: "VOO", Name: "Vanguard S&P 500", CC: "us", Issuer: "vanguard.com"},
			{Symbol: "SPY", Name: "SPDR S&P 500 Trust", CC: "us", Issuer: "ssga.com"},
			{Symbol: "CSPX.L", Name: "iShares Core S&P 500", CC: "ie", Issuer: "ishares.com"},
			{Symbol: "VUAG.L", Name: "Vanguard S&P 500 (Acc)", CC: "ie", Issuer: "vanguard.com"},
		},
	},
	{
		Key: "tech", En: "Technology & AI ETF", ID: "ETF Teknologi & AI",
		Items: []quoteEntry{
			{Symbol: "QQQ", Name: "Invesco QQQ Trust", CC: "us", Issuer: "invesco.com"},
			{Symbol: "SCHG", Name: "Schwab US Large-Cap Growth", CC: "us", Issuer: "schwab.com"},
			{Symbol: "VGT", Name: "Vanguard Information Technology", CC: "us", Issuer: "vanguard.com"},
			{Symbol: "CNDX.L", Name: "iShares Nasdaq 100", CC: "ie", Issuer: "ishares.com"},
		},
	},
	{
		Key: "dividend", En: "Dividend ETF", ID: "ETF Dividen",
		Items: []quoteEntry{
			{Symbol: "SCHD", Name: "Schwab US Dividend Equity", CC: "us", Issuer: "schwab.com"},
			{Symbol: "VYM", Name: "Vanguard High Dividend Yield", CC: "us", Issuer: "vanguard.com"},
			{Symbol: "VIG", Name: "Vanguard Dividend Appreciation", CC: "us", Issuer: "vanguard.com"},
			{Symbol: "VHYL.L", Name: "Vanguard FTSE All-World High Div", CC: "ie", Issuer: "vanguard.com"},
		},
	},
}

type etfItem struct {
	Quote
	AUM *float64 `json:"aum"`
}

type etfCategory struct {
	Key   string    `json:"key"`
	En    string    `json:"en"`
	ID    string    `json:"id"`
	Items []etfItem `json:"items"`
}

// fetchAUm mengambil AUM (marketCap FMP) per simbol secara paralel.
// Tanpa FMP_API_KEY peta dikembalikan kosong — harga tetap jalan.
func (s *Server) fetchAUM(ctx context.Context, symbols []string) map[string]float64 {
	out := map[string]float64{}
	key := s.cfg.FMPAPIKey
	if key == "" {
		return out
	}
	var mu sync.Mutex
	var wg sync.WaitGroup
	sem := make(chan struct{}, 8)
	for _, symbol := range symbols {
		wg.Add(1)
		go func(sym string) {
			defer wg.Done()
			sem <- struct{}{}
			defer func() { <-sem }()

			u := fmt.Sprintf("%s/stable/profile?symbol=%s&apikey=%s",
				strings.TrimRight(s.fmpBase, "/"), url.QueryEscape(sym), url.QueryEscape(key))
			cctx, cancel := withTimeout(ctx, 10*time.Second)
			defer cancel()
			status, body, err := s.doUpstream(cctx, http.MethodGet, u, nil, nil)
			if err != nil || !is2xx(status) {
				return
			}
			var rows []struct {
				MarketCap *float64 `json:"marketCap"`
			}
			if err := json.Unmarshal(body, &rows); err != nil || len(rows) == 0 {
				return
			}
			if rows[0].MarketCap != nil && *rows[0].MarketCap > 0 {
				mu.Lock()
				out[sym] = *rows[0].MarketCap
				mu.Unlock()
			}
		}(symbol)
	}
	wg.Wait()
	return out
}

func (s *Server) marketETF(w http.ResponseWriter, r *http.Request) {
	s.marketCached(w, r, "market:etf", []byte(`{"top":[],"categories":[{"key":"halal","en":"Halal ETF","id":"ETF Halal","items":[]},{"key":"sp500","en":"S&P 500 ETF","id":"ETF S&P 500","items":[]},{"key":"tech","en":"Technology & AI ETF","id":"ETF Teknologi & AI","items":[]},{"key":"dividend","en":"Dividend ETF","id":"ETF Dividen","items":[]}]}`), func(ctx context.Context) ([]byte, error) {

		allDefs := []quoteEntry{}
		allSymbols := []string{}
		for _, c := range etfCategoriesDef {
			allDefs = append(allDefs, c.Items...)
			for _, e := range c.Items {
				allSymbols = append(allSymbols, e.Symbol)
			}
		}

		// Quote dan AUM independen — jalankan paralel, bukan sekuensial.
		var quotes []Quote
		var allFail bool
		var aumMap map[string]float64
		var ewg sync.WaitGroup
		ewg.Add(2)
		go func() {
			defer ewg.Done()
			quotes, allFail = s.fetchQuotes(ctx, allDefs, true)
		}()
		go func() {
			defer ewg.Done()
			aumMap = s.fetchAUM(ctx, allSymbols)
		}()
		ewg.Wait()
		if allFail {
			return nil, fmt.Errorf("yahoo: semua quote ETF gagal")
		}

		quoteBySymbol := map[string]Quote{}
		quoteByName := map[string]Quote{}
		for _, q := range quotes {
			quoteBySymbol[q.Symbol] = q
			quoteByName[q.Name] = q
		}

		ccBySymbol := map[string]string{}
		issuerBySymbol := map[string]string{}
		for _, c := range etfCategoriesDef {
			for _, e := range c.Items {
				ccBySymbol[e.Symbol] = e.CC
				issuerBySymbol[e.Symbol] = e.Issuer
			}
		}

		categories := []etfCategory{}
		for _, cat := range etfCategoriesDef {
			outCat := etfCategory{Key: cat.Key, En: cat.En, ID: cat.ID, Items: []etfItem{}}
			for _, def := range cat.Items {
				q, ok := quoteBySymbol[def.Symbol]
				if !ok {
					// Yahoo kadang mengembalikan simbol tanpa suffix ".L".
					// Nama quote di sini dipaksa = nama def (preferProvidedName),
					// jadi fallback berdasarkan nama aman dan sesuai niat versi TS.
					q, ok = quoteByName[def.Name]
				}
				if !ok {
					continue
				}
				q.Symbol = def.Symbol
				q.Name = def.Name
				cc := ccBySymbol[def.Symbol]
				if cc == "" {
					cc = "us"
				}
				q.Logo = strPtr(flagURL(cc))

				item := etfItem{Quote: q}
				if aum, ok := aumMap[def.Symbol]; ok {
					item.AUM = &aum
				}
				outCat.Items = append(outCat.Items, item)
			}
			categories = append(categories, outCat)
		}

		// Top 10 global berdasarkan AUM; logo diganti logo penerbit.
		seen := map[string]bool{}
		top := []etfItem{}
		for _, c := range categories {
			for _, e := range c.Items {
				if seen[e.Symbol] || e.AUM == nil {
					continue
				}
				seen[e.Symbol] = true
				top = append(top, e)
			}
		}
		sort.SliceStable(top, func(i, j int) bool {
			return *top[i].AUM > *top[j].AUM
		})
		if len(top) > 10 {
			top = top[:10]
		}
		for i := range top {
			domain := issuerBySymbol[top[i].Symbol]
			top[i].Logo = strPtr(logoURL(domain))
		}

		return marshalJSON(map[string]any{"top": top, "categories": categories})
	})
}
