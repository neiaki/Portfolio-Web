// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  coverUrlFor,
  groupBooksByStatus,
  parseCurrentBook,
  wikipediaUrl,
} from "@/lib/books";
import type { CatalogBook } from "@/data/books";

describe("parseCurrentBook", () => {
  it("payload now-reading.json yang valid menjadi buku reading", () => {
    expect(
      parseCurrentBook({
        title: "The Psychology of Money",
        author: "Morgan Housel",
        isbn: "9780857197689",
        progress: 43,
        url: "https://www.gramedia.com/products/the-psychology-money-edisi-revisi",
      }),
    ).toEqual({
      title: "The Psychology of Money",
      author: "Morgan Housel",
      status: "reading",
      progress: 43,
      isbn: "9780857197689",
      url: "https://www.gramedia.com/products/the-psychology-money-edisi-revisi",
    });
  });

  it("progress di-clamp ke rentang 0-100", () => {
    expect(
      parseCurrentBook({ title: "A", author: "B", progress: 140 })?.progress,
    ).toBe(100);
    expect(
      parseCurrentBook({ title: "A", author: "B", progress: -5 })?.progress,
    ).toBe(0);
  });

  it("isbn/url non-string atau kosong dihilangkan, bukan menggagalkan parse", () => {
    expect(
      parseCurrentBook({ title: "A", author: "B", progress: 10, isbn: 123, url: "" }),
    ).toEqual({ title: "A", author: "B", status: "reading", progress: 10 });
  });

  it("field wikipedia_en/wikipedia_id valid diteruskan ke wikipediaEn/wikipediaId", () => {
    expect(
      parseCurrentBook({
        title: "The Psychology of Money",
        author: "Morgan Housel",
        progress: 43,
        wikipedia_en: "The_Psychology_of_Money",
        wikipedia_id: "The_Psychology_of_Money",
      }),
    ).toEqual({
      title: "The Psychology of Money",
      author: "Morgan Housel",
      status: "reading",
      progress: 43,
      wikipediaEn: "The_Psychology_of_Money",
      wikipediaId: "The_Psychology_of_Money",
    });
  });

  it("field wikipedia bertipe salah atau kosong dihilangkan, bukan menggagalkan parse", () => {
    expect(
      parseCurrentBook({
        title: "A",
        author: "B",
        progress: 10,
        wikipedia_en: 123,
        wikipedia_id: "  ",
      }),
    ).toEqual({ title: "A", author: "B", status: "reading", progress: 10 });
  });

  it("input tidak valid menghasilkan null", () => {
    expect(parseCurrentBook(null)).toBeNull();
    expect(parseCurrentBook("buku")).toBeNull();
    expect(parseCurrentBook([{ title: "A" }])).toBeNull();
    expect(parseCurrentBook({ author: "B", progress: 10 })).toBeNull();
    expect(parseCurrentBook({ title: "  ", author: "B", progress: 10 })).toBeNull();
    expect(parseCurrentBook({ title: "A", author: "", progress: 10 })).toBeNull();
    expect(parseCurrentBook({ title: "A", author: "B" })).toBeNull();
    expect(
      parseCurrentBook({ title: "A", author: "B", progress: "43" }),
    ).toBeNull();
    expect(
      parseCurrentBook({ title: "A", author: "B", progress: Number.NaN }),
    ).toBeNull();
  });
});

describe("groupBooksByStatus", () => {
  const book = (title: string, status: CatalogBook["status"]): CatalogBook => ({
    title,
    author: "Penulis",
    status,
  });

  it("mengelompokkan per status dan menjaga urutan sumber", () => {
    const finished1 = book("Selesai 1", "finished");
    const reading = book("Sedang Dibaca", "reading");
    const onHold = book("Berhenti", "on-hold");
    const finished2 = book("Selesai 2", "finished");

    expect(groupBooksByStatus([finished1, reading, onHold, finished2])).toEqual({
      reading: [reading],
      finished: [finished1, finished2],
      "on-hold": [onHold],
    });
  });

  it("katalog kosong menghasilkan ketiga grup kosong", () => {
    expect(groupBooksByStatus([])).toEqual({
      reading: [],
      finished: [],
      "on-hold": [],
    });
  });
});

describe("wikipediaUrl", () => {
  const book = (overrides: Partial<CatalogBook>): CatalogBook => ({
    title: "Some Book",
    author: "Penulis",
    status: "finished",
    ...overrides,
  });

  it("locale id dengan kedua slug memilih artikel Indonesia", () => {
    expect(
      wikipediaUrl(
        book({ wikipediaEn: "Some_Book", wikipediaId: "Buku_Ini" }),
        "id",
      ),
    ).toBe("https://id.wikipedia.org/wiki/Buku_Ini");
  });

  it("locale id hanya dengan slug Inggris jatuh ke artikel Inggris", () => {
    expect(wikipediaUrl(book({ wikipediaEn: "Atomic_Habits" }), "id")).toBe(
      "https://en.wikipedia.org/wiki/Atomic_Habits",
    );
  });

  it("locale Inggris hanya dengan slug Indonesia jatuh ke artikel Indonesia", () => {
    expect(wikipediaUrl(book({ wikipediaId: "Buku_Ini" }), "en")).toBe(
      "https://id.wikipedia.org/wiki/Buku_Ini",
    );
  });

  it("kedua slug absen memilih URL pencarian Wikipedia locale tujuan", () => {
    expect(wikipediaUrl(book({ title: "Some Book" }), "en")).toBe(
      "https://en.wikipedia.org/w/index.php?search=Some%20Book",
    );
    expect(wikipediaUrl(book({ title: "Some Book" }), "id")).toBe(
      "https://id.wikipedia.org/w/index.php?search=Some%20Book",
    );
  });

  it("slug berspasi dirakit dengan encodeURI", () => {
    expect(wikipediaUrl(book({ wikipediaEn: "Judul Buku" }), "en")).toBe(
      "https://en.wikipedia.org/wiki/Judul%20Buku",
    );
  });
});

describe("coverUrlFor", () => {
  it("ISBN menghasilkan URL cover -M OpenLibrary", () => {
    expect(coverUrlFor("9780857197689")).toBe(
      "https://covers.openlibrary.org/b/isbn/9780857197689-M.jpg",
    );
  });

  it("ISBN absen atau kosong menghasilkan null", () => {
    expect(coverUrlFor()).toBeNull();
    expect(coverUrlFor("")).toBeNull();
    expect(coverUrlFor("   ")).toBeNull();
  });
});
