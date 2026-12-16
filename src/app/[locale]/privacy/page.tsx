import { MainLayout } from "@/components/layout/main-layout";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";


// Route statis penuh: HTML prerender + hash CSP (proxy.ts) agar cacheable.
export const dynamic = "force-static";
type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, "/privacy", locale === "id" ? "Kebijakan Privasi" : "Privacy Policy", locale === "id" ? "Cara situs ini menangani data: penayangan blog, formulir kontak, dan preferensi lokal." : "How this site handles data: blog views, contact form submissions, and local preferences.");
}

const UPDATED = "2026-12-17";

export default async function PrivacyPage({ params }: Props) {
  const { locale } = await params;
  const id = locale === "id";

  return (
    <MainLayout>
      <article className="prose-sm flex max-w-2xl flex-col gap-5 text-sm leading-relaxed text-muted-foreground">
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold text-foreground">{id ? "Kebijakan Privasi" : "Privacy Policy"}</h1>
          <p className="text-xs text-muted-foreground">
            {id ? "Terakhir diperbarui" : "Last updated"}: {UPDATED}
          </p>
        </header>

        <Section title={id ? "1. Data yang Dikumpulkan" : "1. Data We Collect"}>
          {id
            ? "Situs ini adalah portofolio pribadi dan tidak memerlukan registrasi akun. Data yang mungkin dikumpulkan terbatas pada: (a) jumlah view per artikel blog (anonim, dihitung sekali per sesi browser menggunakan sessionStorage), (b) isi formulir kontak yang kamu kirim secara sukarela, dan (c) preferensi tema yang disimpan di localStorage browser kamu serta preferensi bahasa pada cookie fungsional."
            : "This site is a personal portfolio and does not require account registration. Data that may be collected is limited to: (a) per-article blog view counts (anonymous, counted once per browser session using sessionStorage), (b) contact form content you voluntarily submit, and (c) theme preferences stored in your browser's localStorage and your language preference in a functional cookie."}
        </Section>

        <Section title={id ? "2. Layanan Pihak Ketiga" : "2. Third-Party Services"}>
          {id
            ? "Beberapa konten ditampilkan via API pihak ketiga: Spotify (lagu yang sedang diputar), WakaTime (statistik coding), GitHub (aktivitas repo), OpenRouter (ringkasan penggunaan token), OpenLibrary (sampul buku), serta data pasar dari CoinGecko dan Yahoo Finance. Penyimpanan data menggunakan Supabase, dan seluruh pemanggilan API dilayani backend Go self-hosted di server yang sama. Layanan-layanan ini punya kebijakan privasi masing-masing."
            : "Some content is displayed via third-party APIs: Spotify (now playing), WakaTime (coding stats), GitHub (repo activity), OpenRouter (token usage summary), OpenLibrary (book covers), and market data from CoinGecko and Yahoo Finance. Data storage uses Supabase, and all API calls are served by a self-hosted Go backend on the same server. These services have their own privacy policies."}
        </Section>

        <Section title={id ? "3. Cookies & Penyimpanan Lokal" : "3. Cookies & Local Storage"}>
          {id
            ? "Situs ini tidak menggunakan cookie pelacakan iklan. Hanya cookie fungsional (deteksi bahasa via next-intl) dan penyimpanan browser: localStorage untuk preferensi tema dan pintasan keyboard, serta sessionStorage untuk status sementara per sesi seperti posisi scroll dan penghitung view blog."
            : "This site does not use advertising tracking cookies. Only a functional cookie (language detection via next-intl) and browser storage: localStorage for theme and keyboard-shortcut preferences, and sessionStorage for temporary per-session state such as scroll position and the blog view counter."}
        </Section>

        <Section title={id ? "4. Formulir Kontak" : "4. Contact Form"}>
          {id
            ? "Saat kamu mengirim pesan lewat halaman kontak, nama, email, dan pesan kamu diteruskan ke penyedia layanan formulir untuk dikirim ke pemilik situs. Data ini hanya dipakai untuk membalas pesanmu."
            : "When you send a message via the contact page, your name, email, and message are forwarded to a form service provider to reach the site owner. This data is used solely to respond to your message."}
        </Section>

        <Section title={id ? "5. Hak Kamu" : "5. Your Rights"}>
          {id
            ? "Karena situs ini tidak menyimpan profil pengguna, tidak ada akun untuk dihapus. Untuk pertanyaan terkait data, hubungi pemilik situs lewat halaman kontak."
            : "Since this site does not store user profiles, there is no account to delete. For data-related questions, contact the site owner via the contact page."}
        </Section>

        <Section title={id ? "6. Perubahan" : "6. Changes"}>
          {id
            ? "Kebijakan ini dapat berubah sewaktu-waktu. Tanggal pembaruan terakhir tertera di atas."
            : "This policy may change at any time. The last updated date is shown above."}
        </Section>
      </article>
    </MainLayout>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      <p>{children}</p>
    </section>
  );
}
