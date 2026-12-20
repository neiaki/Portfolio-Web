// Backend Go untuk portfolio ini (pengganti src/app/api/** versi Next.js).
//
// Frontend tetap Next.js; di production/development request /api/*
// di-rewrite oleh next.config.ts ke proses ini (env BACKEND_API_URL).
// Lihat backend/README.md untuk panduan menjalankan & mengetes.
//
// Menjalankan secara lokal:
//
//	cd backend && go run ./cmd/server
//
// Proses otomatis membaca ../.env.local (file env yang sama dengan Next.js).
package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"runtime/debug"
	"syscall"
	"time"

	"ekiportfolio/backend/internal/blog"
	"ekiportfolio/backend/internal/cache"
	"ekiportfolio/backend/internal/config"
	"ekiportfolio/backend/internal/handlers"
	"ekiportfolio/backend/internal/ratelimit"
	"ekiportfolio/backend/internal/supabase"
)

// vcsRevision diisi saat build via -ldflags "-X main.vcsRevision=<sha>"
// (Docker/CI). Build lokal dari checkout git otomatis terisi dari VCS Go.
var vcsRevision string

func main() {
	log.SetFlags(log.LstdFlags)

	// Development lokal: muat .env dari folder saat ini & satu level di atas
	// (repo root punya .env.local). Di production env berasal dari Docker/Coolify.
	config.LoadDotEnv(".env.local", ".env", filepath.Join("..", ".env.local"), filepath.Join("..", ".env"))

	cfg := config.Load()

	supa := supabase.New(cfg, &http.Client{Timeout: 20 * time.Second})

	// Lapisan persisten cache hanya aktif bila service role tersedia —
	// persis seperti isAdminConfigured() di lib/api-cache.ts.
	var persistent cache.PersistentStore
	if supa.AdminConfigured() {
		persistent = supa
	}
	c := cache.New(persistent)

	limiter := ratelimit.NewWithTrusted(cfg.TrustedProxyCIDRs)
	defer limiter.Close()

	blogStore := blog.NewStore(filepath.Join(cfg.ContentDir, "blog"))

	srv := handlers.New(cfg, supa, c, limiter, blogStore)

	server := &http.Server{
		Addr:              cfg.Addr(),
		Handler:           srv.Mux(),
		ReadHeaderTimeout: 5 * time.Second,
		// Batasi waktu baca request penuh (header+body); body terbesar
		// adalah POST /api/contact yang sudah dibatasi 16KB di handler.
		ReadTimeout: 30 * time.Second,
		// Endpoint market bisa menunggu upstream sampai puluhan detik
		// saat cache cold; beri ruang 60 dtk untuk menulis respons.
		WriteTimeout: 60 * time.Second,
		IdleTimeout:  120 * time.Second,
	}

	// Graceful shutdown: SIGTERM dari Docker/Coolify → selesaikan request.
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	go func() {
		rev := vcsRevision
		if rev == "" {
			// Build lokal polos: ambil dari buildinfo VCS Go bila tersedia.
			if info, ok := debug.ReadBuildInfo(); ok {
				for _, s := range info.Settings {
					if s.Key == "vcs.revision" {
						rev = s.Value
						break
					}
				}
			}
		}
		if rev == "" {
			rev = "dev"
		}
		log.Printf("backend Go mendengarkan di %s (content=%s, supabase=%v, rev=%s)", cfg.Addr(), cfg.ContentDir, supa.Configured(), rev)
		if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("server berhenti: %v", err)
		}
	}()

	<-ctx.Done()
	log.Println("menerima sinyal berhenti, mematikan server...")

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := server.Shutdown(shutdownCtx); err != nil {
		log.Printf("shutdown tidak bersih: %v", err)
	}
	os.Exit(0)
}
