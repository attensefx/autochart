// Runs the built ALT app on Windows with a seeded library, screenshots each
// page and checks the XInput reader. Run from the app's folder.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { _electron } = require("playwright-core");

const root = process.cwd();
const out = process.env.SHOTS;
const log = [];
const note = (line) => { log.push(line); console.log(line); };

async function xinput() {
  const { watchXInput } = require(path.join(root, "electron/xinputReader.cjs"));
  let messages = 0;
  const stop = watchXInput(os.tmpdir(), () => { messages += 1; });
  await new Promise((done) => setTimeout(done, 15000));
  stop();
  note(`xinput reader: ${messages ? "ran" : "NO OUTPUT"} (${messages} lines)`);
}

function wav(seconds, rate = 22050) {
  const n = seconds * rate;
  const b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write("data", 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / 12) * 3000 * ((i % (rate / 2)) < 2000 ? 1 : 0.1)), 44 + i * 2);
  return b;
}

function chart(title) {
  const notes = [];
  for (let i = 0; i < 120; i++) {
    const tick = 768 + i * 96;
    notes.push(`  ${tick} = N ${i % 5} ${i % 9 === 0 ? 96 : 0}`);
    if (i % 7 === 0) notes.push(`  ${tick} = N ${(i + 2) % 5} 0`);
  }
  const kit = [];
  for (let i = 0; i < 120; i++) {
    const tick = 768 + i * 96;
    kit.push(`  ${tick} = N 2 0`, `  ${tick} = N 66 0`);
    if (i % 4 === 2) kit.push(`  ${tick} = N 1 0`);
    if (i % 4 === 0) kit.push(`  ${tick} = N 0 0`);
  }
  return `[Song]\n{\n  Name = "${title}"\n  Resolution = 192\n  Offset = 0\n}\n[SyncTrack]\n{\n  0 = TS 4\n  0 = B 120000\n}\n[Events]\n{\n}\n[ExpertSingle]\n{\n${notes.join("\n")}\n}\n[ExpertDrums]\n{\n${kit.join("\n")}\n}\n`;
}

// A notes.mid with an Expert guitar track only: 120 eighth notes at 120 BPM.
function midi() {
  const vlq = (n) => { const b = [n & 127]; while ((n >>= 7)) b.unshift((n & 127) | 128); return b; };
  const track = (events) => {
    const data = Buffer.from([...events.flatMap(([delta, ...bytes]) => [...vlq(delta), ...bytes]), 0, 0xff, 0x2f, 0]);
    const head = Buffer.alloc(8); head.write("MTrk"); head.writeUInt32BE(data.length, 4);
    return Buffer.concat([head, data]);
  };
  const name = (text) => [0, 0xff, 0x03, text.length, ...Buffer.from(text)];
  const notes = [];
  for (let i = 0; i < 120; i++) notes.push([i ? 120 : 1920, 0x90, 96 + (i % 5), 100], [120, 0x80, 96 + (i % 5), 0]);
  const head = Buffer.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, 0, 2, 0x01, 0xe0]);
  return Buffer.concat([head, track([[0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20]]), track([name("PART GUITAR"), ...notes])]);
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  try { await xinput(); } catch (error) { note(`xinput reader FAILED: ${error.message}`); }

  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "alt-e2e-"));
  const userData = path.join(temp, "userData");
  const projectsFolder = path.join(temp, "projects");
  fs.mkdirSync(userData, { recursive: true });
  fs.mkdirSync(projectsFolder, { recursive: true });
  fs.writeFileSync(path.join(userData, "settings.json"), JSON.stringify({ setupComplete: true, usageNoticeSeen: true, shareUsageCounts: false, projectsFolder, theme: "dark" }));
  const library = require(path.join(root, "electron/libraryStore.cjs"));
  const context = { userDataPath: userData, projectsFolder };
  for (const [id, title, artist] of [["song_a", "Something Real", "KIDPUNK"], ["song_b", "Impulse", "An Endless Sporadic"]]) {
    const text = chart(title);
    await library.saveSong(context, { record: { id, source: "imported-chart", meta: { title, artist }, settings: {}, chart: { text },
      versions: [{ id: "imported", name: "Imported Clone Hero", source: "imported-chart", status: "charted", chart: { text }, settings: { difficulty: "expert" } }] },
      assets: { audio: { data: wav(70), name: "song.wav", mime: "audio/wav" } } }).catch(async (error) => {
      note(`seed with audio failed: ${error.message}`);
      await library.saveSong(context, { record: { id, source: "imported-chart", meta: { title, artist }, settings: {}, chart: { text }, versions: [] } });
    });
  }

  const app = await _electron.launch({ args: ["."], cwd: root, env: { ...process.env, AUTOCHART_USER_DATA: userData, LOCALAPPDATA: path.join(temp, "local") }, timeout: 120000 });
  const page = await app.firstWindow({ timeout: 120000 });
  const errors = [];
  app.process().stderr?.on("data", (data) => errors.push(`main: ${String(data).slice(0, 300)}`));
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => message.type() === "error" && errors.push(`console: ${message.text().slice(0, 300)}`));
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1280, 840));
  await page.waitForSelector(".rail-nav button", { timeout: 90000 }).catch(() => note("no navigation after 90 s"));
  await page.waitForTimeout(3000);
  note(`url ${page.url()}`);
  note(`body: ${(await page.evaluate(() => document.body.innerHTML.slice(0, 600)))}`);
  note(`windows: ${app.windows().length}`);
  errors.slice(0, 10).forEach(note);
  const shot = async (name) => { await page.screenshot({ path: path.join(out, `${name}.png`) }); note(`shot ${name}`); };
  const step = async (name, run) => {
    try { await run(); await page.waitForTimeout(1500); await shot(name); } catch (error) { note(`${name} FAILED: ${error.message.split("\n")[0]}`); await shot(`${name}-failed`).catch(() => {}); }
  };
  const nav = (label) => page.locator(".rail-nav button", { hasText: label }).first().click({ timeout: 10000 });
  await step("01-first-screen", async () => {});
  await step("02-home", () => nav("Start here"));
  await step("03-library", () => nav("Library"));
  await step("04-batch", () => nav("Batch charting"));
  await step("05-quick", () => nav("Quick chart"));
  await step("06-studio", () => nav("Chart Studio"));
  await step("07-studio-song", () => page.locator(".studio-songs li button", { hasText: "Something Real" }).click({ timeout: 10000 }));
  await step("07b-studio-reduce", async () => {
    await page.locator("button", { hasText: "missing from Expert" }).click({ timeout: 10000 });
    await page.waitForTimeout(2000);
    note(`reduce message: ${await page.locator(".studio-message").innerText()}`);
    note(`chips: ${(await page.locator(".studio-main .studio-chips").first().innerText()).replace(/\n/g, " | ")}`);
  });
  await step("08-studio-shred", async () => {
    await page.locator(".studio-presets button", { hasText: "Shred" }).click({ timeout: 10000 });
    await page.locator(".studio-transport button").click();
    await page.waitForTimeout(3000);
    note(`audio position after play: ${await page.locator(".studio-transport span").innerText()}`);
    await page.locator(".studio-transport button").click();
    await page.locator(".studio-compare").scrollIntoViewIfNeeded();
  });
  await step("09-studio-save", async () => {
    await page.locator("button", { hasText: "Save this difficulty as ALT" }).click({ timeout: 10000 });
    await page.waitForTimeout(2000);
    note(`save message: ${await page.locator(".studio-message").innerText()}`);
    await page.locator(".studio-main").evaluate((node) => { node.scrollTop = 0; });
  });
  await step("10-project", () => page.locator(".studio-message button").click({ timeout: 10000 }));
  await step("11-settings", () => nav("Settings"));

  // Batch charting end to end: a folder song with only Expert, no model.
  const songs = path.join(temp, "songs");
  const finished = path.join(temp, "finished");
  fs.mkdirSync(path.join(songs, "Reduce Me"), { recursive: true });
  fs.mkdirSync(finished);
  fs.writeFileSync(path.join(songs, "Reduce Me", "notes.chart"), chart("Reduce Me"));
  fs.writeFileSync(path.join(songs, "Reduce Me", "song.ini"), "[song]\nname = Reduce Me\nartist = Tester\n");
  fs.writeFileSync(path.join(songs, "Reduce Me", "song.wav"), wav(70));
  fs.mkdirSync(path.join(songs, "Mid Song"));
  fs.writeFileSync(path.join(songs, "Mid Song", "notes.mid"), midi());
  fs.writeFileSync(path.join(songs, "Mid Song", "song.ini"), "[song]\nname = Mid Song\nartist = Tester\n");
  fs.writeFileSync(path.join(songs, "Mid Song", "song.wav"), wav(70));
  const answer = (folder) => app.evaluate(({ dialog }, folderPath) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folderPath] });
  }, folder);
  await step("12-batch-folders", async () => {
    await nav("Batch charting");
    await answer(songs);
    await page.locator(".batch-card").nth(0).locator("button", { hasText: "Choose folder" }).click({ timeout: 10000 });
    await page.waitForTimeout(3000);
    await answer(finished);
    await page.locator(".batch-card").nth(1).locator("button", { hasText: "Choose folder" }).click({ timeout: 10000 });
    await page.waitForTimeout(2000);
    for (const part of ["Bass", "Vocals"]) await page.locator(".batch-pick button", { hasText: part }).click();
    note(`next step: ${await page.locator(".next-step p").innerText()}`);
  });
  await step("13-batch-filled", async () => {
    await page.locator("button", { hasText: "Fill in missing difficulty charts" }).click({ timeout: 10000 });
    await page.waitForTimeout(3000);
    const ok = page.locator("button", { hasText: /^OK$/ });
    if (await ok.count()) await ok.first().click();
    await page.waitForTimeout(8000);
    note(`status: ${(await page.locator(".batch-status").allInnerTexts()).filter(Boolean).join(" / ")}`);
    note(`next step: ${await page.locator(".next-step p").innerText()}`);
    note(`rows: ${(await page.locator(".batch-list li").allInnerTexts()).join(" / ").replace(/\n/g, " ")}`);
  });
  await step("14-batch-exported", async () => {
    await page.locator("button", { hasText: /Export \d+ songs?/ }).click({ timeout: 10000 });
    await page.waitForTimeout(12000);
    const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
    const files = walk(finished);
    note(`finished folder: ${files.map((f) => path.relative(finished, f)).join(", ") || "(empty)"}`);
    for (const out of files.filter((f) => /notes\.(chart|mid)$/.test(f))) {
      const text = fs.readFileSync(out, "utf8");
      const counts = [...text.matchAll(/\[(\w+(?:Single|Drums))\]\s*\{([^}]*)\}/g)].map((m) => `${m[1]}=${(m[2].match(/= N [0-4] /g) || []).length}`);
      note(`exported ${path.relative(finished, out)}: ${counts.join(" ")}`);
    }
    note(`status: ${(await page.locator(".batch-status").allInnerTexts()).filter(Boolean).join(" / ")}`);
  });
  errors.slice(0, 15).forEach(note);
  await app.close();
})().catch((error) => note(`FAILED: ${error.stack}`)).finally(() => {
  fs.writeFileSync(path.join(out, "results.txt"), log.join("\n") + "\n");
  process.exit(0);
});
