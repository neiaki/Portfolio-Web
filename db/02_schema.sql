-- Skema aplikasi, diturunkan dari supabase/migrations/001,
-- 002 (hanya kolom credential_id — storage Supabase tidak ikut),
-- 003, 004 (hardening), dan 006 (kolom description_en).
-- Nama tabel, kolom, tipe, default, dan fungsi RPC sama persis dengan
-- bentuk di src/types/database.ts. Urutan kolom mengikuti tipe ts itu.

-- Profile (single row)
create table if not exists profile (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  username text unique not null,
  avatar_url text,
  bio text,
  tagline text,
  cv_url text,
  social_links jsonb default '{}',
  is_open_to_work boolean default true,
  updated_at timestamptz default now()
);

-- Projects
create table if not exists projects (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  description text not null,
  description_en text,
  long_description text,
  thumbnail_url text,
  screenshots text[] default '{}',
  tech_stack text[] default '{}',
  website_url text,
  source_url text,
  is_featured boolean default false,
  created_at timestamptz default now()
);

-- Certificates (credential_id dari migration 002)
create table if not exists certificates (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  issuer text not null,
  thumbnail_url text,
  certificate_url text,
  credential_id text,
  issued_date date not null
);

-- API response cache (server-only sejak hardening 004: tanpa policy publik)
create table if not exists api_cache (
  key text primary key,
  data jsonb not null,
  expires_at timestamptz not null
);

-- Post views counter (migration 003)
create table if not exists post_views (
  slug text primary key,
  views bigint not null default 0,
  updated_at timestamptz not null default now()
);

-- RLS aktif di semua tabel. service_role bypass RLS (atribut peran),
-- jadi penulisan server tidak butuh policy tambahan.
alter table profile enable row level security;
alter table projects enable row level security;
alter table certificates enable row level security;
alter table api_cache enable row level security;
alter table post_views enable row level security;

-- Policy baca publik. CREATE POLICY tidak punya IF NOT EXISTS, jadi
-- DROP POLICY IF EXISTS dulu agar file ini bisa dijalankan ulang.
drop policy if exists "Public read profile" on profile;
create policy "Public read profile" on profile for select using (true);

drop policy if exists "Public read projects" on projects;
create policy "Public read projects" on projects for select using (true);

drop policy if exists "Public read certificates" on certificates;
create policy "Public read certificates" on certificates for select using (true);

drop policy if exists "Public read post_views" on post_views;
create policy "Public read post_views" on post_views for select using (true);

-- api_cache SENGAJA tanpa policy publik (keadaan final migration 004):
-- hanya service_role yang membaca/menulis, lewat bypass RLS.
drop policy if exists "Public read api_cache" on api_cache;

-- ─── RPC: increment_post_views ──────────────────────────────────
-- Versi final migration 004: slug divalidasi, SECURITY DEFINER.
-- Owner fungsi adalah peran yang menjalankan init (postgres superuser
-- pada entrypoint), yang melewati RLS — sama seperti supabase_admin
-- pada Supabase. Hak EXECUTE diatur di 03_grants.sql.
create or replace function increment_post_views(post_slug text)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  new_views bigint;
begin
  if post_slug !~ '^[a-z0-9-]{1,100}$' then
    raise exception 'invalid slug';
  end if;

  insert into post_views (slug, views, updated_at)
  values (post_slug, 1, now())
  on conflict (slug) do update
    set views = post_views.views + 1,
        updated_at = now()
  returning views into new_views;

  return new_views;
end;
$$;

-- Seed: initial profile (sama dengan migration 001)
insert into profile (full_name, username, bio, tagline, is_open_to_work)
values (
  'Febiyanto Rizki Qurbandi',
  'neki',
  'A passionate software engineer and 3D artist based in Indonesia. I love building things on the web, crafting 3D assets, and tinkering with Linux.',
  'Software Engineer · 3D Artist · Linux Enthusiast',
  true
) on conflict (username) do nothing;
