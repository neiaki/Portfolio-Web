#!/usr/bin/env node
// Generate public/csp-hashes.json: sha256 (base64) inline <script> per
// route prerender dari HTML build ini. Dipakai proxy.ts untuk CSP
// statis per-route (script-src 'self' + hash route itu saja, bukan
// union semua route) — konten inline flight berubah tiap build, jadi
// daftar ini WAJIB digenerate ulang pada build yang sama dengan
// HTML-nya (terhubung di script build).
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, relative } from "node:path";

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

const SCRIPT_RE = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g;
const routes = {};
const globalSet = new Set();
let files = 0;

for (const f of walk(appDir)) {
  files++;
  const rel = relative(appDir, f).replace(/\\/g, "/");
  const html = readFileSync(f, "utf8");
  const hashes = new Set();
  for (const m of html.matchAll(SCRIPT_RE)) {
    if (!m[1]) continue;
    hashes.add(createHash("sha256").update(m[1], "utf8").digest("base64"));
  }
  if (rel === "_global-error.html") {
    for (const h of hashes) globalSet.add(h);
    continue;
  }
  // en.html -> en:/ ; en/blog.html -> en:/blog ; id/blog/x.html -> id:/blog/x
  const noExt = rel.replace(/\.html$/, "");
  const seg = noExt.split("/");
  const locale = seg[0] === "en" || seg[0] === "id" ? seg[0] : null;
  if (!locale) continue;
  const bare = "/" + seg.slice(1).join("/");
  const key = `${locale}:${bare === "/" ? "/" : bare}`;
  routes[key] = [...(routes[key] ?? []), ...hashes];
}

const out = { routes: { "*global*": [...globalSet].sort() } };
let total = globalSet.size;
for (const [k, v] of Object.entries(routes).sort()) {
  out.routes[k] = [...new Set(v)].sort();
  total += out.routes[k].length;
}
// Nol file HTML berarti build tidak menghasilkan output yang bisa
// di-hash — gagal keras di sini, jangan menulis file kosong yang
// diam-diam memblokir semua script inline route statis (fail-closed
// yang terlihat seperti situs rusak tanpa pesan yang jelas).
if (files === 0 || Object.keys(routes).length === 0) {
  console.error("[csp-hashes] tidak ada route locale ber-hash di .next/server/app — build gagal agar CSP tidak kosong");
  process.exit(1);
}
writeFileSync(
  join(process.cwd(), "public/csp-hashes.json"),
  JSON.stringify(out, null, 2) + "\n",
);
console.log(
  `[csp-hashes] ${Object.keys(out.routes).length - 1} route, ${total} hash dari ${files} file HTML → public/csp-hashes.json`,
);
