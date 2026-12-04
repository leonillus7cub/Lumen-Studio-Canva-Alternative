// Lumen Studio desktop app (Electron).
// Opens the Lumen Studio web app in its own window and lets it save designs straight to
// Documents\Lumen on this computer, with no prompts.
const { app, BrowserWindow, ipcMain, shell, Menu } = require("electron");
const fs = require("fs/promises");
const path = require("path");

// The web app to open. Set LUMEN_URL=http://localhost:3000 to use a local copy instead.
const APP_URL = process.env.LUMEN_URL || "https://lumen-studio-gamma-weld.vercel.app";
const APP_ORIGIN = new URL(APP_URL).origin;
const FOLDER = path.join(app.getPath("documents"), "Lumen");

if (!app.requestSingleInstanceLock()) app.quit();

let win = null;

// Only plain file names like "My poster (abc123).lumen.json" are allowed: no folders, no other file types.
function safeName(name) {
  if (typeof name !== "string" || !/^[^\\/:*?"<>|\u0000-\u001f]{1,200}\.json$/i.test(name) || name.startsWith(".")) throw new Error("Invalid file name");
  return path.join(FOLDER, name);
}

function trusted(event) {
  try {
    return new URL(event.senderFrame.url).origin === APP_ORIGIN;
  } catch {
    return false;
  }
}

function handle(channel, fn) {
  ipcMain.handle(channel, async (event, ...args) => {
    if (!trusted(event)) throw new Error("Not allowed");
    await fs.mkdir(FOLDER, { recursive: true });
    return fn(...args);
  });
}

handle("lumen:list", async () => {
  const names = (await fs.readdir(FOLDER)).filter((n) => /\.json$/i.test(n));
  const out = [];
  for (const name of names) {
    try {
      const st = await fs.stat(path.join(FOLDER, name));
      if (st.isFile() && st.size < 200 * 1024 * 1024) out.push({ name, text: await fs.readFile(path.join(FOLDER, name), "utf8") });
    } catch {}
  }
  return out;
});
handle("lumen:read", async (name) => fs.readFile(safeName(name), "utf8").catch(() => null));
handle("lumen:write", async (name, text) => {
  if (typeof text !== "string") throw new Error("Invalid data");
  const file = safeName(name);
  const tmp = file + ".saving";
  await fs.writeFile(tmp, text, "utf8"); // write then rename, so a crash never leaves half a file
  await fs.rename(tmp, file);
});
handle("lumen:remove", async (name) => {
  await shell.trashItem(safeName(name)).catch(() => {}); // goes to the Recycle Bin
});
handle("lumen:open-folder", async () => {
  await shell.openPath(FOLDER);
});

function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    title: "Lumen Studio",
    backgroundColor: "#17152b",
    icon: path.join(__dirname, "build", "icon.png"),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      additionalArguments: [`--lumen-folder=${FOLDER}`],
    },
  });
  win.once("ready-to-show", () => win.show());

  // Links to other sites open in the normal browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (new URL(url).origin === APP_ORIGIN) return { action: "allow" };
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (url.startsWith("file:")) return;
    if (new URL(url).origin !== APP_ORIGIN) {
      e.preventDefault();
      shell.openExternal(url);
    }
  });
  win.webContents.on("did-fail-load", (_e, code, _desc, url, isMainFrame) => {
    if (isMainFrame && code !== -3 && !url.startsWith("file:")) win.loadFile(path.join(__dirname, "offline.html"), { query: { url: APP_URL } });
  });
  win.loadURL(APP_URL);
}

app.on("second-instance", () => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
});

app.whenReady().then(async () => {
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { label: "File", submenu: [{ label: "Open Lumen folder", click: () => shell.openPath(FOLDER) }, { type: "separator" }, { role: "quit" }] },
      { role: "editMenu" },
      { label: "View", submenu: [{ role: "reload" }, { role: "togglefullscreen" }, { role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" }, { type: "separator" }, { role: "toggleDevTools" }] },
    ]),
  );
  await fs.mkdir(FOLDER, { recursive: true }).catch(() => {});
  createWindow();
});

app.on("window-all-closed", () => app.quit());
