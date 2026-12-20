// @vitest-environment node
import { describe, expect, it } from "vitest";
import { pickVariantFrom, type Post } from "@/lib/blog";

function post(
  locale: "en" | "id",
  published = true,
  title: string = locale,
): Post {
  return {
    slug: "uji",
    title,
    description: "",
    date: "2026-01-01",
    tags: [],
    published,
    readTime: 1,
    locale,
    content: "isi",
  };
}

describe("pickVariantFrom", () => {
  it("locale id memilih varian ID yang terbit", () => {
    const chosen = pickVariantFrom(
      post("en", true, "EN"),
      post("id", true, "ID"),
      "id",
    );
    expect(chosen?.locale).toBe("id");
    expect(chosen?.title).toBe("ID");
    expect(chosen?.availableLocales).toEqual(["en", "id"]);
  });

  it("locale en selalu varian EN bila ada", () => {
    const chosen = pickVariantFrom(
      post("en", true, "EN"),
      post("id", true, "ID"),
      "en",
    );
    expect(chosen?.locale).toBe("en");
    expect(chosen?.availableLocales).toEqual(["en", "id"]);
  });

  it("varian ID draft jatuh ke EN di URL /id", () => {
    const chosen = pickVariantFrom(
      post("en", true, "EN"),
      post("id", false, "ID"),
      "id",
    );
    expect(chosen?.locale).toBe("en");
    expect(chosen?.availableLocales).toEqual(["en"]);
  });

  it("slug hanya ID: tetap terpilih dari /en", () => {
    const chosen = pickVariantFrom(null, post("id", true, "ID"), "en");
    expect(chosen?.locale).toBe("id");
    expect(chosen?.availableLocales).toEqual(["id"]);
  });

  it("keduanya tidak ada → null; keduanya draft → chosen draft tanpa availableLocales", () => {
    expect(pickVariantFrom(null, null, "id")).toBeNull();
    const chosen = pickVariantFrom(
      post("en", false),
      post("id", false),
      "id",
    );
    expect(chosen?.published).toBe(false);
    expect(chosen?.availableLocales).toEqual([]);
  });
});
