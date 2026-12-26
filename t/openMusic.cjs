// Searches Openverse for openly licensed music and saves a chosen track into the
// MP3 folder. Only an id comes from the page: the address is Openverse's own, and
// only the music libraries below are downloaded from.
const fs = require("fs/promises");
const path = require("path");
const { freeName, safeName, readManifest, writeManifest } = require("./videoImport.cjs");

const API = "https://api.openverse.org/v1/audio/";
const HOSTS = [".jamendo.com", ".freemusicarchive.org", "upload.wikimedia.org"];
const MAX_BYTES = 80 * 1024 * 1024;
const allowed = (url) => {
  const { protocol, hostname } = new URL(url);
  return protocol === "https:" && HOSTS.some((host) => (host.startsWith(".") ? hostname.endsWith(host) : hostname === host));
};

function createOpenMusic({ fetchImpl = globalThis.fetch, userAgent = "AutochartExtended" } = {}) {
  async function get(url) {
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(60_000), headers: { "User-Agent": userAgent } });
    if (response.status === 429) throw new Error("Openverse is busy. Wait a minute and try again.");
    if (!response.ok) throw new Error(`${new URL(url).hostname} answered ${response.status}.`);
    return response;
  }

  const track = (item) => ({
    id: String(item.id || ""),
    title: String(item.title || "Untitled"),
    artist: String(item.creator || ""),
    license: `CC ${String(item.license || "").toUpperCase()} ${item.license_version || ""}`.trim().replace(/^CC (CC0|PDM)/, "$1"),
    durationSec: Math.round(Number(item.duration || 0) / 1000),
    url: String(item.url || ""),
  });

  async function search(term) {
    const query = new URLSearchParams({ q: String(term).slice(0, 200), page_size: "20", category: "music" });
    const { results = [] } = await (await get(`${API}?${query}`)).json();
    return results.map(track).filter((item) => item.id && item.url && allowed(item.url)).map(({ url, ...item }) => item);
  }

  async function add(id, folder) {
    if (!/^[0-9a-f-]{36}$/i.test(String(id))) throw new Error("That isn't an Openverse track.");
    if (!folder) throw new Error("Choose an MP3 folder first.");
    const item = track(await (await get(`${API}${id}/`)).json());
    if (!item.url || !allowed(item.url)) throw new Error("That track can't be downloaded from here.");
    const response = await get(item.url);
    if (response.url && !allowed(response.url)) throw new Error("That track moved somewhere that isn't allowed.");
    if (Number(response.headers.get("content-length") || 0) > MAX_BYTES) throw new Error("That track is too big.");
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > MAX_BYTES) throw new Error("That track is too big.");
    const mp3 = bytes.subarray(0, 3).toString("latin1") === "ID3" || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);
    if (!mp3) throw new Error("That track isn't an MP3.");
    const file = await freeName(folder, safeName(item.artist ? `${item.artist} - ${item.title}` : item.title), ".mp3");
    await fs.writeFile(path.join(folder, `${file}.part`), bytes);
    await fs.rename(path.join(folder, `${file}.part`), path.join(folder, file));
    // The licence travels with the file, for crediting the artist.
    const videos = await readManifest(folder);
    videos[`openverse:${item.id}`] = { audio: file, title: item.title, artist: item.artist, license: item.license };
    await writeManifest(folder, videos);
    return { file, title: item.title, artist: item.artist };
  }

  return { search, add };
}

module.exports = { createOpenMusic };
