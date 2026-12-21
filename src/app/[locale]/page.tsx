import { MainLayout } from "@/components/layout/main-layout";
import { FadeSection } from "@/components/layout/page-transition";
import { HeroSection } from "@/components/home/hero-section";
import { AboutSection } from "@/components/home/about-section";
import { EducationSection } from "@/components/home/education-section";
import { ExperienceSection } from "@/components/home/experience-section";
import {
  LazySkillsSection,
  LazyCodingProgress,
  LazyDuolingoProgress,
  BrilliantProgressSection,
  LazyMonkeyTypeWidget,
  LazyContactSection,
} from "@/components/home/lazy-widgets";

// Route statis penuh: HTML prerender + hash CSP (proxy.ts) agar cacheable.
export const dynamic = "force-static";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return (
    <MainLayout>
      <div className="flex flex-col gap-10">
        {/* Hero = konten LCP: terlihat sejak paint pertama, tidak menunggu hydration. */}
        <FadeSection className="flex flex-col gap-2" initiallyVisible>
          <HeroSection locale={locale} />
          <AboutSection locale={locale} />
        </FadeSection>

        <FadeSection><LazySkillsSection /></FadeSection>
        <FadeSection><ExperienceSection /></FadeSection>
        {/* Courses: TIDAK dirender saat COURSES kosong (courses-section
            return null) — wrapper FadeSection di sini akan menyisakan
            slot kosong + gap ganda. Tambahkan lagi baris ini bila
            src/data/courses.ts sudah diisi course asli. */}
        <FadeSection><EducationSection locale={locale} /></FadeSection>
        <FadeSection><LazyCodingProgress /></FadeSection>
        <FadeSection><LazyDuolingoProgress /></FadeSection>
        <FadeSection><BrilliantProgressSection /></FadeSection>
        <FadeSection><LazyMonkeyTypeWidget /></FadeSection>
        <FadeSection><LazyContactSection /></FadeSection>
      </div>
    </MainLayout>
  );
}
