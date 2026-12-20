const store = new Map<string, { count: number; reset: number }>();

// Batas jumlah entri (cermin Go maxEntries): rotasi IP unik tidak boleh
// menumbuhkan map tanpa batas. Saat penuh, entri yang paling cepat
// kedaluwarsa dikeluarkan — bukan fail-open tanpa pencatatan.
const MAX_ENTRIES = 10_000;

// Purge expired entries setiap 5 menit — mencegah unbounded memory growth
// saat server menerima banyak IP unik (misal traffic spike / scan)
const purgeTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of store) {
    if (now > entry.reset) store.delete(key);
  }
}, 5 * 60 * 1000);
// Di Node, timer jangan menahan proses tetap hidup (HMR dev menumpuk modul).
if (typeof purgeTimer === "object" && purgeTimer !== null && "unref" in purgeTimer) {
  (purgeTimer as { unref: () => void }).unref();
}

// Hanya terima value yang berbentuk IP (IPv4/IPv6). Mencegah key rate-limit
// dipenuhi string sembarang dari header yang dipalsukan → membatasi ruang key.
const IP_RE = /^[0-9a-fA-F:.]{3,45}$/;

// ---------------------------------------------------------------------
// Model trusted-proxy (cermin backend Go `internal/ratelimit`):
// TRUSTED_PROXY_CIDRS (env, koma = daftar CIDR IPv4/IPv6). Bila terisi,
// X-Forwarded-For dibaca KANAN-ke-KIRI: entri yang termasuk CIDR tepercaya
// dilewati, entri tak-terpercaya pertama dari kanan = IP klien. Entri di
// kirinya (yang dapat dipalsukan klien sebelum menyentuh proxy tepercaya)
// diabaikan. Bila env kosong, XFF/x-real-ip tidak dipercaya sama
// sekali (bucket bersama "unknown", cermin Go yang memakai RemoteAddr
// peer) — set env ini di deployment mana pun di belakang proxy.
// ---------------------------------------------------------------------

type NormIp = { version: 4 | 6; value: bigint };

function parseIpv4(s: string): [number, number, number, number] | null {
  const parts = s.split(".");
  if (parts.length !== 4) return null;
  const out: number[] = [];
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    // Leading zero ditolak (mis. "01.2.3.4") — sama seperti netip Go,
    // mencegah bentuk ambigu lolos sebagai key rate-limit.
    if (p.length > 1 && p.startsWith("0")) return null;
    const n = Number(p);
    if (n > 255) return null;
    out.push(n);
  }
  return out as [number, number, number, number];
}

function v4ToBigInt(o: [number, number, number, number]): bigint {
  return (BigInt(o[0]) << BigInt(24)) | (BigInt(o[1]) << BigInt(16)) | (BigInt(o[2]) << BigInt(8)) | BigInt(o[3]);
}

function parseIp(s: string): NormIp | null {
  const v4 = parseIpv4(s);
  if (v4) return { version: 4, value: v4ToBigInt(v4) };

  // IPv6: tangani :: dan ekor IPv4 (mis. ::ffff:1.2.3.4).
  let str = s.toLowerCase();
  let v4Tail: bigint | null = null;
  const lastColon = str.lastIndexOf(":");
  const tail = lastColon >= 0 ? str.slice(lastColon + 1) : "";
  const tailV4 = parseIpv4(tail);
  // Ekor dotted yang INVALID (oktet >255 / leading-zero) ditolak utuh —
  // tanpa ini parseInt heksadesimal parsial akan meloloskannya sebagai
  // pseudo-IPv6 (divergensi dari Go netip).
  if (tail.includes(".") && !tailV4) return null;
  if (tailV4 && tail.includes(".")) {
    v4Tail = v4ToBigInt(tailV4);
    str = str.slice(0, lastColon + 1) + "0:0";
  }
  const halves = str.split("::");
  if (halves.length > 2) return null;
  const parseGroups = (part: string): number[] | null => {
    if (part === "") return [];
    // Grup wajib heksadesimal murni 1-4 digit: bentuk dotted di posisi
    // non-tail ("1.2.3.4::5") ditolak — parseInt parsial akan meloloskannya
    // sebagai grup 1 (divergensi dari Go netip).
    const groups = part.split(":").map((g) => (/^[0-9a-f]{1,4}$/.test(g) ? parseInt(g, 16) : NaN));
    if (groups.some((g) => Number.isNaN(g) || g < 0 || g > 0xffff)) return null;
    return groups;
  };
  const head = parseGroups(halves[0] ?? "");
  if (!head) return null;
  let groups: number[];
  if (halves.length === 2) {
    const tailGroups = parseGroups(halves[1]);
    if (!tailGroups) return null;
    const missing = 8 - head.length - tailGroups.length;
    if (missing < 0) return null;
    groups = [...head, ...Array(missing).fill(0), ...tailGroups];
  } else {
    if (head.length !== 8) return null;
    groups = head;
  }
  if (v4Tail !== null) {
    // ::ffff:a.b.c.d → dinormalisasi ke IPv4 polos (sama seperti Go Unmap).
    const isMapped = groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff;
    if (isMapped) return { version: 4, value: v4Tail };
    groups[6] = Number((v4Tail >> BigInt(16)) & BigInt(0xffff));
    groups[7] = Number(v4Tail & BigInt(0xffff));
  } else if (groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff) {
    // Bentuk heksadesimal ::ffff:a00:2 — dinormalisasi juga ke IPv4 polos
    // agar CIDR dotted-mapped cocok dengan peer hex dan sebaliknya.
    return { version: 4, value: BigInt(groups[6]) * BigInt(65536) + BigInt(groups[7]) };
  }
  let value = BigInt(0);
  for (const g of groups) value = (value << BigInt(16)) | BigInt(g);
  return { version: 6, value };
}

type Cidr = { ip: NormIp; bits: number };

function parseCidr(raw: string): Cidr | null {
  const s = raw.trim();
  if (!s) return null;
  const [ipStr, bitsStr] = s.split("/");
  const ip = parseIp(ipStr.trim().toLowerCase().replace(/^::ffff:/, ""));
  // Catatan: prefix ::ffff: pada literal IPv6 ditangani parseIp (mapped
  // v4); pemotongan di atas hanya untuk bentuk "::ffff:1.2.3.4" yang
  // parseIp sendiri sudah unmap — trim ganda tidak berbahaya.
  const ipFull = ip ?? parseIp(ipStr.trim());
  if (!ipFull) return null;
  let bits: number;
  if (bitsStr === undefined) {
    bits = ipFull.version === 4 ? 32 : 128;
  } else {
    bits = Number(bitsStr);
    if (!Number.isInteger(bits) || bits < 0) return null;
    // CIDR mapped ::ffff:a.b.c.d/N dengan N>=96 dinormalisasi ke IPv4 /N-96
    // (cermin normalisasi Go); N<96 tidak pernah cocok untuk peer v4.
    if (ipStr.toLowerCase().startsWith("::ffff:") && ipFull.version === 4) {
      if (bits < 96) return null;
      bits -= 96;
    }
    const max = ipFull.version === 4 ? 32 : 128;
    if (bits > max) return null;
  }
  return { ip: ipFull, bits };
}

let cidrCache: { raw: string; list: Cidr[] } | null = null;
function trustedCidrs(): Cidr[] {
  const raw = process.env.TRUSTED_PROXY_CIDRS ?? "";
  if (cidrCache && cidrCache.raw === raw) return cidrCache.list;
  const list = raw.split(",").map(parseCidr).filter((c): c is Cidr => c !== null);
  cidrCache = { raw, list };
  return list;
}

function ipInCidr(ip: NormIp, cidr: Cidr): boolean {
  if (ip.version !== cidr.ip.version) return false;
  const total = cidr.ip.version === 4 ? 32 : 128;
  if (cidr.bits === 0) return true;
  const shift = BigInt(total - cidr.bits);
  return (ip.value >> shift) === (cidr.ip.value >> shift);
}

function isTrustedIp(s: string): boolean {
  const ip = parseIp(s);
  if (!ip) return false;
  return trustedCidrs().some((c) => ipInCidr(ip, c));
}

export function getClientIp(req: { headers: Headers }): string {
  if (trustedCidrs().length > 0) {
    const xff = req.headers.get("x-forwarded-for");
    if (xff) {
      const parts = xff
        .split(",")
        .map((s) => s.trim())
        .filter((p) => p && IP_RE.test(p) && parseIp(p) !== null);
      if (parts.length > 0) {
        // Kanan-ke-kiri: lewati entri trusted, berhenti di entri
        // tak-terpercaya pertama (= klien). Semua trusted → entri kiri.
        let idx = parts.length - 1;
        while (idx > 0 && isTrustedIp(parts[idx])) idx--;
        return parts[idx];
      }
    }
    const real = req.headers.get("x-real-ip")?.trim();
    // Validasi penuh via parseIp (bukan regex saja): "999.999.999.999"
    // atau leading-zero tidak boleh menjadi key rate-limit.
    if (real && IP_RE.test(real) && parseIp(real) !== null) return real;
  }
  // Tanpa CIDR tepercaya, header XFF/x-real-ip bisa dipalsukan klien
  // untuk menghindari bucket — diabaikan total (cermin Go: RemoteAddr).
  return "unknown";
}

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = store.get(key);

  if (!entry || now > entry.reset) {
    if (!entry && store.size >= MAX_ENTRIES) {
      for (const [k, ent] of store) {
        if (now > ent.reset) store.delete(k);
      }
      if (store.size >= MAX_ENTRIES) {
        let oldestKey = "";
        let oldestReset = Infinity;
        for (const [k, ent] of store) {
          if (ent.reset < oldestReset) {
            oldestKey = k;
            oldestReset = ent.reset;
          }
        }
        if (oldestKey) store.delete(oldestKey);
      }
    }
    store.set(key, { count: 1, reset: now + windowMs });
    return true;
  }

  if (entry.count >= limit) return false;

  entry.count++;
  return true;
}
