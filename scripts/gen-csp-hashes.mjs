#!/usr/bin/env node
// Generate public/csp-hashes.json: union sha256 (base64) seluruh inline
// <script> dari HTML prerender build ini. Dipakai proxy.ts untuk CSP
// statis route prerender (script-src 'self' + hash) — konten inline
// flight berubah tiap build, jadi daftar ini WAJIB digenerate ulang
// pada build yang sama dengan HTML-nya (terhubung di script build).
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const appDir = join(process.cwd(), ".next/server/app");
if (!existsSync(appDir)) {
  console.error("[csp-hashes] .next/server/app tidak ada — jalankan setelah next build");
  process.exit(1);
}

function walk(d) {
  const out = [];
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (e.name.endsWith(".html")) out.push(p);
  }
  return out;
}

const hashes = new Set();
let files = 0;
const SCRIPT_RE = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g;
for (const f of walk(appDir)) {
  files++;
  const html = readFileSync(f, "utf8");
  for (const m of html.matchAll(SCRIPT_RE)) {
    const body = m[1];
    if (!body) continue;
    hashes.add(createHash("sha256").update(body, "utf8").digest("base64"));
  }
}

const sorted = [...hashes].sort();
writeFileSync(
  join(process.cwd(), "public/csp-hashes.json"),
  JSON.stringify({ hashes: sorted }, null, 2) + "\n",
);
console.log(`[csp-hashes] ${sorted.length} hash unik dari ${files} file HTML → public/csp-hashes.json`);
