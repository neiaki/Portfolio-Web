import { MainLayout } from "@/components/layout/main-layout";
import { FadeSection } from "@/components/layout/page-transition";
import { HeroSection } from "@/components/home/hero-section";
import { AboutSection } from "@/components/home/about-section";
import { ExperienceSection } from "@/components/home/experience-section";
import { CoursesSection } from "@/components/home/courses-section";
import { EducationSection } from "@/components/home/education-section";
import { ContactSection } from "@/components/home/contact-section";
import {

  LazySkillsSection,
  LazyCodingProgress,
  LazyDuolingoProgress,
  BrilliantProgressSection,
  LazyMonkeyTypeWidget,
} from "@/components/home/lazy-widgets";

// Route statis penuh: HTML prerender + hash CSP (proxy.ts) agar cacheable.
export const dynamic = "force-static";

export default function HomePage() {
  return (
    <MainLayout>
      <div className="flex flex-col gap-10">
        {/* Hero = konten LCP: terlihat sejak paint pertama, tidak menunggu hydration. */}
        <FadeSection className="flex flex-col gap-2" initiallyVisible>
          <HeroSection />
          <AboutSection />
        </FadeSection>

        <FadeSection><LazySkillsSection /></FadeSection>
        <FadeSection><ExperienceSection /></FadeSection>
        <FadeSection><CoursesSection /></FadeSection>
        <FadeSection><EducationSection /></FadeSection>
        <FadeSection><LazyCodingProgress /></FadeSection>
        <FadeSection><LazyDuolingoProgress /></FadeSection>
        <FadeSection><BrilliantProgressSection /></FadeSection>
        <FadeSection><LazyMonkeyTypeWidget /></FadeSection>
        <FadeSection><ContactSection /></FadeSection>
      </div>
    </MainLayout>
  );
}
