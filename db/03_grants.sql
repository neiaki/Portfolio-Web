-- Hak akses tabel/fungsi untuk peran PostgREST. Dipisah dari skema agar
-- urutan init aman: peran (01) -> skema (02) -> hak akses (03).
-- RLS tetap menjadi lapis kedua di atas grant ini.

-- Tidak ada hak untuk PUBLIC secara default.
revoke all on profile, projects, certificates, api_cache, post_views from public;

-- Baca publik (anon + authenticated), sesuai policy SELECT di 02_schema.sql.
grant select on profile, projects, certificates, post_views to anon, authenticated;

-- service_role: baca+tulis semua tabel aplikasi (bypass RLS).
-- api_cache hanya masuk sini (server-only, migration 004).
grant select, insert, update, delete
  on profile, projects, certificates, api_cache, post_views
  to service_role;

-- RPC increment hanya untuk service_role (keadaan final migration 004).
-- CREATE FUNCTION memberi EXECUTE ke PUBLIC secara default, jadi cabut
-- dulu dari semua peran sebelum memberi ke service_role.
revoke execute on function increment_post_views(text) from public, anon, authenticated;
grant execute on function increment_post_views(text) to service_role;
