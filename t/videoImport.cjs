// Quick chart's local helper: makes a song's audio from each video file in the
// MP3 folder, with the title and artist from its tags or file name. What it has
// made is listed in a manifest there, so each video is converted once.
const fs = require("fs/promises");
const path = require("path");
const { spawn } = require("child_process");

const VIDEO = /\.(mp4|m4v|mov|mkv|webm)$/i;
const MANIFEST = "autochart-videos.json";
const MAX_DEPTH = 4;
const NOISE = /[([]\s*(official\s*)?(music\s*|lyrics?\s*)?(video|audio|visuali[sz]er|lyrics?|mv|hd|hq|4k|\d{3,4}p)\s*[)\]]|\b(\d{3,4}p|4k)\b/gi;

const tidy = (text) => String(text || "").replace(NOISE, " ").replace(/_/g, " ").replace(/\s+/g, " ").trim();

// "Artist - Title (Official Video).mp4"
function namesFromVideo(file, tags = {}) {
  const base = tidy(path.basename(file).replace(/\.[^.]+$/, "").replace(/^\d{1,3}[\s._-]+/, ""));
  const split = base.indexOf(" - ");
  const named = split > 0 ? { artist: base.slice(0, split).trim(), title: base.slice(split + 3).trim() } : { artist: "", title: base };
  return { title: tidy(tags.title) || named.title || "Untitled", artist: tidy(tags.artist) || named.artist };
}

// What `ffmpeg -i` says about a file: its own tags and its audio codec.
function readProbe(text) {
  const tags = {};
  const head = text.split(/^\s*(?:Duration|Stream)\b/m)[0];
  for (const [, key, value] of head.matchAll(/^\s{2,6}(title|artist)\s*:\s*(.+)$/gim)) tags[key.toLowerCase()] ||= value.trim();
  const audio = text.match(/Stream #\d+:\d+[^\n]*?: Audio: (\w+)/);
  return { tags, codec: audio ? audio[1] : "" };
}

const safeName = (text) => String(text).replace(/[<>:"/\\|?*\x00-\x1f]/g, "").replace(/[. ]+$/, "").slice(0, 150).trim() || "Untitled";

function run(bin, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { stdio: ["ignore", "ignore", "pipe"], windowsHide: true });
    let text = "";
    child.stderr.on("data", (chunk) => { text = (text + chunk).slice(-200_000); });
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, text }));
  });
}

async function readManifest(folder) {
  try {
    const { videos } = JSON.parse(await fs.readFile(path.join(folder, MANIFEST), "utf8"));
    return videos && typeof videos === "object" ? videos : {};
  } catch {
    return {};
  }
}

const writeManifest = (folder, videos) => fs.writeFile(path.join(folder, MANIFEST), JSON.stringify({ version: 1, videos }, null, 2));

// A name that isn't taken, so nothing of yours is overwritten.
async function freeName(dir, base, ext) {
  for (let n = 1; ; n += 1) {
    const name = `${base}${n > 1 ? ` (${n})` : ""}${ext}`;
    if (!(await fs.stat(path.join(dir, name)).catch(() => null))) return name;
  }
}

async function findVideos(folder, relative = "", depth = 0, out = []) {
  for (const entry of await fs.readdir(path.join(folder, relative), { withFileTypes: true })) {
    const next = relative ? `${relative}/${entry.name}` : entry.name;
    if (entry.isDirectory() && depth < MAX_DEPTH) await findVideos(folder, next, depth + 1, out).catch(() => {});
    else if (entry.isFile() && VIDEO.test(entry.name)) out.push(next);
  }
  return out;
}

async function extract(ffmpeg, folder, video, names) {
  const source = path.join(folder, video);
  const input = ["-hide_banner", "-protocol_whitelist", "file,pipe", "-i", source];
  const { tags, codec } = readProbe((await run(ffmpeg, input)).text);
  if (!codec) return { error: "no sound" };
  const found = namesFromVideo(video, tags);
  const dir = path.dirname(source);
  const file = await freeName(dir, safeName(found.artist ? `${found.artist} - ${found.title}` : found.title), ".m4a");
  const partial = path.join(dir, `${file}.part`);
  const { code, text } = await run(ffmpeg, ["-y", "-v", "error", ...input.slice(1), "-vn", "-sn", "-dn", "-map", "0:a:0", "-map_metadata", "-1",
    ...(codec === "aac" ? ["-c:a", "copy"] : ["-c:a", "aac", "-b:a", "256k"]),
    "-metadata", `title=${found.title}`, ...(found.artist ? ["-metadata", `artist=${found.artist}`] : []),
    "-movflags", "+faststart", "-f", "mp4", partial]);
  if (code !== 0) {
    await fs.rm(partial, { force: true });
    return { error: text.trim().split("\n").pop() || "FFmpeg failed" };
  }
  await fs.rename(partial, path.join(dir, file));
  const relativeDir = path.dirname(video);
  return { audio: relativeDir === "." ? file : `${relativeDir}/${file}`, ...found };
}

/** Converts what's new. Returns { made, failed: [{ video, error }] }. */
async function importVideos(folder, ffmpeg) {
  if (!folder) return { made: 0, failed: [] };
  const videos = await readManifest(folder);
  const failed = [];
  let made = 0;
  for (const video of await findVideos(folder)) {
    const info = await fs.stat(path.join(folder, video));
    const signature = `${info.size}:${Math.round(info.mtimeMs)}`;
    const done = videos[video];
    if (done?.signature === signature) {
      if (done.error) {
        failed.push({ video, error: done.error });
        continue;
      }
      if (await fs.stat(path.join(folder, done.audio)).catch(() => null)) continue;
    }
    const result = await extract(ffmpeg, folder, video, videos);
    videos[video] = { signature, ...result };
    if (result.error) failed.push({ video, error: result.error });
    else made += 1;
    await writeManifest(folder, videos);
  }
  return { made, failed };
}

module.exports = { importVideos, namesFromVideo, readProbe, readManifest, writeManifest, freeName, safeName };
