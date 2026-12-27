const app = document.getElementById("app");
const bridge = window.autochartSync;
const esc = (text) => String(text ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const folder = (color, mark, size = 58) => `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><path d="M4 12a4 4 0 0 1 4-4h10l5 5h17a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" fill="${color}"/>${mark}</svg>`;
const TICK = '<path d="m16 27 6 6 11-12" fill="none" stroke="#0f2f1c" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>';
const NOTE = '<g fill="#10253c"><circle cx="19" cy="33" r="3.6"/><circle cx="30" cy="31" r="3.6"/><path d="M20.4 20.5 33.6 18v13h-2.4v-8l-8.4 1.6V33h-2.4z"/></g>';
const ARROWS = '<path d="M14 24h20M27 17l7 7-7 7" fill="none" stroke="#10253c" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>';
const BANG = '<path d="M24 19v9M24 34v.5" fill="none" stroke="#3a1015" stroke-width="4" stroke-linecap="round"/>';
const RIGHT = '<svg width="50" height="28" viewBox="0 0 60 30" aria-hidden="true"><path d="M4 15h48M40 4l12 11-12 11" fill="none" stroke="#1d2436" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

let state = null;
let found = { drive: false, shared: "" };
let guide = false;
let checking = null;
let last = null;
let problem = "";

const ERRORS = [
  ["shared folder missing", "The songs folder can't be found. Check that Google Drive is running and signed in."],
  ["ENOSPC", "There isn't enough space on this PC."],
];
const explain = (error) => {
  const text = String(error?.message || error).replace(/^Error invoking remote method '[^']+': (Error: )?/, "");
  return ERRORS.find(([key]) => text.includes(key))?.[1] || `Something went wrong: ${text}`;
};

function home() {
  const arrived = last ? [last.added.length && count(last.added.length, "new song"), last.updated.length && count(last.updated.length, "updated song")].filter(Boolean) : [];
  const status = checking
    ? ["busy", folder("#5aa9f0", ARROWS), "Syncing…", checking.total ? `${checking.done + 1} of ${checking.total}: ${esc(checking.name)}<progress max="${checking.total}" value="${checking.done}"></progress>` : "Checking for new songs"]
    : problem ? ["bad", folder("#f07a86", BANG), "Couldn't sync", esc(problem)]
      : last?.failed.length ? ["bad", folder("#f07a86", BANG), `${count(last.failed.length, "song")} couldn't be downloaded`, "The rest are ready. Press Sync now to try again."]
        : ["", folder("#4fbf7a", TICK), "You're up to date", arrived.length ? `${arrived.join(" and ")} just arrived` : `${count(state.total, "song")} ready to play`];
  return `
    <div class="card status ${status[0]}">${status[1]}<div><h1>${status[2]}</h1><p class="dim">${status[3]}</p></div>
      <button data-do="openSongs">Open songs folder</button><button class="main" data-do="check" ${checking ? "disabled" : ""}>Sync now</button></div>
    ${arrived.length && !checking ? '<p class="hint">To play them, press <b>Update</b> on the launcher\'s Custom songs page.</p>' : ""}
    <ul class="songs">
      ${(last?.failed || []).map((song) => `<li><div><b>${esc(song.title)}</b><span>${esc(explain(song.reason))}</span></div><em class="bad">Not downloaded</em></li>`).join("")}
      ${state.log.map((song) => `<li><div><b>${esc(song.title)}</b><span>${esc(song.artist)}</span></div><em>${song.kind === "added" ? "New" : "Updated"}</em></li>`).join("")}
    </ul>
    ${state.log.length || checking || problem ? "" : '<div class="card empty"><h2>No songs yet</h2><p class="dim">Open the songs folder and drag a downloaded chart into it.</p></div>'}
    <footer><span>Syncs every 5 minutes while this is open</span><button class="link" data-do="guide">Setup guide</button></footer>`;
}

function step(n, title, done, picture, text, foot) {
  return `<section class="card step ${done ? "done" : ""}${n === 5 ? " wide" : ""}"><header><span class="num">${done ? "✓" : n}</span><h2>${title}</h2>${done ? "<em>Done</em>" : ""}</header>${picture}${text}<div class="foot">${foot}</div></section>`;
}

function setup() {
  const ready = Boolean(found.shared);
  const off = ready ? "" : "disabled";
  return `<h1>Get set up in 5 steps</h1><p class="dim">You only do this once.</p><div class="steps">
    ${step(1, "Install Google Drive for desktop", found.drive, `<div class="pic"><div class="center"><svg width="86" height="98" viewBox="0 0 96 110" aria-hidden="true"><path d="M48 8v52M26 42l22 22 22-22" fill="none" stroke="#2f7de0" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 74v22h80V74" fill="none" stroke="#1d2436" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>${RIGHT}<div class="login"><b>Sign in</b><div>your Google account</div><p class="hot">Sign in</p></div></div></div>`,
    "<p>Open the download, let it install, then sign in with your Google account.</p>", '<button class="main" data-page="download">Open the download page</button>')}
    ${step(2, "Add the shared songs folder", ready, `<div class="pic"><b>Shared with me</b><div class="shared">${folder("#5aa9f0", "", 34)} Shared songs</div><div class="menu a"><div>Download</div><div>Share</div><div class="hot">Organize ›</div></div><div class="menu b"><div>Move</div><div class="hot">Add shortcut</div></div></div>`,
    "<ol><li>In Google Drive on the web, open <b>Shared with me</b>.</li><li>Right-click the songs folder, then <b>Organize</b> and <b>Add shortcut</b>.</li><li>Choose <b>My Drive</b>, then <b>Add</b>.</li></ol>",
    `<button class="main" data-page="shared">Open Google Drive</button>${ready ? "" : `<button class="link" data-do="pickShared">${found.several ? "Choose which folder" : "Find it myself"}</button>`}`)}
    ${step(3, "Keep the songs on your PC", false, `<div class="pic"><b>File Explorer</b><div class="shared">${folder("#5aa9f0", NOTE, 34)} Shared songs</div><div class="menu a"><div>Open</div><div class="hot">Offline access ›</div><div>Copy link</div></div><div class="menu b up1"><div>Online only</div><div class="hot">Available offline</div></div></div>`,
    "<ol><li>Press the button below to find the folder.</li><li>Right-click it, then <b>Offline access</b> and <b>Available offline</b>.</li></ol><p>This stops songs stuttering while they download.</p>", `<button class="main" ${off} data-do="showSongs">Show me the folder</button>`)}
    ${step(4, "Make it your Guitar Hero songs folder", false, `<div class="pic gh"><div class="nav"><span>Home</span><span class="on">DLC<i>1</i></span><span>Customize</span><span>Controls</span></div><div class="cols"><div class="side">‹ Custom<div>All</div></div><div class="rest"><div class="head"><b>Custom songs</b><span class="up">Update<i>3</i></span><span>1 folder<i>2</i></span></div><small>12 new songs in your folders.</small><div class="r">Midnight Drive</div></div></div></div>`,
    "<ol><li>In the Guitar Hero launcher, open <b>DLC</b>, <b>Custom</b>, then <b>Custom songs</b>.</li><li>Press the <b>folder</b> button at the top right and add the shared songs folder.</li><li>If <b>Update</b> appears, press it and wait for it to finish.</li></ol>",
    `<button class="main" ${off} data-do="copyFolder">Copy folder location</button>`)}
    ${step(5, "Add your own songs any time", false, `<div class="pic flow"><div class="center"><div><svg width="76" height="76" viewBox="0 0 96 110" aria-hidden="true"><path d="M48 8v52M26 42l22 22 22-22" fill="none" stroke="#2f7de0" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 74v22h80V74" fill="none" stroke="#1d2436" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg><b>Download a chart</b><span>From Chorus or anywhere else</span></div>${RIGHT}<div>${folder("#5aa9f0", NOTE, 76)}<b>Drag it into the folder</b><span>Your shared songs folder</span></div>${RIGHT}<div>${folder("#4fbf7a", TICK, 76)}<b>Everyone gets it</b><span>It syncs by itself</span></div></div></div>`,
    "<p>If the download is a zip, open it first and drag out the song folder inside.</p><p><b>Careful:</b> deleting a song from this folder deletes it for everyone.</p>",
    `<button ${off} data-do="openSongs">Open songs folder</button><button data-page="chorus">Open Chorus</button><button class="main" ${off} data-do="finish">All done</button>`)}
  </div><p class="card after">Leave this app open and it syncs every 5 minutes. When new songs arrive, press <b>Update</b> on the launcher's Custom songs page.</p>`;
}

function draw() {
  app.innerHTML = guide ? setup() : home();
  document.body.dataset.ready = "yes";
}
const refresh = async () => { state = await bridge.state(); };

async function check() {
  if (checking || guide) return;
  checking = { done: 0, total: 0, name: "" };
  problem = "";
  draw();
  try {
    const result = await bridge.check();
    // A quiet check doesn't wipe the news of songs that arrived earlier.
    if (!last || last.failed.length || ["added", "updated", "failed"].some((kind) => result[kind].length)) last = result;
  } catch (error) {
    problem = explain(error);
  }
  checking = null;
  await refresh();
  draw();
}

// Steps 1 and 2 happen outside this window, so it keeps looking.
let looking = false;
async function look() {
  if (!guide || looking) return;
  looking = true;
  try {
    const before = JSON.stringify(found);
    found = await bridge.look();
    if (JSON.stringify(found) !== before) { await refresh(); if (guide) draw(); }
  } finally {
    looking = false;
  }
}

const actions = {
  check,
  openSongs: () => bridge.openSongs(),
  showSongs: () => bridge.showSongs(),
  copyFolder: () => bridge.copyFolder(),
  guide: async () => { guide = true; draw(); await look(); },
  pickShared: async () => { if (await bridge.pickShared()) await look(); },
  finish: async () => { await bridge.finish(); guide = false; await check(); },
};

document.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.page) { bridge.openPage(button.dataset.page); return; }
  try {
    await actions[button.dataset.do]?.();
    if (button.dataset.do === "copyFolder") button.textContent = "Copied";
  } catch (error) {
    problem = explain(error);
    draw();
  }
});

bridge.onProgress((step) => { if (checking) { checking = step; draw(); } });
window.addEventListener("focus", check);
setInterval(look, 3000);
setInterval(check, 5 * 60 * 1000);

(async () => {
  await refresh();
  guide = !state.ready;
  draw();
  if (guide) await look(); else await check();
})();
