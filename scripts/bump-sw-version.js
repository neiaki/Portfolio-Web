const fs = require("fs");
const path = require("path");

const swPath = path.join(__dirname, "../public/sw.js");
// Reprodusibel per-commit bila revisi tersedia (CI/Coolify mengisi
// VCS_REVISION); build lokal tanpa revisi jatuh ke timestamp.
const revision = process.env.VCS_REVISION || process.env.GITHUB_SHA || "";
const version = revision
  ? `nateeki-${revision.slice(0, 12)}`
  : `nateeki-${Date.now()}`;
const CACHE_RE = /const CACHE = '[^']+';/;
const sw = fs.readFileSync(swPath, "utf8");
// Bedakan "pola tidak ada" (gagal) dari "sudah versi target" (sukses):
// image Docker me-run prebuild atas salinan sw.js yang sudah ter-bump
// build lokal/CI sebelumnya — tanpa pemisahan ini build CI gagal palsu.
if (!CACHE_RE.test(sw)) {
  console.error(
    `[sw] pola CACHE tidak ditemukan di ${swPath} — build gagal agar cache basi tidak terdeploy`,
  );
  process.exit(1);
}
const nextSw = sw.replace(CACHE_RE, `const CACHE = '${version}';`);
fs.writeFileSync(swPath, nextSw);
console.log(`[sw] cache version → ${version}`);
