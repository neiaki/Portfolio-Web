import type { Project } from "@/types/database";
import { SOCIAL_LINKS } from "@/lib/social-links";

// Data profil bersama untuk section beranda dan halaman dokumen (CV/portfolio)
// agar keduanya membaca satu sumber yang sama dan tidak menyalin isi dua kali.

export interface Experience {
  company: string;
  position: string;
  location: string;
  startDate: string;
  endDate: string | null;
  highlights: string[];
  highlightsEn: string[];
}

export const EXPERIENCES: Experience[] = [
  {
    company: "PT. Teknologi Nusantara Digital",
    position: "Full Stack Developer",
    location: "Tangerang Selatan, Banten",
    startDate: "2024-03",
    endDate: null,
    highlights: [
      "Membangun dan memelihara aplikasi web internal menggunakan Next.js, TypeScript, dan PostgreSQL",
      "Memimpin migrasi dari CMS lama ke arsitektur headless modern",
      "Mengimplementasikan CI/CD pipeline dan code review workflow",
      "Berkolaborasi lintas tim untuk delivery fitur dalam sprint 2 mingguan",
    ],
    highlightsEn: [
      "Building and maintaining internal web applications with Next.js, TypeScript, and PostgreSQL",
      "Led the migration from a legacy CMS to a modern headless architecture",
      "Implemented CI/CD pipelines and code-review workflows",
      "Collaborated cross-functionally to deliver features in two-week sprints",
    ],
  },
  {
    company: "Freelance",
    position: "Web & Mobile Developer",
    location: "Remote",
    startDate: "2022-08",
    endDate: "2024-02",
    highlights: [
      "Menyelesaikan 10+ proyek klien: company profile, e-commerce, REST API, dan mobile app",
      "Stack utama: React, Node.js, Flutter, dan Supabase",
      "Desain dan implementasi sistem autentikasi dan manajemen database",
      "Pengelolaan proyek end-to-end dari requirement gathering sampai deployment",
    ],
    highlightsEn: [
      "Delivered 10+ client projects: company profiles, e-commerce, REST APIs, and mobile apps",
      "Core stack: React, Node.js, Flutter, and Supabase",
      "Designed and implemented authentication systems and database management",
      "Managed projects end-to-end, from requirements gathering to deployment",
    ],
  },
  {
    company: "PT. Solusi Kreatif Indonesia",
    position: "Junior Frontend Developer",
    location: "Jakarta Selatan, DKI Jakarta",
    startDate: "2021-07",
    endDate: "2022-07",
    highlights: [
      "Mengembangkan UI component dan landing page untuk produk SaaS",
      "Kolaborasi dengan tim desain untuk implementasi Figma design ke React + Tailwind CSS",
      "Menulis unit test dan memastikan aksesibilitas (a11y) komponen",
    ],
    highlightsEn: [
      "Built UI components and landing pages for SaaS products",
      "Collaborated with the design team to implement Figma designs in React + Tailwind CSS",
      "Wrote unit tests and ensured component accessibility (a11y)",
    ],
  },
];

export interface Education {
  institution: string;
  degree: string;
  startDate: string;
  endDate: string | null;
  gpa?: string;
  description: string;
  descriptionId: string;
  logo: string;
}

export const EDUCATION: Education[] = [
  {
    institution: "Universitas Pamulang (UNPAM)",
    degree: "S1 Teknik Informatika",
    startDate: "2023-09",
    endDate: null,
    gpa: "3.55",
    description: "Accredited B program at UNPAM Viktor Campus, Tangerang Selatan. Focused on software engineering, algorithms, and system development.",
    descriptionId: "Program terakreditasi B di Kampus UNPAM Viktor, Tangerang Selatan. Fokus pada rekayasa perangkat lunak, algoritma, dan pengembangan sistem.",
    logo: "/images/education/unpam.png",
  },
  {
    institution: "SMA Negeri 10 Tangerang Selatan",
    degree: "Ilmu Pengetahuan Sosial (IPS)",
    startDate: "2018-07",
    endDate: "2021-06",
    description: "Accredited A state high school in Bintaro Sector 9, Ciputat. Focused on economics, sociology, geography, and history.",
    descriptionId: "Sekolah menengah negeri terakreditasi A di Bintaro Sektor 9, Ciputat. Fokus pada ekonomi, sosiologi, geografi, dan sejarah.",
    logo: "/images/education/sman10-tangsel.png",
  },
];

export interface SkillGroup {
  name: string;
  skills: string[];
}

// Grup inti untuk dokumen satu-dua halaman: enam grup yang dipakai pada
// pengalaman kerja dan stack repo ini, bukan seluruh 17 kategori beranda
// yang memuat alat pribadi (browser, editor, NAS, dan sejenisnya).
export const DOCUMENT_SKILL_GROUPS: SkillGroup[] = [
  {
    name: "Frontend Development",
    skills: ["React", "Next.js", "TypeScript", "JavaScript", "Vue.js", "Tailwind CSS", "HTML5", "CSS"],
  },
  {
    name: "Backend Development",
    skills: ["Node.js", "Express", "NestJS", "Go", "Python", "REST API", "GraphQL", "Zod"],
  },
  {
    name: "Databases",
    skills: ["PostgreSQL", "Supabase", "MongoDB", "Redis", "Prisma", "Drizzle"],
  },
  {
    name: "Desktop & Mobile",
    skills: ["Flutter", "Dart", "Tauri"],
  },
  {
    name: "DevOps & Cloud",
    skills: ["Docker", "Linux", "Git", "GitHub Actions", "Vercel", "NGINX"],
  },
  {
    name: "Testing & Quality",
    skills: ["Vitest", "Cypress", "Testing Library", "Postman"],
  },
];

export const DOCUMENT_IDENTITY = {
  fullName: "Febiyanto Rizki Qurbandi",
  location: "Tangerang Selatan, Banten",
  email: "febieki562@proton.me",
} as const;

// Dokumen hanya menautkan profil profesional, jadi subset ini disaring dari
// SOCIAL_LINKS yang sama dengan sidebar agar URL tidak pernah berbeda.
export const DOCUMENT_SOCIAL_LINKS = SOCIAL_LINKS.filter(
  (link) => link.label === "GitHub" || link.label === "LinkedIn",
);

// Proyek unggulan selalu lebih dulu agar batas dokumen terisi karya terkuat
// bahkan bila daftar sumber panjang; salinan baru dibuat supaya input utuh.
export function selectDocumentProjects(projects: Project[], limit: number): Project[] {
  const featured = projects.filter((project) => project.is_featured);
  const rest = projects.filter((project) => !project.is_featured);
  return [...featured, ...rest].slice(0, Math.max(0, limit));
}
