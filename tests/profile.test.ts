// @vitest-environment node
import { describe, expect, it } from "vitest";
import { selectDocumentProjects } from "@/data/profile";
import type { Project } from "@/types/database";

function project(title: string, isFeatured: boolean): Project {
  return {
    id: title,
    slug: title.toLowerCase(),
    title,
    description: `${title} description`,
    description_en: null,
    long_description: null,
    thumbnail_url: null,
    screenshots: [],
    tech_stack: [],
    website_url: null,
    source_url: null,
    is_featured: isFeatured,
    created_at: "2025-01-01T00:00:00.000Z",
  };
}

describe("selectDocumentProjects", () => {
  it("mendahulukan proyek featured sambil menjaga urutan asal di tiap grup", () => {
    const projects = [
      project("Biasa A", false),
      project("Unggulan A", true),
      project("Biasa B", false),
      project("Unggulan B", true),
    ];

    const result = selectDocumentProjects(projects, 4);

    expect(result.map((p) => p.title)).toEqual([
      "Unggulan A",
      "Unggulan B",
      "Biasa A",
      "Biasa B",
    ]);
  });

  it("mematuhi limit, termasuk nol", () => {
    const projects = [
      project("Biasa A", false),
      project("Unggulan A", true),
      project("Biasa B", false),
    ];

    expect(selectDocumentProjects(projects, 2).map((p) => p.title)).toEqual([
      "Unggulan A",
      "Biasa A",
    ]);
    expect(selectDocumentProjects(projects, 0)).toEqual([]);
  });

  it("tidak mengubah array input", () => {
    const projects = [project("Biasa A", false), project("Unggulan A", true)];
    const snapshot = projects.map((p) => ({ ...p }));

    const result = selectDocumentProjects(projects, 2);

    expect(projects).toEqual(snapshot);
    expect(result).not.toBe(projects);
  });
});
