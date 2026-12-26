import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const music = require("./openMusic.cjs").createOpenMusic();
const results = await music.search("rock guitar");
console.log("results", results.length, JSON.stringify(results.slice(0, 3)));
fs.mkdirSync("out", { recursive: true });
let added = 0;
for (const r of results.slice(0, 6)) {
  try { const a = await music.add(r.id, "out"); console.log("added", a.file, fs.statSync(`out/${a.file}`).size); added += 1; }
  catch (e) { console.log("could not add", r.title, "-", e.message); }
}
console.log("added total", added);
