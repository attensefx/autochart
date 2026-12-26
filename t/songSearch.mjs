// Finds a song in the online stores. Several wordings are tried, because a store
// answers "A & B Title" with unrelated songs and files the song under A alone.
const plain = (text) => String(text || "").toLowerCase()
  .replace(/\([^)]*\)|\[[^\]]*\]/g, "").replace(/[^\p{L}\p{N}]+/gu, "");
const song = (title) => plain(String(title || "").replace(/\s(feat\.?|ft\.?|featuring)\s.*$/i, ""));
const clean = (text) => String(text || "").replace(/\([^)]*\)|\[[^\]]*\]|_/g, " ").replace(/\s+/g, " ").trim();
// "A & B", "A feat. B" and plain "A" all name A.
const SPLIT = /\s*(?:&|,|;|\/|\+|\sx\s|\sand\s|\swith\s|\sfeat\.?\s|\sft\.?\s|\sfeaturing\s)\s*/i;
const artists = (artist) => clean(artist).split(SPLIT).filter(Boolean);
const names = (artist) => artists(artist).map(plain).filter(Boolean);
export const sameArtist = (a, b) => plain(a) === plain(b) || names(a).some((name) => names(b).includes(name));

// A live, acoustic or remixed recording, when that isn't what was asked for.
const OTHER_TAKE = /\b(live|acoustic|remix|demo|karaoke|instrumental|rarities)\b/i;
const otherTake = (result, title) => (!OTHER_TAKE.test(title)
  && OTHER_TAKE.test(`${(String(result.title).match(/[([].*$|\s-\s.*$/) || [""])[0]} ${result.album}`) ? 1 : 0);

export function matchSong(results, title, artist, fileName = "") {
  let same = results.filter((result) => song(result.title) === song(title)
    && (!artist || sameArtist(result.artist, artist)));
  // A file name like "Title Artist": both have to be in it.
  if (!same.length && !artist) {
    same = results.filter((result) => plain(result.title) && plain(result.artist)
      && plain(fileName).includes(plain(result.title)) && plain(fileName).includes(plain(result.artist)));
  }
  // Without an artist, only a title one artist has is certain.
  if (!artist && new Set(same.map((result) => plain(result.artist))).size > 1) return null;
  // The studio recording's earliest release is the original, not a later compilation.
  return [...same].sort((a, b) => otherTake(a, title) - otherTake(b, title)
    || (Number(a.year) || 9999) - (Number(b.year) || 9999))[0] || null;
}

export function searchTerms(title, artist) {
  const all = artists(artist);
  return [...new Set([
    `${all[0] || ""} ${clean(title)}`, `${all.join(" ")} ${clean(title)}`, clean(title),
  ].map((term) => term.trim()).filter(Boolean))];
}

// Right title and artist first, then right title, then right artist.
const score = (result, title, artist) => (song(result.title) === song(title) ? 2 : 0)
  + (artist && sameArtist(result.artist, artist) ? 1 : 0);

/** { results, match }: results best first; match only when it's certain. */
export async function searchSongs(bridge, title, artist, fileName = "") {
  const found = new Map();
  let failure = null;
  let answered = false;
  let match = null;
  for (const source of [undefined, "deezer"]) {
    for (const term of searchTerms(title, artist)) {
      try {
        const results = await bridge.searchSong(term, source);
        answered = true;
        for (const result of results) {
          const key = plain(`${result.title}|${result.artist}|${result.album}`);
          if (!found.has(key)) found.set(key, result);
        }
      } catch (error) {
        failure = error;
        break;
      }
      match = matchSong([...found.values()], title, artist, fileName);
      if (match) break;
    }
    if (match) break;
  }
  if (!answered && failure) throw failure;
  const results = [...found.values()].sort((a, b) => score(b, title, artist) - score(a, title, artist)
    || otherTake(a, title) - otherTake(b, title));
  return { results, match };
}

/** A Deezer result's year and genre are fetched once it's chosen. */
export async function withAlbumInfo(bridge, match) {
  if (!match?.albumId || match.year) return match;
  try {
    return { ...match, ...(await bridge.songAlbum(match.albumId)) };
  } catch {
    return match;
  }
}
