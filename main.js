const { app, BrowserWindow, Menu, dialog, shell, session } = require("electron");
const { autoUpdater } = require("electron-updater");
const fs = require("fs");
const path = require("path");

// ---- Settings ------------------------------------------------------------
const DEFAULT_URL = "https://uworksphere.com/auth/login";
// Change to true only after you sign the macOS build with an Apple certificate.
const MAC_BUILD_IS_SIGNED = false;
// --------------------------------------------------------------------------

// UWS_URL lets you test against staging or localhost with "npm start".
const START_URL = (!app.isPackaged && process.env.UWS_URL) || DEFAULT_URL;
const HOME = new URL(START_URL);
let win = null;

function isOurs(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== HOME.protocol) return false;
    return u.host === HOME.host || u.hostname.endsWith("." + HOME.hostname);
  } catch {
    return false;
  }
}

function openOutside(url) {
  if (/^(https?|mailto|tel):/i.test(url)) shell.openExternal(url).catch(console.error);
}

// Remember the last page, so the app reopens where the user left it.
const stateFile = () => path.join(app.getPath("userData"), "last-page.json");
function lastPage() {
  try {
    const { url } = JSON.parse(fs.readFileSync(stateFile(), "utf8"));
    if (isOurs(url)) return url;
  } catch {}
  return START_URL;
}
function rememberPage(url) {
  if (!isOurs(url)) return;
  const u = new URL(url);
  const skip = u.pathname === "/" || /^\/(auth|register)(\/|$)/.test(u.pathname);
  // Query strings are dropped because they can hold private tokens.
  const save = skip ? START_URL : u.origin + u.pathname;
  try {
    fs.writeFileSync(stateFile(), JSON.stringify({ url: save }));
  } catch (e) {
    console.error(e);
  }
}

function secureContents(contents) {
  // Our pages stay in the app; every other link opens in the normal browser.
  contents.setWindowOpenHandler(({ url }) => {
    if (isOurs(url) || url === "about:blank" || url.startsWith("blob:")) {
      return { action: "allow" };
    }
    openOutside(url);
    return { action: "deny" };
  });
  contents.on("will-navigate", (event) => {
    if (isOurs(event.url) || event.url.startsWith("blob:")) return;
    event.preventDefault();
    openOutside(event.url);
  });
  // If a page has unsaved changes, ask before leaving it.
  contents.on("will-prevent-unload", (event) => {
    const choice = dialog.showMessageBoxSync({
      type: "question",
      buttons: ["Leave", "Stay"],
      defaultId: 1,
      cancelId: 1,
      message: "Leave this page?",
      detail: "Changes you have not saved will be lost.",
    });
    if (choice === 0) event.preventDefault();
  });
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 400,
    minHeight: 500,
    title: "UWorkSphere",
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  const wc = win.webContents;
  wc.on("did-navigate", (_e, url) => rememberPage(url));
  wc.on("did-navigate-in-page", (_e, url, isMainFrame) => isMainFrame && rememberPage(url));
  wc.on("did-fail-load", (_e, code, _desc, url, isMainFrame) => {
    // -3 means the load was cancelled, which is normal.
    if (!isMainFrame || code === -3 || !isOurs(url)) return;
    win.loadFile(path.join(__dirname, "offline.html"), { query: { url } });
  });
  win.on("closed", () => (win = null));
  win.loadURL(lastPage()).catch(() => {}); // did-fail-load shows the offline page
}

function setupPermissions() {
  const allowed = new Set([
    "notifications", "media", "fullscreen", "clipboard-read",
    "clipboard-sanitized-write", "geolocation",
  ]);
  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((_wc, permission, done, details) =>
    done(allowed.has(permission) && isOurs(details.requestingUrl)));
  ses.setPermissionCheckHandler((_wc, permission, origin) =>
    allowed.has(permission) && isOurs(origin));
}

function setupMenu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === "darwin" ? [{ role: "appMenu" }] : [{ role: "fileMenu" }]),
    { role: "editMenu" },
    { role: "viewMenu" },
    { role: "windowMenu" },
  ]));
}

// Updates the desktop shell itself. Website updates do not need this.
function setupUpdates() {
  if (!app.isPackaged) return;
  if (process.platform === "darwin" && !MAC_BUILD_IS_SIGNED) return;
  let asked = false;
  autoUpdater.on("error", (e) => console.error("Update error:", e.message));
  autoUpdater.on("update-downloaded", async ({ version }) => {
    if (asked) return;
    asked = true;
    const { response } = await dialog.showMessageBox({
      type: "info",
      buttons: ["Install and restart", "Later"],
      defaultId: 0,
      cancelId: 1,
      message: "New update available",
      detail: `UWorkSphere ${version} is ready. Your data will not be affected.`,
    });
    if (response === 0) autoUpdater.quitAndInstall();
  });
  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  check();
  setInterval(check, 4 * 60 * 60 * 1000);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.setAppUserModelId("com.uworksphere.desktop"); // Windows notifications
  app.on("web-contents-created", (_e, contents) => secureContents(contents));
  app.on("second-instance", () => {
    if (!win) return createWindow();
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  app.on("window-all-closed", () => process.platform !== "darwin" && app.quit());
  app.whenReady().then(() => {
    setupPermissions();
    setupMenu();
    createWindow();
    setupUpdates();
    app.on("activate", () => !win && createWindow());
  });
}
