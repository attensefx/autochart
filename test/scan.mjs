// Runs the scan on made-up songs and checks what the game would be told.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
const exe = process.argv[2]; const root = path.resolve("scan-work"); const songs = path.join(root, "songs"); const library = path.join(root, "library");
fs.mkdirSync(library, { recursive: true });
function wav(seconds, rate, hz) {
  const n = seconds * rate; const b = Buffer.alloc(44 + n * 4);
  b.write("RIFF"); b.writeUInt32LE(36 + n * 4, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i += 1) { const v = Math.round(Math.sin(2 * Math.PI * hz * i / rate) * 6000); b.writeInt16LE(v, 44 + i * 4); b.writeInt16LE(v, 46 + i * 4); }
  return b;
}
const notes = Array.from({ length: 60 }, (_, i) => `  ${768 + i * 192} = N ${i % 5} 0`).join("\n");
const chart = `[Song]\n{\n  Resolution = 192\n}\n[SyncTrack]\n{\n  0 = TS 4\n  0 = B 120000\n}\n[Events]\n{\n}\n${["Expert", "Hard", "Medium", "Easy"].map((d) => `[${d}Single]\n{\n${notes}\n}`).join("\n")}\n`;
const ini = (name) => `[song]\nname = ${name}\nartist = Test\npreview_start_time = 12000\n`;
const files = (name, extra) => ({ "song.ini": Buffer.from(ini(name)), "notes.chart": Buffer.from(chart + `[Other${name.length}]\n{\n}\n`), "song.wav": wav(60, 44100, 220), "guitar.wav": wav(60, 44100, 440), ...extra });
const folder = (name, list) => { fs.mkdirSync(path.join(songs, name), { recursive: true }); for (const [file, bytes] of Object.entries(list)) fs.writeFileSync(path.join(songs, name, file), bytes); };
folder("With", files("With one", { "preview.wav": wav(30, 44100, 660) }));
folder("Without", files("Without any", {}));
folder("Rate", files("Another rate is not used", { "preview.wav": wav(30, 48000, 660) }));
const whole = files("Whole song in one file!", { "preview.wav": wav(30, 44100, 660) }); delete whole["guitar.wav"]; folder("Whole", whole);
// A .sng
const u64 = (n) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b; }; const i32 = (n) => { const b = Buffer.alloc(4); b.writeInt32LE(n); return b; };
const list = Object.entries(files("Packed", { "preview.wav": wav(30, 44100, 660) })).filter(([name]) => name !== "song.ini"); const mask = Buffer.from("0f1e2d3c4b5a69788796a5b4c3d2e1f0", "hex");
const meta = Buffer.concat([u64(3), ...[["name", "Packed"], ["artist", "Test"], ["preview_start_time", "12000"]].flat().flatMap((text) => [i32(text.length), Buffer.from(text)])]);
const indexSize = 8 + list.reduce((sum, [name]) => sum + 17 + name.length, 0); let at = 34 + meta.length + 8 + indexSize + 8; const index = [u64(list.length)];
for (const [name, bytes] of list) { index.push(Buffer.from([name.length]), Buffer.from(name), u64(bytes.length), u64(at)); at += bytes.length; }
fs.writeFileSync(path.join(songs, "Packed.sng"), Buffer.concat([Buffer.from("SNGPKG"), i32(1), mask, u64(meta.length), meta, u64(indexSize), ...index, u64(list.reduce((sum, [, bytes]) => sum + bytes.length, 0)), ...list.map(([, bytes]) => bytes.map((b, i) => b ^ mask[i & 15] ^ (i & 255)))]));

const scan = () => { const out = execFileSync(exe, [songs, library], { encoding: "utf8" }).trim(); console.log(out); return out; };
const read = () => new Map(fs.readFileSync(path.join(library, "library.txt"), "utf8").split("[song]").slice(1).map((block) => { const lines = block.trim().split("\n").map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1).trim()]); const get = (key) => lines.find(([name]) => name === key)?.[1]; return [get("title"), { start: get("preview_start"), stems: lines.filter(([key]) => key === "stem").map(([, value]) => value.split("|")[0]), parts: lines.filter(([key]) => key === "stem_part").length, file: lines.find(([key, value]) => key === "stem" && value.startsWith("preview|"))?.[1] }]; }));
// An album: more notes in a part than the game's arrays hold. Its whole chart goes beside the short one.
const many = Array.from({ length: 9000 }, (_, i) => `  ${768 + i * 48} = N ${i % 5} 0`).join("\n");
folder("Album", { "song.ini": Buffer.from(ini("Album")), "notes.chart": Buffer.from(chart.replace(/\[ExpertSingle\]\n\{\n[^}]*\}/, `[ExpertSingle]\n{\n${many}\n}`)), "song.wav": wav(1150, 8000, 220) });
// Every note but each fourth a tap: those are left to strum.
const taps = Array.from({ length: 400 }, (_, i) => `  ${768 + i * 48} = N ${i % 5} 0${i % 4 ? `\n  ${768 + i * 48} = N 6 0` : ""}`).join("\n");
folder("Taps", files("Taps", { "notes.chart": Buffer.from(chart.replace(/\[ExpertSingle\]\n\{\n[^}]*\}/, `[ExpertSingle]\n{\n${taps}\n}`)) }));
// Left by the launcher edit before, when it made the previews.
fs.mkdirSync(path.join(library, "charts"), { recursive: true }); const old = path.join(library, "charts", "ch_0123456789abcdef_preview.wav"); fs.writeFileSync(old, wav(1, 8000, 220));
assert.match(scan(), /songs 7 converted 7 left out 0/); const now = read(); console.log([...now].map(([title, song]) => `  ${title}: start ${song.start}, ${song.stems.join("+")}`).join("\n"));
// The game mixes the previews itself (2.5.0): each song says where its own starts, and no preview file is listed.
for (const [title, song] of now) { assert.equal(song.start, "12000", title); assert.deepEqual(song.stems, ["Whole song in one file!", "Album"].includes(title) ? ["song"] : ["song", "guitar"], title); }
assert.equal(now.get("Packed").parts, 2); assert.ok(!fs.existsSync(old), "the made previews go");
assert.match(scan(), /songs 7 converted 0 left out 0/, "nothing changed, nothing converted");
const album = fs.readFileSync(path.join(library, "library.txt"), "utf8").split("[song]").find((block) => block.includes("title=Album")); console.log("album:", album.match(/notes_past=.*/)[0], album.match(/file_full=.*/)[0]);
assert.match(album, /notes_past=809/); assert.ok(fs.existsSync(path.join(library, album.match(/file_full=([^|\r\n]*)/)[1])));
// A song charted again is noticed.
fs.writeFileSync(path.join(songs, "Without", "notes.chart"), chart + "[Again]\n{\n}\n"); assert.match(scan(), /converted 1/);
// Every song gets goals, the pack is on once, and a second time changes nothing.
const goals = execFileSync(exe, [songs, library, path.join(root, "goals")], { encoding: "utf8" }); console.log(goals.trim());
assert.equal((goals.match(/goals 7 left out 0 records \d+/g) || []).length, 2); assert.equal((goals.match(/on: custom-song-goals/g) || []).length, 1);
// What "Alternate Strum" asks a share of: the notes less the HOPOs less the taps, never below nothing.
{
  const b = fs.readFileSync(path.join(root, "goals", "Mods", "custom-song-goals", "files", "data", "compressed", "PAK", "songstat.pak.xen")); const parts = [];
  for (let o = 0; ;) { const size = b.readUInt32BE(o + 8), next = b.readUInt32BE(o + 12); parts.push(zlib.inflateRawSync(b.subarray(o + 0x80, o + 0x80 + size))); if (next === 0xffffffff) break; o += next; }
  const pak = Buffer.concat(parts); const id = fs.readFileSync(path.join(library, "library.txt"), "utf8").split("[song]").find((block) => /title=Taps/.test(block)).match(/^id=(\S+)/m)[1];
  const key = (name) => { let c = 0xffffffff; for (const byte of Buffer.from(name)) { c ^= byte; for (let i = 0; i < 8; i += 1) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return c >>> 0; };
  const field = (d, bit, width) => { let v = 0; for (let i = 0; i < width; i += 1) { let p = bit + i; if (p >= 1984) p += 3; v += ((d[12 + (p >> 5) * 4 + 3 - ((p % 32) >> 3)] >> (p % 8)) & 1) * 2 ** i; } return v; };
  let seen = 0;
  for (let o = 0; pak.readUInt32BE(o) !== key(".last"); o += 32) {
    const d = pak.subarray(o + pak.readUInt32BE(o + 4), o + pak.readUInt32BE(o + 4) + pak.readUInt32BE(o + 8));
    if (pak.readUInt32BE(o + 20) === key("again")) continue;
    for (let level = 0; level < 4; level += 1) { const at = level * 806; assert.ok(field(d, at + 66, 13) - field(d, at + 32, 13) - field(d, at + 6, 13) >= 0); }
    if (pak.readUInt32BE(o + 20) !== key(id)) continue;
    const at = 3 * 806; const [tapped, hopos, count] = [field(d, at + 6, 13), field(d, at + 32, 13), field(d, at + 66, 13)]; console.log("Taps:", tapped, "tapped", hopos, "hopos", count, "notes", count - hopos - tapped, "to strum");
    assert.deepEqual([tapped, count], [300, 400]); assert.ok(count - hopos - tapped >= 0 && hopos <= 100); seen += 1;
  }
  assert.equal(seen, 1);
}
// Ratings come from the notes (two moving notes a second here), and each song has band moments.
const text = fs.readFileSync(path.join(library, "library.txt"), "utf8"); const levels = [...text.matchAll(/^(guitar|band)=(\d+)/gm)].map(([, key, value]) => `${key} ${value}`); console.log("ratings", levels.join(", "));
assert.ok(levels.length === 14 && levels.filter((level) => / [123]$/.test(level)).length >= 10);
const crc = (name) => { let c = 0xffffffff; for (const byte of Buffer.from(name)) { c ^= byte; for (let i = 0; i < 8; i += 1) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } const b = Buffer.alloc(4); b.writeUInt32BE(c >>> 0); return b; };
const charts = fs.readdirSync(path.join(library, "charts")); let seen = 0;
for (const name of charts) { let pak = fs.readFileSync(path.join(library, "charts", name)); if (pak.subarray(0, 4).toString() === "GXZ1") pak = zlib.inflateRawSync(pak.subarray(8)); const at = pak.indexOf(crc("bandmoment")); if (at < 0) continue; const count = pak.readUInt32BE(at + 4); console.log(name, "band moments", count, count ? `first at ${pak.readUInt32BE(at + 16)} ms for ${pak.readUInt32BE(at + 20)}` : ""); assert.ok(count >= 1 && count <= 3); seen += 1; }
assert.ok(seen >= 8);
// Who sings is heard once, in the vocals alone, and stays through a song's conversion.
{
  const songs2 = path.join(root, "songs2"), library2 = path.join(root, "library2"); fs.mkdirSync(library2, { recursive: true });
  const buzz = (hz, f1, f2) => { const rate = 44100, n = 40 * rate, b = wav(40, rate, 220); let p = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0;
    for (let i = 0; i < n; i += 1) { p += hz * (1 + 0.01 * Math.sin(i / 1400)) / rate; let x = 0; if (p >= 1) { p -= 1; x = 1; }
      const r = 0.985; const y = x + 2 * r * Math.cos(2 * Math.PI * f1 / rate) * y1 - r * r * y2; y2 = y1; y1 = y; const z = y + 2 * r * Math.cos(2 * Math.PI * f2 / rate) * z1 - r * r * z2; z2 = z1; z1 = z;
      const v = Math.max(-32000, Math.min(32000, Math.round(z * 250))); b.writeInt16LE(v, 44 + i * 4); b.writeInt16LE(v, 46 + i * 4); } return b; };
  const put = (name, list) => { fs.mkdirSync(path.join(songs2, name), { recursive: true }); for (const [file, bytes] of Object.entries(list)) fs.writeFileSync(path.join(songs2, name, file), bytes); };
  put("Low", files("Low voice", { "vocals.wav": buzz(110, 600, 1100) })); put("High", files("The high voice", { "vocals.wav": buzz(240, 900, 1700) })); put("Nobody", files("Nobody sings", {}));
  const go = (...more) => { const out = execFileSync(exe, [songs2, library2, ...more], { encoding: "utf8" }).trim(); console.log(out); return out; };
  const singers = () => fs.readFileSync(path.join(library2, "library.txt"), "utf8").split("[song]").slice(1).map((b) => `${b.match(/^title=(.*?)\r?$/m)[1]}: ${b.match(/^singer=(\w+)/m)?.[1]} ${b.match(/^singer_from=(\w+)/m)?.[1]}`).sort();
  assert.match(go(), /songs 3 converted 3/); assert.match(go("voices"), /heard 2 women \d set 2/); const first = singers(); console.log(first.join(", "));
  assert.ok(first.filter((line) => /(fe)?male voice$/.test(line)).length === 2 && first.includes("Nobody sings: undefined undefined"));
  assert.match(go("voices"), /heard 0 women 0 set 0/); assert.match(go(), /converted 0/); assert.deepEqual(singers(), first);
  fs.writeFileSync(path.join(songs2, "Low", "notes.chart"), chart + "[Anew]\n{\n}\n"); assert.match(go(), /converted 1/); assert.match(go("voices"), /heard 0 women 0 set 1/); assert.deepEqual(singers(), first);
}
console.log("scan test passed");
