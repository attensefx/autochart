const { app, BrowserWindow, clipboard, dialog, ipcMain, shell } = require("electron");
const fs = require("node:fs/promises");
const path = require("node:path");
const core = require("./sync.cjs");
const { findShared } = require("./findShared.cjs");

const PAGES = {
  download: "https://www.google.com/drive/download/",
  shared: "https://drive.google.com/drive/shared-with-me",
  chorus: "https://www.enchor.us/",
};
const stateFile = () => path.join(app.getPath("userData"), "sync.json");
let state = core.emptyState();
let window = null;
let running = null;

async function load() {
  try {
    state = { ...core.emptyState(), ...JSON.parse(await fs.readFile(stateFile(), "utf8")) };
  } catch {
    // First run.
  }
}
async function save() {
  await fs.mkdir(path.dirname(stateFile()), { recursive: true });
  await fs.writeFile(`${stateFile()}.new`, JSON.stringify(state));
  await fs.rename(`${stateFile()}.new`, stateFile());
}

// One check at a time; a second press waits for the first.
function checkNow() {
  running ||= (async () => {
    try {
      return await core.check(state, { progress: (step) => window?.webContents.send("progress", step) });
    } finally {
      await save().catch(() => {});
      running = null;
    }
  })();
  return running;
}
async function choose(shared, link) {
  if (running) await running.catch(() => {});
  if (shared !== state.shared) state = { ...core.emptyState(), ready: state.ready };
  Object.assign(state, { shared, link });
  await save();
}

function readLink(file) {
  try {
    return shell.readShortcutLink(file).target;
  } catch {
    return "";
  }
}

const handlers = {
  state: () => core.summary(state),
  look: async () => {
    if (state.shared && await fs.stat(state.shared).then(() => true, () => false)) return { drive: true, shared: state.shared };
    const found = await findShared({ home: app.getPath("home"), readLink });
    if (found.shared) await choose(found.shared, found.link);
    return found;
  },
  pickShared: async () => {
    const { filePaths } = await dialog.showOpenDialog(window, { properties: ["openDirectory"] });
    if (filePaths[0]) await choose(filePaths[0], filePaths[0]);
    return Boolean(filePaths[0]);
  },
  check: checkNow,
  finish: async () => { state.ready = true; await save(); },
  openPage: (page) => PAGES[page] && shell.openExternal(PAGES[page]),
  openSongs: () => state.shared && shell.openPath(state.shared),
  showSongs: () => state.shared && shell.showItemInFolder(state.link || state.shared),
  copyFolder: () => clipboard.writeText(state.shared),
};

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => { if (window?.isMinimized()) window.restore(); window?.focus(); });
  app.whenReady().then(async () => {
    await load();
    for (const [name, handler] of Object.entries(handlers)) {
      ipcMain.handle(name, (event, value) => {
        if (event.sender !== window?.webContents) throw new Error("Not allowed");
        return handler(value);
      });
    }
    window = new BrowserWindow({
      width: 980, height: 780, minWidth: 760, minHeight: 560, backgroundColor: "#2a3347", title: "Autochart Sync", autoHideMenuBar: true,
      webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, sandbox: true, nodeIntegration: false },
    });
    window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    window.webContents.on("will-navigate", (event) => event.preventDefault());
    window.on("closed", () => { window = null; });
    const smoke = process.argv.includes("--smoke-test");
    if (smoke) window.webContents.on("console-message", (event) => console.log("page:", event.message));
    if (smoke) window.webContents.on("preload-error", (_event, _file, error) => console.log("preload:", error.message));
    await window.loadFile(path.join(__dirname, "ui", "index.html"));
    // Used by the build to check that the app starts.
    if (smoke) {
      const ready = await window.webContents.executeJavaScript("document.body.dataset.ready || new Promise((done) => setTimeout(() => done(document.body.dataset.ready || ''), 4000))");
      app.exit(ready ? 0 : 1);
    }
  });
  app.on("window-all-closed", () => app.quit());
}
