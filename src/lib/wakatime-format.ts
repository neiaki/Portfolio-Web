// Format durasi/tanggal WakaTime dari field numerik/ISO API menurut
// locale tampilan. API tetap mengirim string legacy Inggris untuk
// kompatibilitas, tetapi klien modern memformat sendiri dari detik
// dan ISO agar angka/pemisah/tanggal benar per locale.

export function formatWakaDuration(
  totalSeconds: number,
  localeTag: string,
): string {
  const totalMinutes = Math.round(totalSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const nf = new Intl.NumberFormat(localeTag);
  const isId = localeTag.startsWith("id");
  if (hours > 0) {
    return isId
      ? `${nf.format(hours)} jam ${nf.format(minutes)} menit`
      : `${nf.format(hours)} hrs ${nf.format(minutes)} mins`;
  }
  if (minutes > 0) {
    return isId ? `${nf.format(minutes)} menit` : `${nf.format(minutes)} mins`;
  }
  return isId ? "0 menit" : "0 mins";
}

export function formatWakaDate(isoDate: string, localeTag: string): string {
  const day = isoDate.slice(0, 10);
  const date = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat(localeTag, {
    month: "short",
    day: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}
