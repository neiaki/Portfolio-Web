-- ─────────────────────────────────────────────────────────────────
-- Security hardening: projects bucket
--
-- Hapus write policy `authenticated` pada bucket `projects` yang
-- tertinggal dari seed awal. Migration 004 mencabut ekuivalennya di
-- bucket `certificates`, tetapi tiga policy projects tidak pernah
-- ikut dicabut. Bila signup/auth Supabase kelak diaktifkan, user
-- ter-autentikasi mana pun bisa insert/update/delete objek di bucket
-- publik ini (defacement thumbnail/screenshot proyek).
--
-- Jalankan lewat SQL Editor (cloud) setelah 001–006. Idempotent.
-- ─────────────────────────────────────────────────────────────────
drop policy if exists "Auth upload projects bucket" on storage.objects;
drop policy if exists "Auth update projects bucket" on storage.objects;
drop policy if exists "Auth delete projects bucket" on storage.objects;
