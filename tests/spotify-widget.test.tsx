import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SpotifyWidget } from "@/components/widgets/spotify-widget";

vi.mock("@/lib/i18n-client", () => ({
  useTranslations: () => (key: string) =>
    ({
      nowPlaying: "Now Playing",
      recentlyPlayed: "Recently Played",
      notListening: "Not listening",
      loading: "Loading…",
      notPlaying: "Not playing",
    })[key] ?? key,
}));

function mockFetchOnce(payload: unknown, ok = true) {
  const fetchMock = vi.fn(async () => ({
    ok,
    status: ok ? 200 : 500,
    json: async () => payload,
  }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("SpotifyWidget", () => {
  it("menampilkan lagu yang sedang diputar", async () => {
    mockFetchOnce({
      isPlaying: true,
      configured: true,
      title: "Song One",
      artist: "The Band",
      album: "Album",
      albumArt: null,
      songUrl: "https://open.spotify.com/track/1",
      progress: 30000,
      duration: 200000,
    });
    render(<SpotifyWidget />);
    expect(await screen.findByText("Song One")).toBeInTheDocument();
    expect(screen.getByText("Now Playing")).toBeInTheDocument();
  });

  it("menampilkan lagu terakhir saat tidak sedang diputar", async () => {
    mockFetchOnce({
      isPlaying: false,
      configured: true,
      title: "Old Song",
      artist: "The Band",
      album: "Album",
      albumArt: null,
      songUrl: "https://open.spotify.com/track/2",
    });
    render(<SpotifyWidget />);
    expect(await screen.findByText("Old Song")).toBeInTheDocument();
    expect(screen.getByText("Recently Played")).toBeInTheDocument();
  });

  it("tidak menggantung di loading saat fetch gagal", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("network down");
      }),
    );
    render(<SpotifyWidget />);
    expect(await screen.findByText("Not listening")).toBeInTheDocument();
    expect(await screen.findByText("Not playing")).toBeInTheDocument();
    expect(screen.queryByText("Loading…")).not.toBeInTheDocument();
  });
});
