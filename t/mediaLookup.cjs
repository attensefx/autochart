// Song details and cover art for MP3s with missing tags: Apple's public iTunes
// Search API first, Deezer's when that has nothing. Neither needs a key; iTunes
// requests are spaced out, as Apple asks.
const GAP_MS = 3000;
const MAX_ART = 4 * 1024 * 1024;

function createMediaLookup({ fetchImpl = globalThis.fetch, gapMs = GAP_MS } = {}) {
  let lastAt = 0;
  async function get(url, store = "iTunes") {
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(12_000) });
    if (!response.ok) throw new Error(`${store} answered ${response.status}.`);
    return response;
  }

  async function deezer(path) {
    const body = await (await get(`https://api.deezer.com/${path}`, "Deezer")).json();
    if (body.error) throw new Error(`Deezer: ${body.error.message || "the search failed"}.`);
    return body;
  }

  // Deezer keeps the year and genre on the album, not on the search result.
  async function album(id) {
    if (!/^\d+$/.test(String(id))) throw new Error("Not a Deezer album.");
    const info = await deezer(`album/${id}`);
    return { year: String(info.release_date || "").slice(0, 4), genre: String(info.genres?.data?.[0]?.name || "") };
  }

  async function search(term, source) {
    if (source === "deezer") {
      const { data = [] } = await deezer(`search?${new URLSearchParams({ q: String(term).slice(0, 200), limit: "15" })}`);
      return data.map((song) => ({
        title: String(song.title || ""),
        artist: String(song.artist?.name || ""),
        album: String(song.album?.title || ""),
        albumId: String(song.album?.id || ""),
        year: "",
        genre: "",
        durationSec: Number(song.duration || 0),
        artUrl: String(song.album?.cover_xl || song.album?.cover_big || ""),
      }));
    }
    const wait = lastAt + gapMs - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastAt = Date.now();
    const query = new URLSearchParams({ term: String(term).slice(0, 200), entity: "song", limit: "15", country: "AU" });
    const { results = [] } = await (await get(`https://itunes.apple.com/search?${query}`)).json();
    return results.map((song) => ({
      title: String(song.trackName || ""),
      artist: String(song.artistName || ""),
      album: String(song.collectionName || ""),
      year: String(song.releaseDate || "").slice(0, 4),
      genre: String(song.primaryGenreName || ""),
      durationSec: Number(song.trackTimeMillis || 0) / 1000,
      artUrl: String(song.artworkUrl100 || "").replace("100x100bb", "600x600bb"),
    }));
  }

  // Only the two stores' image hosts.
  async function art(url) {
    const { protocol, hostname } = new URL(url);
    if (protocol !== "https:" || ![".mzstatic.com", ".dzcdn.net"].some((host) => hostname.endsWith(host))) throw new Error("Not a store cover.");
    const bytes = new Uint8Array(await (await get(url)).arrayBuffer());
    if (bytes.length > MAX_ART) throw new Error("That cover is too big.");
    return bytes;
  }

  return { search, art, album };
}

module.exports = { createMediaLookup };
