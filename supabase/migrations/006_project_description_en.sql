-- ─── Deskripsi proyek berbahasa Inggris ─────────────────────────────
-- Sebelumnya satu kolom `description` (Indonesia) dipakai untuk kedua
-- locale, sehingga halaman EN (meta description, kartu, detail) ikut
-- berbahasa Indonesia. Kolom baru ini khusus locale EN; kode jatuh ke
-- `description` bila kolom ini kosong (proyek baru dari GitHub fallback
-- mengisinya dari repo config, bukan DB).
alter table projects
  add column if not exists description_en text;

update projects
set description_en = 'Task & project management platform for university students and lecturers — submit, review, and track class progress in one dashboard.'
where slug = 'sistem-informasi-manajemen';

update projects
set description_en = 'Computer Laboratory Inventory Information System — SMK Bintang Nusantara.'
where slug = 'inventaris-lab';

update projects
set description_en = 'Collection of stylized-realistic 3D assets for games, cinematics, and visual storytelling — interactive web-based models using Three.js.'
where slug = 'portofolio-3d-asset';
