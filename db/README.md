# Database internal: PostgreSQL + PostgREST

Pengganti Supabase cloud untuk deployment VPS. Tidak ada secret di folder
ini — semua kredensial datang dari environment (UI Coolify / env VPS).

## Isi folder

| File | Fungsi |
|---|---|
| `01_roles.sql` | Peran `authenticator`, `anon`, `authenticated`, `service_role` (+ password authenticator dari env) |
| `02_schema.sql` | Tabel `profile`, `projects`, `certificates`, `api_cache`, `post_views`, RLS, fungsi `increment_post_views`, seed profile |
| `03_grants.sql` | Hak baca publik, tulis `service_role`, EXECUTE RPC hanya `service_role` |
| `postgrest-proxy.conf` | Nginx strip prefix `/rest/v1` → `/` untuk PostgREST |
| `postgrest-ready.conf` | Konfigurasi `server-host=localhost` khusus healthcheck `postgrest --ready` |

Skema diturunkan dari `supabase/migrations/001`–`004` dan `006`
(kolom `description_en` dan `credential_id` termasuk; skema storage
Supabase tidak ikut). Keadaan final sesuai hardening 004: `api_cache`
tidak bisa dibaca anon, RPC hanya bisa dipanggil `service_role`.

## Inisialisasi otomatis (compose)

Service `db` men-mount folder ini ke `/docker-entrypoint-initdb.d`.
Saat volume `db_data` kosong, PostgreSQL menjalankan file `.sql` secara
urut nama (`01` → `02` → `03`) sekali saja. File non-SQL diabaikan
entrypoint. Env wajib sebelum start pertama: `POSTGRES_PASSWORD`,
`POSTGRES_AUTHENTICATOR_PASSWORD`, `POSTGREST_JWT_SECRET` (min. 32
karakter).

## Penerapan manual (psql)

Hanya untuk database kosong, urut `01` → `02` → `03`, dengan
`POSTGRES_AUTHENTICATOR_PASSWORD` terisi di environment proses psql
(dibaca `01_roles.sql` lewat `\getenv`):

```sh
psql -v ON_ERROR_STOP=1 -f db/01_roles.sql
psql -v ON_ERROR_STOP=1 -f db/02_schema.sql
psql -v ON_ERROR_STOP=1 -f db/03_grants.sql
```

`01_roles.sql` khusus psql (meta-command `\getenv`) dan hanya untuk
database fresh karena `CREATE ROLE` tanpa `IF NOT EXISTS`.

## Kenapa ada proxy?

PostgREST polos melayani tabel di root (`/projects`) dan tidak punya
konfigurasi base-path. Kode aplikasi sudah mengharapkan bentuk Supabase
(`/rest/v1/projects`) di dua tempat: supabase-js (`new URL("rest/v1",
baseUrl)`) dan klien Go (`baseURL + "/rest/v1/" + tabel`). Container
`postgrest-proxy` men-strip prefix itu persis seperti Kong pada Supabase
cloud, jadi kode tidak berubah dan URL internal cukup
`http://postgrest-proxy:3000` pada variabel yang sudah dikenal kode.

## Berkas

URL berkas memakai pola bucket lama: `/files/certificates/<kunci>` dan
`/files/projects/<kunci>`, disajikan backend Go dari volume `files_data`
(`FILES_DIR=/app/files` di compose). Salinan file tetap ada di Supabase
Storage pada fase ini. Backup database dan studio adalah fase lanjutan.
