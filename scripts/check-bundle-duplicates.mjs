#!/usr/bin/env node
// Guard regresi bundle: gagal bila dua chunk hasil build berukuran
// identik besar (>100KB) — gejala salinan duplikat modul bersama
// (cmdk/lucide) antar-entry Turbopack yang pernah menggelembungkan
// /blog dan /uses ~36KB gz. Dua library berbeda nyaris mustahil
// berukuran persis sama di ambang ini.
import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const dir = join(process.cwd(), ".next/static/chunks");
const THRESHOLD = 100_000;

function walk(d) {
  const out = [];
  for (const name of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, name.name);
    if (name.isDirectory()) out.push(...walk(p));
    else if (name.name.endsWith(".js")) out.push(p);
  }
  return out;
}

const bySize = new Map();
for (const file of walk(dir)) {
  const size = statSync(file).size;
  if (size <= THRESHOLD) continue;
  const group = bySize.get(size) ?? [];
  group.push(relative(process.cwd(), file));
  bySize.set(size, group);
}

const dups = [...bySize.entries()].filter(([, files]) => files.length > 1);
if (dups.length > 0) {
  console.error("[bundle] chunk duplikat identik-ukuran terdeteksi:");
  for (const [size, files] of dups) {
    console.error(`  ${size}B: ${files.join(", ")}`);
  }
  process.exit(1);
}
console.log("[bundle] tidak ada chunk duplikat >100KB ✓");
