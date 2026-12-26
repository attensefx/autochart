import { createRequire } from "node:module";
import { searchSongs, withAlbumInfo } from "./songSearch.mjs";
const { createMediaLookup } = createRequire(import.meta.url)("./mediaLookup.cjs");
const lookup = createMediaLookup();
const bridge = { searchSong: async (term, source) => { const r = await lookup.search(term, source); console.log(`  ${source || "itunes"} "${term}": ${r.length}`); return r; }, songAlbum: lookup.album };
for (const [title, artist] of [["Crash First", "honestav & mgk"], ["Here Without You", "3 Doors Down"], ["Impulse", "An Endless Sporadic"]]) {
  console.log(`\n== ${artist} - ${title}`);
  const { results, match } = await searchSongs(bridge, title, artist);
  const full = await withAlbumInfo(bridge, match);
  console.log("match:", JSON.stringify(full));
  console.log(results.slice(0, 4).map((r) => `  ${r.title} · ${r.artist} · ${r.album}`).join("\n"));
  if (match?.artUrl) console.log("cover bytes:", (await lookup.art(match.artUrl)).length);
}
console.log("\n== Deezer alone");
const [first] = await lookup.search("honestav Crash First", "deezer");
console.log(JSON.stringify(first));
if (first) { console.log(await lookup.album(first.albumId)); console.log("cover bytes:", (await lookup.art(first.artUrl)).length); }
