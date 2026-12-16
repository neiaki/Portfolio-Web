import { NavSidebar } from "./nav-sidebar";
import { WidgetSidebar } from "./widget-sidebar";
import { MobileNav, MobileBottomNav } from "./mobile-nav";
import { Footer } from "./footer";
import { PageTransition } from "./page-transition";
import { ScrollToTop } from "@/components/ui/scroll-to-top";
import { CommandPaletteLazy } from "@/components/ui/command-palette-lazy";

export function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen dot-bg">
      <CommandPaletteLazy />

      {/* Mobile top nav — shown below lg */}
      <MobileNav />

      <div className="mx-auto flex max-w-[1400px]">
        {/* Left sidebar — sticky, hidden on mobile */}
        <div className="print:hidden hidden lg:flex lg:flex-col lg:w-52 lg:shrink-0 sticky top-0 h-screen overflow-y-auto scrollbar-hide border-r border-border/50">
          <NavSidebar />
        </div>

        {/* Main content */}
        {/* tabIndex -1: target skip-link agar fokus langsung mendarat di konten */}
        <main id="main-content" tabIndex={-1} className="flex-1 min-w-0 flex flex-col outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <div className="flex-1 w-full px-4 py-6 sm:px-6 sm:py-8 pb-20 lg:pb-8 print:p-0">
            <PageTransition>{children}</PageTransition>
          </div>
          <Footer />
        </main>

        {/* Right widget sidebar — visible from lg so browser sidebars do not hide it */}
        <div className="print:hidden hidden lg:flex lg:flex-col lg:w-56 xl:w-64 lg:shrink-0 sticky top-0 h-screen overflow-y-auto scrollbar-hide border-l border-border/50">
          <WidgetSidebar />
        </div>
      </div>

      {/* Bottom nav SETELAH konten dalam DOM: urutan tab mengikuti visual */}
      <MobileBottomNav />

      <div className="print:hidden">
        <ScrollToTop />
      </div>
    </div>
  );
}
