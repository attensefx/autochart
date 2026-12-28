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
assert.match(scan(), /songs 5 converted 5 left out 0/); let now = read(); console.log([...now].map(([title, song]) => `  ${title}: start ${song.start}, ${song.stems.join("+")}`).join("\n"));
assert.deepEqual([now.get("With one").start, now.get("With one").stems], ["0", ["song", "guitar", "preview"]]); assert.ok(now.get("With one").file.endsWith("preview.wav"));
// None, or one at another rate: the launcher makes one the game can play.
const made = (title) => {
  const song = now.get(title); assert.deepEqual([song.start, song.stems], ["0", ["song", "guitar", "preview"]]);
  const file = song.file.slice(song.file.indexOf("|") + 1); assert.match(file, /ch_[0-9a-f]+_preview\.wav$/); assert.ok(path.isAbsolute(file));
  const b = fs.readFileSync(file); const rate = b.readUInt32LE(24); const frames = b.readUInt32LE(40) / 4; let loud = 0; let turns = 0; let up = true;
  for (let i = rate; i < rate * 5; i += 1) { const v = b.readInt16LE(44 + i * 4); loud = Math.max(loud, Math.abs(v)); if ((v >= 0) !== up) { up = !up; turns += 1; } }
  console.log(`  made for ${title}: ${rate} Hz, ${frames / rate} s, peak ${loud}, ${turns / 8} turns a second`);
  assert.equal(rate, 44100); assert.ok(Math.abs(frames / rate - 30) < 0.01); assert.ok(loud > 5000); return { file, hz: turns / 8 };
};
const mixed = made("Without any"); const converted = made("Another rate is not used"); assert.ok(Math.abs(converted.hz - 660) < 3, "its own preview, at the same pitch");
assert.deepEqual([now.get("Whole song in one file!").start, now.get("Whole song in one file!").stems], ["0", ["song", "preview"]]);
assert.deepEqual([now.get("Packed").start, now.get("Packed").stems, now.get("Packed").parts], ["0", ["song", "guitar", "preview"], 3]);
assert.match(scan(), /songs 5 converted 0 left out 0/, "nothing changed, nothing converted");
// A preview added to a song already in the list is noticed.
fs.writeFileSync(path.join(songs, "Without", "preview.wav"), wav(30, 44100, 660)); assert.match(scan(), /converted 1/); assert.ok(read().get("Without any").file.endsWith("\\preview.wav")); assert.ok(!fs.existsSync(mixed.file), "the made one goes"); assert.ok(fs.existsSync(converted.file));
// Every song gets goals, the pack is on once, and a second time changes nothing.
const goals = execFileSync(exe, [songs, library, path.join(root, "goals")], { encoding: "utf8" }); console.log(goals.trim());
assert.equal((goals.match(/goals 5 left out 0 records 7/g) || []).length, 2); assert.equal((goals.match(/on: custom-song-goals/g) || []).length, 1);
// Ratings come from the notes (two moving notes a second here), and each song has band moments.
const text = fs.readFileSync(path.join(library, "library.txt"), "utf8"); const levels = [...text.matchAll(/^(guitar|band)=(\d+)/gm)].map(([, key, value]) => `${key} ${value}`); console.log("ratings", levels.join(", "));
assert.ok(levels.length === 10 && levels.every((level) => / [123]$/.test(level)));
const crc = (name) => { let c = 0xffffffff; for (const byte of Buffer.from(name)) { c ^= byte; for (let i = 0; i < 8; i += 1) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } const b = Buffer.alloc(4); b.writeUInt32BE(c >>> 0); return b; };
const charts = fs.readdirSync(path.join(library, "charts")); let seen = 0;
for (const name of charts) { let pak = fs.readFileSync(path.join(library, "charts", name)); if (pak.subarray(0, 4).toString() === "GXZ1") pak = zlib.inflateRawSync(pak.subarray(8)); const at = pak.indexOf(crc("bandmoment")); if (at < 0) continue; const count = pak.readUInt32BE(at + 4); console.log(name, "band moments", count, count ? `first at ${pak.readUInt32BE(at + 16)} ms for ${pak.readUInt32BE(at + 20)}` : ""); assert.ok(count >= 1 && count <= 3); seen += 1; }
assert.ok(seen >= 5);
console.log("scan test passed");
