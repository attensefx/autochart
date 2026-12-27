const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const core = require("../sync.cjs");
const { findShared } = require("../findShared.cjs");

function sng(meta, body = "x") {
  const pairs = Object.entries(meta).map((pair) => Buffer.concat(pair.map((text) => { const b = Buffer.from(text); const n = Buffer.alloc(4); n.writeInt32LE(b.length); return Buffer.concat([n, b]); })));
  const count = Buffer.alloc(8); count.writeBigUInt64LE(BigInt(pairs.length));
  const data = Buffer.concat([count, ...pairs]);
  const head = Buffer.alloc(34); head.write("SNGPKG"); head.writeUInt32LE(1, 6); head.writeBigUInt64LE(BigInt(data.length), 26);
  return Buffer.concat([head, data, Buffer.from(body)]);
}
(async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "sync-"));
  const top = path.join(root, "drive", "My Drive"); const target = path.join(root, "drive", ".shortcut-targets-by-id", "1", "Songs");
  await fs.mkdir(top, { recursive: true }); await fs.mkdir(target, { recursive: true }); await fs.mkdir(path.join(top, "Photos"));
  await fs.writeFile(path.join(top, "Songs.lnk"), ""); await fs.writeFile(path.join(top, "notes.txt"), "");
  const find = () => findShared({ home: "/none", roots: [path.join(root, "drive")], readLink: () => target });
  assert.equal((await find()).shared, "");
  await fs.writeFile(path.join(target, "A.sng"), sng({ name: "Midnight Drive", artist: "The Example" }));
  assert.deepEqual(await find(), { drive: true, shared: target, link: path.join(top, "Songs.lnk"), several: false });
  assert.equal((await findShared({ home: "/none", roots: [] })).drive, false);
  const state = core.emptyState(); await assert.rejects(core.check(state), /missing/); state.shared = target;
  const titles = (list) => list.map((song) => song.title);
  let r = await core.check(state); assert.deepEqual(titles(r.added), ["Midnight Drive"]);
  r = await core.check(state); assert.deepEqual(r, { added: [], updated: [], failed: [] });
  // A chart folder dropped in, then a finished version of a song already there.
  await fs.mkdir(path.join(target, "Band - Folder Song")); await fs.writeFile(path.join(target, "Band - Folder Song", "notes.chart"), "x");
  await fs.writeFile(path.join(target, "A.sng"), sng({ name: "Midnight Drive", artist: "The Example" }, "more charts"));
  const steps = []; r = await core.check(state, { progress: (step) => steps.push(step.total) });
  assert.deepEqual([titles(r.added), titles(r.updated), steps], [["Folder Song"], ["Midnight Drive"], [2, 2]]);
  assert.equal(core.summary(state).total, 2); assert.equal(state.log.length, 2);
  // The folder is only ever read.
  assert.deepEqual((await fs.readdir(target)).sort(), ["A.sng", "Band - Folder Song"]);
  await fs.rm(path.join(target, "A.sng")); await core.check(state); assert.equal(core.summary(state).total, 1);
  // Drive being off isn't songs being deleted.
  await fs.rename(target, `${target}x`); await assert.rejects(core.check(state), /missing/); assert.equal(core.summary(state).total, 1);
  await fs.mkdir(path.join(top, "Two")); await fs.writeFile(path.join(top, "Two", "b.sng"), sng({ name: "B" })); await fs.rename(`${target}x`, target);
  assert.deepEqual((await find()).several, true);
  await fs.rm(root, { recursive: true }); console.log("sync test passed");
})().catch((error) => { console.error(error); process.exit(1); });
