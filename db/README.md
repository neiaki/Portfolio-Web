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
Storage. Bagian berikut mendokumentasikan backup terjadwal, studio
internal, dan pull sync dari Supabase Studio. Semua jalur script dan log
berada di VPS pada direktori `/opt/ekiportfolio`.

## Backup terjadwal ke Supabase Storage

Setiap 15 menit, satu rantai cron user `ubuntu` di VPS menjalankan
berurutan: backup dump, mirror berkas, lalu pull sync (detail pull sync di
bawah). Seluruh rantai dibungkus `flock -n /opt/ekiportfolio/phase3.lock`
agar tidak pernah tumpang tindih dengan sendirinya; bila lock terpegang,
run langsung berhenti. Log terpisah per tahap:

- `/opt/ekiportfolio/logs/backup.log`
- `/opt/ekiportfolio/logs/mirror.log`
- `/opt/ekiportfolio/logs/sync.log` dan konflik: `sync-conflicts.log`

### 1. Dump database (`scripts/backup-to-supabase.py`)

`pg_dump -Fc` dari container `db` VPS lewat `docker exec`, diunggah ke
bucket privat `db-backups` di Supabase Storage (bucket dibuat otomatis bila
belum ada). Kredensial cloud dibaca dari file env yang path-nya ditentukan
variabel lingkungan proses `MIGRATION_ENV` (di VPS:
`/opt/ekiportfolio/migration.env`). Nama berkas bertanda waktu UTC:
`portfolio-YYYYMMDDTHHMMSSZ.dump`. Dump lokal hanya ada selama proses:
dihapus setelah ukuran objek remote terbukti sama dengan berkas lokal.
Bila unggahan atau verifikasi gagal, proses berhenti dengan exit != 0 dan
dump lokal SENGAJA dipertahankan untuk diperiksa manual.

Retensi, berdasarkan nama berkas bertanda waktu UTC:

- hari berjalan (UTC): simpan 96 dump terakhir;
- 14 hari sebelumnya: simpan satu dump pertama (paling awal) per hari;
- selain itu dihapus dari bucket `db-backups`.

Nama yang tidak cocok pola timestamp tidak pernah disentuh pruning.

### 2. Mirror berkas (`scripts/mirror-files.py`)

Direktori host `/opt/ekiportfolio/files/{certificates,projects}`
disinkronkan satu arah ke bucket Supabase Storage yang sama. Berkas hanya
diunggah bila objek remote tidak ada atau ukuran/etagnya berbeda, memakai
header upsert. Mirror tidak pernah menghapus objek remote apa pun.

### Cara restore dump

Ambil berkas dump dari bucket `db-backups` (Storage API atau dashboard
Supabase) ke mesin lokal/VPS, mis. menjadi `latest.dump`. Verifikasi dulu
ke PostgreSQL sementara, jangan langsung ke database produksi:

```sh
docker run -d --name restore-check \
  -e POSTGRES_PASSWORD=<password-sementara> -e POSTGRES_DB=portfolio \
  postgres:17.12-alpine3.24
docker cp latest.dump restore-check:/tmp/latest.dump
docker exec restore-check pg_restore -U postgres -d portfolio \
  --no-owner --no-privileges /tmp/latest.dump
docker exec restore-check psql -U postgres -d portfolio \
  -c "select count(*) from certificates;"
docker rm -f restore-check   # bersihkan uji setelah selesai
```

Restore produksi hanya setelah verifikasi di atas cocok: hentikan penulis
(`api`/`web`) lebih dulu, lalu `pg_restore --clean --if-exists` ke database
`portfolio` pada container `db`, lalu hidupkan kembali service. Dump
produksi pertama selalu dibuat dari keadaan sebelum restore, jadi uji
sementara di atas adalah langkah wajib.

## Studio database internal (pgAdmin4, hanya lewat SSH tunnel)

Service `studio` pada profil compose `studio` memakai image terpin
`dpage/pgadmin4:9.20.0`, limit memori 512M, volume data bernama
`studio_data`, dan HANYA terpublish ke loopback VPS `127.0.0.1:5433`.
Tidak ada port publik baru. Kredensial login pgAdmin berasal dari variabel
lingkungan `PGADMIN_DEFAULT_EMAIL` dan `PGADMIN_DEFAULT_PASSWORD` pada file
env VPS (tidak ada nilai di repository).

Menyalakan di VPS (sekali, dari direktori app):

```sh
docker compose -p ekiportfolio-staging \
  --env-file /opt/ekiportfolio/staging.env \
  --profile studio up -d studio
```

Membuka dari mesin pemilik lewat SSH tunnel — tunnel persisnya:

```sh
ssh -L 5433:127.0.0.1:5433 ubuntu@<IP-VPS>
```

(ganti `<IP-VPS>` dengan alamat/IP server; bila memakai alias SSH yang
sudah terdaftar di `~/.ssh/config`, nama alias itu boleh menggantikan
`ubuntu@<IP-VPS>`). Selama sesi SSH itu terbuka, buka
<http://127.0.0.1:5433> di browser. Login memakai email dan password dari
`PGADMIN_DEFAULT_EMAIL` / `PGADMIN_DEFAULT_PASSWORD` pada
`/opt/ekiportfolio/staging.env` di VPS.

`db/servers.json` adalah templat koneksi pgAdmin ke host internal `db`
port 5432, user `postgres`, database `portfolio`, TANPA password tersimpan
(`SavePassword: false`). Bila entri server belum muncul otomatis, impor
manual: klik kanan node `Servers` di panel browser pgAdmin lalu
`Import Servers...`, pilih berkas `servers.json` ini (di dalam container
ter-mount di `/pgadmin4/servers.json`). Saat koneksi dibuka, pgAdmin akan
meminta password database: masukkan nilai `POSTGRES_PASSWORD` dari
`/opt/ekiportfolio/staging.env` di VPS. Edit lewat studio menulis langsung
ke PostgreSQL VPS; pull sync di bawah tidak akan menimpanya diam-diam.

## Pull sync Supabase Studio ke VPS (`scripts/sync-from-supabase.py`)

Alur editor kedua: perubahan yang dilakukan di Supabase Studio (cloud)
ditarik terjadwal ke PostgreSQL VPS setiap 15 menit. Pull sync membaca
baris cloud untuk `projects`, `certificates`, dan `profile` saja —
`post_views` dan `api_cache` TIDAK ikut. Baris VPS diakses lewat
postgrest-proxy internal dengan JWT service_role internal. Berkas pada
bucket cloud yang dirujuk baris yang diterapkan diunduh dulu ke volume VPS
(`/opt/ekiportfolio/files`) bila belum ada di sana, dan URL-nya
dinormalisasi ke `/files/<bucket>/<kunci>`.

Aturan anti-konflik tiga arah berbasis hash stabil per baris. Hash
terakhir yang sukses tersinkron disimpan di `/opt/ekiportfolio/sync-state.json`
di VPS. Ringkasnya:

- Row belum ada di VPS: diterapkan dari cloud.
- Row VPS belum berubah sejak sinkron terakhir: perubahan cloud diterapkan.
- Row berubah hanya di VPS (mis. lewat studio internal): dibiarkan; pull
  tidak pernah menimpa edit lokal.
- Row berubah di kedua sisi sejak sinkron terakhir dengan hasil berbeda:
  row dilewati, konflik dicatat (id + tabel) ke `sync-conflicts.log`,
  row lain tetap diproses. Nilai VPS selalu menang dalam konflik.
- Penghapusan di cloud diterapkan ke VPS hanya bila row VPS masih sama
  persis dengan hash tersinkron terakhir. Row yang hanya ada di VPS dan
  belum pernah tersinkron (mis. sertifikat lokal) tidak pernah dihapus.

Menjalankan manual di VPS (aman diulang; file lock mencegah tumpang
tindih):

```sh
MIGRATION_ENV=/opt/ekiportfolio/migration.env \
STAGING_ENV=/opt/ekiportfolio/staging.env \
FILES_ROOT=/opt/ekiportfolio/files \
STATE_FILE=/opt/ekiportfolio/sync-state.json \
python3 scripts/sync-from-supabase.py
```

## Batasan: replikasi dua arah subscription belum dibangun

Dokumentasi resmi Supabase hanya mendokumentasikan Supabase sebagai
publisher ke database eksternal sebagai subscriber. Arah sebaliknya —
VPS sebagai publisher dan Supabase terkelola sebagai subscriber —
membutuhkan eksekusi SQL sebagai `postgres` langsung di Supabase yang
tidak tersedia pada fase ini. Karena itu pull sync terjadwal di atas
adalah jalur resmi fase ini untuk arah cloud ke VPS, dan tidak ada
replikasi dua arah (VPS ke cloud secara real-time) yang dibangun.
Perubahan di VPS studio tidak terunggah balik ke cloud secara otomatis;
salinan luar server dijaga oleh dump terjadwal dan mirror berkas.
