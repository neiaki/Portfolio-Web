// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as devtoGET } from "@/app/api/devto/route";
import { GET as mediumGET } from "@/app/api/medium/route";
import { GET as wakatimeGET } from "@/app/api/wakatime/route";
import { GET as postsGET } from "@/app/api/posts/route";
import { GET as spotifyGET } from "@/app/api/spotify/route";
import { GET as viewsGET } from "@/app/api/views/[slug]/route";
import { POST as contactPOST } from "@/app/api/contact/route";
import { NextRequest } from "next/server";

// api-cache mengimpor "server-only" (alias bundler Next) yang tidak
// ter-resolve di Vitest — mock modulnya (withCache hanya diteruskan).
vi.mock("@/lib/api-cache", () => ({
  withCache: async (
    _key: string,
    _ttl: number,
    fn: () => Promise<unknown>,
  ) => fn(),
}));

function mockFetchJson(body: unknown, ok = true, status = 200) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({
      ok,
      status,
      json: async () => body,
      text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
    })),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("GET /api/devto", () => {
  it("memetakan field upstream (reading_time_minutes → reading_time)", async () => {
    mockFetchJson([
      {
        id: 1,
        title: "T",
        description: "D",
        url: "https://dev.to/x/y",
        published_at: "2026-01-01T00:00:00Z",
        reading_time_minutes: 7,
        cover_image: null,
        tag_list: ["go"],
      },
    ]);
    const res = await devtoGET();
    expect(res.status).toBe(200);
    const body = (await res.json()) as Array<Record<string, unknown>>;
    expect(body[0].reading_time).toBe(7);
    expect(body[0].url).toBe("https://dev.to/x/y");
    expect(body[0].tags).toEqual(["go"]);
  });

  it("upstream kosong → 200 dummy sementara bertautan hidup", async () => {
    mockFetchJson([]);
    const res = await devtoGET();
    expect(res.status).toBe(200);
    const body = (await res.json()) as Array<Record<string, unknown>>;
    expect(body).toHaveLength(2);
    expect(body[0].url).toBe("https://dev.to");
  });

  it("upstream non-ok → 502", async () => {
    mockFetchJson({}, false, 500);
    const res = await devtoGET();
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({
      error: "devto upstream unavailable",
    });
  });

  it("respons bukan array → 502", async () => {
    mockFetchJson({ unexpected: true });
    const res = await devtoGET();
    expect(res.status).toBe(502);
  });
});

describe("GET /api/posts?locale", () => {
  it("locale=id mengembalikan judul Indonesia", async () => {
    const res = postsGET(new Request("http://localhost/api/posts?locale=id"));
    const body = (await res.json()) as Array<{ title: string }>;
    expect(body.map((p) => p.title)).toContain(
      "Membangun Portofolio Ini dengan Next.js 16",
    );
  });

  it("tanpa parameter mengembalikan judul Inggris", async () => {
    const res = postsGET(new Request("http://localhost/api/posts"));
    const body = (await res.json()) as Array<{ title: string }>;
    expect(body.map((p) => p.title)).toContain(
      "Building This Portfolio with Next.js 16",
    );
  });
});

describe("GET /api/medium", () => {
  const rss = `<rss><channel><title>Medium</title><item><title><![CDATA[Judul Uji]]></title><link>https://medium.com/@nateeki/uji</link><pubDate>Mon, 01 Jan 2026 00:00:00 GMT</pubDate><content:encoded><![CDATA[<p>Isi uji</p>]]></content:encoded><category><![CDATA[python]]></category></item></channel></rss>`;

  it("memetakan item RSS asli", async () => {
    mockFetchJson(rss);
    const res = await mediumGET();
    expect(res.status).toBe(200);
    const body = (await res.json()) as Array<Record<string, unknown>>;
    expect(body[0].title).toBe("Judul Uji");
    expect(body[0].url).toBe("https://medium.com/@nateeki/uji");
    expect(body[0].tags).toEqual(["python"]);
  });

  it("upstream non-ok → 502 (bukan mock)", async () => {
    mockFetchJson("", false, 502);
    const res = await mediumGET();
    expect(res.status).toBe(502);
  });

  it("bukan feed (tanpa <channel>) → 502", async () => {
    mockFetchJson("<html>error</html>");
    const res = await mediumGET();
    expect(res.status).toBe(502);
  });
});

describe("GET /api/wakatime tanpa API key", () => {
  it("→ 503 jujur (bukan statistik mock)", async () => {
    vi.stubEnv("WAKATIME_API_KEY", "");
    const res = await wakatimeGET();
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "wakatime not configured" });
  });
});

describe("GET /api/spotify tanpa env", () => {
  it("→ configured:false missing_env (200)", async () => {
    vi.stubEnv("SPOTIFY_CLIENT_ID", "");
    vi.stubEnv("SPOTIFY_CLIENT_SECRET", "");
    vi.stubEnv("SPOTIFY_REFRESH_TOKEN", "");
    const res = await spotifyGET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      isPlaying: false,
      configured: false,
      reason: "missing_env",
    });
  });
});

describe("GET /api/views/[slug] validasi (tanpa DB)", () => {
  it("slug invalid → 400", async () => {
    const res = await viewsGET(new NextRequest("http://localhost/api/views/x"), {
      params: Promise.resolve({ slug: "BAD SLUG!" }),
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ views: 0, configured: false });
  });

  it("slug tidak dikenal → 404", async () => {
    const res = await viewsGET(new NextRequest("http://localhost/api/views/x"), {
      params: Promise.resolve({ slug: "tidak-ada" }),
    });
    expect(res.status).toBe(404);
  });
});

describe("POST /api/contact", () => {
  it("content-type salah → 415", async () => {
    const res = await contactPOST(
      new NextRequest("http://localhost/api/contact", {
        method: "POST",
        headers: { "content-type": "text/plain" },
        body: "halo",
      }),
    );
    expect(res.status).toBe(415);
  });

  it("tanpa WEB3FORMS_ACCESS_KEY → 503", async () => {
    vi.stubEnv("WEB3FORMS_ACCESS_KEY", "");
    const res = await contactPOST(
      new NextRequest("http://localhost/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Jane",
          email: "jane@example.com",
          message: "Hello",
        }),
      }),
    );
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({
      error: "Contact form not configured",
    });
  });
});
