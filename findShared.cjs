// Where Google Drive for desktop put the shared songs folder.
const fs = require("node:fs/promises");
const path = require("node:path");
const { hasSongs } = require("./sync.cjs");

const isFolder = (file) => fs.stat(file).then((stat) => stat.isDirectory(), () => false);

// Streaming gives Drive its own letter; mirroring puts it in the user's folder.
async function driveRoots(home) {
  const roots = [];
  for (const letter of "CDEFGHIJKLMNOPQRSTUVWXYZ") {
    const drive = `${letter}:\\`;
    if (letter === "C" || !(await isFolder(drive))) continue;
    // Every language names "My Drive" differently, but only Drive has this folder.
    if (await isFolder(path.join(drive, ".shortcut-targets-by-id")) || await isFolder(path.join(drive, "My Drive"))) roots.push(drive);
  }
  if (await isFolder(path.join(home, "My Drive"))) roots.push(home);
  return roots;
}

/**
 * drive: whether Drive is installed and signed in. shared: the songs folder, or
 * "" when there is none or no telling which. link: what to show in File Explorer.
 */
async function findShared({ home, roots, readLink = () => "" }) {
  roots ||= await driveRoots(home);
  const found = [];
  for (const root of roots) {
    const tops = root === home ? [path.join(root, "My Drive")]
      : (await fs.readdir(root, { withFileTypes: true }).catch(() => [])).filter((entry) => entry.isDirectory() && !entry.name.startsWith(".") && !entry.name.startsWith("$")).map((entry) => path.join(root, entry.name));
    for (const top of tops) {
      for (const entry of await fs.readdir(top, { withFileTypes: true }).catch(() => [])) {
        const link = path.join(top, entry.name);
        const target = /\.lnk$/i.test(entry.name) ? readLink(link) : entry.isDirectory() ? link : "";
        if (target && await isFolder(target) && await hasSongs(target).catch(() => false)) found.push({ shared: target, link });
      }
    }
  }
  // Two folders of songs: the person has to say which.
  return { drive: roots.length > 0, ...(found.length === 1 ? found[0] : { shared: "", link: "" }), several: found.length > 1 };
}

module.exports = { findShared };
