// Google Drive does the copying. This keeps an eye on the shared songs folder:
// what's new, what changed, and that every song is really on this PC. It only
// ever reads the folder, so it can't damage or delete anyone's songs.
const fs = require("node:fs/promises");
const path = require("node:path");

const SONG_FILE = /\.(chart|mid|midi|ini|sng|ogg|opus|mp3|wav|m4a|flac|png|jpe?g|webp|mp4|webm|avi|mpe?g|m4v|mov|ogv|mkv)$/i;

const plain = (text) => String(text || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
const songId = ({ title, artist }) => `${plain(title)}|${plain(artist)}`;
const exists = (file) => fs.stat(file).then(() => true, () => false);

async function entriesOf(folder) {
  const list = await fs.readdir(folder, { withFileTypes: true });
  return list.filter((entry) => !entry.name.startsWith(".") && !entry.isSymbolicLink())
    .sort((a, b) => a.name.localeCompare(b.name));
}

const nameParts = (name) => {
  const [artist, ...title] = name.split(" - ");
  return title.length ? { artist: artist.trim(), title: title.join(" - ").trim() } : { artist: "", title: name };
};

function iniDetails(text) {
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    const found = /^\s*(name|artist)\s*=\s*(.*?)\s*$/i.exec(line);
    if (found) out[found[1].toLowerCase()] = found[2];
  }
  return out;
}

// The title and artist sit in plain text at the start of a .sng.
async function sngDetails(file) {
  const handle = await fs.open(file, "r");
  try {
    const head = Buffer.alloc(34);
    await handle.read(head, 0, 34, 0);
    if (head.toString("latin1", 0, 6) !== "SNGPKG") return {};
    const length = Number(head.readBigUInt64LE(26));
    if (length < 8 || length > 4e6) return {};
    const data = Buffer.alloc(length);
    await handle.read(data, 0, length, 34);
    const out = {};
    let at = 8;
    for (let left = Number(data.readBigUInt64LE(0)); left > 0 && at + 4 <= length; left -= 1) {
      const pair = [];
      for (let i = 0; i < 2; i += 1) {
        const size = data.readInt32LE(at);
        if (size < 0 || at + 4 + size > length) return out;
        pair.push(data.toString("utf8", at + 4, at + 4 + size));
        at += 4 + size;
      }
      out[pair[0].toLowerCase()] = pair[1];
    }
    return out;
  } finally {
    await handle.close();
  }
}

async function detailsOf(song) {
  let found = {};
  try {
    if (song.folder) found = iniDetails(await fs.readFile(path.join(song.path, song.files.find((file) => /^song\.ini$/i.test(file.name))?.name || "song.ini"), "utf8"));
    else if (/\.sng$/i.test(song.path)) found = await sngDetails(song.path);
  } catch {
    // The file name will do.
  }
  const guess = nameParts(path.basename(song.key).replace(/\.[a-z0-9]{2,4}$/i, ""));
  return { title: found.name || guess.title, artist: found.artist || (found.name ? "" : guess.artist) };
}

/** Every song under a folder: a .sng, or a folder with a chart in it. `limit` stops early. */
async function listSongs(root, { limit = Infinity, depth: deepest = 6 } = {}) {
  const songs = [];
  const visit = async (folder, key, depth) => {
    const entries = await entriesOf(folder);
    const files = entries.filter((entry) => entry.isFile() && SONG_FILE.test(entry.name));
    const statOf = async (name) => {
      const { size, mtimeMs } = await fs.stat(path.join(folder, name));
      return { name, size, mtime: Math.round(mtimeMs / 1000) };
    };
    if (key && files.some((file) => /^notes\.(chart|midi?)$/i.test(file.name))) {
      const all = await Promise.all(files.map((file) => statOf(file.name)));
      songs.push({ key, path: folder, folder: true, files: all, signature: all.map((file) => `${file.name}:${file.size}:${file.mtime}`).join("|") });
      return;
    }
    for (const file of files) {
      if (!/\.sng$/i.test(file.name)) continue;
      const stat = await statOf(file.name);
      songs.push({ key: key ? `${key}/${file.name}` : file.name, path: path.join(folder, file.name), folder: false, files: [stat], signature: `${stat.size}:${stat.mtime}` });
    }
    if (depth < deepest) for (const entry of entries) if (entry.isDirectory() && songs.length < limit) await visit(path.join(folder, entry.name), key ? `${key}/${entry.name}` : entry.name, depth + 1);
  };
  await visit(root, "", 0);
  return songs;
}

// Reading a song all the way through makes Google Drive download it.
async function download(song) {
  const buffer = Buffer.alloc(1 << 20);
  for (const { name } of song.files) {
    const handle = await fs.open(song.folder ? path.join(song.path, name) : song.path, "r");
    try {
      while ((await handle.read(buffer, 0, buffer.length, null)).bytesRead) { /* keep going */ }
    } finally {
      await handle.close();
    }
  }
}

const emptyState = () => ({ shared: "", ready: false, seen: {}, log: [] });

/** One check of the folder. Songs seen for the first time are "added", ones with new files "updated". */
async function check(state, { progress = () => {}, now = Date.now } = {}) {
  if (!state.shared || !(await exists(state.shared))) throw new Error("shared folder missing");
  const songs = await listSongs(state.shared);
  const result = { added: [], updated: [], failed: [] };
  const todo = songs.filter((song) => state.seen[song.key] !== song.signature);
  let done = 0;
  for (const song of todo) {
    progress({ done, total: todo.length, name: path.basename(song.key) });
    done += 1;
    try {
      await download(song);
      const details = await detailsOf(song);
      const kind = state.seen[song.key] ? "updated" : "added";
      state.seen[song.key] = song.signature;
      result[kind].push(details);
      state.log = [{ kind, ...details, at: now() }, ...state.log.filter((entry) => songId(entry) !== songId(details))].slice(0, 200);
    } catch (error) {
      result.failed.push({ title: path.basename(song.key), reason: error.message });
    }
  }
  const here = new Set(songs.map((song) => song.key));
  for (const key of Object.keys(state.seen)) if (!here.has(key)) delete state.seen[key];
  return result;
}

const summary = (state) => ({ shared: state.shared, ready: state.ready, log: state.log.slice(0, 100), total: Object.keys(state.seen).length });
const hasSongs = async (folder) => (await listSongs(folder, { limit: 1, depth: 2 })).length > 0;

module.exports = { emptyState, check, summary, listSongs, hasSongs, detailsOf };
