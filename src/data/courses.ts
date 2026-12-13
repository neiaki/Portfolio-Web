export type Course = {
  id: string;
  title: string;
  provider: string;
  providerLogo?: string | null;
  completedAt: string;
  certificateUrl?: string | null;
  credentialId?: string | null;
};

/**
 * Template daftar course.
 * - Ganti isi COURSES dengan course yang kamu ambil (WPU, Udemy, dll).
 * - `completedAt` wajib diisi, format "YYYY-MM-DD" (tanggal selesai).
 * - `certificateUrl` opsional — jika diisi, tombol "View certificate" muncul.
 * - `providerLogo` opsional — path icon, jika null tampil ikon default.
 * - Urutan otomatis di-sort dari tanggal terbaru di component.
 */
// Kosong = section Courses disembunyikan (lihat courses-section.tsx).
// Isi dengan course asli saat sudah ada — jangan isi contoh/template.
export const COURSES: Course[] = [];
