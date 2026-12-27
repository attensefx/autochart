const { contextBridge, ipcRenderer } = require("electron");

const names = ["state", "look", "pickShared", "check", "finish", "openPage", "openSongs", "showSongs", "copyFolder"];
contextBridge.exposeInMainWorld("autochartSync", {
  ...Object.fromEntries(names.map((name) => [name, (value) => ipcRenderer.invoke(name, value)])),
  onProgress: (tell) => ipcRenderer.on("progress", (_event, step) => tell(step)),
});
