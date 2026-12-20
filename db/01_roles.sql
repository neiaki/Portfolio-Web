-- Peran database untuk PostgREST internal (tanpa Supabase):
--   authenticator : peran LOGIN yang dipakai PostgREST untuk konek ke
--                   PostgreSQL, lalu SET ROLE per request mengikuti claim
--                   `role` pada JWT (anon / authenticated / service_role).
--   anon          : baca publik (RLS + grant SELECT menentukan yang boleh).
--   authenticated : setara anon untuk aplikasi ini (tidak ada login user).
--   service_role  : bypass RLS, khusus server (tulis api_cache, RPC views).
--
-- File ini dijalankan oleh entrypoint PostgreSQL (psql), BUKAN klien SQL
-- biasa: password authenticator dibaca dari environment proses lewat
-- \getenv agar tidak ada secret yang tertulis di repository.
-- WAJIB: env POSTGRES_AUTHENTICATOR_PASSWORD terisi sebelum file ini jalan.
-- Hanya untuk database kosong/fresh (CREATE ROLE tanpa IF NOT EXISTS).

\getenv authenticator_password POSTGRES_AUTHENTICATOR_PASSWORD

create role authenticator login noinherit nocreatedb nocreaterole nosuperuser
  password :'authenticator_password';
create role anon nologin noinherit;
create role authenticated nologin noinherit;
create role service_role nologin noinherit bypassrls;

-- authenticator harus menjadi anggota ketiga peran agar bisa SET ROLE.
grant anon, authenticated, service_role to authenticator;

grant usage on schema public to authenticator, anon, authenticated, service_role;
