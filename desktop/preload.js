// Gives the Lumen web app a small, safe API for the Documents\Lumen folder. Nothing else on the computer is reachable.
const { contextBridge, ipcRenderer } = require("electron");

const arg = process.argv.find((a) => a.startsWith("--lumen-folder="));
const folderPath = arg ? arg.slice("--lumen-folder=".length) : "Documents\\Lumen";

contextBridge.exposeInMainWorld("lumenDesktop", {
  isDesktop: true,
  folderPath,
  list: () => ipcRenderer.invoke("lumen:list"),
  read: (name) => ipcRenderer.invoke("lumen:read", name),
  write: (name, text) => ipcRenderer.invoke("lumen:write", name, text),
  remove: (name) => ipcRenderer.invoke("lumen:remove", name),
  openFolder: () => ipcRenderer.invoke("lumen:open-folder"),
});
